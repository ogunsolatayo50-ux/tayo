import Foundation
import Combine

@MainActor
final class TaredAppModel: ObservableObject {
    @Published private(set) var currentUser: TaredUser?
    @Published private(set) var currentDevice: TaredDevice?
    @Published private(set) var conversations: [TaredConversation] = []
    @Published private(set) var messagesByConversation: [String: [TaredMessage]] = [:]
    @Published private(set) var userSearchResults: [TaredUser] = []
    @Published var isLoading = false
    @Published var errorMessage: String?
    @Published var realtimeStatus = "Disconnected"

    private let apiClient: TaredAPIClient
    private let sessionStore: TaredSessionStore
    private let realtimeClient: TaredRealtimeClient

    var isAuthenticated: Bool {
        currentUser != nil && apiClient.accessToken != nil
    }

    init(
        apiClient: TaredAPIClient = TaredAPIClient(),
        sessionStore: TaredSessionStore = TaredSessionStore()
    ) {
        self.apiClient = apiClient
        self.sessionStore = sessionStore
        self.realtimeClient = TaredRealtimeClient(socketURL: apiClient.realtimeURL)
        bindRealtime()
    }

    func restoreSession() async {
        guard let stored = sessionStore.load() else {
            return
        }

        apiClient.accessToken = stored.token
        await loadCurrentUser()
        if let deviceId = stored.deviceId {
            connectRealtime(token: stored.token, deviceId: deviceId)
        }
    }

    func signup(email: String, password: String, displayName: String) async {
        await perform {
            let response = try await apiClient.signup(email: email, password: password, displayName: displayName)
            applyAuth(response)
            await refreshConversations()
        }
    }

    func login(email: String, password: String) async {
        await perform {
            let response = try await apiClient.login(email: email, password: password)
            applyAuth(response)
            await refreshConversations()
        }
    }

    func logout() async {
        await perform {
            try? await apiClient.logout()
            realtimeClient.disconnect()
            apiClient.accessToken = nil
            sessionStore.delete()
            currentUser = nil
            currentDevice = nil
            conversations = []
            messagesByConversation = [:]
            userSearchResults = []
            realtimeStatus = "Disconnected"
        }
    }

    func loadCurrentUser() async {
        await perform {
            let response = try await apiClient.me()
            currentUser = response.user
            currentDevice = response.devices.first
        }
    }

    func refreshConversations() async {
        await perform {
            conversations = try await apiClient.conversations()
        }
    }

    func searchUsers(query: String) async {
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard trimmed.count >= 2 else {
            userSearchResults = []
            return
        }

        await perform {
            userSearchResults = try await apiClient.searchUsers(query: trimmed)
        }
    }

    func createDirectConversation(with user: TaredUser) async {
        await perform {
            let conversation = try await apiClient.createDirectConversation(participantUserId: user.id)
            upsertConversation(conversation)
            userSearchResults = []
        }
    }

    func loadMessages(conversationId: String) async {
        await perform {
            messagesByConversation[conversationId] = try await apiClient.messages(conversationId: conversationId)
            realtimeClient.joinConversation(conversationId)
        }
    }

    func leaveConversation(_ conversationId: String) {
        realtimeClient.leaveConversation(conversationId)
    }

    func sendText(_ text: String, conversationId: String) async {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else {
            return
        }

        await perform {
            let message = try await apiClient.sendTextMessage(conversationId: conversationId, text: trimmed)
            appendMessage(message)
            await refreshConversations()
        }
    }

    func typingStarted(conversationId: String) {
        realtimeClient.typingStarted(conversationId: conversationId)
    }

    func typingStopped(conversationId: String) {
        realtimeClient.typingStopped(conversationId: conversationId)
    }

    private func applyAuth(_ response: TaredAuthResponse) {
        apiClient.accessToken = response.session.token
        currentUser = response.user
        currentDevice = response.device
        sessionStore.save(token: response.session.token, userId: response.user.id, deviceId: response.device.id)
        connectRealtime(token: response.session.token, deviceId: response.device.id)
    }

    private func connectRealtime(token: String, deviceId: String) {
        realtimeStatus = "Connecting"
        realtimeClient.connect(token: token, deviceId: deviceId)
    }

    private func bindRealtime() {
        realtimeClient.onMessageCreated = { [weak self] payload in
            Task { @MainActor in
                guard let self else { return }
                self.appendMessage(payload.message)
                await self.refreshConversations()
            }
        }
        realtimeClient.onTypingUpdated = { [weak self] _ in
            Task { @MainActor in
                self?.realtimeStatus = "Typing updated"
            }
        }
        realtimeClient.onError = { [weak self] message in
            Task { @MainActor in
                self?.realtimeStatus = "Realtime warning"
                self?.errorMessage = message
            }
        }
    }

    private func appendMessage(_ message: TaredMessage) {
        var messages = messagesByConversation[message.conversationId, default: []]
        guard !messages.contains(where: { $0.id == message.id }) else {
            return
        }
        messages.append(message)
        messagesByConversation[message.conversationId] = messages
    }

    private func upsertConversation(_ conversation: TaredConversation) {
        conversations.removeAll { $0.id == conversation.id }
        conversations.insert(conversation, at: 0)
    }

    private func perform(_ operation: () async throws -> Void) async {
        isLoading = true
        errorMessage = nil
        do {
            try await operation()
        } catch {
            errorMessage = error.localizedDescription
        }
        isLoading = false
    }
}
