import SwiftUI

struct ChatListView: View {
    private let previewChats = [
        ("Ari", "Direct chat placeholder", "bubble.left.fill"),
        ("Sam", "Realtime text arrives on Day 2", "bolt.horizontal.circle.fill"),
        ("Mira", "Voice, GIFs, and reactions arrive later", "waveform.circle.fill")
    ]

    var body: some View {
        TaredScreen {
            ScrollView {
                VStack(spacing: TaredTheme.Spacing.md) {
                    ForEach(previewChats, id: \.0) { chat in
                        NavigationLink(value: AppRoute.directChat(conversationId: chat.0.lowercased())) {
                            TaredGlassCard {
                                TaredPlaceholderRow(title: chat.0, subtitle: chat.1, systemImage: chat.2)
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
        }
    }
}

#Preview {
    NavigationStack {
        ChatListView()
    }
}

