import SwiftUI
import AVFoundation
import Combine

// MARK: - Voice Recorder (Telegram/WhatsApp UX)

struct VoiceRecorderView: View {
    let onSend: (URL, Int) -> Void
    let onCancel: () -> Void

    @StateObject private var recorder = VoiceRecorder()
    @GestureState private var dragOffset = CGSize.zero
    @State private var isLocked = false

    private let cancelThreshold: CGFloat = -80
    private let lockThreshold:   CGFloat = -80

    var body: some View {
        Group {
            if isLocked {
                lockedView
            } else if recorder.isRecording {
                recordingView
            } else {
                micButton
            }
        }
        .onChange(of: dragOffset) { _, offset in
            if offset.width < cancelThreshold {
                recorder.cancel()
                onCancel()
            } else if offset.height < lockThreshold {
                withAnimation { isLocked = true }
                UIImpactFeedbackGenerator(style: .heavy).impactOccurred()
            }
        }
    }

    // MARK: - Mic Button

    private var micButton: some View {
        Image(systemName: "mic.fill")
            .font(.system(size: 22))
            .frame(width: 44, height: 44)
            .background(Color("Accent"))
            .foregroundStyle(.white)
            .clipShape(Circle())
            .gesture(
                LongPressGesture(minimumDuration: 0)
                    .onChanged { _ in
                        recorder.start()
                        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                    }
                    .simultaneously(with:
                        DragGesture(minimumDistance: 0)
                            .updating($dragOffset) { val, state, _ in state = val.translation }
                            .onEnded { _ in
                                if !isLocked {
                                    recorder.cancel()
                                    onCancel()
                                }
                            }
                    )
            )
    }

    // MARK: - Recording Bar

    private var recordingView: some View {
        HStack(spacing: 12) {
            // Cancel hint
            HStack(spacing: 4) {
                Image(systemName: "chevron.left")
                Text("Cancel")
            }
            .font(.caption.weight(.semibold))
            .foregroundStyle(.secondary)
            .opacity(dragOffset.width < -20 ? 1 : 0.4)

            Spacer()

            // Timer
            Text(recorder.formattedDuration)
                .font(.system(.body, design: .monospaced).weight(.semibold))
                .foregroundStyle(.primary)

            // Waveform
            WaveformView(levels: recorder.audioLevels)
                .frame(width: 80, height: 28)

            Spacer()

            // Lock hint
            VStack(spacing: 2) {
                Image(systemName: "lock.fill")
                    .font(.caption)
                Text("Lock")
                    .font(.caption2)
            }
            .foregroundStyle(Color("Accent"))
            .opacity(dragOffset.height < -20 ? 1 : 0.4)

            // Draggable mic
            Image(systemName: "mic.fill")
                .font(.system(size: 20))
                .frame(width: 44, height: 44)
                .background(Color.red)
                .foregroundStyle(.white)
                .clipShape(Circle())
                .offset(x: max(-80, dragOffset.width), y: max(-80, dragOffset.height))
        }
        .padding(.horizontal, 12)
        .frame(height: 52)
        .background(Color(.systemBackground))
        .clipShape(RoundedRectangle(cornerRadius: 26))
        .shadow(color: .black.opacity(0.08), radius: 8)
    }

    // MARK: - Locked Bar

    private var lockedView: some View {
        HStack(spacing: 12) {
            Button {
                recorder.cancel()
                onCancel()
                isLocked = false
            } label: {
                Image(systemName: "trash.fill")
                    .foregroundStyle(.red)
            }

            Text(recorder.formattedDuration)
                .font(.system(.body, design: .monospaced).weight(.semibold))

            WaveformView(levels: recorder.audioLevels)

            Spacer()

            Button {
                recorder.stop { url, duration in
                    if let url { onSend(url, duration) }
                }
                isLocked = false
            } label: {
                Image(systemName: "arrow.up.circle.fill")
                    .font(.system(size: 32))
                    .foregroundStyle(Color("Accent"))
            }
        }
        .padding(.horizontal, 16)
        .frame(height: 52)
        .background(Color(.systemBackground))
        .clipShape(RoundedRectangle(cornerRadius: 26))
        .shadow(color: .black.opacity(0.08), radius: 8)
    }
}

// MARK: - Voice Recorder

@MainActor
final class VoiceRecorder: ObservableObject {
    @Published var isRecording = false
    @Published var duration = 0
    @Published var audioLevels: [Float] = Array(repeating: 0, count: 20)

    private var recorder: AVAudioRecorder?
    private var timer: Timer?
    private var outputURL: URL?
    private var completionHandler: ((URL?, Int) -> Void)?

    func start() {
        let url = FileManager.default.temporaryDirectory
            .appendingPathComponent(UUID().uuidString)
            .appendingPathExtension("m4a")
        outputURL = url

        let settings: [String: Any] = [
            AVFormatIDKey: Int(kAudioFormatMPEG4AAC),
            AVSampleRateKey: 48000,
            AVNumberOfChannelsKey: 1,
            AVEncoderAudioQualityKey: AVAudioQuality.high.rawValue
        ]

        try? AVAudioSession.sharedInstance().setCategory(.record, mode: .default)
        try? AVAudioSession.sharedInstance().setActive(true)

        recorder = try? AVAudioRecorder(url: url, settings: settings)
        recorder?.isMeteringEnabled = true
        recorder?.record()
        isRecording = true
        duration = 0

        timer = Timer.scheduledTimer(withTimeInterval: 0.1, repeats: true) { [weak self] _ in
            self?.tick()
        }
    }

