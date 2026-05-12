import Foundation
import Combine
import WebRTC

@MainActor
final class TaredAppModel: ObservableObject {
    @Published private(set) var currentUser: TaredUser?
    @Published private(set) var currentDevice: TaredDevice?
    @Published private(set) var conversations: [TaredConversation] = []
    @Published private(set) var messagesByConversation: [String: [TaredMessage]] = [:]
    @Published private(set) var userSearchResults: [TaredUser] = []
    @Published private(set) var mediaDataById: [String: Data] = [:]
    @Published private(set) var stories: [TaredStory] = []
    @Published private(set) var frames: [TaredFrameOption] = []
    @Published private(set) var activeCall: TaredCallSession?
    @Published private(set) var remoteCallMediaState = TaredRemoteCallMediaState()
    @Published private(set) var isLocalVideoAvailable = false
    @Published private(set) var isRemoteVideoAvailable = false
    @Published var isLoading = false
    @Published var errorMessage: String?
    @Published var realtimeStatus = "Disconnected"

    private let apiClient: TaredAPIClient
    private let sessionStore: TaredSessionStore
    private let realtimeClient: TaredRealtimeClient
    private let webRTCAdapter: TaredWebRTCAdapting

    var isAuthenticated: Bool {
        currentUser != nil && apiClient.accessToken != nil
    }

    init(
        apiClient: TaredAPIClient = TaredAPIClient(),
        sessionStore: TaredSessionStore = TaredSessionStore(),
        webRTCAdapter: TaredWebRTCAdapting = TaredNativeWebRTCAdapter()
    ) {
        self.apiClient = apiClient
        self.sessionStore = sessionStore
        self.webRTCAdapter = webRTCAdapter
        self.realtimeClient = TaredRealtimeClient(socketURL: apiClient.realtimeURL)
        bindWebRTC()
        bindRealtime()
    }

    func restoreSession() async {
        guard let stored = sessionStore.load() else {
            return
        }

        apiClient.accessToken = stored.token
        await loadCurrentUser()
        if let deviceId = stored.deviceId {
            connectRealtime(token: stored.token, deviceId: deviceId)
        }
    }

    func signup(email: String, password: String, displayName: String) async {
        await perform {
            let response = try await apiClient.signup(email: email, password: password, displayName: displayName)
            applyAuth(response)
            await refreshConversations()
        }
    }

    func login(email: String, password: String) async {
        await perform {
            let response = try await apiClient.login(email: email, password: password)
            applyAuth(response)
            await refreshConversations()
        }
    }

    func logout() async {
        await perform {
            try? await apiClient.logout()
            realtimeClient.disconnect()
            apiClient.accessToken = nil
            sessionStore.delete()
            currentUser = nil
            currentDevice = nil
            conversations = []
            messagesByConversation = [:]
            userSearchResults = []
            mediaDataById = [:]
            stories = []
            frames = []
            await webRTCAdapter.end()
            activeCall = nil
            remoteCallMediaState = TaredRemoteCallMediaState()
            isLocalVideoAvailable = false
            isRemoteVideoAvailable = false
            realtimeStatus = "Disconnected"
        }
    }

    func loadCurrentUser() async {
        await perform {
            let response = try await apiClient.me()
            currentUser = response.user
            currentDevice = response.devices.first
        }
    }

    func refreshConversations() async {
        await perform {
            conversations = try await apiClient.conversations()
        }
    }

    func searchUsers(query: String) async {
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard trimmed.count >= 2 else {
            userSearchResults = []
            return
        }

        await perform {
            userSearchResults = try await apiClient.searchUsers(query: trimmed)
        }
    }

    func createDirectConversation(with user: TaredUser) async {
        await perform {
            let conversation = try await apiClient.createDirectConversation(participantUserId: user.id)
            upsertConversation(conversation)
            userSearchResults = []
        }
    }

    func loadMessages(conversationId: String) async {
        await perform {
            let messages = try await apiClient.messages(conversationId: conversationId)
            messagesByConversation[conversationId] = messages
            realtimeClient.joinConversation(conversationId)
            await prefetchAttachmentMedia(from: messages)
        }
    }

