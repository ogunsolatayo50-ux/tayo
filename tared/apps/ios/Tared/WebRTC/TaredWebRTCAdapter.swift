import Foundation
import AVFoundation
import CoreMedia
import WebRTC

protocol TaredWebRTCAdapting: AnyObject {
    var onLocalIceCandidate: ((TaredIceCandidate) -> Void)? { get set }
    var onConnectionStateChanged: ((String) -> Void)? { get set }
    var onLocalVideoChanged: ((Bool) -> Void)? { get set }
    var onRemoteVideoChanged: ((Bool) -> Void)? { get set }
    var onError: ((String) -> Void)? { get set }

    func prepare(mediaMode: TaredCallMediaMode, iceServers: [TaredIceServer]) async throws
    func createOffer() async throws -> TaredSessionDescription
    func createAnswer() async throws -> TaredSessionDescription
    func receiveRemoteDescription(_ description: TaredSessionDescription) async throws
    func addIceCandidate(_ candidate: TaredIceCandidate) async throws
    func setAudioMuted(_ muted: Bool)
    func setCameraEnabled(_ enabled: Bool)
    func bindLocalRenderer(_ renderer: RTCVideoRenderer)
    func unbindLocalRenderer(_ renderer: RTCVideoRenderer)
    func bindRemoteRenderer(_ renderer: RTCVideoRenderer)
    func unbindRemoteRenderer(_ renderer: RTCVideoRenderer)
    func end() async
}

final class TaredNativeWebRTCAdapter: NSObject, TaredWebRTCAdapting {
    var onLocalIceCandidate: ((TaredIceCandidate) -> Void)?
    var onConnectionStateChanged: ((String) -> Void)?
    var onLocalVideoChanged: ((Bool) -> Void)?
    var onRemoteVideoChanged: ((Bool) -> Void)?
    var onError: ((String) -> Void)?

    private lazy var peerConnectionFactory: RTCPeerConnectionFactory = {
        RTCPeerConnectionFactory.initialize()
        let encoderFactory = RTCDefaultVideoEncoderFactory()
        let decoderFactory = RTCDefaultVideoDecoderFactory()
        return RTCPeerConnectionFactory(encoderFactory: encoderFactory, decoderFactory: decoderFactory)
    }()

    private var peerConnection: RTCPeerConnection?
    private var audioSource: RTCAudioSource?
    private var audioTrack: RTCAudioTrack?
    private var videoSource: RTCVideoSource?
    private var videoTrack: RTCVideoTrack?
    private var cameraCapturer: RTCCameraVideoCapturer?
    private var localRenderer: RTCVideoRenderer?
    private var remoteRenderer: RTCVideoRenderer?
    private var remoteVideoTrack: RTCVideoTrack?
    private var pendingRemoteIceCandidates: [RTCIceCandidate] = []
    private var hasRemoteDescription = false
    private var preparedMediaMode: TaredCallMediaMode = .audio

    func prepare(mediaMode: TaredCallMediaMode, iceServers: [TaredIceServer]) async throws {
        await end()
        preparedMediaMode = mediaMode
        hasRemoteDescription = false
        pendingRemoteIceCandidates.removeAll()

        let configuration = RTCConfiguration()
        configuration.sdpSemantics = .unifiedPlan
        configuration.iceServers = iceServers.map { iceServer in
            if let username = iceServer.username, let credential = iceServer.credential {
                return RTCIceServer(urlStrings: iceServer.urls, username: username, credential: credential)
            }
            return RTCIceServer(urlStrings: iceServer.urls)
        }

        let constraints = RTCMediaConstraints(mandatoryConstraints: nil, optionalConstraints: nil)
        guard let connection = peerConnectionFactory.peerConnection(
            with: configuration,
            constraints: constraints,
            delegate: self
        ) else {
            throw TaredWebRTCError.peerConnectionUnavailable
        }
        peerConnection = connection

        audioSource = peerConnectionFactory.audioSource(with: constraints)
        if let audioSource {
            let track = peerConnectionFactory.audioTrack(with: audioSource, trackId: "tared_audio_track")
            track.isEnabled = true
            audioTrack = track
            connection.add(track, streamIds: ["tared_stream"])
        }

        if mediaMode == .video {
            prepareLocalVideo(connection: connection)
        } else {
            onLocalVideoChanged?(false)
        }
    }

