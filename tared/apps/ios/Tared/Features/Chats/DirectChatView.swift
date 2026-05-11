import SwiftUI
import UIKit

struct DirectChatView: View {
    let conversationId: String
    @EnvironmentObject private var appModel: TaredAppModel
    @State private var draft = ""
    @State private var isRecordingVoice = false
    @State private var recordingStartedAt: Date?
    @State private var reactionTargetMessageId: String?
    @State private var playingMessageId: String?

    var body: some View {
        TaredScreen {
            VStack(spacing: TaredTheme.Spacing.md) {
                header
                messages
                composer
            }
        }
        .task(id: conversationId) {
            await appModel.loadMessages(conversationId: conversationId)
        }
        .onDisappear {
            appModel.leaveConversation(conversationId)
        }
    }

    private var header: some View {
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
    }

    private var messages: some View {
        ScrollView {
            VStack(spacing: TaredTheme.Spacing.sm) {
                ForEach(appModel.messagesByConversation[conversationId, default: []]) { message in
                    VStack(spacing: TaredTheme.Spacing.xs) {
                        MessageBubble(
                            message: message,
                            isMine: message.senderUserId == appModel.currentUser?.id,
                            mediaData: message.attachment.flatMap { appModel.mediaDataById[$0.id] },
                            isPlaying: playingMessageId == message.id,
                            onPlayToggle: {
                                playingMessageId = playingMessageId == message.id ? nil : message.id
                            },
                            onReact: {
                                reactionTargetMessageId = reactionTargetMessageId == message.id ? nil : message.id
                            }
                        )

                        if reactionTargetMessageId == message.id {
                            ReactionPicker { emoji in
                                reactionTargetMessageId = nil
                                Task {
                                    await appModel.addReaction(messageId: message.id, emoji: emoji.rawValue)
                                }
                            }
                        }
                    }
                    .task(id: message.attachment?.id) {
                        if let mediaId = message.attachment?.id {
                            await appModel.loadMedia(mediaId: mediaId)
                        }
                    }
                }
            }
            .frame(maxWidth: .infinity)
        }
    }

    private var composer: some View {
        TaredGlassCard {
            VStack(spacing: TaredTheme.Spacing.sm) {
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

                HStack(spacing: TaredTheme.Spacing.sm) {
                    Button {
                        handleVoiceButton()
                    } label: {
                        Label(isRecordingVoice ? "Send voice" : "Voice", systemImage: isRecordingVoice ? "waveform.circle.fill" : "mic.fill")
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.bordered)
                    .tint(isRecordingVoice ? TaredTheme.Colors.accentSecondary : TaredTheme.Colors.accentPrimary)

                    Button {
                        Task {
                            await appModel.sendSampleGif(conversationId: conversationId)
                        }
                    } label: {
                        Label("GIF", systemImage: "photo.on.rectangle.angled")
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.bordered)
                    .tint(TaredTheme.Colors.accentSecondary)
                }

                if isRecordingVoice {
                    HStack(spacing: TaredTheme.Spacing.sm) {
                        Image(systemName: "record.circle.fill")
                            .foregroundStyle(TaredTheme.Colors.accentSecondary)
                        Text("Recording alpha voice clip")
                            .font(TaredTheme.Typography.caption)
                            .foregroundStyle(TaredTheme.Colors.textSecondary)
                        Spacer()
                    }
                }
            }
        }
    }

    private func handleVoiceButton() {
        if isRecordingVoice {
            let duration = Int(Date().timeIntervalSince(recordingStartedAt ?? Date()) * 1_000)
            isRecordingVoice = false
            recordingStartedAt = nil
            Task {
                await appModel.sendVoicePlaceholder(durationMs: max(duration, 1_000), conversationId: conversationId)
            }
        } else {
            isRecordingVoice = true
            recordingStartedAt = Date()
        }
    }
}

private struct MessageBubble: View {
    let message: TaredMessage
    let isMine: Bool
    let mediaData: Data?
    let isPlaying: Bool
    let onPlayToggle: () -> Void
    let onReact: () -> Void

