import SwiftUI
import AVFoundation
import WebRTC

// MARK: - Video Call View (WebRTC)

struct VideoCallView: View {
    let chat: Chat
    let callType: CallType
    @StateObject private var vm: VideoCallViewModel
    @Environment(\.dismiss) private var dismiss

    enum CallType { case audio, video }

    init(chat: Chat, callType: CallType) {
        self.chat = chat
        self.callType = callType
        _vm = StateObject(wrappedValue: VideoCallViewModel(chat: chat, callType: callType))
    }

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()

            // Remote video (full screen)
            if callType == .video {
                RTCVideoView(track: vm.remoteVideoTrack)
                    .ignoresSafeArea()
                    .opacity(vm.remoteVideoTrack != nil ? 1 : 0)

                if vm.remoteVideoTrack == nil {
                    callerPlaceholder
                }

                // Local video (PiP)
                if !vm.isVideoMuted {
                    RTCVideoView(track: vm.localVideoTrack)
                        .frame(width: 120, height: 160)
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                        .overlay(RoundedRectangle(cornerRadius: 12).stroke(.white.opacity(0.3), lineWidth: 1))
                        .shadow(radius: 8)
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                        .padding(20)
                }
            } else {
                callerPlaceholder
            }

            // Controls overlay
            VStack {
                // Top bar
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(chat.name)
                            .font(.title3.weight(.semibold))
                            .foregroundStyle(.white)
                        Text(vm.statusText)
                            .font(.subheadline)
                            .foregroundStyle(.white.opacity(0.7))
                    }
                    Spacer()
                }
                .padding(.horizontal, 20)
                .padding(.top, 60)

                Spacer()

                // Duration
                if vm.callState == .active {
                    Text(vm.formattedDuration)
                        .font(.system(.title2, design: .monospaced))
                        .foregroundStyle(.white)
                        .padding(.bottom, 16)
                }

                // Control buttons
                HStack(spacing: 24) {
                    if callType == .video {
                        CallControlButton(icon: vm.isCameraFlipped ? "arrow.triangle.2.circlepath.camera.fill" : "arrow.triangle.2.circlepath.camera", label: "Flip") {
                            vm.flipCamera()
                        }
                    }

                    CallControlButton(
                        icon: vm.isAudioMuted ? "mic.slash.fill" : "mic.fill",
                        label: vm.isAudioMuted ? "Unmute" : "Mute",
                        isActive: vm.isAudioMuted
                    ) { vm.toggleAudio() }

                    if callType == .video {
                        CallControlButton(
                            icon: vm.isVideoMuted ? "video.slash.fill" : "video.fill",
                            label: vm.isVideoMuted ? "Start" : "Stop",
                            isActive: vm.isVideoMuted
                        ) { vm.toggleVideo() }
                    }

                    // End call
                    Button {
                        vm.endCall()
                        dismiss()
                    } label: {
                        VStack(spacing: 6) {
                            Image(systemName: "phone.down.fill")
                                .font(.system(size: 24))
                                .frame(width: 64, height: 64)
                                .background(Color.red)
                                .foregroundStyle(.white)
                                .clipShape(Circle())
                            Text("End")
                                .font(.caption)
                                .foregroundStyle(.white)
                        }
                    }
                }
                .padding(.horizontal, 24)
                .padding(.bottom, 50)
            }

            // Incoming call overlay
            if vm.callState == .ringing && !vm.isOutgoing {
                incomingCallOverlay
            }
        }
        .task { await vm.start() }
        .onDisappear { vm.cleanup() }
        .preferredColorScheme(.dark)
        .statusBarHidden()
    }

    private var callerPlaceholder: some View {
        VStack(spacing: 16) {
            AsyncImage(url: URL(string: chat.members.first?.user?.avatarUrl ?? "")) { image in
                image.resizable().scaledToFill()
            } placeholder: {
                Circle().fill(Color("Accent"))
                    .overlay(Text(String(chat.name.prefix(1))).font(.system(size: 48).bold()).foregroundStyle(.white))
            }
            .frame(width: 120, height: 120)
            .clipShape(Circle())
            .overlay(Circle().stroke(.white.opacity(0.3), lineWidth: 2))

            Text(chat.name)
                .font(.title2.weight(.semibold))
                .foregroundStyle(.white)
        }
    }

    private var incomingCallOverlay: some View {
        VStack {
            Spacer()
            HStack(spacing: 60) {
                // Decline
                Button { vm.rejectCall(); dismiss() } label: {
                    VStack(spacing: 8) {
                        Image(systemName: "phone.down.fill")
                            .font(.system(size: 28))
                            .frame(width: 72, height: 72)
                            .background(Color.red)
                            .foregroundStyle(.white)
                            .clipShape(Circle())
                        Text("Decline").font(.caption).foregroundStyle(.white)
                    }
                }
                // Accept
                Button { vm.acceptCall() } label: {
                    VStack(spacing: 8) {
                        Image(systemName: "phone.fill")
                            .font(.system(size: 28))
                            .frame(width: 72, height: 72)
                            .background(Color.green)
                            .foregroundStyle(.white)
                            .clipShape(Circle())
                        Text("Accept").font(.caption).foregroundStyle(.white)
                    }
                }
            }
            .padding(.bottom, 60)
        }
    }
}