    func createOffer() async throws -> TaredSessionDescription {
        let connection = try requirePeerConnection()
        let description = try await connection.createLocalDescription(
            receiveVideo: preparedMediaMode == .video
        ) { peer, constraints, completion in
            peer.offer(for: constraints, completionHandler: completion)
        }
        return description.taredDescription
    }

    func createAnswer() async throws -> TaredSessionDescription {
        let connection = try requirePeerConnection()
        let description = try await connection.createLocalDescription(
            receiveVideo: preparedMediaMode == .video
        ) { peer, constraints, completion in
            peer.answer(for: constraints, completionHandler: completion)
        }
        return description.taredDescription
    }

    func receiveRemoteDescription(_ description: TaredSessionDescription) async throws {
        let connection = try requirePeerConnection()
        let sessionDescription = RTCSessionDescription(
            type: try RTCSdpType(taredType: description.type),
            sdp: description.sdp
        )
        try await connection.setRemoteDescription(sessionDescription)
        hasRemoteDescription = true
        flushPendingRemoteIceCandidates()
    }

    func addIceCandidate(_ candidate: TaredIceCandidate) async throws {
        let iceCandidate = RTCIceCandidate(
            sdp: candidate.candidate,
            sdpMLineIndex: Int32(candidate.sdpMLineIndex ?? 0),
            sdpMid: candidate.sdpMid
        )

        guard let connection = peerConnection, hasRemoteDescription else {
            pendingRemoteIceCandidates.append(iceCandidate)
            return
        }

        try await connection.addIceCandidate(iceCandidate)
    }

    func setAudioMuted(_ muted: Bool) {
        audioTrack?.isEnabled = !muted
    }

    func setCameraEnabled(_ enabled: Bool) {
        videoTrack?.isEnabled = enabled
    }

    func bindLocalRenderer(_ renderer: RTCVideoRenderer) {
        if isSameRenderer(localRenderer, renderer) {
            return
        }
        if let localRenderer {
            videoTrack?.remove(localRenderer)
        }
        localRenderer = renderer
        videoTrack?.add(renderer)
    }

    func unbindLocalRenderer(_ renderer: RTCVideoRenderer) {
        guard isSameRenderer(localRenderer, renderer) else {
            return
        }
        videoTrack?.remove(renderer)
        localRenderer = nil
    }

    func bindRemoteRenderer(_ renderer: RTCVideoRenderer) {
        if isSameRenderer(remoteRenderer, renderer) {
            return
        }
        if let remoteRenderer {
            remoteVideoTrack?.remove(remoteRenderer)
        }
        remoteRenderer = renderer
        remoteVideoTrack?.add(renderer)
    }

    func unbindRemoteRenderer(_ renderer: RTCVideoRenderer) {
        guard isSameRenderer(remoteRenderer, renderer) else {
            return
        }
        remoteVideoTrack?.remove(renderer)
        remoteRenderer = nil
    }

    func end() async {
        if let cameraCapturer {
            await withCheckedContinuation { continuation in
                cameraCapturer.stopCapture {
                    continuation.resume()
                }
            }
        }
        cleanupMedia()
    }

