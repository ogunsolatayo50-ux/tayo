package com.tared.alpha.data

import android.util.Base64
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

    suspend fun createMediaUpload(
        kind: String,
        fileName: String,
        mimeType: String,
        byteSize: Int,
        conversationId: String? = null,
        durationMs: Int? = null,
        width: Int? = null,
        height: Int? = null,
    ): TaredMediaUploadResponse {
        val body = JSONObject()
            .put("kind", kind)
            .put("fileName", fileName)
            .put("mimeType", mimeType)
            .put("byteSize", byteSize)
            .putOptional("conversationId", conversationId)
            .putOptional("durationMs", durationMs)
            .putOptional("width", width)
            .putOptional("height", height)
        val json = request("media/uploads", "POST", body, true)
        return TaredMediaUploadResponse(
            upload = parseMediaUploadIntent(json.getJSONObject("upload")),
            media = parseMediaSummary(json.getJSONObject("media")),
        )
    }

    suspend fun completeMediaUpload(uploadId: String, data: ByteArray): TaredMediaSummary {
        val body = JSONObject().put("dataBase64", Base64.encodeToString(data, Base64.NO_WRAP))
        return parseMediaSummary(
            request("media/uploads/$uploadId/complete", "POST", body, true).getJSONObject("media"),
        )
    }

    suspend fun mediaData(mediaId: String): ByteArray =
        requestBytes("media/$mediaId", "GET", null, true)

    suspend fun sendVoiceMessage(conversationId: String, mediaId: String): TaredMessage =
        sendAttachmentMessage(conversationId, "voice", mediaId)

    suspend fun sendGifMessage(conversationId: String, mediaId: String): TaredMessage =
        sendAttachmentMessage(conversationId, "gif", mediaId)

    suspend fun addReaction(messageId: String, emoji: String): TaredReaction {
        val body = JSONObject().put("emoji", emoji)
        val json = request("messages/$messageId/reactions", "POST", body, true)
        return parseReaction(json.getJSONObject("reaction"))
    }

    suspend fun removeReaction(messageId: String, reactionId: String) {
        request("messages/$messageId/reactions/$reactionId", "DELETE", JSONObject(), true)
    }

    suspend fun storiesFeed(): List<TaredStory> =
        request("stories/feed", "GET", null, true)
            .getJSONArray("stories")
            .mapObjects(::parseStory)

    suspend fun createStory(mediaId: String, captionAlpha: String?): TaredStory {
        val body = JSONObject()
            .put("mediaId", mediaId)
            .putOptional("captionAlpha", captionAlpha)
        return parseStory(request("stories", "POST", body, true).getJSONObject("story"))
    }

    suspend fun deleteStory(storyId: String) {
        request("stories/$storyId", "DELETE", JSONObject(), true)
    }

    suspend fun updateProfile(displayName: String?, themePreference: String?): TaredUser {
        val body = JSONObject()
            .putOptional("displayName", displayName)
            .putOptional("themePreference", themePreference)
        return parseUser(request("profile", "PATCH", body, true).getJSONObject("user"))
    }

    suspend fun frames(): List<TaredFrameOption> =
        request("frames", "GET", null, true)
            .getJSONArray("frames")
            .mapObjects(::parseFrameOption)

    suspend fun setFrame(frameOptionId: String): Pair<TaredUser, TaredFrameOption> {
        val json = request("profile/frame", "PUT", JSONObject().put("frameOptionId", frameOptionId), true)
        return parseUser(json.getJSONObject("user")) to parseFrameOption(json.getJSONObject("frame"))
    }

    suspend fun createCall(conversationId: String, targetUserId: String?, mediaMode: String): TaredCallResponse {
        val body = JSONObject()
            .put("conversationId", conversationId)
            .putOptional("targetUserId", targetUserId)
            .put("mediaMode", mediaMode)
        return parseCallResponse(request("calls", "POST", body, true))
    }

    suspend fun call(callId: String): TaredCallResponse =
        parseCallResponse(request("calls/$callId", "GET", null, true))

    suspend fun acceptCall(callId: String): TaredCallSummary =
        parseCallSummary(request("calls/$callId/accept", "POST", JSONObject(), true).getJSONObject("call"))

    suspend fun rejectCall(callId: String, reason: String = "declined"): TaredCallSummary =
        parseCallSummary(
            request(
                "calls/$callId/reject",
                "POST",
                JSONObject().put("reason", reason),
                true,
            ).getJSONObject("call"),
        )

    suspend fun endCall(callId: String, reason: String = "ended"): TaredCallSummary =
        parseCallSummary(
            request(
                "calls/$callId/end",
                "POST",
                JSONObject().put("reason", reason),
                true,
            ).getJSONObject("call"),
        )

    private suspend fun sendAttachmentMessage(conversationId: String, kind: String, attachmentId: String): TaredMessage {
        val body = JSONObject()
            .put("clientMessageId", UUID.randomUUID().toString())
            .put("kind", kind)
            .put("body", JSONObject())
            .put("attachmentId", attachmentId)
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

    private suspend fun requestBytes(path: String, method: String, body: JSONObject?, requiresAuth: Boolean): ByteArray =
        withContext(Dispatchers.IO) {
            val url = URL("${baseUrl.trimEnd('/')}/${path.trimStart('/')}")
            val connection = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = method
                setRequestProperty("Accept", "*/*")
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
            val bytes = stream?.use { it.readBytes() } ?: ByteArray(0)
            if (status !in 200..299) {
                throw IllegalStateException(bytes.toString(StandardCharsets.UTF_8).ifBlank { "Request failed with status $status" })
            }
            bytes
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
            parseReaction(reaction)
        } ?: emptyList(),
    )
}

