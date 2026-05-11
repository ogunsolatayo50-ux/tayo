import Foundation

struct TaredAPIConfig {
    var baseURL: URL

    static let local = TaredAPIConfig(baseURL: URL(string: "http://127.0.0.1:4000/v2")!)

    var socketURL: URL {
        var components = URLComponents(url: baseURL, resolvingAgainstBaseURL: false)!
        components.scheme = components.scheme == "https" ? "wss" : "ws"
        components.path = "/socket.io/"
        components.queryItems = [
            URLQueryItem(name: "EIO", value: "4"),
            URLQueryItem(name: "transport", value: "websocket")
        ]
        return components.url!
    }
}

enum TaredAPIError: LocalizedError {
    case missingToken
    case badStatus(Int, String)
    case invalidResponse

    var errorDescription: String? {
        switch self {
        case .missingToken:
            "Missing session token"
        case .badStatus(let status, let body):
            body.isEmpty ? "Request failed with status \(status)" : body
        case .invalidResponse:
            "The server response could not be read."
        }
    }
}

final class TaredAPIClient {
    var accessToken: String?

    private let config: TaredAPIConfig
    private let session: URLSession
    private let encoder = JSONEncoder()
    private let decoder = JSONDecoder()

    init(config: TaredAPIConfig = .local, session: URLSession = .shared) {
        self.config = config
        self.session = session
    }

    func signup(email: String, password: String, displayName: String) async throws -> TaredAuthResponse {
        try await request(
            "auth/signup",
            method: "POST",
            body: AuthRequest(
                email: email,
                password: password,
                displayName: displayName,
                device: currentDeviceInput()
            ),
            requiresAuth: false
        )
    }

    func login(email: String, password: String) async throws -> TaredAuthResponse {
        try await request(
            "auth/login",
            method: "POST",
            body: LoginRequest(
                email: email,
                password: password,
                device: currentDeviceInput()
            ),
            requiresAuth: false
        )
    }

    func logout() async throws {
        let _: EmptyResponse = try await request("auth/logout", method: "POST", body: EmptyBody(), requiresAuth: true)
    }

    func me() async throws -> TaredMeResponse {
        try await request("me", requiresAuth: true)
    }

    func searchUsers(query: String) async throws -> [TaredUser] {
        let response: TaredUserSearchResponse = try await request(
            "users/search",
            queryItems: [URLQueryItem(name: "query", value: query)],
            requiresAuth: true
        )
        return response.users
    }

    func conversations() async throws -> [TaredConversation] {
        let response: TaredConversationListResponse = try await request("conversations", requiresAuth: true)
        return response.conversations
    }

    func createDirectConversation(participantUserId: String) async throws -> TaredConversation {
        let response: TaredConversationResponse = try await request(
            "conversations/direct",
            method: "POST",
            body: DirectConversationRequest(participantUserId: participantUserId),
            requiresAuth: true
        )
        return response.conversation
    }

    func messages(conversationId: String, limit: Int = 50) async throws -> [TaredMessage] {
        let response: TaredMessageListResponse = try await request(
            "conversations/\(conversationId)/messages",
            queryItems: [URLQueryItem(name: "limit", value: String(limit))],
            requiresAuth: true
        )
        return response.messages
    }

    func sendTextMessage(conversationId: String, text: String) async throws -> TaredMessage {
        let response: TaredMessageResponse = try await request(
            "conversations/\(conversationId)/messages",
            method: "POST",
            body: SendTextMessageRequest(
                clientMessageId: UUID().uuidString,
                kind: .text,
                body: TaredMessageBody(text: text),
                encryption: TaredEncryptionDescriptor(mode: .alphaPlaintext, version: 0)
            ),
            requiresAuth: true
        )
        return response.message
    }

    func createMediaUpload(
        kind: TaredMediaKind,
        fileName: String,
        mimeType: String,
        byteSize: Int,
        conversationId: String? = nil,
        durationMs: Int? = nil,
        width: Int? = nil,
        height: Int? = nil
    ) async throws -> TaredMediaUploadResponse {
        try await request(
            "media/uploads",
            method: "POST",
            body: CreateMediaUploadRequest(
                kind: kind,
                fileName: fileName,
                mimeType: mimeType,
                byteSize: byteSize,
                conversationId: conversationId,
                durationMs: durationMs,
                width: width,
                height: height
            ),
            requiresAuth: true
        )
    }

    func completeMediaUpload(uploadId: String, data: Data) async throws -> TaredMediaSummary {
        let response: TaredMediaCompleteResponse = try await request(
            "media/uploads/\(uploadId)/complete",
            method: "POST",
            body: CompleteMediaUploadRequest(dataBase64: data.base64EncodedString()),
            requiresAuth: true
        )
        return response.media
    }

