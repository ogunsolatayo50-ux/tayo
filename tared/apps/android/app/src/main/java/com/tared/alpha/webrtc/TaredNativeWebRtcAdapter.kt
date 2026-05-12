package com.tared.alpha.webrtc

import android.content.Context
import com.tared.alpha.data.TaredIceCandidate
import com.tared.alpha.data.TaredIceServer
import com.tared.alpha.data.TaredSessionDescription
import kotlinx.coroutines.suspendCancellableCoroutine
import org.webrtc.AudioSource
import org.webrtc.AudioTrack
import org.webrtc.Camera2Enumerator
import org.webrtc.CameraEnumerator
import org.webrtc.CameraVideoCapturer
import org.webrtc.DataChannel
import org.webrtc.DefaultVideoDecoderFactory
import org.webrtc.DefaultVideoEncoderFactory
import org.webrtc.EglBase
import org.webrtc.IceCandidate
import org.webrtc.MediaConstraints
import org.webrtc.MediaStream
import org.webrtc.PeerConnection
import org.webrtc.PeerConnectionFactory
import org.webrtc.RtpReceiver
import org.webrtc.RtpTransceiver
import org.webrtc.SdpObserver
import org.webrtc.SessionDescription
import org.webrtc.SurfaceTextureHelper
import org.webrtc.SurfaceViewRenderer
import org.webrtc.VideoSource
import org.webrtc.VideoTrack
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