private fun parseReaction(json: JSONObject): TaredReaction =
    TaredReaction(
        id = json.getString("id"),
        emoji = json.getString("emoji"),
        userId = json.getString("userId"),
        createdAt = json.getString("createdAt"),
    )

private fun parseMediaUploadIntent(json: JSONObject): TaredMediaUploadIntent =
    TaredMediaUploadIntent(
        id = json.getString("id"),
        mediaId = json.getString("mediaId"),
        method = json.getString("method"),
        completePath = json.getString("completePath"),
    )

private fun parseMediaSummary(json: JSONObject): TaredMediaSummary {
    val encryption = json.getJSONObject("encryption")
    return TaredMediaSummary(
        id = json.getString("id"),
        ownerUserId = json.getString("ownerUserId"),
        conversationId = json.optNullableString("conversationId"),
        kind = json.getString("kind"),
        fileName = json.getString("fileName"),
        mimeType = json.getString("mimeType"),
        byteSize = json.getInt("byteSize"),
        durationMs = json.optNullableInt("durationMs"),
        width = json.optNullableInt("width"),
        height = json.optNullableInt("height"),
        encryptionMode = encryption.getString("mode"),
        encryptionKeyRef = encryption.optNullableString("keyRef"),
        isComplete = json.getBoolean("isComplete"),
        createdAt = json.getString("createdAt"),
    )
}

private fun parseStory(json: JSONObject): TaredStory =
    TaredStory(
        id = json.getString("id"),
        userId = json.getString("userId"),
        displayName = json.optNullableString("displayName"),
        mediaId = json.getString("mediaId"),
        media = json.optJSONObject("media")?.let(::parseMediaSummary),
        captionAlpha = json.optNullableString("captionAlpha"),
        createdAt = json.getString("createdAt"),
        expiresAt = json.getString("expiresAt"),
        deletedAt = json.optNullableString("deletedAt"),
    )

private fun parseFrameOption(json: JSONObject): TaredFrameOption =
    TaredFrameOption(
        id = json.getString("id"),
        key = json.getString("key"),
        displayName = json.getString("displayName"),
        themeFamily = json.getString("themeFamily"),
        isEnabled = json.getBoolean("isEnabled"),
    )

fun parseCallSummary(json: JSONObject): TaredCallSummary =
    TaredCallSummary(
        id = json.getString("id"),
        conversationId = json.getString("conversationId"),
        callerUserId = json.getString("callerUserId"),
        calleeUserId = json.getString("calleeUserId"),
        state = json.getString("state"),
        mediaMode = json.getString("mediaMode"),
        createdAt = json.getString("createdAt"),
        acceptedAt = json.optNullableString("acceptedAt"),
        rejectedAt = json.optNullableString("rejectedAt"),
        endedAt = json.optNullableString("endedAt"),
        expiresAt = json.getString("expiresAt"),
        endedReason = json.optNullableString("endedReason"),
    )

private fun parseCallResponse(json: JSONObject): TaredCallResponse =
    TaredCallResponse(
        call = parseCallSummary(json.getJSONObject("call")),
        iceServers = json.optJSONArray("iceServers")?.mapObjects(::parseIceServer) ?: emptyList(),
    )

private fun parseIceServer(json: JSONObject): TaredIceServer {
    val urls = when (val rawUrls = json.get("urls")) {
        is JSONArray -> rawUrls.mapStrings()
        is String -> listOf(rawUrls)
        else -> emptyList()
    }
    return TaredIceServer(
        urls = urls,
        username = json.optNullableString("username"),
        credential = json.optNullableString("credential"),
    )
}

fun JSONObject.optNullableString(name: String): String? =
    if (has(name) && !isNull(name)) optString(name) else null

fun JSONObject.optNullableInt(name: String): Int? =
    if (has(name) && !isNull(name)) optInt(name) else null

fun JSONObject.putOptional(name: String, value: String?): JSONObject =
    if (value == null) put(name, JSONObject.NULL) else put(name, value)

fun JSONObject.putOptional(name: String, value: Int?): JSONObject =
    if (value == null) put(name, JSONObject.NULL) else put(name, value)

inline fun <T> JSONArray.mapObjects(transform: (JSONObject) -> T): List<T> =
    List(length()) { index -> transform(getJSONObject(index)) }

fun JSONArray.mapStrings(): List<String> =
    List(length()) { index -> getString(index) }