    var body: some View {
        HStack(alignment: .bottom) {
            if isMine {
                Spacer(minLength: 44)
            }

            VStack(alignment: isMine ? .trailing : .leading, spacing: TaredTheme.Spacing.xs) {
                bubbleContent
                    .padding(TaredTheme.Spacing.md)
                    .background(isMine ? TaredTheme.Colors.accentPrimary : TaredTheme.Colors.surfaceRaised)
                    .foregroundStyle(isMine ? TaredTheme.Colors.backgroundPrimary : TaredTheme.Colors.textPrimary)
                    .clipShape(RoundedRectangle(cornerRadius: TaredTheme.Radius.bubble, style: .continuous))
                    .overlay(alignment: isMine ? .bottomTrailing : .bottomLeading) {
                        if !message.reactions.isEmpty {
                            reactionCluster
                                .offset(y: 16)
                        }
                    }

                Button {
                    onReact()
                } label: {
                    Image(systemName: "face.smiling")
                        .font(.caption)
                        .padding(7)
                        .background(TaredTheme.Colors.surfacePrimary.opacity(0.72))
                        .clipShape(Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("React to message")
            }

            if !isMine {
                Spacer(minLength: 44)
            }
        }
    }

    @ViewBuilder
    private var bubbleContent: some View {
        switch message.kind {
        case .voice:
            HStack(spacing: TaredTheme.Spacing.sm) {
                Button(action: onPlayToggle) {
                    Image(systemName: isPlaying ? "pause.fill" : "play.fill")
                        .frame(width: 32, height: 32)
                        .background(isMine ? TaredTheme.Colors.backgroundPrimary.opacity(0.18) : TaredTheme.Colors.accentPrimary.opacity(0.18))
                        .clipShape(Circle())
                }
                .buttonStyle(.plain)

                VStack(alignment: .leading, spacing: 6) {
                    Text("Voice message")
                        .font(TaredTheme.Typography.caption)
                        .fontWeight(.semibold)
                    ProgressView(value: isPlaying ? 0.46 : 0.0)
                        .tint(isMine ? TaredTheme.Colors.backgroundPrimary : TaredTheme.Colors.accentPrimary)
                        .frame(width: 128)
                    Text(isPlaying ? "Playing preview" : "Tap to play")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
            }

        case .gif:
            VStack(alignment: .leading, spacing: TaredTheme.Spacing.xs) {
                if let mediaData, let image = UIImage(data: mediaData) {
                    Image(uiImage: image)
                        .resizable()
                        .interpolation(.none)
                        .scaledToFit()
                        .frame(width: 152, height: 112)
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                } else {
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .fill(TaredTheme.Colors.surfacePrimary.opacity(0.62))
                        .frame(width: 152, height: 112)
                        .overlay {
                            Label("Loading GIF", systemImage: "photo")
                                .font(TaredTheme.Typography.caption)
                        }
                }
                Text("Safe GIF")
                    .font(TaredTheme.Typography.caption)
                    .fontWeight(.semibold)
            }

        default:
            Text(message.body?.text ?? "")
                .font(TaredTheme.Typography.body)
        }
    }

    private var reactionCluster: some View {
        HStack(spacing: 4) {
            ForEach(message.reactions) { reaction in
                Text(TaredReactionOption(rawValue: reaction.emoji)?.symbol ?? reaction.emoji)
                    .font(.caption)
            }
        }
        .padding(.horizontal, 8)
        .padding(.vertical, 4)
        .background(TaredTheme.Colors.backgroundPrimary.opacity(0.9))
        .clipShape(Capsule())
        .overlay {
            Capsule()
                .stroke(TaredTheme.Colors.borderSoft, lineWidth: 1)
        }
    }
}

private struct ReactionPicker: View {
    let onSelect: (TaredReactionOption) -> Void

    var body: some View {
        HStack(spacing: TaredTheme.Spacing.xs) {
            ForEach(TaredReactionOption.allCases) { option in
                Button {
                    onSelect(option)
                } label: {
                    Text(option.symbol)
                        .font(.title3)
                        .frame(width: 38, height: 38)
                        .background(TaredTheme.Colors.surfaceRaised.opacity(0.86))
                        .clipShape(Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(option.accessibilityLabel)
            }
        }
        .padding(.horizontal, TaredTheme.Spacing.sm)
        .padding(.vertical, TaredTheme.Spacing.xs)
        .background(TaredTheme.Colors.surfacePrimary.opacity(0.82))
        .clipShape(Capsule())
    }
}

private enum TaredReactionOption: String, CaseIterable, Identifiable {
    case heart
    case laugh
    case wow
    case sad
    case fire
    case thumbsUp = "thumbs_up"

    var id: String { rawValue }

    var symbol: String {
        switch self {
        case .heart: "❤️"
        case .laugh: "😂"
        case .wow: "😮"
        case .sad: "😢"
        case .fire: "🔥"
        case .thumbsUp: "👍"
        }
    }

    var accessibilityLabel: String {
        switch self {
        case .heart: "Heart reaction"
        case .laugh: "Laugh reaction"
        case .wow: "Wow reaction"
        case .sad: "Sad reaction"
        case .fire: "Fire reaction"
        case .thumbsUp: "Thumbs up reaction"
        }
    }
}

#Preview {
    NavigationStack {
        DirectChatView(conversationId: "preview")
            .environmentObject(TaredAppModel())
    }
}
