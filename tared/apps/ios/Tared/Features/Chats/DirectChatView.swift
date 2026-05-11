import SwiftUI

struct DirectChatView: View {
    let conversationId: String
    @EnvironmentObject private var appModel: TaredAppModel
    @State private var draft = ""

    var body: some View {
        TaredScreen {
            VStack(spacing: TaredTheme.Spacing.md) {
                TaredGlassCard {
                    VStack(alignment: .leading, spacing: TaredTheme.Spacing.sm) {
                        Text("Direct chat")
                            .font(TaredTheme.Typography.sectionTitle)
                        Text("Conversation: \(conversationId)")
                            .font(TaredTheme.Typography.caption)
                            .foregroundStyle(TaredTheme.Colors.textSecondary)
                        Text(appModel.realtimeStatus)
                            .font(TaredTheme.Typography.caption)
                            .foregroundStyle(TaredTheme.Colors.accentPrimary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }

                ScrollView {
                    VStack(spacing: TaredTheme.Spacing.sm) {
                        ForEach(appModel.messagesByConversation[conversationId, default: []]) { message in
                            MessageBubble(
                                message: message,
                                isMine: message.senderUserId == appModel.currentUser?.id
                            )
                        }
                    }
                    .frame(maxWidth: .infinity)
                }

                TaredGlassCard {
                    HStack(spacing: TaredTheme.Spacing.sm) {
                        TextField("Message", text: $draft)
                            .taredFieldStyle()
                            .onChange(of: draft) { _, newValue in
                                if newValue.isEmpty {
                                    appModel.typingStopped(conversationId: conversationId)
                                } else {
                                    appModel.typingStarted(conversationId: conversationId)
                                }
                            }
                        Button {
                            let text = draft
                            draft = ""
                            Task {
                                await appModel.sendText(text, conversationId: conversationId)
                            }
                        } label: {
                            Image(systemName: "paperplane.fill")
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(TaredTheme.Colors.accentPrimary)
                    }
                }
            }
        }
        .task(id: conversationId) {
            await appModel.loadMessages(conversationId: conversationId)
        }
        .onDisappear {
            appModel.leaveConversation(conversationId)
        }
    }
}

private struct MessageBubble: View {
    let message: TaredMessage
    let isMine: Bool

    var body: some View {
        HStack {
            if isMine {
                Spacer(minLength: 44)
            }
            Text(message.body?.text ?? "")
                .font(TaredTheme.Typography.body)
                .padding(TaredTheme.Spacing.md)
                .background(isMine ? TaredTheme.Colors.accentPrimary : TaredTheme.Colors.surfaceRaised)
                .foregroundStyle(isMine ? TaredTheme.Colors.backgroundPrimary : TaredTheme.Colors.textPrimary)
                .clipShape(RoundedRectangle(cornerRadius: TaredTheme.Radius.bubble, style: .continuous))
            if !isMine {
                Spacer(minLength: 44)
            }
        }
    }
}

#Preview {
    NavigationStack {
        DirectChatView(conversationId: "preview")
            .environmentObject(TaredAppModel())
    }
}