// MARK: - Call Control Button

struct CallControlButton: View {
    let icon: String
    let label: String
    var isActive = false
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(spacing: 6) {
                Image(systemName: icon)
                    .font(.system(size: 22))
                    .frame(width: 56, height: 56)
                    .background(isActive ? Color.white.opacity(0.3) : Color.white.opacity(0.15))
                    .foregroundStyle(.white)
                    .clipShape(Circle())
                Text(label)
                    .font(.caption)
                    .foregroundStyle(.white)
            }
        }
    }
}

// MARK: - RTCVideoView Wrapper

struct RTCVideoView: UIViewRepresentable {
    let track: RTCVideoTrack?
    func makeUIView(context: Context) -> RTCMTLVideoView {
        let view = RTCMTLVideoView()
        view.videoContentMode = .scaleAspectFill
        return view
    }
    func updateUIView(_ uiView: RTCMTLVideoView, context: Context) {
        if let track = track { track.add(uiView) }
    }
}

// MARK: - ViewModel

enum CallState { case idle, ringing, active, ended }

@MainActor
final class VideoCallViewModel: ObservableObject {
    @Published var callState: CallState = .idle
    @Published var isAudioMuted = false
    @Published var isVideoMuted = false
    @Published var isCameraFlipped = false
    @Published var duration = 0
    @Published var localVideoTrack: RTCVideoTrack?
    @Published var remoteVideoTrack: RTCVideoTrack?

    let chat: Chat
    let callType: VideoCallView.CallType
    var isOutgoing = true

    private var peerConnection: RTCPeerConnection?
    private var localStream: RTCMediaStream?
    private var capturer: RTCCameraVideoCapturer?
    private var durationTimer: Timer?
    private var callSession: CallSession?
    private let api = APIClient.shared
    private let socket = SocketManager.shared

    var statusText: String {
        switch callState {
        case .idle:    return "Connecting…"
        case .ringing: return isOutgoing ? "Ringing…" : "Incoming call"
        case .active:  return "Connected"
        case .ended:   return "Call ended"
        }
    }

    var formattedDuration: String {
        String(format: "%02d:%02d", duration / 60, duration % 60)
    }

    init(chat: Chat, callType: VideoCallView.CallType) {
        self.chat = chat
        self.callType = callType
    }

    func start() async {
        setupWebRTC()
        setupSocketListeners()
        await initiateCall()
    }

    // MARK: - WebRTC Setup

    private func setupWebRTC() {
        RTCInitializeSSL()
        let config = RTCConfiguration()
        config.iceServers = [
            RTCIceServer(urlStrings: ["stun:stun.l.google.com:19302"]),
            RTCIceServer(urlStrings: ["stun:stun1.l.google.com:19302"])
        ]
        config.sdpSemantics = .unifiedPlan
        config.continualGatheringPolicy = .gatherContinually

        let constraints = RTCMediaConstraints(
            mandatoryConstraints: ["OfferToReceiveAudio": "true", "OfferToReceiveVideo": callType == .video ? "true" : "false"],
            optionalConstraints: nil
        )

        let factory = RTCPeerConnectionFactory()
        peerConnection = factory.peerConnection(with: config, constraints: constraints, delegate: nil)

        // Local audio
        let audioTrack = factory.audioTrack(withTrackId: "audio0")
        peerConnection?.add(audioTrack, streamIds: ["stream0"])

        // Local video
        if callType == .video {
            let source = factory.videoSource()
            capturer = RTCCameraVideoCapturer(delegate: source)
            let videoTrack = factory.videoTrack(with: source, trackId: "video0")
            peerConnection?.add(videoTrack, streamIds: ["stream0"])
            localVideoTrack = videoTrack
            startCamera()
        }
    }

