package com.tared.alpha.webrtc

import com.tared.alpha.data.TaredIceCandidate
import com.tared.alpha.data.TaredIceServer
import com.tared.alpha.data.TaredSessionDescription
import org.webrtc.SurfaceViewRenderer

interface TaredWebRtcAdapter {
    var onLocalIceCandidate: ((TaredIceCandidate) -> Unit)?
    var onConnectionStateChanged: ((String) -> Unit)?
    var onLocalVideoChanged: ((Boolean) -> Unit)?
    var onRemoteVideoChanged: ((Boolean) -> Unit)?
    var onError: ((String) -> Unit)?

    suspend fun prepare(mediaMode: String, iceServers: List<TaredIceServer>)
    suspend fun createOffer(): TaredSessionDescription
    suspend fun createAnswer(): TaredSessionDescription
    suspend fun receiveRemoteDescription(description: TaredSessionDescription)
    fun addIceCandidate(candidate: TaredIceCandidate)
    fun setAudioMuted(muted: Boolean)
    fun setCameraEnabled(enabled: Boolean)
    fun bindLocalRenderer(renderer: SurfaceViewRenderer)
    fun unbindLocalRenderer(renderer: SurfaceViewRenderer)
    fun bindRemoteRenderer(renderer: SurfaceViewRenderer)
    fun unbindRemoteRenderer(renderer: SurfaceViewRenderer)
    fun end()
}