    func leaveConversation(_ conversationId: String) {
        realtimeClient.leaveConversation(conversationId)
    }

    func sendText(_ text: String, conversationId: String) async {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else {
            return
        }

        await perform {
            let message = try await apiClient.sendTextMessage(conversationId: conversationId, text: trimmed)
            appendMessage(message)
            await refreshConversations()
        }
    }

    func sendVoicePlaceholder(durationMs: Int, conversationId: String) async {
        let bytes = TaredAlphaMediaSamples.voicePlaceholderData
        await perform {
            let upload = try await apiClient.createMediaUpload(
                kind: .voice,
                fileName: "tared-voice-\(UUID().uuidString).m4a",
                mimeType: "audio/mp4",
                byteSize: bytes.count,
                conversationId: conversationId,
                durationMs: max(durationMs, 1_000)
            )
            let media = try await apiClient.completeMediaUpload(uploadId: upload.upload.id, data: bytes)
            mediaDataById[media.id] = bytes
            let message = try await apiClient.sendVoiceMessage(conversationId: conversationId, mediaId: media.id)
            appendMessage(message)
            await refreshConversations()
        }
    }

    func sendSampleGif(conversationId: String) async {
        let bytes = TaredAlphaMediaSamples.gifData
        await perform {
            let upload = try await apiClient.createMediaUpload(
                kind: .gif,
                fileName: "tared-alpha-reaction.gif",
                mimeType: "image/gif",
                byteSize: bytes.count,
                conversationId: conversationId,
                width: 1,
                height: 1
            )
            let media = try await apiClient.completeMediaUpload(uploadId: upload.upload.id, data: bytes)
            mediaDataById[media.id] = bytes
            let message = try await apiClient.sendGifMessage(conversationId: conversationId, mediaId: media.id)
            appendMessage(message)
            await refreshConversations()
        }
    }

    func addReaction(messageId: String, emoji: String) async {
        await perform {
            let reaction = try await apiClient.addReaction(messageId: messageId, emoji: emoji)
            upsertReaction(reaction, messageId: messageId)
        }
    }

    func removeReaction(messageId: String, reactionId: String) async {
        await perform {
            try await apiClient.removeReaction(messageId: messageId, reactionId: reactionId)
            removeReactionLocally(messageId: messageId, reactionId: reactionId)
        }
    }