    private func startCamera() {
        guard let capturer = capturer,
              let device = RTCCameraVideoCapturer.captureDevices().first(where: { $0.position == .front }),
              let format = RTCCameraVideoCapturer.supportedFormats(for: device).last
        else { return }
        capturer.startCapture(with: device, format: format, fps: 30)
    }

    func flipCamera() {
        isCameraFlipped.toggle()
        guard let capturer = capturer else { return }
        let position: AVCaptureDevice.Position = isCameraFlipped ? .back : .front
        if let device = RTCCameraVideoCapturer.captureDevices().first(where: { $0.position == position }),
           let format = RTCCameraVideoCapturer.supportedFormats(for: device).last {
            capturer.startCapture(with: device, format: format, fps: 30)
        }
    }

    func toggleAudio() {
        isAudioMuted.toggle()
        peerConnection?.transceivers.first(where: { $0.sender.track?.kind == "audio" })?.sender.track?.isEnabled = !isAudioMuted
    }

    func toggleVideo() {
        isVideoMuted.toggle()
        localVideoTrack?.isEnabled = !isVideoMuted
    }

    // MARK: - Call Signaling

    private func initiateCall() async {
        guard let receiverId = chat.members.first(where: { $0.userId != UserDefaults.standard.string(forKey: "babble.userId") })?.userId
        else { return }

        struct Body: Encodable { let chatId: String; let receiverId: String; let callType: String }
        do {
            callSession = try await api.request(
                Endpoint("/calls/sessions", method: .post,
                         body: Body(chatId: chat.id, receiverId: receiverId, callType: callType == .video ? "video" : "voice"))
            )
            callState = .ringing
            sendCallSignal("call:ring")
        } catch { callState = .ended }
    }

    private func sendCallSignal(_ event: String, sdp: String? = nil) {
        guard let session = callSession,
              let toUserId = chat.members.first(where: { $0.userId != UserDefaults.standard.string(forKey: "babble.userId") })?.userId
        else { return }
        struct Payload: Encodable {
            let callId, chatId, callType, fromUserId, fromUserName, toUserId: String
            var signal: String?
        }
        socket.emit(event, data: Payload(
            callId: session.callId, chatId: chat.id,
            callType: callType == .video ? "video" : "voice",
            fromUserId: UserDefaults.standard.string(forKey: "babble.userId") ?? "",
            fromUserName: "", toUserId: toUserId, signal: sdp
        ))
    }

    private func setupSocketListeners() {
        socket.on(SocketEvent.callAccept, type: CallSignalPayload.self) { [weak self] _ in
            self?.callState = .active
            self?.startDurationTimer()
        }
        socket.on(SocketEvent.callReject, type: CallSignalPayload.self) { [weak self] _ in
            self?.callState = .ended
        }
        socket.on(SocketEvent.callEnd, type: CallSignalPayload.self) { [weak self] _ in
            self?.callState = .ended
        }
    }

    func acceptCall() {
        sendCallSignal(SocketEvent.callAccept)
        callState = .active
        startDurationTimer()
    }

    func rejectCall() {
        sendCallSignal(SocketEvent.callReject)
        callState = .ended
    }

    func endCall() {
        sendCallSignal(SocketEvent.callEnd)
        callState = .ended
        Task { try? await api.requestEmpty(Endpoint("/calls/sessions/\(callSession?.callId ?? "")/end", method: .post)) }
    }

    private func startDurationTimer() {
        durationTimer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            self?.duration += 1
        }
    }

    func cleanup() {
        capturer?.stopCapture()
        peerConnection?.close()
        durationTimer?.invalidate()
        socket.off(SocketEvent.callAccept)
        socket.off(SocketEvent.callReject)
        socket.off(SocketEvent.callEnd)
    }
}
