package com.tared.alpha.realtime

import com.tared.alpha.data.TaredRealtimeMessageCreatedPayload
import com.tared.alpha.data.TaredTypingUpdatedPayload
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
            "server:error" -> onError?.invoke(body.toString())
        }
    }

    private fun emit(eventName: String, payload: JSONObject) {
        webSocket?.send("42/v2/realtime,${JSONArray().put(eventName).put(payload)}")
    }

    private fun escapeJson(value: String): String =
        value.replace("\\", "\\\\").replace("\"", "\\\"")
}