    private func tick() {
        recorder?.updateMeters()
        let level = recorder?.averagePower(forChannel: 0) ?? -80
        let normalized = max(0, (level + 80) / 80)
        audioLevels = audioLevels.dropFirst() + [normalized]
        if Int(Date().timeIntervalSince1970 * 10) % 10 == 0 {
            duration += 1
        }
    }

    func stop(completion: @escaping (URL?, Int) -> Void) {
        recorder?.stop()
        timer?.invalidate()
        isRecording = false
        try? AVAudioSession.sharedInstance().setActive(false)
        completion(outputURL, duration)
    }

    func cancel() {
        recorder?.stop()
        recorder?.deleteRecording()
        timer?.invalidate()
        isRecording = false
        duration = 0
        try? AVAudioSession.sharedInstance().setActive(false)
    }

    var formattedDuration: String {
        let m = duration / 60, s = duration % 60
        return String(format: "%02d:%02d", m, s)
    }
}

// MARK: - Waveform View

struct WaveformView: View {
    let levels: [Float]

    var body: some View {
        HStack(alignment: .center, spacing: 2) {
            ForEach(Array(levels.enumerated()), id: \.offset) { _, level in
                RoundedRectangle(cornerRadius: 2)
                    .fill(Color("Accent"))
                    .frame(width: 3, height: max(4, CGFloat(level) * 28))
            }
        }
        .animation(.linear(duration: 0.1), value: levels)
    }
}

// MARK: - Voice Player View

struct VoicePlayerView: View {
    let message: Message
    let isMine: Bool

    @StateObject private var player = VoicePlayer()

    var body: some View {
        HStack(spacing: 10) {
            Button {
                if player.isPlaying {
                    player.pause()
                } else {
                    if let key = message.mediaStorageKey {
                        player.play(storageKey: key)
                    }
                }
            } label: {
                Image(systemName: player.isPlaying ? "pause.fill" : "play.fill")
                    .font(.system(size: 18))
                    .frame(width: 36, height: 36)
                    .background(isMine ? Color.white.opacity(0.25) : Color("Accent").opacity(0.15))
                    .foregroundStyle(isMine ? .white : Color("Accent"))
                    .clipShape(Circle())
            }

            VStack(alignment: .leading, spacing: 4) {
                // Progress bar
                GeometryReader { geo in
                    ZStack(alignment: .leading) {
                        Capsule().fill(isMine ? Color.white.opacity(0.3) : Color.gray.opacity(0.2)).frame(height: 4)
                        Capsule().fill(isMine ? Color.white : Color("Accent"))
                            .frame(width: geo.size.width * player.progress, height: 4)
                    }
                }
                .frame(height: 4)

                Text(player.isPlaying ? player.formattedCurrent : formatDuration(message.mediaSize ?? 0))
                    .font(.caption2)
                    .foregroundStyle(isMine ? .white.opacity(0.8) : .secondary)
            }
        }
        .frame(minWidth: 180)
        .onDisappear { player.stop() }
    }

    private func formatDuration(_ seconds: Int) -> String {
        String(format: "%02d:%02d", seconds / 60, seconds % 60)
    }
}

@MainActor
final class VoicePlayer: ObservableObject {
    @Published var isPlaying = false
    @Published var progress: CGFloat = 0
    @Published var currentTime: TimeInterval = 0

    private var player: AVAudioPlayer?
    private var timer: Timer?

    func play(storageKey: String) {
        let urlStr = "\(APIConfig.baseURL)/media/messages/\(storageKey)"
        guard let url = URL(string: urlStr) else { return }

        Task {
            do {
                let (data, _) = try await URLSession.shared.data(from: url)
                try AVAudioSession.sharedInstance().setCategory(.playback)
                try AVAudioSession.sharedInstance().setActive(true)
                player = try AVAudioPlayer(data: data)
                player?.play()
                isPlaying = true
                startTimer()
            } catch { isPlaying = false }
        }
    }

    func pause() { player?.pause(); isPlaying = false; timer?.invalidate() }
    func stop() { player?.stop(); isPlaying = false; timer?.invalidate(); progress = 0 }

    private func startTimer() {
        timer = Timer.scheduledTimer(withTimeInterval: 0.1, repeats: true) { [weak self] _ in
            guard let self, let p = self.player else { return }
            self.currentTime = p.currentTime
            self.progress = p.duration > 0 ? CGFloat(p.currentTime / p.duration) : 0
            if !p.isPlaying { self.isPlaying = false; self.timer?.invalidate() }
        }
    }

    var formattedCurrent: String {
        let t = Int(currentTime)
        return String(format: "%02d:%02d", t / 60, t % 60)
    }
}
