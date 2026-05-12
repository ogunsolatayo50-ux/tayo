import SwiftUI
import WebRTC

struct TaredWebRTCVideoView: UIViewRepresentable {
    let mirror: Bool
    let onBind: (RTCVideoRenderer) -> Void
    let onUnbind: (RTCVideoRenderer) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(onUnbind: onUnbind)
    }

    func makeUIView(context: Context) -> RTCMTLVideoView {
        let view = RTCMTLVideoView(frame: .zero)
        view.videoContentMode = .scaleAspectFill
        view.transform = mirror ? CGAffineTransform(scaleX: -1, y: 1) : .identity
        onBind(view)
        return view
    }

    func updateUIView(_ uiView: RTCMTLVideoView, context: Context) {
        uiView.videoContentMode = .scaleAspectFill
        uiView.transform = mirror ? CGAffineTransform(scaleX: -1, y: 1) : .identity
        onBind(uiView)
    }

    static func dismantleUIView(_ uiView: RTCMTLVideoView, coordinator: Coordinator) {
        coordinator.onUnbind(uiView)
    }

    final class Coordinator {
        let onUnbind: (RTCVideoRenderer) -> Void

        init(onUnbind: @escaping (RTCVideoRenderer) -> Void) {
            self.onUnbind = onUnbind
        }
    }
}
