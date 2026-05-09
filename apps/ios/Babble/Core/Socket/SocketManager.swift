import Foundation
import Combine
import Starscream

// MARK: - Socket Manager (Socket.IO-compatible via Starscream WebSocket)

final class SocketManager: ObservableObject {
    static let shared = SocketManager()

    @Published var isConnected = false

    private var socket: WebSocket?
    private var reconnectTimer: Timer?
    private var reconnectAttempts = 0
    private let maxReconnectAttempts = 10
    private var eventHandlers: [String: [(Any) -> Void]] = [:]
    private let queue = DispatchQueue(label: "com.babble.socket", qos: .userInteractive)

    private init() {}

    // MARK: - Connect

    func connect() {
        guard let token = try? KeychainTokenStore.shared.getAccessToken() else { return }
        let urlString = "\(APIConfig.wsURL)?token=\(token)"
        guard let url = URL(string: urlString) else { return }

        var request = URLRequest(url: url)
        request.timeoutInterval = 20

        socket = WebSocket(request: request)
        socket?.delegate = self
        socket?.connect()
    }

    func disconnect() {
        reconnectTimer?.invalidate()
        socket?.disconnect()
        socket = nil
        DispatchQueue.main.async { self.isConnected = false }
    }

    // MARK: - Emit

    func emit(_ event: String, data: Codable? = nil) {
        guard isConnected else { return }
        var payload: [Any] = [event]
        if let data = data, let json = try? JSONEncoder.babble.encode(data),
           let dict = try? JSONSerialization.jsonObject(with: json) {
            payload.append(dict)
        }
        if let message = try? JSONSerialization.data(withJSONObject: [42, payload]),
           let string = String(data: message, encoding: .utf8) {
            socket?.write(string: string)
        }
    }

    // MARK: - Subscribe

    func on<T: Decodable>(_ event: String, type: T.Type, handler: @escaping (T) -> Void) {
        queue.async {
            var handlers = self.eventHandlers[event] ?? []
            handlers.append { data in
                guard let dict = data as? [String: Any],
                      let json = try? JSONSerialization.data(withJSONObject: dict),
                      let decoded = try? JSONDecoder.babble.decode(T.self, from: json)
                else { return }
                DispatchQueue.main.async { handler(decoded) }
            }
            self.eventHandlers[event] = handlers
        }
    }

    func off(_ event: String) {
        queue.async { self.eventHandlers[event] = nil }
    }

    // MARK: - Message Parsing

    private func handleMessage(_ text: String) {
        // Socket.IO protocol: messages start with "42" (EVENT packet)
        guard text.hasPrefix("42") else {
            if text == "2" { socket?.write(string: "3") } // ping/pong
            return
        }
        let jsonStr = String(text.dropFirst(2))
        guard let data = jsonStr.data(using: .utf8),
              let array = try? JSONSerialization.jsonObject(with: data) as? [Any],
              let event = array.first as? String,
              let payload = array.count > 1 ? array[1] : nil
        else { return }

        queue.async {
            self.eventHandlers[event]?.forEach { $0(payload) }
        }
    }

    // MARK: - Reconnect

    private func scheduleReconnect() {
        guard reconnectAttempts < maxReconnectAttempts else { return }
        reconnectAttempts += 1
        let delay = min(Double(reconnectAttempts) * 2, 30)
        reconnectTimer = Timer.scheduledTimer(withTimeInterval: delay, repeats: false) { [weak self] _ in
            self?.connect()
        }
    }
}

// MARK: - WebSocket Delegate

extension SocketManager: WebSocketDelegate {
    func didReceive(event: WebSocketEvent, client: WebSocketClient) {
        switch event {
        case .connected:
            reconnectAttempts = 0
            DispatchQueue.main.async { self.isConnected = true }
        case .disconnected(let reason, _):
            DispatchQueue.main.async { self.isConnected = false }
            if reason != "Normal Closure" { scheduleReconnect() }
        case .text(let string):
            handleMessage(string)
        case .error:
            scheduleReconnect()
        default: break
        }
    }
}

// MARK: - Config

extension APIConfig {
    static var wsURL: String {
        #if DEBUG
        return ProcessInfo.processInfo.environment["WS_URL"] ?? "ws://localhost:4000"
        #else
        return "wss://api.babble.app"
        #endif
    }
}

// MARK: - Event Names (contract with server)

enum SocketEvent {
    static let newMessage            = "newMessage"
    static let messagesSeen          = "messagesSeen"
    static let messageReceiptsUpdated = "messageReceiptsUpdated"
    static let messageReactionsUpdated = "messageReactionsUpdated"
    static let messageUpdated        = "messageUpdated"
    static let presenceUpdate        = "presenceUpdate"
    static let typingStart           = "typingStart"
    static let typingStop            = "typingStop"
    static let callRing              = "call:ring"
    static let callOffer             = "call:offer"
    static let callAnswer            = "call:answer"
    static let callIceCandidate      = "call:ice-candidate"
    static let callAccept            = "call:accept"
    static let callReject            = "call:reject"
    static let callEnd               = "call:end"
    static let joinChat              = "joinChat"
    static let leaveChat             = "leaveChat"
    static let typing                = "typing"
}
