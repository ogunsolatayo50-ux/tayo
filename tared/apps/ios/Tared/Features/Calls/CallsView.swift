import AVFoundation
import SwiftUI
import WebRTC

struct CallsView: View {
    @EnvironmentObject private var appModel: TaredAppModel

    var body: some View {
        TaredScreen {
            ScrollView {
                VStack(spacing: TaredTheme.Spacing.md) {
                    header

                    if let call = appModel.activeCall {
                        ActiveCallCard(
                            session: call,
                            remoteMediaState: appModel.remoteCallMediaState,
                            isLocalVideoAvailable: appModel.isLocalVideoAvailable,
                            isRemoteVideoAvailable: appModel.isRemoteVideoAvailable,
                            onBindLocalRenderer: appModel.bindLocalVideoRenderer,
                            onUnbindLocalRenderer: appModel.unbindLocalVideoRenderer,
                            onBindRemoteRenderer: appModel.bindRemoteVideoRenderer,
                            onUnbindRemoteRenderer: appModel.unbindRemoteVideoRenderer,
                            onAccept: {
                                runWithCallPermissions(mediaMode: call.call.mediaMode) {
                                    Task {
                                        await appModel.acceptIncomingCall()
                                    }
                                }
                            },
                            onReject: {
                                appModel.rejectIncomingCall()
                            },
                            onEnd: {
                                appModel.endActiveCall()
                            },
                            onDismiss: {
                                appModel.dismissEndedCall()
                            },
                            onToggleMute: {
                                appModel.toggleMute()
                            },
                            onToggleCamera: {
                                appModel.toggleCamera()
                            }
                        )
                    }

                    conversationsCard
                    webRTCFoundationCard
                }
            }
        }
        .task {
            await appModel.refreshConversations()
        }
    }

    private var header: some View {
        TaredGlassCard {
            VStack(spacing: TaredTheme.Spacing.md) {
                Image(systemName: "video.fill")
                    .font(.system(size: 56))
                    .foregroundStyle(TaredTheme.Colors.accentPrimary)
                Text("1:1 Calls")
                    .font(TaredTheme.Typography.sectionTitle)
                Text("Authenticated signaling with native iOS WebRTC audio/video media.")
                    .font(TaredTheme.Typography.body)
                    .foregroundStyle(TaredTheme.Colors.textSecondary)
                    .multilineTextAlignment(.center)
            }
            .frame(maxWidth: .infinity)
        }
    }