    private func prepareLocalVideo(connection: RTCPeerConnection) {
        let source = peerConnectionFactory.videoSource()
        guard let capturer = createCameraCapturer(source: source) else {
            onError?("Camera is unavailable; continuing with audio only.")
            onLocalVideoChanged?(false)
            return
        }

        let track = peerConnectionFactory.videoTrack(with: source, trackId: "tared_video_track")
        track.isEnabled = true
        cameraCapturer = capturer
        videoSource = source
        videoTrack = track

        if let localRenderer {
            track.add(localRenderer)
        }
        connection.add(track, streamIds: ["tared_stream"])

        guard let device = RTCCameraVideoCapturer.captureDevices().first(where: { $0.position == .front })
            ?? RTCCameraVideoCapturer.captureDevices().first,
            let format = selectFormat(for: device),
            let fps = format.videoSupportedFrameRateRanges.map(\.maxFrameRate).max()
        else {
            onError?("Camera format is unavailable; continuing with audio only.")
            track.isEnabled = false
            onLocalVideoChanged?(false)
            return
        }

        capturer.startCapture(with: device, format: format, fps: Int(fps)) { [weak self] error in
            if let error {
                self?.onError?(error.localizedDescription)
                self?.videoTrack?.isEnabled = false
                self?.onLocalVideoChanged?(false)
            } else {
                self?.onLocalVideoChanged?(true)
            }
        }
    }

    private func createCameraCapturer(source: RTCVideoSource) -> RTCCameraVideoCapturer? {
        guard !RTCCameraVideoCapturer.captureDevices().isEmpty else {
            return nil
        }
        return RTCCameraVideoCapturer(delegate: source)
    }

    private func selectFormat(for device: AVCaptureDevice) -> AVCaptureDevice.Format? {
        RTCCameraVideoCapturer.supportedFormats(for: device)
            .sorted { first, second in
                let firstDimensions = CMVideoFormatDescriptionGetDimensions(first.formatDescription)
                let secondDimensions = CMVideoFormatDescriptionGetDimensions(second.formatDescription)
                return firstDimensions.width * firstDimensions.height < secondDimensions.width * secondDimensions.height
            }
            .last
    }

    private func cleanupMedia() {
        videoTrack?.remove(localRenderer)
        remoteVideoTrack?.remove(remoteRenderer)
        peerConnection?.close()

        peerConnection = nil
        audioSource = nil
        audioTrack = nil
        videoSource = nil
        videoTrack = nil
        cameraCapturer = nil
        remoteVideoTrack = nil
        hasRemoteDescription = false
        pendingRemoteIceCandidates.removeAll()
        onLocalVideoChanged?(false)
        onRemoteVideoChanged?(false)
    }

    private func flushPendingRemoteIceCandidates() {
        guard let peerConnection else {
            return
        }
        let candidates = pendingRemoteIceCandidates
        pendingRemoteIceCandidates.removeAll()
        for candidate in candidates {
            peerConnection.add(candidate) { [weak self] error in
                if let error {
                    self?.onError?(error.localizedDescription)
                }
            }
        }
    }

    private func requirePeerConnection() throws -> RTCPeerConnection {
        guard let peerConnection else {
            throw TaredWebRTCError.peerConnectionUnavailable
        }
        return peerConnection
    }

    private func isSameRenderer(_ current: RTCVideoRenderer?, _ candidate: RTCVideoRenderer) -> Bool {
        guard let current else {
            return false
        }
        return ObjectIdentifier(current as AnyObject) == ObjectIdentifier(candidate as AnyObject)
    }
}

extension TaredNativeWebRTCAdapter: RTCPeerConnectionDelegate {
    func peerConnection(_ peerConnection: RTCPeerConnection, didChange stateChanged: RTCSignalingState) {}
    func peerConnection(_ peerConnection: RTCPeerConnection, didAdd stream: RTCMediaStream) {
        if let track = stream.videoTracks.first {
            attachRemoteVideoTrack(track)
        }
    }
    func peerConnection(_ peerConnection: RTCPeerConnection, didRemove stream: RTCMediaStream) {}
    func peerConnectionShouldNegotiate(_ peerConnection: RTCPeerConnection) {}
    func peerConnection(_ peerConnection: RTCPeerConnection, didChange newState: RTCIceConnectionState) {
        onConnectionStateChanged?("\(newState)")
    }
    func peerConnection(_ peerConnection: RTCPeerConnection, didChange newState: RTCIceGatheringState) {}
    func peerConnection(_ peerConnection: RTCPeerConnection, didGenerate candidate: RTCIceCandidate) {
        onLocalIceCandidate?(
            TaredIceCandidate(
                candidate: candidate.sdp,
                sdpMid: candidate.sdpMid,
                sdpMLineIndex: Int(candidate.sdpMLineIndex)
            )
        )
    }
    func peerConnection(_ peerConnection: RTCPeerConnection, didRemove candidates: [RTCIceCandidate]) {}
    func peerConnection(_ peerConnection: RTCPeerConnection, didOpen dataChannel: RTCDataChannel) {}
    func peerConnection(_ peerConnection: RTCPeerConnection, didStartReceivingOn transceiver: RTCRtpTransceiver) {
        if let track = transceiver.receiver.track as? RTCVideoTrack {
            attachRemoteVideoTrack(track)
        }
    }