    func mediaData(mediaId: String) async throws -> Data {
        var request = try makeRequest("media/\(mediaId)", method: "GET", requiresAuth: true)
        request.setValue("*/*", forHTTPHeaderField: "Accept")
        let (data, response) = try await session.data(for: request)
        guard let httpResponse = response as? HTTPURLResponse else {
            throw TaredAPIError.invalidResponse
        }
        guard (200..<300).contains(httpResponse.statusCode) else {
            throw TaredAPIError.badStatus(httpResponse.statusCode, String(data: data, encoding: .utf8) ?? "")
        }
        return data
    }

    func sendVoiceMessage(conversationId: String, mediaId: String) async throws -> TaredMessage {
        try await sendAttachmentMessage(conversationId: conversationId, kind: .voice, attachmentId: mediaId)
    }

    func sendGifMessage(conversationId: String, mediaId: String) async throws -> TaredMessage {
        try await sendAttachmentMessage(conversationId: conversationId, kind: .gif, attachmentId: mediaId)
    }

    func addReaction(messageId: String, emoji: String) async throws -> TaredReaction {
        let response: TaredReactionResponse = try await request(
            "messages/\(messageId)/reactions",
            method: "POST",
            body: AddReactionRequest(emoji: emoji),
            requiresAuth: true
        )
        return response.reaction
    }

    func removeReaction(messageId: String, reactionId: String) async throws {
        let _: EmptyResponse = try await request(
            "messages/\(messageId)/reactions/\(reactionId)",
            method: "DELETE",
            body: EmptyBody(),
            requiresAuth: true
        )
    }

    func storiesFeed() async throws -> [TaredStory] {
        let response: TaredStoriesFeedResponse = try await request("stories/feed", requiresAuth: true)
        return response.stories
    }

    func createStory(mediaId: String, captionAlpha: String?) async throws -> TaredStory {
        let response: TaredStoryResponse = try await request(
            "stories",
            method: "POST",
            body: CreateStoryRequest(mediaId: mediaId, captionAlpha: captionAlpha),
            requiresAuth: true
        )
        return response.story
    }

    func deleteStory(storyId: String) async throws {
        let _: EmptyResponse = try await request(
            "stories/\(storyId)",
            method: "DELETE",
            body: EmptyBody(),
            requiresAuth: true
        )
    }

    func updateProfile(displayName: String?, avatarMediaId: String? = nil, themePreference: String?) async throws -> TaredUser {
        let response: TaredProfileUpdateResponse = try await request(
            "profile",
            method: "PATCH",
            body: UpdateProfileRequest(
                displayName: displayName,
                avatarMediaId: avatarMediaId,
                themePreference: themePreference
            ),
            requiresAuth: true
        )
        return response.user
    }

    func frames() async throws -> [TaredFrameOption] {
        let response: TaredFramesResponse = try await request("frames", requiresAuth: true)
        return response.frames
    }

    func setFrame(frameOptionId: String) async throws -> TaredFrameSetResponse {
        try await request(
            "profile/frame",
            method: "PUT",
            body: SetFrameRequest(frameOptionId: frameOptionId),
            requiresAuth: true
        )
    }

    func createCall(conversationId: String, targetUserId: String?, mediaMode: TaredCallMediaMode) async throws -> TaredCallResponse {
        try await request(
            "calls",
            method: "POST",
            body: CreateCallRequest(
                conversationId: conversationId,
                targetUserId: targetUserId,
                mediaMode: mediaMode
            ),
            requiresAuth: true
        )
    }

    func call(callId: String) async throws -> TaredCallResponse {
        try await request("calls/\(callId)", requiresAuth: true)
    }

    func acceptCall(callId: String) async throws -> TaredCallSummary {
        let response: TaredCallMutationResponse = try await request(
            "calls/\(callId)/accept",
            method: "POST",
            body: EmptyBody(),
            requiresAuth: true
        )
        return response.call
    }

    func rejectCall(callId: String, reason: String = "declined") async throws -> TaredCallSummary {
        let response: TaredCallMutationResponse = try await request(
            "calls/\(callId)/reject",
            method: "POST",
            body: CallReasonRequest(reason: reason),
            requiresAuth: true
        )
        return response.call
    }

    func endCall(callId: String, reason: String = "ended") async throws -> TaredCallSummary {
        let response: TaredCallMutationResponse = try await request(
            "calls/\(callId)/end",
            method: "POST",
            body: CallReasonRequest(reason: reason),
            requiresAuth: true
        )
        return response.call
    }

    var realtimeURL: URL {
        config.socketURL
    }

    private func request<Response: Decodable>(
        _ path: String,
        method: String = "GET",
        queryItems: [URLQueryItem] = [],
        requiresAuth: Bool
    ) async throws -> Response {
        try await request(path, method: method, queryItems: queryItems, bodyData: nil, requiresAuth: requiresAuth)
    }