class TaredNativeWebRtcAdapter(
    private val context: Context,
) : TaredWebRtcAdapter {
    override var onLocalIceCandidate: ((TaredIceCandidate) -> Unit)? = null
    override var onConnectionStateChanged: ((String) -> Unit)? = null
    override var onLocalVideoChanged: ((Boolean) -> Unit)? = null
    override var onRemoteVideoChanged: ((Boolean) -> Unit)? = null
    override var onError: ((String) -> Unit)? = null

    private val eglBase: EglBase = EglBase.create()
    private val peerConnectionFactory: PeerConnectionFactory by lazy { createPeerConnectionFactory() }
    private var peerConnection: PeerConnection? = null
    private var audioSource: AudioSource? = null
    private var audioTrack: AudioTrack? = null
    private var videoSource: VideoSource? = null
    private var videoTrack: VideoTrack? = null
    private var videoCapturer: CameraVideoCapturer? = null
    private var surfaceTextureHelper: SurfaceTextureHelper? = null
    private var localRenderer: SurfaceViewRenderer? = null
    private var remoteRenderer: SurfaceViewRenderer? = null
    private var remoteVideoTrack: VideoTrack? = null
    private val pendingRemoteIceCandidates = mutableListOf<IceCandidate>()
    private var hasRemoteDescription = false
    private var preparedMediaMode = "audio"

    override suspend fun prepare(mediaMode: String, iceServers: List<TaredIceServer>) {
        end()
        preparedMediaMode = mediaMode
        hasRemoteDescription = false
        pendingRemoteIceCandidates.clear()

        peerConnection = peerConnectionFactory.createPeerConnection(
            PeerConnection.RTCConfiguration(iceServers.map { it.toPeerIceServer() }).apply {
                sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
            },
            observer,
        ) ?: throw IllegalStateException("Could not create WebRTC peer connection")

        audioSource = peerConnectionFactory.createAudioSource(MediaConstraints())
        audioTrack = peerConnectionFactory.createAudioTrack("tared_audio_track", audioSource).apply {
            setEnabled(true)
        }
        peerConnection?.addTrack(audioTrack, listOf("tared_stream"))

        if (mediaMode == "video") {
            prepareLocalVideo()
        } else {
            onLocalVideoChanged?.invoke(false)
        }
    }

    override suspend fun createOffer(): TaredSessionDescription {
        val connection = requirePeerConnection()
        val description = connection.createLocalDescription { observer, constraints ->
            connection.createOffer(observer, constraints)
        }
        return description.toTaredDescription()
    }

    override suspend fun createAnswer(): TaredSessionDescription {
        val connection = requirePeerConnection()
        val description = connection.createLocalDescription { observer, constraints ->
            connection.createAnswer(observer, constraints)
        }
        return description.toTaredDescription()
    }

    override suspend fun receiveRemoteDescription(description: TaredSessionDescription) {
        val connection = requirePeerConnection()
        val sessionDescription = SessionDescription(
            SessionDescription.Type.fromCanonicalForm(description.type),
            description.sdp,
        )
        connection.setRemoteDescriptionAndAwait(sessionDescription)
        hasRemoteDescription = true
        flushPendingRemoteIceCandidates()
    }

    override fun addIceCandidate(candidate: TaredIceCandidate) {
        val iceCandidate = IceCandidate(
            candidate.sdpMid,
            candidate.sdpMLineIndex ?: 0,
            candidate.candidate,
        )
        val connection = peerConnection
        if (connection == null || !hasRemoteDescription) {
            pendingRemoteIceCandidates.add(iceCandidate)
            return
        }
        connection.addIceCandidate(iceCandidate)
    }

    override fun setAudioMuted(muted: Boolean) {
        audioTrack?.setEnabled(!muted)
    }

    override fun setCameraEnabled(enabled: Boolean) {
        videoTrack?.setEnabled(enabled)
    }

    override fun bindLocalRenderer(renderer: SurfaceViewRenderer) {
        if (localRenderer === renderer) return
        localRenderer?.let { videoTrack?.removeSink(it) }
        localRenderer = renderer.prepareRenderer(mirror = true)
        videoTrack?.addSink(localRenderer)
    }

    override fun unbindLocalRenderer(renderer: SurfaceViewRenderer) {
        if (localRenderer !== renderer) return
        videoTrack?.removeSink(renderer)
        localRenderer = null
        runCatching { renderer.release() }
    }

    override fun bindRemoteRenderer(renderer: SurfaceViewRenderer) {
        if (remoteRenderer === renderer) return
        remoteRenderer?.let { remoteVideoTrack?.removeSink(it) }
        remoteRenderer = renderer.prepareRenderer(mirror = false)
        remoteVideoTrack?.addSink(remoteRenderer)
    }

    override fun unbindRemoteRenderer(renderer: SurfaceViewRenderer) {
        if (remoteRenderer !== renderer) return
        remoteVideoTrack?.removeSink(renderer)
        remoteRenderer = null
        runCatching { renderer.release() }
    }

    override fun end() {
        runCatching { videoCapturer?.stopCapture() }
        runCatching { videoCapturer?.dispose() }
        runCatching { surfaceTextureHelper?.dispose() }
        runCatching { videoTrack?.removeSink(localRenderer) }
        runCatching { remoteVideoTrack?.removeSink(remoteRenderer) }
        runCatching { videoTrack?.dispose() }
        runCatching { videoSource?.dispose() }
        runCatching { audioTrack?.dispose() }
        runCatching { audioSource?.dispose() }
        runCatching { peerConnection?.close() }
        runCatching { peerConnection?.dispose() }

        peerConnection = null
        audioSource = null
        audioTrack = null
        videoSource = null
        videoTrack = null
        videoCapturer = null
        surfaceTextureHelper = null
        remoteVideoTrack = null
        hasRemoteDescription = false
        pendingRemoteIceCandidates.clear()
        onLocalVideoChanged?.invoke(false)
        onRemoteVideoChanged?.invoke(false)
    }

    private fun prepareLocalVideo() {
        val capturer = createCameraCapturer()
        if (capturer == null) {
            onError?.invoke("Camera is unavailable; continuing with audio only.")
            onLocalVideoChanged?.invoke(false)
            return
        }

        videoCapturer = capturer
        surfaceTextureHelper = SurfaceTextureHelper.create("TaredCameraThread", eglBase.eglBaseContext)
        videoSource = peerConnectionFactory.createVideoSource(false)
        capturer.initialize(surfaceTextureHelper, context, videoSource?.capturerObserver)
        val didStartCapture = runCatching {
            capturer.startCapture(1280, 720, 30)
        }.onFailure {
            onError?.invoke(it.localizedMessage ?: "Camera capture could not start.")
        }.isSuccess

        if (!didStartCapture) {
            runCatching { capturer.dispose() }
            runCatching { surfaceTextureHelper?.dispose() }
            runCatching { videoSource?.dispose() }
            videoCapturer = null
            surfaceTextureHelper = null
            videoSource = null
            onLocalVideoChanged?.invoke(false)
            return
        }

        videoTrack = peerConnectionFactory.createVideoTrack("tared_video_track", videoSource).apply {
            setEnabled(true)
            localRenderer?.let { addSink(it) }
        }
        peerConnection?.addTrack(videoTrack, listOf("tared_stream"))
        onLocalVideoChanged?.invoke(true)
    }

    private fun createPeerConnectionFactory(): PeerConnectionFactory {
        initializePeerConnectionFactory(context)
        val encoderFactory = DefaultVideoEncoderFactory(eglBase.eglBaseContext, true, true)
        val decoderFactory = DefaultVideoDecoderFactory(eglBase.eglBaseContext)
        return PeerConnectionFactory.builder()
            .setVideoEncoderFactory(encoderFactory)
            .setVideoDecoderFactory(decoderFactory)
            .createPeerConnectionFactory()
    }

    private fun createCameraCapturer(): CameraVideoCapturer? {
        val enumerator: CameraEnumerator = Camera2Enumerator(context)
        enumerator.deviceNames.firstOrNull { enumerator.isFrontFacing(it) }?.let { name ->
            enumerator.createCapturer(name, null)?.let { return it }
        }
        enumerator.deviceNames.firstOrNull()?.let { name ->
            enumerator.createCapturer(name, null)?.let { return it }
        }
        return null
    }

    private fun SurfaceViewRenderer.prepareRenderer(mirror: Boolean): SurfaceViewRenderer {
        runCatching { init(eglBase.eglBaseContext, null) }
        setMirror(mirror)
        setEnableHardwareScaler(true)
        return this
    }

    private fun flushPendingRemoteIceCandidates() {
        val connection = peerConnection ?: return
        pendingRemoteIceCandidates.forEach { connection.addIceCandidate(it) }
        pendingRemoteIceCandidates.clear()
    }

    private fun requirePeerConnection(): PeerConnection =
        peerConnection ?: throw IllegalStateException("WebRTC peer connection is not prepared")

    private fun TaredIceServer.toPeerIceServer(): PeerConnection.IceServer {
        val builder = PeerConnection.IceServer.builder(urls)
        if (!username.isNullOrBlank()) builder.setUsername(username)
        if (!credential.isNullOrBlank()) builder.setPassword(credential)
        return builder.createIceServer()
    }

    private fun SessionDescription.toTaredDescription(): TaredSessionDescription =
        TaredSessionDescription(type = type.canonicalForm(), sdp = description)

    private val observer = object : PeerConnection.Observer {
        override fun onSignalingChange(state: PeerConnection.SignalingState) = Unit
        override fun onIceConnectionChange(state: PeerConnection.IceConnectionState) {
            onConnectionStateChanged?.invoke(state.name)
        }

        override fun onIceConnectionReceivingChange(receiving: Boolean) = Unit
        override fun onIceGatheringChange(state: PeerConnection.IceGatheringState) = Unit
        override fun onIceCandidate(candidate: IceCandidate) {
            onLocalIceCandidate?.invoke(
                TaredIceCandidate(
                    candidate = candidate.sdp,
                    sdpMid = candidate.sdpMid,
                    sdpMLineIndex = candidate.sdpMLineIndex,
                ),
            )
        }

        override fun onIceCandidatesRemoved(candidates: Array<out IceCandidate>) = Unit
        override fun onAddStream(stream: MediaStream) = Unit
        override fun onRemoveStream(stream: MediaStream) = Unit
        override fun onDataChannel(channel: DataChannel) = Unit
        override fun onRenegotiationNeeded() = Unit
        override fun onAddTrack(receiver: RtpReceiver, streams: Array<out MediaStream>) = Unit
        override fun onTrack(transceiver: RtpTransceiver) {
            val track = transceiver.receiver.track()
            if (track is VideoTrack) {
                remoteVideoTrack?.removeSink(remoteRenderer)
                remoteVideoTrack = track
                remoteRenderer?.let { track.addSink(it) }
                onRemoteVideoChanged?.invoke(true)
            }
        }
    }

    private suspend fun PeerConnection.createLocalDescription(
        create: (SdpObserver, MediaConstraints) -> Unit,
    ): SessionDescription {
        val constraints = MediaConstraints().apply {
            mandatory.add(MediaConstraints.KeyValuePair("OfferToReceiveAudio", "true"))
            mandatory.add(MediaConstraints.KeyValuePair("OfferToReceiveVideo", (preparedMediaMode == "video").toString()))
        }
        val description = suspendCancellableCoroutine<SessionDescription> { continuation ->
            create(
                object : SdpObserver {
                    override fun onCreateSuccess(description: SessionDescription) {
                        continuation.resume(description)
                    }

                    override fun onSetSuccess() = Unit
                    override fun onCreateFailure(error: String) {
                        continuation.resumeWithException(IllegalStateException(error))
                    }

                    override fun onSetFailure(error: String) = Unit
                },
                constraints,
            )
        }
        setLocalDescriptionAndAwait(description)
        return description
    }

    private suspend fun PeerConnection.setLocalDescriptionAndAwait(description: SessionDescription) {
        suspendCancellableCoroutine<Unit> { continuation ->
            setLocalDescription(
                object : SdpObserver {
                    override fun onCreateSuccess(description: SessionDescription) = Unit
                    override fun onSetSuccess() {
                        continuation.resume(Unit)
                    }

                    override fun onCreateFailure(error: String) = Unit
                    override fun onSetFailure(error: String) {
                        continuation.resumeWithException(IllegalStateException(error))
                    }
                },
                description,
            )
        }
    }

    private suspend fun PeerConnection.setRemoteDescriptionAndAwait(description: SessionDescription) {
        suspendCancellableCoroutine<Unit> { continuation ->
            setRemoteDescription(
                object : SdpObserver {
                    override fun onCreateSuccess(description: SessionDescription) = Unit
                    override fun onSetSuccess() {
                        continuation.resume(Unit)
                    }

                    override fun onCreateFailure(error: String) = Unit
                    override fun onSetFailure(error: String) {
                        continuation.resumeWithException(IllegalStateException(error))
                    }
                },
                description,
            )
        }
    }

    companion object {
        @Volatile
        private var isInitialized = false

        private fun initializePeerConnectionFactory(context: Context) {
            if (isInitialized) return
            synchronized(this) {
                if (isInitialized) return
                PeerConnectionFactory.initialize(
                    PeerConnectionFactory.InitializationOptions.builder(context.applicationContext)
                        .setEnableInternalTracer(false)
                        .createInitializationOptions(),
                )
                isInitialized = true
            }
        }
    }
}
