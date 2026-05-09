import SwiftUI

struct MainTabView: View {
    @EnvironmentObject private var appState: AppState
    @State private var selectedTab = 0

    var body: some View {
        TabView(selection: $selectedTab) {
            ChatsListView()
                .tabItem { Label("Chats", systemImage: "message.fill") }
                .tag(0)

            ContactsView()
                .tabItem { Label("Contacts", systemImage: "person.2.fill") }
                .tag(1)

            StoriesView()
                .tabItem { Label("Stories", systemImage: "play.circle.fill") }
                .tag(2)

            CallsHistoryView()
                .tabItem { Label("Calls", systemImage: "phone.fill") }
                .tag(3)

            SettingsView()
                .tabItem { Label("Settings", systemImage: "gearshape.fill") }
                .tag(4)
        }
        .tint(Color("Accent"))
        .onReceive(NotificationCenter.default.publisher(for: .quickActionTriggered)) { notification in
            guard let path = notification.object as? String else { return }
            switch path {
            case "/new-chat":   selectedTab = 0
            case "/calls":      selectedTab = 3
            default: break
            }
        }
    }
}

// MARK: - Chats List

struct ChatsListView: View {
    @StateObject private var vm = ChatsViewModel()
    @State private var showNewChat = false
    @State private var showSearch = false

    var body: some View {
        NavigationStack {
            Group {
                if vm.isLoading && vm.chats.isEmpty {
                    ProgressView()
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if vm.filteredChats.isEmpty && !vm.searchQuery.isEmpty {
                    ContentUnavailableView.search(text: vm.searchQuery)
                } else if vm.chats.isEmpty {
                    ContentUnavailableView(
                        "No chats yet",
                        systemImage: "message",
                        description: Text("Start a new conversation")
                    )
                } else {
                    List(vm.filteredChats) { chat in
                        NavigationLink(destination: ChatDetailView(chat: chat)) {
                            ChatRowView(chat: chat)
                        }
                        .listRowSeparator(.hidden)
                        .listRowInsets(EdgeInsets(top: 4, leading: 16, bottom: 4, trailing: 16))
                    }
                    .listStyle(.plain)
                    .refreshable { await vm.loadChats() }
                }
            }
            .navigationTitle("Chats")
            .searchable(text: $vm.searchQuery, prompt: "Search chats")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { showNewChat = true } label: {
                        Image(systemName: "square.and.pencil")
                    }
                }
            }
            .sheet(isPresented: $showNewChat) {
                NewChatView(vm: vm)
            }
        }
        .task { await vm.loadChats() }
    }
}

// MARK: - Chat Row

struct ChatRowView: View {
    let chat: Chat

    var body: some View {
        HStack(spacing: 12) {
            // Avatar
            AsyncAvatarView(name: chat.name, url: chat.members.first?.user?.avatarUrl, size: 52)

            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text(chat.name)
                        .font(.system(.body, weight: .semibold))
                        .lineLimit(1)
                    Spacer()
                    if let date = chat.lastMessageAt {
                        Text(date.chatTimeString)
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                }
                HStack {
                    Text(chat.lastMessage ?? "Start chatting")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                    Spacer()
                    if let count = chat.unreadCount, count > 0 {
                        Text("\(count)")
                            .font(.caption2.bold())
                            .foregroundStyle(.white)
                            .padding(5)
                            .background(Color("Accent"))
                            .clipShape(Circle())
                    }
                }
            }
        }
        .padding(.vertical, 6)
    }
}

// MARK: - Async Avatar View

struct AsyncAvatarView: View {
    let name: String
    let url: String?
    let size: CGFloat

    var body: some View {
        if let url = url, let imageURL = URL(string: url) {
            AsyncImage(url: imageURL) { image in
                image.resizable().scaledToFill()
            } placeholder: {
                avatarPlaceholder
            }
            .frame(width: size, height: size)
            .clipShape(Circle())
        } else {
            avatarPlaceholder
        }
    }

    private var avatarPlaceholder: some View {
        Circle()
            .fill(Color("Accent").opacity(0.8))
            .frame(width: size, height: size)
            .overlay(
                Text(String(name.prefix(1)).uppercased())
                    .font(.system(size: size * 0.4).bold())
                    .foregroundStyle(.white)
            )
    }
}

// MARK: - Date Extension

extension Date {
    var chatTimeString: String {
        let calendar = Calendar.current
        if calendar.isDateInToday(self) {
            return formatted(.dateTime.hour().minute())
        } else if calendar.isDateInYesterday(self) {
            return "Yesterday"
        } else if calendar.dateComponents([.day], from: self, to: Date()).day ?? 0 < 7 {
            return formatted(.dateTime.weekday(.wide))
        } else {
            return formatted(.dateTime.day().month(.abbreviated).year())
        }
    }
}
