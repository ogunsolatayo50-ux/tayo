import SwiftUI
import UIKit

struct StoriesView: View {
    @EnvironmentObject private var appModel: TaredAppModel
    @State private var caption = ""

    var body: some View {
        TaredScreen {
            VStack(alignment: .leading, spacing: TaredTheme.Spacing.lg) {
                storyStrip
                createStoryCard
                storyFeed
                Spacer(minLength: 0)
            }
        }
        .task {
            await appModel.refreshStories()
        }
    }

    private var storyStrip: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: TaredTheme.Spacing.md) {
                createStoryButton

                ForEach(appModel.stories) { story in
                    VStack(spacing: TaredTheme.Spacing.sm) {
                        StoryAvatar(story: story, data: appModel.mediaDataById[story.mediaId])
                        Text(story.displayName ?? "Tared")
                            .font(TaredTheme.Typography.caption)
                            .lineLimit(1)
                    }
                    .frame(width: 76)
                    .task(id: story.mediaId) {
                        await appModel.loadMedia(mediaId: story.mediaId)
                    }
                }
            }
            .padding(.vertical, TaredTheme.Spacing.sm)
        }
    }

    private var createStoryButton: some View {
        Button {
            Task {
                await createStory()
            }
        } label: {
            VStack(spacing: TaredTheme.Spacing.sm) {
                Circle()
                    .fill(TaredTheme.Colors.surfaceRaised)
                    .frame(width: 68, height: 68)
                    .overlay {
                        Image(systemName: "plus")
                            .font(.title3.weight(.bold))
                            .foregroundStyle(TaredTheme.Colors.accentPrimary)
                    }
                    .overlay {
                        Circle()
                            .stroke(TaredTheme.Colors.accentPrimary, lineWidth: 2)
                    }
                Text("Create")
                    .font(TaredTheme.Typography.caption)
            }
        }
        .buttonStyle(.plain)
        .frame(width: 76)
    }

    private var createStoryCard: some View {
        TaredGlassCard {
            VStack(alignment: .leading, spacing: TaredTheme.Spacing.md) {
                Text("Stories")
                    .font(TaredTheme.Typography.sectionTitle)
                TextField("Caption", text: $caption)
                    .taredFieldStyle()
                TaredPrimaryButton(title: "Post alpha story", systemImage: "sparkles") {
                    Task {
                        await createStory()
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var storyFeed: some View {
        ScrollView {
            LazyVStack(spacing: TaredTheme.Spacing.md) {
                ForEach(appModel.stories) { story in
                    TaredGlassCard {
                        VStack(alignment: .leading, spacing: TaredTheme.Spacing.sm) {
                            HStack {
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(story.displayName ?? "Tared")
                                        .font(.headline)
                                    Text("Expires \(story.expiresAt)")
                                        .font(.caption2)
                                        .foregroundStyle(TaredTheme.Colors.textSecondary)
                                }
                                Spacer()
                                if story.userId == appModel.currentUser?.id {
                                    Button(role: .destructive) {
                                        Task {
                                            await appModel.deleteStory(story)
                                        }
                                    } label: {
                                        Image(systemName: "trash")
                                    }
                                    .buttonStyle(.borderless)
                                }
                            }

                            StoryImage(data: appModel.mediaDataById[story.mediaId])
                                .task(id: story.mediaId) {
                                    await appModel.loadMedia(mediaId: story.mediaId)
                                }

                            if let caption = story.captionAlpha, !caption.isEmpty {
                                Text(caption)
                                    .font(TaredTheme.Typography.body)
                            }
                        }
                    }
                }

                if appModel.stories.isEmpty {
                    TaredGlassCard {
                        Text("No active stories yet.")
                            .font(TaredTheme.Typography.body)
                            .foregroundStyle(TaredTheme.Colors.textSecondary)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
            }
        }
    }

    private func createStory() async {
        let storyCaption = caption.trimmingCharacters(in: .whitespacesAndNewlines)
        caption = ""
        await appModel.createSampleStory(caption: storyCaption.isEmpty ? nil : storyCaption)
    }
}

private struct StoryAvatar: View {
    let story: TaredStory
    let data: Data?

    var body: some View {
        Circle()
            .stroke(TaredTheme.Colors.accentPrimary, lineWidth: 3)
            .frame(width: 68, height: 68)
            .overlay {
                if let data, let image = UIImage(data: data) {
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFill()
                        .clipShape(Circle())
                        .padding(4)
                } else {
                    Text(String((story.displayName ?? "T").prefix(1)))
                        .font(.title2.weight(.bold))
                }
            }
    }
}

private struct StoryImage: View {
    let data: Data?

    var body: some View {
        Group {
            if let data, let image = UIImage(data: data) {
                Image(uiImage: image)
                    .resizable()
                    .interpolation(.none)
                    .scaledToFit()
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: 180)
                    .background(TaredTheme.Colors.surfaceRaised.opacity(0.5))
            } else {
                RoundedRectangle(cornerRadius: TaredTheme.Radius.card, style: .continuous)
                    .fill(TaredTheme.Colors.surfaceRaised.opacity(0.62))
                    .frame(height: 180)
                    .overlay {
                        Label("Loading story image", systemImage: "photo")
                            .font(TaredTheme.Typography.caption)
                            .foregroundStyle(TaredTheme.Colors.textSecondary)
                    }
            }
        }
        .clipShape(RoundedRectangle(cornerRadius: TaredTheme.Radius.card, style: .continuous))
    }
}

#Preview {
    StoriesView()
        .environmentObject(TaredAppModel())
}