    private func attachRemoteVideoTrack(_ track: RTCVideoTrack) {
        remoteVideoTrack?.remove(remoteRenderer)
        remoteVideoTrack = track
        if let remoteRenderer {
            track.add(remoteRenderer)
        }
        onRemoteVideoChanged?(true)
    }
}

private enum TaredWebRTCError: LocalizedError {
    case peerConnectionUnavailable
    case invalidSessionDescriptionType(String)
    case missingSessionDescription

    var errorDescription: String? {
        switch self {
        case .peerConnectionUnavailable:
            "WebRTC peer connection is not prepared."
        case .invalidSessionDescriptionType(let type):
            "Unsupported WebRTC session description type: \(type)."
        case .missingSessionDescription:
            "WebRTC did not return a session description."
        }
    }
}

private extension RTCPeerConnection {
    func createLocalDescription(
        receiveVideo: Bool,
        _ create: @escaping (RTCPeerConnection, RTCMediaConstraints, @escaping (RTCSessionDescription?, Error?) -> Void) -> Void
    ) async throws -> RTCSessionDescription {
        let constraints = RTCMediaConstraints(
            mandatoryConstraints: [
                kRTCMediaConstraintsOfferToReceiveAudio: kRTCMediaConstraintsValueTrue,
                kRTCMediaConstraintsOfferToReceiveVideo: receiveVideo ? kRTCMediaConstraintsValueTrue : kRTCMediaConstraintsValueFalse
            ],
            optionalConstraints: nil
        )

        let description = try await withCheckedThrowingContinuation { continuation in
            create(self, constraints) { description, error in
                if let error {
                    continuation.resume(throwing: error)
                } else if let description {
                    continuation.resume(returning: description)
                } else {
                    continuation.resume(throwing: TaredWebRTCError.missingSessionDescription)
                }
            }
        }

        try await setLocalDescription(description)
        return description
    }

    func setLocalDescription(_ description: RTCSessionDescription) async throws {
        try await withCheckedThrowingContinuation { continuation in
            setLocalDescription(description) { error in
                if let error {
                    continuation.resume(throwing: error)
                } else {
                    continuation.resume()
                }
            }
        }
    }

    func setRemoteDescription(_ description: RTCSessionDescription) async throws {
        try await withCheckedThrowingContinuation { continuation in
            setRemoteDescription(description) { error in
                if let error {
                    continuation.resume(throwing: error)
                } else {
                    continuation.resume()
                }
            }
        }
    }

    func addIceCandidate(_ candidate: RTCIceCandidate) async throws {
        try await withCheckedThrowingContinuation { continuation in
            add(candidate) { error in
                if let error {
                    continuation.resume(throwing: error)
                } else {
                    continuation.resume()
                }
            }
        }
    }
}

private extension RTCSdpType {
    init(taredType: String) throws {
        switch taredType.lowercased() {
        case "offer":
            self = .offer
        case "answer":
            self = .answer
        case "pranswer":
            self = .prAnswer
        default:
            throw TaredWebRTCError.invalidSessionDescriptionType(taredType)
        }
    }
}

private extension RTCSessionDescription {
    var taredDescription: TaredSessionDescription {
        TaredSessionDescription(type: type.taredType, sdp: sdp)
    }
}

private extension RTCSdpType {
    var taredType: String {
        switch self {
        case .offer:
            "offer"
        case .answer:
            "answer"
        case .prAnswer:
            "pranswer"
        @unknown default:
            "offer"
        }
    }
}
