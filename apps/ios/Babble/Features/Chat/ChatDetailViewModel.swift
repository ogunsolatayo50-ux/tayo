import Foundation
import Combine

@MainActor
final class ChatDetailViewModel: ObservableObject {
    @Published var messages: [Message] = []
    @Published var isLoading = false
    @Published var isLoadingMore = false
    @Published var hasMore = false
    @Published var nextCursor: String?
    @Published var messageText = ""
    @Published var isTyping = false
    @Published var otherUserTyping = false
    @Published var errorMessage: String?

    let chat: Chat
    private let api = APIClient.shared
    private let socket = SocketManager.shared
    private var typingTimer: Timer?
    private let currentUserId = UserDefaults.standard.string(forKey: "babble.userId") ?? ""

    init(chat: Chat) {
        self.chat = chat
    }

    // MARK: - Load Messages

    func loadMessages() async {
        guard !isLoading else { return }
        isLoading = true
        defer { isLoading = false }

        do {
            let result: PaginatedMessages = try await api.request(
                Endpoint("/messages/\(chat.id)", queryParams: ["limit": "30"])
            )
            messages = result.messages
            hasMore = result.hasMore
            nextCursor = result.nextCursor
            setupSocket()
            await markSeen()
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
    }

    func loadMoreMessages() async {
        guard hasMore, let cursor = nextCursor, !isLoadingMore else { return }
        isLoadingMore = true
        defer { isLoadingMore = false }

        do {
            let result: PaginatedMessages = try await api.request(
                Endpoint("/messages/\(chat.id)", queryParams: ["limit": "30", "cursor": cursor])
            )
            messages.insert(contentsOf: result.messages, at: 0)
            hasMore = result.hasMore
            nextCursor = result.nextCursor
        } catch { /* ignore */ }
    }

    // MARK: - Send

    func sendMessage() async {
        let text = messageText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        messageText = ""
        stopTyping()

        struct Body: Encodable { let chatId: String; let content: String; let type: String }
        do {
            let message: Message = try await api.request(
                Endpoint("/messages", method: .post, body: Body(chatId: chat.id, content: text, type: "text"))
            )
            messages.append(message)
        } catch {
            errorMessage = "Failed to send message"
        }
    }

    func sendVoiceMessage(audioURL: URL, duration: Int) async {
        guard let data = try? Data(contentsOf: audioURL) else { return }
        var form = MultipartForm()
        form.addField("chatId", value: chat.id)
        form.addField("type", value: "voice")
        form.addField("voiceDuration", value: "\(duration)")
        form.addFile("file", filename: "voice.m4a", mimeType: "audio/mp4", data: data)
        do {
            let message: Message = try await api.upload(
                Endpoint("/messages/upload", method: .post),
                multipart: form
            )
            messages.append(message)
        } catch {
            errorMessage = "Failed to send voice message"
        }
    }

    func sendMediaMessage(data: Data, mimeType: String, filename: String) async {
        var form = MultipartForm()
        form.addField("chatId", value: chat.id)
        form.addFile("file", filename: filename, mimeType: mimeType, data: data)
        do {
            let message: Message = try await api.upload(
                Endpoint("/messages/upload", method: .post),
                multipart: form
            )
            messages.append(message)
        } catch {
            errorMessage = "Failed to send media"
        }
    }

    // MARK: - Typing

    func handleTextChange() {
        if !isTyping {
            isTyping = true
            socket.emit(SocketEvent.typing, data: TypingPayload(chatId: chat.id, isTyping: true))
        }
        typingTimer?.invalidate()
        typingTimer = Timer.scheduledTimer(withTimeInterval: 2, repeats: false) { [weak self] _ in
            self?.stopTyping()
        }
    }

    private func stopTyping() {
        guard isTyping else { return }
        isTyping = false
        socket.emit(SocketEvent.typing, data: TypingPayload(chatId: chat.id, isTyping: false))
    }

    // MARK: - Receipts

    private func markSeen() async {
        try? await api.requestEmpty(Endpoint("/messages/\(chat.id)/seen", method: .post))
    }

    // MARK: - Socket Setup

    private func setupSocket() {
        socket.emit(SocketEvent.joinChat, data: JoinChatPayload(chatId: chat.id))

        socket.on(SocketEvent.newMessage, type: Message.self) { [weak self] message in
            guard let self, message.chatId == self.chat.id else { return }
            if !self.messages.contains(where: { $0.id == message.id }) {
                self.messages.append(message)
            }
            Task { await self.markSeen() }
        }

        socket.on("userTyping", type: TypingEvent.self) { [weak self] event in
            guard let self, event.chatId == self.chat.id, event.userId != self.currentUserId else { return }
            self.otherUserTyping = event.isTyping
        }

        socket.on(SocketEvent.messageUpdated, type: Message.self) { [weak self] updated in
            guard let self, let idx = self.messages.firstIndex(where: { $0.id == updated.id }) else { return }
            self.messages[idx] = updated
        }
    }

    func onDisappear() {
        socket.emit(SocketEvent.leaveChat, data: JoinChatPayload(chatId: chat.id))
        socket.off(SocketEvent.newMessage)
        socket.off("userTyping")
        socket.off(SocketEvent.messageUpdated)
        typingTimer?.invalidate()
    }
}

// MARK: - Payloads

struct TypingPayload: Encodable { let chatId: String; let isTyping: Bool }
struct JoinChatPayload: Encodable { let chatId: String }
struct TypingEvent: Decodable { let chatId: String; let userId: String; let isTyping: Bool }
