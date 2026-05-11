package com.tared.alpha.realtime

import com.tared.alpha.data.TaredIceCandidate
import com.tared.alpha.data.TaredRealtimeCallAcceptedPayload
import com.tared.alpha.data.TaredRealtimeCallDescriptionPayload
import com.tared.alpha.data.TaredRealtimeCallEndedPayload
import com.tared.alpha.data.TaredRealtimeCallIceCandidatePayload
import com.tared.alpha.data.TaredRealtimeCallMediaStatePayload
import com.tared.alpha.data.TaredRealtimeCallRejectedPayload
import com.tared.alpha.data.TaredRealtimeCallRingingPayload
import com.tared.alpha.data.TaredRealtimeMessageCreatedPayload
import com.tared.alpha.data.TaredSessionDescription
import com.tared.alpha.data.TaredTypingUpdatedPayload
import com.tared.alpha.data.optNullableInt
import com.tared.alpha.data.optNullableString
import com.tared.alpha.data.parseCallSummary
import com.tared.alpha.data.parseMessage
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONArray
import org.json.JSONObject

class TaredRealtimeClient(
    private val socketUrl: String,
    private val client: OkHttpClient = OkHttpClient(),
) {
    var onMessageCreated: ((TaredRealtimeMessageCreatedPayload) -> Unit)? = null
    var onTypingUpdated: ((TaredTypingUpdatedPayload) -> Unit)? = null
    var onCallRinging: ((TaredRealtimeCallRingingPayload) -> Unit)? = null
    var onCallAccepted: ((TaredRealtimeCallAcceptedPayload) -> Unit)? = null
    var onCallRejected: ((TaredRealtimeCallRejectedPayload) -> Unit)? = null
    var onCallEnded: ((TaredRealtimeCallEndedPayload) -> Unit)? = null
    var onCallOffer: ((TaredRealtimeCallDescriptionPayload) -> Unit)? = null
    var onCallAnswer: ((TaredRealtimeCallDescriptionPayload) -> Unit)? = null
    var onCallIceCandidate: ((TaredRealtimeCallIceCandidatePayload) -> Unit)? = null
    var onCallMediaState: ((TaredRealtimeCallMediaStatePayload) -> Unit)? = null
    var onCallError: ((String) -> Unit)? = null
    var onError: ((String) -> Unit)? = null

    private var webSocket: WebSocket? = null
    private var token: String? = null
    private var deviceId: String? = null

    fun connect(token: String, deviceId: String) {
        disconnect()
        this.token = token
        this.deviceId = deviceId
        val request = Request.Builder().url(socketUrl).build()
        webSocket = client.newWebSocket(request, listener)
    }

    fun disconnect() {
        webSocket?.close(1000, "closing")
        webSocket = null
    }

    fun joinConversation(conversationId: String) {
        emit("client:conversation.join", JSONObject().put("conversationId", conversationId))
    }

    fun leaveConversation(conversationId: String) {
        emit("client:conversation.leave", JSONObject().put("conversationId", conversationId))
    }

    fun typingStarted(conversationId: String) {
        emit("client:typing.start", JSONObject().put("conversationId", conversationId))
    }

    fun typingStopped(conversationId: String) {
        emit("client:typing.stop", JSONObject().put("conversationId", conversationId))
    }

    fun ringCall(callId: String) {
        emit("call:ring", JSONObject().put("callId", callId))
    }

    fun acceptCall(callId: String) {
        emit("client:call.accept", JSONObject().put("callId", callId))
    }

    fun rejectCall(callId: String, reason: String) {
        emit("client:call.reject", JSONObject().put("callId", callId).put("reason", reason))
    }

    fun endCall(callId: String, reason: String) {
        emit("client:call.end", JSONObject().put("callId", callId).put("reason", reason))
    }

    fun sendCallOffer(callId: String, targetUserId: String, description: TaredSessionDescription) {
        emit(
            "client:call.offer",
            JSONObject()
                .put("callId", callId)
                .put("targetUserId", targetUserId)
                .put("type", description.type)
                .put("sdp", description.sdp),
        )
    }

    fun sendCallAnswer(callId: String, targetUserId: String, description: TaredSessionDescription) {
        emit(
            "client:call.answer",
            JSONObject()
                .put("callId", callId)
                .put("targetUserId", targetUserId)
                .put("type", description.type)
                .put("sdp", description.sdp),
        )
    }

    fun sendIceCandidate(callId: String, targetUserId: String, candidate: TaredIceCandidate) {
        val candidatePayload = JSONObject()
            .put("candidate", candidate.candidate)
            .put("sdpMid", candidate.sdpMid ?: JSONObject.NULL)
            .put("sdpMLineIndex", candidate.sdpMLineIndex ?: JSONObject.NULL)
        emit(
            "client:call.ice_candidate",
            JSONObject()
                .put("callId", callId)
                .put("targetUserId", targetUserId)
                .put("candidate", candidatePayload),
        )
    }

    fun sendMediaState(callId: String, targetUserId: String, audioMuted: Boolean, cameraEnabled: Boolean) {
        emit(
            "client:call.media_state",
            JSONObject()
                .put("callId", callId)
                .put("targetUserId", targetUserId)
                .put("audioMuted", audioMuted)
                .put("cameraEnabled", cameraEnabled),
        )
    }

    private val listener = object : WebSocketListener() {
        override fun onMessage(webSocket: WebSocket, text: String) {
            handleEngineMessage(text)
        }

        override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
            onError?.invoke(t.localizedMessage ?: "Realtime connection failed")
        }
    }

    private fun handleEngineMessage(text: String) {
        when {
            text == "2" -> webSocket?.send("3")
            text.startsWith("0") -> {
                val token = token ?: return
                webSocket?.send("40/v2/realtime,{\"token\":\"${escapeJson(token)}\"}")
            }
            text.startsWith("40/v2/realtime") -> {
                val deviceId = deviceId ?: return
                emit(
                    "client:hello",
                    JSONObject()
                        .put("deviceId", deviceId)
                        .put("clientVersion", "android-alpha"),
                )
            }
            text.startsWith("42/v2/realtime,") -> handleSocketEvent(text.removePrefix("42/v2/realtime,"))
        }
    }

    private fun handleSocketEvent(payload: String) {
        val array = JSONArray(payload)
        val eventName = array.optString(0)
        val body = array.optJSONObject(1) ?: JSONObject()

        when (eventName) {
            "server:message.created" -> onMessageCreated?.invoke(
                TaredRealtimeMessageCreatedPayload(
                    conversationId = body.getString("conversationId"),
                    message = parseMessage(body.getJSONObject("message")),
                ),
            )
            "server:typing.updated" -> onTypingUpdated?.invoke(
                TaredTypingUpdatedPayload(
                    conversationId = body.getString("conversationId"),
                    userId = body.getString("userId"),
                    isTyping = body.getBoolean("isTyping"),
                ),
            )
            "server:call.ringing", "call:ring" -> onCallRinging?.invoke(
                TaredRealtimeCallRingingPayload(call = parseCallSummary(body.getJSONObject("call"))),
            )
            "server:call.accepted", "call:accept" -> onCallAccepted?.invoke(
                TaredRealtimeCallAcceptedPayload(
                    callId = body.getString("callId"),
                    acceptedByUserId = body.getString("acceptedByUserId"),
                    state = body.optNullableString("state"),
                ),
            )
            "server:call.rejected", "call:reject" -> onCallRejected?.invoke(
                TaredRealtimeCallRejectedPayload(
                    callId = body.getString("callId"),
                    rejectedByUserId = body.getString("rejectedByUserId"),
                    reason = body.optNullableString("reason"),
                ),
            )
            "server:call.ended", "call:end" -> onCallEnded?.invoke(
                TaredRealtimeCallEndedPayload(
                    callId = body.getString("callId"),
                    endedByUserId = body.getString("endedByUserId"),
                    reason = body.optNullableString("reason"),
                ),
            )
            "server:call.offer", "call:offer" -> onCallOffer?.invoke(parseCallDescriptionPayload(body))
            "server:call.answer", "call:answer" -> onCallAnswer?.invoke(parseCallDescriptionPayload(body))
            "server:call.ice_candidate", "call:ice-candidate" -> onCallIceCandidate?.invoke(
                TaredRealtimeCallIceCandidatePayload(
                    callId = body.getString("callId"),
                    targetUserId = body.optNullableString("targetUserId"),
                    fromUserId = body.optNullableString("fromUserId"),
                    candidate = parseIceCandidate(body.getJSONObject("candidate")),
                    call = body.optJSONObject("call")?.let(::parseCallSummary),
                ),
            )
            "server:call.media_state", "call:media-state" -> onCallMediaState?.invoke(
                TaredRealtimeCallMediaStatePayload(
                    callId = body.getString("callId"),
                    targetUserId = body.optNullableString("targetUserId"),
                    fromUserId = body.optNullableString("fromUserId"),
                    audioMuted = body.optBoolean("audioMuted", false),
                    cameraEnabled = body.optBoolean("cameraEnabled", true),
                    call = body.optJSONObject("call")?.let(::parseCallSummary),
                ),
            )
            "server:call.error", "call:error" -> onCallError?.invoke(body.toString())
            "server:error" -> onError?.invoke(body.toString())
        }
    }

    private fun emit(eventName: String, payload: JSONObject) {
        webSocket?.send("42/v2/realtime,${JSONArray().put(eventName).put(payload)}")
    }

    private fun escapeJson(value: String): String =
        value.replace("\\", "\\\\").replace("\"", "\\\"")
}

private fun parseCallDescriptionPayload(body: JSONObject): TaredRealtimeCallDescriptionPayload =
    TaredRealtimeCallDescriptionPayload(
        callId = body.getString("callId"),
        targetUserId = body.optNullableString("targetUserId"),
        fromUserId = body.optNullableString("fromUserId"),
        type = body.getString("type"),
        sdp = body.getString("sdp"),
        call = body.optJSONObject("call")?.let(::parseCallSummary),
    )

private fun parseIceCandidate(json: JSONObject): TaredIceCandidate =
    TaredIceCandidate(
        candidate = json.getString("candidate"),
        sdpMid = json.optNullableString("sdpMid"),
        sdpMLineIndex = json.optNullableInt("sdpMLineIndex"),
    )
