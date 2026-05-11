import SwiftUI

struct DirectChatView: View {
    let conversationId: String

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
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }

                Spacer()

                TaredGlassCard {
                    HStack {
                        Text("Text composer placeholder")
                            .foregroundStyle(TaredTheme.Colors.textSecondary)
                        Spacer()
                        Image(systemName: "paperplane.fill")
                            .foregroundStyle(TaredTheme.Colors.accentPrimary)
                    }
                }
            }
        }
    }
}

#Preview {
    NavigationStack {
        DirectChatView(conversationId: "preview")
    }
}

