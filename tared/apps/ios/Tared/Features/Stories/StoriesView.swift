import SwiftUI

struct StoriesView: View {
    private let previewStories = ["Ari", "Sam", "Mira", "Tared"]

    var body: some View {
        TaredScreen {
            VStack(alignment: .leading, spacing: TaredTheme.Spacing.lg) {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: TaredTheme.Spacing.md) {
                        ForEach(previewStories, id: \.self) { story in
                            VStack(spacing: TaredTheme.Spacing.sm) {
                                Circle()
                                    .stroke(TaredTheme.Colors.accentPrimary, lineWidth: 3)
                                    .frame(width: 68, height: 68)
                                    .overlay {
                                        Text(String(story.prefix(1)))
                                            .font(.title2.weight(.bold))
                                    }
                                Text(story)
                                    .font(TaredTheme.Typography.caption)
                            }
                        }
                    }
                    .padding(.vertical, TaredTheme.Spacing.sm)
                }

                TaredGlassCard {
                    VStack(alignment: .leading, spacing: TaredTheme.Spacing.sm) {
                        Text("Stories viewer")
                            .font(TaredTheme.Typography.sectionTitle)
                        Text("Image upload, viewing, deletion, and 24h expiry arrive with the approved stories task.")
                            .font(TaredTheme.Typography.body)
                            .foregroundStyle(TaredTheme.Colors.textSecondary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }

                Spacer()
            }
        }
    }
}

#Preview {
    StoriesView()
}