    private func request<RequestBody: Encodable, Response: Decodable>(
        _ path: String,
        method: String,
        body: RequestBody,
        requiresAuth: Bool
    ) async throws -> Response {
        let data = try encoder.encode(body)
        return try await request(path, method: method, queryItems: [], bodyData: data, requiresAuth: requiresAuth)
    }

    private func request<Response: Decodable>(
        _ path: String,
        method: String,
        queryItems: [URLQueryItem],
        bodyData: Data?,
        requiresAuth: Bool
    ) async throws -> Response {
        var request = try makeRequest(path, method: method, queryItems: queryItems, requiresAuth: requiresAuth)
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let bodyData {
            request.httpBody = bodyData
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }

        let (data, response) = try await session.data(for: request)
        guard let httpResponse = response as? HTTPURLResponse else {
            throw TaredAPIError.invalidResponse
        }

        guard (200..<300).contains(httpResponse.statusCode) else {
            throw TaredAPIError.badStatus(httpResponse.statusCode, String(data: data, encoding: .utf8) ?? "")
        }

        return try decoder.decode(Response.self, from: data)
    }

    private func makeRequest(
        _ path: String,
        method: String,
        queryItems: [URLQueryItem] = [],
        requiresAuth: Bool
    ) throws -> URLRequest {
        let endpoint = config.baseURL.absoluteString.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            + "/"
            + path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        var components = URLComponents(string: endpoint)!
        if !queryItems.isEmpty {
            components.queryItems = queryItems
        }

        guard let url = components.url else {
            throw TaredAPIError.invalidResponse
        }

        var request = URLRequest(url: url)
        request.httpMethod = method

        if requiresAuth {
            guard let accessToken else {
                throw TaredAPIError.missingToken
            }
            request.setValue("Bearer \(accessToken)", forHTTPHeaderField: "Authorization")
        }

        return request
    }

    private func currentDeviceInput() -> DeviceInput {
        DeviceInput(platform: .ios, deviceName: "Tared iPhone", pushToken: nil)
    }

    private func sendAttachmentMessage(
        conversationId: String,
        kind: TaredMessageKind,
        attachmentId: String
    ) async throws -> TaredMessage {
        let response: TaredMessageResponse = try await request(
            "conversations/\(conversationId)/messages",
            method: "POST",
            body: SendAttachmentMessageRequest(
                clientMessageId: UUID().uuidString,
                kind: kind,
                body: EmptyMessageBody(),
                attachmentId: attachmentId,
                encryption: TaredEncryptionDescriptor(mode: .alphaPlaintext, version: 0)
            ),
            requiresAuth: true
        )
        return response.message
    }
}

private struct AuthRequest: Encodable {
    let email: String
    let password: String
    let displayName: String
    let device: DeviceInput
}

private struct LoginRequest: Encodable {
    let email: String
    let password: String
    let device: DeviceInput
}

private struct DeviceInput: Encodable {
    let platform: TaredDevicePlatform
    let deviceName: String
    let pushToken: String?
}

private struct DirectConversationRequest: Encodable {
    let participantUserId: String
}

private struct SendTextMessageRequest: Encodable {
    let clientMessageId: String
    let kind: TaredMessageKind
    let body: TaredMessageBody
    let encryption: TaredEncryptionDescriptor
}

private struct SendAttachmentMessageRequest: Encodable {
    let clientMessageId: String
    let kind: TaredMessageKind
    let body: EmptyMessageBody
    let attachmentId: String
    let encryption: TaredEncryptionDescriptor
}

private struct EmptyMessageBody: Encodable {}

private struct CreateMediaUploadRequest: Encodable {
    let kind: TaredMediaKind
    let fileName: String
    let mimeType: String
    let byteSize: Int
    let conversationId: String?
    let durationMs: Int?
    let width: Int?
    let height: Int?
}

private struct CompleteMediaUploadRequest: Encodable {
    let dataBase64: String
}

private struct AddReactionRequest: Encodable {
    let emoji: String
}

private struct CreateStoryRequest: Encodable {
    let mediaId: String
    let captionAlpha: String?
}

private struct UpdateProfileRequest: Encodable {
    let displayName: String?
    let avatarMediaId: String?
    let themePreference: String?
}

private struct SetFrameRequest: Encodable {
    let frameOptionId: String
}

private struct CreateCallRequest: Encodable {
    let conversationId: String
    let targetUserId: String?
    let mediaMode: TaredCallMediaMode
}

private struct CallReasonRequest: Encodable {
    let reason: String
}

private struct EmptyBody: Encodable {}
private struct EmptyResponse: Decodable {}