    private var conversationsCard: some View {
        TaredGlassCard {
            VStack(alignment: .leading, spacing: TaredTheme.Spacing.md) {
                Text("Start a call")
                    .font(TaredTheme.Typography.sectionTitle)

                if appModel.conversations.isEmpty {
                    Text("Start a direct chat first, then calls can ring that tester.")
                        .font(TaredTheme.Typography.body)
                        .foregroundStyle(TaredTheme.Colors.textSecondary)
                }

                ForEach(appModel.conversations) { conversation in
                    CallTargetRow(conversation: conversation, currentUserId: appModel.currentUser?.id) { mediaMode in
                        runWithCallPermissions(mediaMode: mediaMode) {
                            Task {
                                await appModel.startCall(conversation: conversation, mediaMode: mediaMode)
                            }
                        }
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var webRTCFoundationCard: some View {
        TaredGlassCard {
            VStack(alignment: .leading, spacing: TaredTheme.Spacing.sm) {
                Text("WebRTC foundation")
                    .font(TaredTheme.Typography.sectionTitle)
                Text("Native WebRTC is isolated behind the Tared call adapter, keeps STUN/TURN iceServers from the backend, and routes offer, answer, ICE, and media-state events through authenticated realtime.")
                    .font(TaredTheme.Typography.body)
                    .foregroundStyle(TaredTheme.Colors.textSecondary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func runWithCallPermissions(mediaMode: TaredCallMediaMode, action: @escaping () -> Void) {
        Task {
            let isAllowed = await TaredCallPermissionGate.requestAccess(for: mediaMode)
            await MainActor.run {
                if isAllowed {
                    action()
                } else {
                    appModel.reportCallPermissionDenied(mediaMode)
                }
            }
        }
    }
}

private struct ActiveCallCard: View {
    let session: TaredCallSession
    let remoteMediaState: TaredRemoteCallMediaState
    let isLocalVideoAvailable: Bool
    let isRemoteVideoAvailable: Bool
    let onBindLocalRenderer: (RTCVideoRenderer) -> Void
    let onUnbindLocalRenderer: (RTCVideoRenderer) -> Void
    let onBindRemoteRenderer: (RTCVideoRenderer) -> Void
    let onUnbindRemoteRenderer: (RTCVideoRenderer) -> Void
    let onAccept: () -> Void
    let onReject: () -> Void
    let onEnd: () -> Void
    let onDismiss: () -> Void
    let onToggleMute: () -> Void
    let onToggleCamera: () -> Void

    var body: some View {
        TaredGlassCard {
            VStack(spacing: TaredTheme.Spacing.lg) {
                VStack(spacing: TaredTheme.Spacing.sm) {
                    Text(session.remoteDisplayName)
                        .font(TaredTheme.Typography.title)
                    Text(session.statusText)
                        .font(TaredTheme.Typography.body)
                        .foregroundStyle(TaredTheme.Colors.textSecondary)
                    Text(session.call.mediaMode == .video ? "Video call" : "Audio call")
                        .font(TaredTheme.Typography.caption)
                        .foregroundStyle(TaredTheme.Colors.accentPrimary)
                }

                mediaStage

                switch session.phase {
                case .incomingRinging:
                    HStack(spacing: TaredTheme.Spacing.md) {
                        callButton("Reject", systemImage: "phone.down.fill", color: TaredTheme.Colors.accentSecondary, action: onReject)
                        callButton("Accept", systemImage: "phone.fill", color: TaredTheme.Colors.success, action: onAccept)
                    }
                case .outgoingRinging, .connecting, .active:
                    HStack(spacing: TaredTheme.Spacing.md) {
                        callButton(session.isMuted ? "Unmute" : "Mute", systemImage: session.isMuted ? "mic.fill" : "mic.slash.fill", color: TaredTheme.Colors.surfaceRaised, action: onToggleMute)
                        if session.call.mediaMode == .video {
                            callButton(session.isCameraEnabled ? "Camera off" : "Camera on", systemImage: session.isCameraEnabled ? "video.slash.fill" : "video.fill", color: TaredTheme.Colors.surfaceRaised, action: onToggleCamera)
                        }
                        callButton("End", systemImage: "phone.down.fill", color: TaredTheme.Colors.accentSecondary, action: onEnd)
                    }
                case .ended, .error:
                    callButton("Dismiss", systemImage: "xmark", color: TaredTheme.Colors.surfaceRaised, action: onDismiss)
                case .idle:
                    EmptyView()
                }
            }
            .frame(maxWidth: .infinity)
        }
    }

    private var mediaStage: some View {
        ZStack(alignment: .bottomTrailing) {
            RoundedRectangle(cornerRadius: TaredTheme.Radius.card, style: .continuous)
                .fill(TaredTheme.Colors.backgroundPrimary.opacity(0.72))
                .frame(height: 280)
                .overlay {
                    if session.call.mediaMode == .video && isRemoteVideoAvailable {
                        TaredWebRTCVideoView(
                            mirror: false,
                            onBind: onBindRemoteRenderer,
                            onUnbind: onUnbindRemoteRenderer
                        )
                        .clipShape(RoundedRectangle(cornerRadius: TaredTheme.Radius.card, style: .continuous))
                    } else {
                        VStack(spacing: TaredTheme.Spacing.sm) {
                            Image(systemName: session.call.mediaMode == .video ? "person.crop.rectangle" : "waveform")
                                .font(.system(size: 48))
                                .foregroundStyle(TaredTheme.Colors.accentPrimary)
                            Text(remoteMediaState.audioMuted ? "Remote muted" : "Remote media waiting")
                                .font(TaredTheme.Typography.body)
                                .foregroundStyle(TaredTheme.Colors.textSecondary)
                        }
                    }
                }

            RoundedRectangle(cornerRadius: TaredTheme.Radius.control, style: .continuous)
                .fill(TaredTheme.Colors.surfaceRaised)
                .frame(width: 112, height: 148)
                .overlay {
                    if session.call.mediaMode == .video && session.isCameraEnabled && isLocalVideoAvailable {
                        TaredWebRTCVideoView(
                            mirror: true,
                            onBind: onBindLocalRenderer,
                            onUnbind: onUnbindLocalRenderer
                        )
                        .clipShape(RoundedRectangle(cornerRadius: TaredTheme.Radius.control, style: .continuous))
                    } else {
                        VStack(spacing: TaredTheme.Spacing.xs) {
                            Image(systemName: session.isCameraEnabled ? "video.fill" : "video.slash.fill")
                                .font(.title2)
                            Text(session.isMuted ? "Muted" : "Local")
                                .font(TaredTheme.Typography.caption)
                        }
                        .foregroundStyle(TaredTheme.Colors.textPrimary)
                    }
                }
                .padding(TaredTheme.Spacing.md)
        }
    }

    private func callButton(_ title: String, systemImage: String, color: Color, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Label(title, systemImage: systemImage)
                .font(.system(.subheadline, design: .rounded).weight(.semibold))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 12)
                .background(color)
                .foregroundStyle(TaredTheme.Colors.textPrimary)
                .clipShape(RoundedRectangle(cornerRadius: TaredTheme.Radius.control, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}

private struct CallTargetRow: View {
    let conversation: TaredConversation
    let currentUserId: String?
    let onStart: (TaredCallMediaMode) -> Void

    var body: some View {
        HStack(spacing: TaredTheme.Spacing.md) {
            VStack(alignment: .leading, spacing: 3) {
                Text(conversation.title(for: currentUserId))
                    .font(.headline)
                Text("Direct conversation")
                    .font(TaredTheme.Typography.caption)
                    .foregroundStyle(TaredTheme.Colors.textSecondary)
            }
            Spacer()
            Button {
                onStart(.audio)
            } label: {
                Image(systemName: "phone.fill")
                    .frame(width: 42, height: 42)
            }
            .buttonStyle(.bordered)
            .tint(TaredTheme.Colors.accentPrimary)
            Button {
                onStart(.video)
            } label: {
                Image(systemName: "video.fill")
                    .frame(width: 42, height: 42)
            }
            .buttonStyle(.borderedProminent)
            .tint(TaredTheme.Colors.accentPrimary)
        }
        .padding(TaredTheme.Spacing.sm)
        .background(TaredTheme.Colors.surfaceRaised.opacity(0.55))
        .clipShape(RoundedRectangle(cornerRadius: TaredTheme.Radius.control, style: .continuous))
    }
}

private enum TaredCallPermissionGate {
    static func requestAccess(for mediaMode: TaredCallMediaMode) async -> Bool {
        let hasMicrophone = await requestAccess(for: .audio)
        guard hasMicrophone else {
            return false
        }

        if mediaMode == .video {
            return await requestAccess(for: .video)
        }

        return true
    }

    private static func requestAccess(for mediaType: AVMediaType) async -> Bool {
        switch AVCaptureDevice.authorizationStatus(for: mediaType) {
        case .authorized:
            return true
        case .notDetermined:
            return await AVCaptureDevice.requestAccess(for: mediaType)
        case .denied, .restricted:
            return false
        @unknown default:
            return false
        }
    }
}

#Preview {
    CallsView()
        .environmentObject(TaredAppModel())
}
