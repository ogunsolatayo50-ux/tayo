import Foundation
import Combine

@MainActor
final class ChatsViewModel: ObservableObject {
    @Published var chats: [Chat] = []
    @Published var isLoading = false
    @Published var errorMessage: String?
    @Published var searchQuery = ""

    var filteredChats: [Chat] {
        guard !searchQuery.isEmpty else { return chats }
        return chats.filter { $0.name.localizedCaseInsensitiveContains(searchQuery) }
    }

    private let api = APIClient.shared
    private let socket = SocketManager.shared
    private var cancellables = Set<AnyCancellable>()

    init() {
        setupSocket()
    }

    // MARK: - Load

    func loadChats() async {
        isLoading = true; errorMessage = nil
        do {
            chats = try await api.request(Endpoint("/chats"))
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
        isLoading = false
    }

    // MARK: - Create Direct Chat

    func createDirectChat(with user: BabbleUser) async throws -> Chat {
        struct Body: Encodable { let name: String; let isGroup: Bool; let members: [String] }
        return try await api.request(
            Endpoint("/chats", method: .post, body: Body(name: user.fullName, isGroup: false, members: [user.id]))
        )
    }

    // MARK: - Socket

    private func setupSocket() {
        socket.on(SocketEvent.newMessage, type: Message.self) { [weak self] message in
            guard let self else { return }
            if let idx = self.chats.firstIndex(where: { $0.id == message.chatId }) {
                self.chats[idx].lastMessage = message.content
                self.chats[idx].lastMessageAt = message.createdAt
                let updated = self.chats.remove(at: idx)
                self.chats.insert(updated, at: 0)
            }
        }
    }
}

// MARK: - User Search

struct BabbleUser: Codable, Identifiable {
    let id: String
    let fullName: String
    let phoneNumber: String
    let username: String?
    let avatarUrl: String?
    let bio: String?
}
