import Foundation
import Combine

@MainActor
final class TaredAppModel: ObservableObject {
    @Published private(set) var currentUser: TaredUser?
    @Published private(set) var currentDevice: TaredDevice?
    @Published private(set) var conversations: [TaredConversation] = []
    @Published private(set) var messagesByConversation: [String: [TaredMessage]] = [:]
    @Published private(set) var userSearchResults: [TaredUser] = []
    @Published private(set) var mediaDataById: [String: Data] = [:]
    @Published private(set) var stories: [TaredStory] = []
    @Published private(set) var frames: [TaredFrameOption] = []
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
            mediaDataById = [:]
            stories = []
            frames = []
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
            let messages = try await apiClient.messages(conversationId: conversationId)
            messagesByConversation[conversationId] = messages
            realtimeClient.joinConversation(conversationId)
            await prefetchAttachmentMedia(from: messages)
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

    func sendVoicePlaceholder(durationMs: Int, conversationId: String) async {
        let bytes = TaredAlphaMediaSamples.voicePlaceholderData
        await perform {
            let upload = try await apiClient.createMediaUpload(
                kind: .voice,
                fileName: "tared-voice-\(UUID().uuidString).m4a",
                mimeType: "audio/mp4",
                byteSize: bytes.count,
                conversationId: conversationId,
                durationMs: max(durationMs, 1_000)
            )
            let media = try await apiClient.completeMediaUpload(uploadId: upload.upload.id, data: bytes)
            mediaDataById[media.id] = bytes
            let message = try await apiClient.sendVoiceMessage(conversationId: conversationId, mediaId: media.id)
            appendMessage(message)
            await refreshConversations()
        }
    }

    func sendSampleGif(conversationId: String) async {
        let bytes = TaredAlphaMediaSamples.gifData
        await perform {
            let upload = try await apiClient.createMediaUpload(
                kind: .gif,
                fileName: "tared-alpha-reaction.gif",
                mimeType: "image/gif",
                byteSize: bytes.count,
                conversationId: conversationId,
                width: 1,
                height: 1
            )
            let media = try await apiClient.completeMediaUpload(uploadId: upload.upload.id, data: bytes)
            mediaDataById[media.id] = bytes
            let message = try await apiClient.sendGifMessage(conversationId: conversationId, mediaId: media.id)
            appendMessage(message)
            await refreshConversations()
        }
    }

    func addReaction(messageId: String, emoji: String) async {
        await perform {
            let reaction = try await apiClient.addReaction(messageId: messageId, emoji: emoji)
            upsertReaction(reaction, messageId: messageId)
        }
    }

    func removeReaction(messageId: String, reactionId: String) async {
        await perform {
            try await apiClient.removeReaction(messageId: messageId, reactionId: reactionId)
            removeReactionLocally(messageId: messageId, reactionId: reactionId)
        }
    }

    func loadMedia(mediaId: String) async {
        guard mediaDataById[mediaId] == nil else {
            return
        }

        do {
            mediaDataById[mediaId] = try await apiClient.mediaData(mediaId: mediaId)
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func refreshStories() async {
        await perform {
            stories = try await apiClient.storiesFeed()
            await prefetchStoryMedia(from: stories)
        }
    }

    func createSampleStory(caption: String?) async {
        let bytes = TaredAlphaMediaSamples.storyImageData
        await perform {
            let upload = try await apiClient.createMediaUpload(
                kind: .storyImage,
                fileName: "tared-story-\(UUID().uuidString).png",
                mimeType: "image/png",
                byteSize: bytes.count,
                width: 1,
                height: 1
            )
            let media = try await apiClient.completeMediaUpload(uploadId: upload.upload.id, data: bytes)
            mediaDataById[media.id] = bytes
            let story = try await apiClient.createStory(mediaId: media.id, captionAlpha: caption)
            stories.removeAll { $0.id == story.id }
            stories.insert(story, at: 0)
        }
    }

    func deleteStory(_ story: TaredStory) async {
        await perform {
            try await apiClient.deleteStory(storyId: story.id)
            stories.removeAll { $0.id == story.id }
        }
    }

    func updateProfile(displayName: String, themePreference: String?) async {
        let trimmedName = displayName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedName.isEmpty else {
            return
        }

        await perform {
            currentUser = try await apiClient.updateProfile(
                displayName: trimmedName,
                themePreference: themePreference
            )
        }
    }

    func loadFrames() async {
        await perform {
            frames = try await apiClient.frames()
        }
    }

    func setFrame(_ frame: TaredFrameOption) async {
        await perform {
            let response = try await apiClient.setFrame(frameOptionId: frame.id)
            currentUser = response.user
            frames = frames.map { $0.id == response.frame.id ? response.frame : $0 }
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
        if let mediaId = message.attachment?.id {
            Task {
                await loadMedia(mediaId: mediaId)
            }
        }
    }

    private func upsertConversation(_ conversation: TaredConversation) {
        conversations.removeAll { $0.id == conversation.id }
        conversations.insert(conversation, at: 0)
    }

    private func upsertReaction(_ reaction: TaredReaction, messageId: String) {
        for conversationId in Array(messagesByConversation.keys) {
            guard var messages = messagesByConversation[conversationId],
                  let index = messages.firstIndex(where: { $0.id == messageId }) else {
                continue
            }
            var message = messages[index]
            var reactions = message.reactions
            reactions.removeAll { $0.id == reaction.id || ($0.userId == reaction.userId && $0.emoji == reaction.emoji) }
            reactions.append(reaction)
            message = TaredMessage(
                id: message.id,
                conversationId: message.conversationId,
                senderUserId: message.senderUserId,
                senderDeviceId: message.senderDeviceId,
                clientMessageId: message.clientMessageId,
                kind: message.kind,
                body: message.body,
                attachment: message.attachment,
                encryption: message.encryption,
                createdAt: message.createdAt,
                reactions: reactions
            )
            messages[index] = message
            messagesByConversation[conversationId] = messages
        }
    }

    private func removeReactionLocally(messageId: String, reactionId: String) {
        for conversationId in Array(messagesByConversation.keys) {
            guard var messages = messagesByConversation[conversationId],
                  let index = messages.firstIndex(where: { $0.id == messageId }) else {
                continue
            }
            let message = messages[index]
            let updated = TaredMessage(
                id: message.id,
                conversationId: message.conversationId,
                senderUserId: message.senderUserId,
                senderDeviceId: message.senderDeviceId,
                clientMessageId: message.clientMessageId,
                kind: message.kind,
                body: message.body,
                attachment: message.attachment,
                encryption: message.encryption,
                createdAt: message.createdAt,
                reactions: message.reactions.filter { $0.id != reactionId }
            )
            messages[index] = updated
            messagesByConversation[conversationId] = messages
        }
    }

    private func prefetchAttachmentMedia(from messages: [TaredMessage]) async {
        for mediaId in messages.compactMap({ $0.attachment?.id }) {
            await loadMedia(mediaId: mediaId)
        }
    }

    private func prefetchStoryMedia(from stories: [TaredStory]) async {
        for mediaId in stories.map(\.mediaId) {
            await loadMedia(mediaId: mediaId)
        }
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

private enum TaredAlphaMediaSamples {
    static let voicePlaceholderData = Data("TARED_ALPHA_VOICE_PLACEHOLDER".utf8)
    static let gifData = Data(base64Encoded: "R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==")!
    static let storyImageData = Data(base64Encoded: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=")!
}
