import SwiftUI

struct ChatListView: View {
    @EnvironmentObject private var appModel: TaredAppModel
    @State private var searchQuery = ""

    var body: some View {
        TaredScreen {
            ScrollView {
                VStack(spacing: TaredTheme.Spacing.md) {
                    TaredGlassCard {
                        VStack(alignment: .leading, spacing: TaredTheme.Spacing.sm) {
                            Text("Start a direct chat")
                                .font(TaredTheme.Typography.sectionTitle)
                            HStack {
                                TextField("Search testers", text: $searchQuery)
                                    .textInputAutocapitalization(.never)
                                    .taredFieldStyle()
                                Button {
                                    Task {
                                        await appModel.searchUsers(query: searchQuery)
                                    }
                                } label: {
                                    Image(systemName: "magnifyingglass")
                                }
                                .buttonStyle(.borderedProminent)
                                .tint(TaredTheme.Colors.accentPrimary)
                            }

                            ForEach(appModel.userSearchResults) { user in
                                Button {
                                    Task {
                                        await appModel.createDirectConversation(with: user)
                                        await appModel.refreshConversations()
                                    }
                                } label: {
                                    TaredPlaceholderRow(
                                        title: user.displayName,
                                        subtitle: user.email,
                                        systemImage: "person.crop.circle.badge.plus"
                                    )
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }

                    if appModel.isLoading {
                        ProgressView()
                            .tint(TaredTheme.Colors.accentPrimary)
                    }

                    if let errorMessage = appModel.errorMessage {
                        Text(errorMessage)
                            .font(TaredTheme.Typography.caption)
                            .foregroundStyle(TaredTheme.Colors.accentSecondary)
                    }

                    ForEach(appModel.conversations) { conversation in
                        NavigationLink(value: AppRoute.directChat(conversationId: conversation.id)) {
                            TaredGlassCard {
                                TaredPlaceholderRow(
                                    title: conversation.title(for: appModel.currentUser?.id),
                                    subtitle: conversation.lastMessage?.body?.text ?? "No messages yet",
                                    systemImage: "bubble.left.and.bubble.right.fill"
                                )
                            }
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            .navigationDestination(for: AppRoute.self) { route in
                switch route {
                case .directChat(let conversationId):
                    DirectChatView(conversationId: conversationId)
                }
            }
            .task {
                await appModel.refreshConversations()
            }
        }
    }
}

#Preview {
    NavigationStack {
        ChatListView()
            .environmentObject(TaredAppModel())
    }
}
