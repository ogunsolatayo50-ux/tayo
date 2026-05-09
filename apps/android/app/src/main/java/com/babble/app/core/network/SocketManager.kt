package com.babble.app.core.network

import android.util.Log
import com.babble.app.BuildConfig
import com.babble.app.core.security.TokenManager
import io.socket.client.IO
import io.socket.client.Socket
import org.json.JSONObject
import java.net.URI
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class SocketManager @Inject constructor(
    private val tokenManager: TokenManager
) {
    private var socket: Socket? = null
    private val tag = "BabbleSocket"

    companion object {
        var instance: SocketManager? = null
    }

    init { instance = this }

    fun connect() {
        val token = tokenManager.getAccessToken() ?: return
        try {
            val opts = IO.Options.builder()
                .setTransports(arrayOf("websocket"))
                .setAuth(mapOf("token" to token))
                .setReconnection(true)
                .setReconnectionAttempts(10)
                .setReconnectionDelay(1000)
                .build()

            socket = IO.socket(URI.create(BuildConfig.WS_URL), opts)
            socket?.apply {
                on(Socket.EVENT_CONNECT) { Log.d(tag, "Connected") }
                on(Socket.EVENT_DISCONNECT) { Log.d(tag, "Disconnected") }
                on(Socket.EVENT_CONNECT_ERROR) { args -> Log.e(tag, "Error: ${args[0]}") }
                connect()
            }
        } catch (e: Exception) {
            Log.e(tag, "Failed to connect: ${e.message}")
        }
    }

    fun disconnect() {
        socket?.disconnect()
        socket?.off()
        socket = null
    }

    fun emit(event: String, data: JSONObject? = null) {
        if (data != null) socket?.emit(event, data)
        else socket?.emit(event)
    }

    fun on(event: String, listener: (Array<Any>) -> Unit) {
        socket?.on(event) { args -> listener(args) }
    }

    fun off(event: String) {
        socket?.off(event)
    }

    fun joinChat(chatId: String) {
        emit("joinChat", JSONObject().put("chatId", chatId))
    }

    fun leaveChat(chatId: String) {
        emit("leaveChat", JSONObject().put("chatId", chatId))
    }

    fun sendTyping(chatId: String, isTyping: Boolean) {
        emit("typing", JSONObject().put("chatId", chatId).put("isTyping", isTyping))
    }

    fun emitCallEvent(event: String, payload: JSONObject) {
        emit(event, payload)
    }

    val isConnected get() = socket?.connected() == true
}

// ─── Socket Event Names ───────────────────────────────────────────────────────

object SocketEvent {
    const val NEW_MESSAGE              = "newMessage"
    const val MESSAGES_SEEN            = "messagesSeen"
    const val MESSAGE_RECEIPTS_UPDATED = "messageReceiptsUpdated"
    const val MESSAGE_REACTIONS_UPDATED = "messageReactionsUpdated"
    const val MESSAGE_UPDATED          = "messageUpdated"
    const val PRESENCE_UPDATE          = "presenceUpdate"
    const val USER_TYPING              = "userTyping"
    const val CALL_RING                = "call:ring"
    const val CALL_OFFER               = "call:offer"
    const val CALL_ANSWER              = "call:answer"
    const val CALL_ICE_CANDIDATE       = "call:ice-candidate"
    const val CALL_ACCEPT              = "call:accept"
    const val CALL_REJECT              = "call:reject"
    const val CALL_END                 = "call:end"
}