    func loadMedia(mediaId: String) async {
        guard mediaDataById[mediaId] == nil else {
            return
        }

        do {
            mediaDataById[mediaId] = try await apiClient.mediaData(mediaId: mediaId)
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func refreshStories() async {
        await perform {
            stories = try await apiClient.storiesFeed()
            await prefetchStoryMedia(from: stories)
        }
    }

    func createSampleStory(caption: String?) async {
        let bytes = TaredAlphaMediaSamples.storyImageData
        await perform {
            let upload = try await apiClient.createMediaUpload(
                kind: .storyImage,
                fileName: "tared-story-\(UUID().uuidString).png",
                mimeType: "image/png",
                byteSize: bytes.count,
                width: 1,
                height: 1
            )
            let media = try await apiClient.completeMediaUpload(uploadId: upload.upload.id, data: bytes)
            mediaDataById[media.id] = bytes
            let story = try await apiClient.createStory(mediaId: media.id, captionAlpha: caption)
            stories.removeAll { $0.id == story.id }
            stories.insert(story, at: 0)
        }
    }

    func deleteStory(_ story: TaredStory) async {
        await perform {
            try await apiClient.deleteStory(storyId: story.id)
            stories.removeAll { $0.id == story.id }
        }
    }

    func updateProfile(displayName: String, themePreference: String?) async {
        let trimmedName = displayName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedName.isEmpty else {
            return
        }

        await perform {
            currentUser = try await apiClient.updateProfile(
                displayName: trimmedName,
                themePreference: themePreference
            )
        }
    }

    func loadFrames() async {
        await perform {
            frames = try await apiClient.frames()
        }
    }

    func setFrame(_ frame: TaredFrameOption) async {
        await perform {
            let response = try await apiClient.setFrame(frameOptionId: frame.id)
            currentUser = response.user
            frames = frames.map { $0.id == response.frame.id ? response.frame : $0 }
        }
    }

    func startCall(conversation: TaredConversation, mediaMode: TaredCallMediaMode) async {
        guard let currentUserId = currentUser?.id else {
            return
        }
        guard let target = conversation.participants.first(where: { $0.userId != currentUserId }) else {
            errorMessage = "Calls require another conversation participant."
            return
        }

        await perform {
            let response = try await apiClient.createCall(
                conversationId: conversation.id,
                targetUserId: target.userId,
                mediaMode: mediaMode
            )
            try await webRTCAdapter.prepare(mediaMode: mediaMode, iceServers: response.iceServers)
            activeCall = TaredCallSession(
                phase: .outgoingRinging,
                call: response.call,
                remoteUserId: target.userId,
                remoteDisplayName: target.displayName,
                iceServers: response.iceServers,
                isMuted: false,
                isCameraEnabled: mediaMode == .video,
                statusText: "Ringing \(target.displayName)"
            )
            remoteCallMediaState = TaredRemoteCallMediaState()
            realtimeClient.ringCall(callId: response.call.id)
        }
    }

    func acceptIncomingCall() async {
        guard let session = activeCall, session.phase == .incomingRinging else {
            return
        }

        await perform {
            try await webRTCAdapter.prepare(mediaMode: session.call.mediaMode, iceServers: session.iceServers)
            activeCall?.phase = .connecting
            activeCall?.statusText = "Connecting"
            realtimeClient.acceptCall(callId: session.call.id)
        }
    }

    func rejectIncomingCall() {
        guard let session = activeCall else { return }
        realtimeClient.rejectCall(callId: session.call.id, reason: "declined")
        Task {
            await webRTCAdapter.end()
        }
        activeCall?.phase = .ended
        activeCall?.statusText = "Rejected"
    }

    func endActiveCall() {
        guard let session = activeCall else { return }
        realtimeClient.endCall(callId: session.call.id, reason: "ended")
        Task {
            await webRTCAdapter.end()
        }
        activeCall?.phase = .ended
        activeCall?.statusText = "Ended"
    }

    func dismissEndedCall() {
        guard activeCall?.phase == .ended || activeCall?.phase == .error else {
            return
        }
        activeCall = nil
        remoteCallMediaState = TaredRemoteCallMediaState()
        isLocalVideoAvailable = false
        isRemoteVideoAvailable = false
    }

    func toggleMute() {
        guard var session = activeCall else { return }
        session.isMuted.toggle()
        activeCall = session
        webRTCAdapter.setAudioMuted(session.isMuted)
        emitLocalMediaState()
    }

    func toggleCamera() {
        guard var session = activeCall, session.call.mediaMode == .video else { return }
        session.isCameraEnabled.toggle()
        activeCall = session
        webRTCAdapter.setCameraEnabled(session.isCameraEnabled)
        emitLocalMediaState()
    }

    func bindLocalVideoRenderer(_ renderer: RTCVideoRenderer) {
        webRTCAdapter.bindLocalRenderer(renderer)
    }

    func unbindLocalVideoRenderer(_ renderer: RTCVideoRenderer) {
        webRTCAdapter.unbindLocalRenderer(renderer)
    }

    func bindRemoteVideoRenderer(_ renderer: RTCVideoRenderer) {
        webRTCAdapter.bindRemoteRenderer(renderer)
    }

    func unbindRemoteVideoRenderer(_ renderer: RTCVideoRenderer) {
        webRTCAdapter.unbindRemoteRenderer(renderer)
    }

    func reportCallPermissionDenied(_ mediaMode: TaredCallMediaMode) {
        errorMessage = mediaMode == .video
            ? "Microphone and camera permissions are required for video calls."
            : "Microphone permission is required for audio calls."
    }

    func typingStarted(conversationId: String) {
        realtimeClient.typingStarted(conversationId: conversationId)
    }

    func typingStopped(conversationId: String) {
        realtimeClient.typingStopped(conversationId: conversationId)
    }

    private func applyAuth(_ response: TaredAuthResponse) {
        apiClient.accessToken = response.session.token
        currentUser = response.user
        currentDevice = response.device
        sessionStore.save(token: response.session.token, userId: response.user.id, deviceId: response.device.id)
        connectRealtime(token: response.session.token, deviceId: response.device.id)
    }

    private func connectRealtime(token: String, deviceId: String) {
        realtimeStatus = "Connecting"
        realtimeClient.connect(token: token, deviceId: deviceId)
    }

    private func bindWebRTC() {
        webRTCAdapter.onLocalIceCandidate = { [weak self] candidate in
            Task { @MainActor in
                guard let self, let session = self.activeCall else { return }
                guard !self.isTerminalCallPhase(session.phase) else { return }
                self.realtimeClient.sendIceCandidate(
                    callId: session.call.id,
                    targetUserId: session.remoteUserId,
                    candidate: candidate
                )
            }
        }
        webRTCAdapter.onConnectionStateChanged = { [weak self] state in
            Task { @MainActor in
                guard let self, self.activeCall?.phase == .active || self.activeCall?.phase == .connecting else {
                    return
                }
                self.activeCall?.statusText = "WebRTC \(state)"
            }
        }
        webRTCAdapter.onLocalVideoChanged = { [weak self] isAvailable in
            Task { @MainActor in
                self?.isLocalVideoAvailable = isAvailable
            }
        }
        webRTCAdapter.onRemoteVideoChanged = { [weak self] isAvailable in
            Task { @MainActor in
                self?.isRemoteVideoAvailable = isAvailable
            }
        }
        webRTCAdapter.onError = { [weak self] message in
            Task { @MainActor in
                self?.errorMessage = message
            }
        }
    }

    private func bindRealtime() {
        realtimeClient.onMessageCreated = { [weak self] payload in
            Task { @MainActor in
                guard let self else { return }
                self.appendMessage(payload.message)
                await self.refreshConversations()
            }
        }
        realtimeClient.onTypingUpdated = { [weak self] _ in
            Task { @MainActor in
                self?.realtimeStatus = "Typing updated"
            }
        }
        realtimeClient.onError = { [weak self] message in
            Task { @MainActor in
                self?.realtimeStatus = "Realtime warning"
                self?.errorMessage = message
            }
        }
        realtimeClient.onCallRinging = { [weak self] payload in
            Task { @MainActor in
                await self?.handleIncomingCall(payload.call)
            }
        }
        realtimeClient.onCallAccepted = { [weak self] payload in
            Task { @MainActor in
                await self?.handleCallAccepted(payload)
            }
        }
        realtimeClient.onCallRejected = { [weak self] payload in
            Task { @MainActor in
                self?.handleCallRejected(payload)
            }
        }
        realtimeClient.onCallEnded = { [weak self] payload in
            Task { @MainActor in
                self?.handleCallEnded(payload)
            }
        }
        realtimeClient.onCallOffer = { [weak self] payload in
            Task { @MainActor in
                await self?.handleCallOffer(payload)
            }
        }
        realtimeClient.onCallAnswer = { [weak self] payload in
            Task { @MainActor in
                await self?.handleCallAnswer(payload)
            }
        }
        realtimeClient.onCallIceCandidate = { [weak self] payload in
            Task { @MainActor in
                guard let session = self?.activeCall,
                      session.call.id == payload.callId,
                      self?.isTerminalCallPhase(session.phase) == false else {
                    return
                }
                await self?.webRTCAdapter.addIceCandidate(payload.candidate)
            }
        }
        realtimeClient.onCallMediaState = { [weak self] payload in
            Task { @MainActor in
                self?.remoteCallMediaState = TaredRemoteCallMediaState(
                    userId: payload.fromUserId,
                    audioMuted: payload.audioMuted,
                    cameraEnabled: payload.cameraEnabled
                )
            }
        }
        realtimeClient.onCallError = { [weak self] message in
            Task { @MainActor in
                await self?.webRTCAdapter.end()
                self?.activeCall?.phase = .error
                self?.activeCall?.statusText = "Call signaling error"
                self?.errorMessage = message
            }
        }
    }

    private func handleIncomingCall(_ call: TaredCallSummary) async {
        guard activeCall == nil, let currentUserId = currentUser?.id, call.calleeUserId == currentUserId else {
            return
        }
        let response = try? await apiClient.call(callId: call.id)
        let resolvedCall = response?.call ?? call
        let conversation = conversations.first { $0.id == call.conversationId }
        let caller = conversation?.participants.first { $0.userId == call.callerUserId }
        activeCall = TaredCallSession(
            phase: .incomingRinging,
            call: resolvedCall,
            remoteUserId: call.callerUserId,
            remoteDisplayName: caller?.displayName ?? "Tared caller",
            iceServers: response?.iceServers ?? [],
            isMuted: false,
            isCameraEnabled: call.mediaMode == .video,
            statusText: "Incoming \(call.mediaMode.rawValue) call"
        )
    }

    private func handleCallAccepted(_ payload: TaredRealtimeCallAcceptedPayload) async {
        guard let session = activeCall, session.call.id == payload.callId else { return }
        guard !isTerminalCallPhase(session.phase) else { return }
        activeCall?.phase = .connecting
        activeCall?.statusText = "Connecting"
        do {
            let offer = try await webRTCAdapter.createOffer()
            realtimeClient.sendCallOffer(callId: session.call.id, targetUserId: session.remoteUserId, description: offer)
        } catch {
            activeCall?.phase = .error
            activeCall?.statusText = error.localizedDescription
        }
    }

    private func handleCallRejected(_ payload: TaredRealtimeCallRejectedPayload) {
        guard activeCall?.call.id == payload.callId else { return }
        activeCall?.phase = .ended
        activeCall?.statusText = payload.reason ?? "Rejected"
        Task {
            await webRTCAdapter.end()
        }
    }

    private func handleCallEnded(_ payload: TaredRealtimeCallEndedPayload) {
        guard activeCall?.call.id == payload.callId else { return }
        activeCall?.phase = .ended
        activeCall?.statusText = payload.reason ?? "Ended"
        Task {
            await webRTCAdapter.end()
        }
    }

    private func handleCallOffer(_ payload: TaredRealtimeCallDescriptionPayload) async {
        guard let session = activeCall, session.call.id == payload.callId else { return }
        guard !isTerminalCallPhase(session.phase) else { return }
        do {
            try await webRTCAdapter.receiveRemoteDescription(TaredSessionDescription(type: payload.type, sdp: payload.sdp))
            let answer = try await webRTCAdapter.createAnswer()
            realtimeClient.sendCallAnswer(callId: session.call.id, targetUserId: session.remoteUserId, description: answer)
            activeCall?.phase = .active
            activeCall?.statusText = "Active"
        } catch {
            activeCall?.phase = .error
            activeCall?.statusText = error.localizedDescription
        }
    }

    private func handleCallAnswer(_ payload: TaredRealtimeCallDescriptionPayload) async {
        guard let session = activeCall, session.call.id == payload.callId else { return }
        guard !isTerminalCallPhase(session.phase) else { return }
        do {
            try await webRTCAdapter.receiveRemoteDescription(TaredSessionDescription(type: payload.type, sdp: payload.sdp))
            activeCall?.phase = .active
            activeCall?.statusText = "Active"
        } catch {
            activeCall?.phase = .error
            activeCall?.statusText = error.localizedDescription
        }
    }

    private func emitLocalMediaState() {
        guard let session = activeCall else { return }
        realtimeClient.sendMediaState(
            callId: session.call.id,
            targetUserId: session.remoteUserId,
            audioMuted: session.isMuted,
            cameraEnabled: session.isCameraEnabled
        )
    }

    private func isTerminalCallPhase(_ phase: TaredCallPhase) -> Bool {
        phase == .ended || phase == .error
    }

    private func appendMessage(_ message: TaredMessage) {
        var messages = messagesByConversation[message.conversationId, default: []]
        guard !messages.contains(where: { $0.id == message.id }) else {
            return
        }
        messages.append(message)
        messagesByConversation[message.conversationId] = messages
        if let mediaId = message.attachment?.id {
            Task {
                await loadMedia(mediaId: mediaId)
            }
        }
    }

    private func upsertConversation(_ conversation: TaredConversation) {
        conversations.removeAll { $0.id == conversation.id }
        conversations.insert(conversation, at: 0)
    }

    private func upsertReaction(_ reaction: TaredReaction, messageId: String) {
        for conversationId in Array(messagesByConversation.keys) {
            guard var messages = messagesByConversation[conversationId],
                  let index = messages.firstIndex(where: { $0.id == messageId }) else {
                continue
            }
            var message = messages[index]
            var reactions = message.reactions
            reactions.removeAll { $0.id == reaction.id || ($0.userId == reaction.userId && $0.emoji == reaction.emoji) }
            reactions.append(reaction)
            message = TaredMessage(
                id: message.id,
                conversationId: message.conversationId,
                senderUserId: message.senderUserId,
                senderDeviceId: message.senderDeviceId,
                clientMessageId: message.clientMessageId,
                kind: message.kind,
                body: message.body,
                attachment: message.attachment,
                encryption: message.encryption,
                createdAt: message.createdAt,
                reactions: reactions
            )
            messages[index] = message
            messagesByConversation[conversationId] = messages
        }
    }

    private func removeReactionLocally(messageId: String, reactionId: String) {
        for conversationId in Array(messagesByConversation.keys) {
            guard var messages = messagesByConversation[conversationId],
                  let index = messages.firstIndex(where: { $0.id == messageId }) else {
                continue
            }
            let message = messages[index]
            let updated = TaredMessage(
                id: message.id,
                conversationId: message.conversationId,
                senderUserId: message.senderUserId,
                senderDeviceId: message.senderDeviceId,
                clientMessageId: message.clientMessageId,
                kind: message.kind,
                body: message.body,
                attachment: message.attachment,
                encryption: message.encryption,
                createdAt: message.createdAt,
                reactions: message.reactions.filter { $0.id != reactionId }
            )
            messages[index] = updated
            messagesByConversation[conversationId] = messages
        }
    }

    private func prefetchAttachmentMedia(from messages: [TaredMessage]) async {
        for mediaId in messages.compactMap({ $0.attachment?.id }) {
            await loadMedia(mediaId: mediaId)
        }
    }

    private func prefetchStoryMedia(from stories: [TaredStory]) async {
        for mediaId in stories.map(\.mediaId) {
            await loadMedia(mediaId: mediaId)
        }
    }

    private func perform(_ operation: () async throws -> Void) async {
        isLoading = true
        errorMessage = nil
        do {
            try await operation()
        } catch {
            errorMessage = error.localizedDescription
        }
        isLoading = false
    }
}

private enum TaredAlphaMediaSamples {
    static let voicePlaceholderData = Data("TARED_ALPHA_VOICE_PLACEHOLDER".utf8)
    static let gifData = Data(base64Encoded: "R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==")!
    static let storyImageData = Data(base64Encoded: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=")!
}

enum TaredCallPhase: String {
    case idle
    case outgoingRinging
    case incomingRinging
    case connecting
    case active
    case ended
    case error
}

struct TaredCallSession: Hashable {
    var phase: TaredCallPhase
    let call: TaredCallSummary
    let remoteUserId: String
    let remoteDisplayName: String
    let iceServers: [TaredIceServer]
    var isMuted: Bool
    var isCameraEnabled: Bool
    var statusText: String
}

struct TaredRemoteCallMediaState: Hashable {
    var userId: String?
    var audioMuted = false
    var cameraEnabled = true
}
