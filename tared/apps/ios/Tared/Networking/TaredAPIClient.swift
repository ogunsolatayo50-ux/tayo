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
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let bodyData {
            request.httpBody = bodyData
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }

        if requiresAuth {
            guard let accessToken else {
                throw TaredAPIError.missingToken
            }
            request.setValue("Bearer \(accessToken)", forHTTPHeaderField: "Authorization")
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

    private func currentDeviceInput() -> DeviceInput {
        DeviceInput(platform: .ios, deviceName: "Tared iPhone", pushToken: nil)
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

private struct EmptyBody: Encodable {}
private struct EmptyResponse: Decodable {}
