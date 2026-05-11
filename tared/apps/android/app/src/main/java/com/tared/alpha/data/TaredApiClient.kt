package com.tared.alpha.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URLEncoder
import java.net.URL
import java.nio.charset.StandardCharsets
import java.util.UUID

class TaredApiClient(
    private val baseUrl: String = "http://10.0.2.2:4000/v2",
) {
    var accessToken: String? = null

    val realtimeUrl: String
        get() = baseUrl
            .replace("https://", "wss://")
            .replace("http://", "ws://")
            .substringBefore("/v2") + "/socket.io/?EIO=4&transport=websocket"

    suspend fun signup(email: String, password: String, displayName: String): TaredAuthResponse {
        val body = JSONObject()
            .put("email", email)
            .put("password", password)
            .put("displayName", displayName)
            .put("device", currentDeviceJson())
        return parseAuthResponse(request("auth/signup", "POST", body, false))
    }

    suspend fun login(email: String, password: String): TaredAuthResponse {
        val body = JSONObject()
            .put("email", email)
            .put("password", password)
            .put("device", currentDeviceJson())
        return parseAuthResponse(request("auth/login", "POST", body, false))
    }

    suspend fun logout() {
        request("auth/logout", "POST", JSONObject(), true)
    }

    suspend fun me(): TaredMeResponse {
        val json = request("me", "GET", null, true)
        return TaredMeResponse(
            user = parseUser(json.getJSONObject("user")),
            profile = parseProfile(json.getJSONObject("profile")),
            devices = json.getJSONArray("devices").mapObjects(::parseDevice),
        )
    }

    suspend fun searchUsers(query: String): List<TaredUser> {
        val encoded = URLEncoder.encode(query, StandardCharsets.UTF_8.name())
        return request("users/search?query=$encoded", "GET", null, true)
            .getJSONArray("users")
            .mapObjects(::parseUser)
    }

    suspend fun conversations(): List<TaredConversation> =
        request("conversations", "GET", null, true)
            .getJSONArray("conversations")
            .mapObjects(::parseConversation)

    suspend fun createDirectConversation(participantUserId: String): TaredConversation {
        val body = JSONObject().put("participantUserId", participantUserId)
        return parseConversation(request("conversations/direct", "POST", body, true).getJSONObject("conversation"))
    }

    suspend fun messages(conversationId: String, limit: Int = 50): List<TaredMessage> =
        request("conversations/$conversationId/messages?limit=$limit", "GET", null, true)
            .getJSONArray("messages")
            .mapObjects(::parseMessage)

    suspend fun sendTextMessage(conversationId: String, text: String): TaredMessage {
        val body = JSONObject()
            .put("clientMessageId", UUID.randomUUID().toString())
            .put("kind", "text")
            .put("body", JSONObject().put("text", text))
            .put("encryption", JSONObject().put("mode", "alpha_plaintext").put("version", 0))
        return parseMessage(request("conversations/$conversationId/messages", "POST", body, true).getJSONObject("message"))
    }

    private suspend fun request(path: String, method: String, body: JSONObject?, requiresAuth: Boolean): JSONObject =
        withContext(Dispatchers.IO) {
            val url = URL("${baseUrl.trimEnd('/')}/${path.trimStart('/')}")
            val connection = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = method
                setRequestProperty("Accept", "application/json")
                if (requiresAuth) {
                    val token = accessToken ?: throw IllegalStateException("Missing session token")
                    setRequestProperty("Authorization", "Bearer $token")
                }
                if (body != null) {
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    outputStream.use { stream ->
                        stream.write(body.toString().toByteArray(StandardCharsets.UTF_8))
                    }
                }
            }

            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val responseText = stream?.use { input ->
                BufferedReader(InputStreamReader(input, StandardCharsets.UTF_8)).readText()
            }.orEmpty()

            if (status !in 200..299) {
                throw IllegalStateException(responseText.ifBlank { "Request failed with status $status" })
            }

            if (responseText.isBlank()) JSONObject() else JSONObject(responseText)
        }

    private fun currentDeviceJson(): JSONObject =
        JSONObject()
            .put("platform", "android")
            .put("deviceName", "Tared Android")
            .put("pushToken", JSONObject.NULL)
}

private fun parseAuthResponse(json: JSONObject): TaredAuthResponse =
    TaredAuthResponse(
        user = parseUser(json.getJSONObject("user")),
        session = parseSession(json.getJSONObject("session")),
        device = parseDevice(json.getJSONObject("device")),
    )

private fun parseUser(json: JSONObject): TaredUser =
    TaredUser(
        id = json.getString("id"),
        email = json.getString("email"),
        displayName = json.getString("displayName"),
        avatarMediaId = json.optNullableString("avatarMediaId"),
        themePreference = json.optNullableString("themePreference"),
        frameOptionId = json.optNullableString("frameOptionId"),
    )

private fun parseDevice(json: JSONObject): TaredDevice =
    TaredDevice(
        id = json.getString("id"),
        platform = json.getString("platform"),
        deviceName = json.getString("deviceName"),
        pushToken = json.optNullableString("pushToken"),
        lastSeenAt = json.optNullableString("lastSeenAt"),
        createdAt = json.getString("createdAt"),
    )

private fun parseSession(json: JSONObject): TaredSession =
    TaredSession(token = json.getString("token"), expiresAt = json.getString("expiresAt"))

private fun parseProfile(json: JSONObject): TaredProfile =
    TaredProfile(
        displayName = json.getString("displayName"),
        avatarMediaId = json.optNullableString("avatarMediaId"),
        themePreference = json.optNullableString("themePreference"),
        frameOptionId = json.optNullableString("frameOptionId"),
    )

private fun parseConversation(json: JSONObject): TaredConversation =
    TaredConversation(
        id = json.getString("id"),
        type = json.getString("type"),
        participants = json.getJSONArray("participants").mapObjects { participant ->
            TaredConversationParticipant(
                userId = participant.getString("userId"),
                displayName = participant.getString("displayName"),
            )
        },
        createdAt = json.getString("createdAt"),
        updatedAt = json.getString("updatedAt"),
        lastMessage = json.optJSONObject("lastMessage")?.let(::parseMessage),
    )

fun parseMessage(json: JSONObject): TaredMessage {
    val encryption = json.getJSONObject("encryption")
    return TaredMessage(
        id = json.getString("id"),
        conversationId = json.optString("conversationId"),
        senderUserId = json.getString("senderUserId"),
        senderDeviceId = json.optNullableString("senderDeviceId"),
        clientMessageId = json.optString("clientMessageId"),
        kind = json.getString("kind"),
        text = json.optJSONObject("body")?.optNullableString("text"),
        attachmentId = json.optJSONObject("attachment")?.optNullableString("id"),
        encryptionMode = encryption.getString("mode"),
        encryptionVersion = encryption.getInt("version"),
        createdAt = json.getString("createdAt"),
        reactions = json.optJSONArray("reactions")?.mapObjects { reaction ->
            TaredReaction(
                id = reaction.getString("id"),
                emoji = reaction.getString("emoji"),
                userId = reaction.getString("userId"),
                createdAt = reaction.getString("createdAt"),
            )
        } ?: emptyList(),
    )
}

fun JSONObject.optNullableString(name: String): String? =
    if (has(name) && !isNull(name)) optString(name) else null

inline fun <T> JSONArray.mapObjects(transform: (JSONObject) -> T): List<T> =
    List(length()) { index -> transform(getJSONObject(index)) }
