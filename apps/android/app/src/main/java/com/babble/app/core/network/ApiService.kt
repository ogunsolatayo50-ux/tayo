package com.babble.app.core.network

import com.babble.app.core.model.*
import okhttp3.MultipartBody
import okhttp3.RequestBody
import retrofit2.http.*

interface ApiService {

    // ─── Auth ────────────────────────────────────────────────────────────────

    @POST("auth/signup")
    suspend fun signup(@Body body: SignupRequest): AuthResponse

    @POST("auth/login")
    suspend fun login(@Body body: LoginRequest): AuthResponse

    @POST("auth/otp/send")
    suspend fun sendOtp(@Body body: OtpSendRequest): OtpResponse

    @POST("auth/otp/verify")
    suspend fun verifyOtp(@Body body: OtpVerifyRequest): AuthResponse

    @POST("auth/refresh")
    suspend fun refreshTokens(@Body body: RefreshRequest): TokenResponse

    @DELETE("auth/logout")
    suspend fun logout()

    // ─── Users ───────────────────────────────────────────────────────────────

    @GET("users")
    suspend fun searchUsers(@Query("q") query: String): List<BabbleUser>

    @GET("users/me")
    suspend fun getMyProfile(): User

    @PATCH("users/me")
    suspend fun updateProfile(@Body body: UpdateProfileRequest): User

    @Multipart
    @POST("users/avatar")
    suspend fun uploadAvatar(@Part file: MultipartBody.Part): User

    @GET("users/me/settings")
    suspend fun getSettings(): UserSettings

    @PATCH("users/me/settings")
    suspend fun updateSettings(@Body body: UpdateSettingsRequest): UserSettings

    // ─── Chats ───────────────────────────────────────────────────────────────

    @GET("chats")
    suspend fun getChats(): List<Chat>

    @POST("chats")
    suspend fun createChat(@Body body: CreateChatRequest): Chat

    @GET("chats/{chatId}")
    suspend fun getChat(@Path("chatId") chatId: String): Chat

    // ─── Messages ────────────────────────────────────────────────────────────

    @GET("messages/{chatId}")
    suspend fun getMessages(
        @Path("chatId") chatId: String,
        @Query("limit") limit: Int = 30,
        @Query("cursor") cursor: String? = null
    ): PaginatedMessages

    @POST("messages")
    suspend fun sendMessage(@Body body: SendMessageRequest): Message

    @Multipart
    @POST("messages/upload")
    suspend fun uploadMedia(
        @Part("chatId") chatId: RequestBody,
        @Part("type") type: RequestBody,
        @Part file: MultipartBody.Part
    ): Message

    @POST("messages/{chatId}/seen")
    suspend fun markSeen(@Path("chatId") chatId: String)

    @POST("messages/{messageId}/reactions")
    suspend fun addReaction(@Path("messageId") id: String, @Body body: ReactionRequest): Message

    @DELETE("messages/{messageId}")
    suspend fun deleteMessage(@Path("messageId") id: String)

    // ─── Stories ─────────────────────────────────────────────────────────────

    @GET("stories")
    suspend fun getStories(): List<Story>

    @Multipart
    @POST("stories")
    suspend fun createStory(
        @Part file: MultipartBody.Part,
        @Part("caption") caption: RequestBody? = null
    ): Story

    @POST("stories/{storyId}/view")
    suspend fun viewStory(@Path("storyId") storyId: String)

    @DELETE("stories/{storyId}")
    suspend fun deleteStory(@Path("storyId") storyId: String)

    // ─── Contacts ────────────────────────────────────────────────────────────

    @GET("contacts")
    suspend fun getContacts(): List<Contact>

    @POST("contacts/sync")
    suspend fun syncContacts(@Body body: SyncContactsRequest): SyncContactsResponse

    @POST("contacts/{id}/invite")
    suspend fun inviteContact(@Path("id") id: String)

    // ─── Calls ───────────────────────────────────────────────────────────────

    @POST("calls/sessions")
    suspend fun createCallSession(@Body body: CreateCallRequest): CallSession

    @POST("calls/sessions/{callId}/accept")
    suspend fun acceptCall(@Path("callId") callId: String): CallSession

    @POST("calls/sessions/{callId}/reject")
    suspend fun rejectCall(@Path("callId") callId: String): CallSession

    @POST("calls/sessions/{callId}/end")
    suspend fun endCall(@Path("callId") callId: String): CallSession
}
