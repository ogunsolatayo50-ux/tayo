import Foundation

final class TaredRealtimeClient {
    var onMessageCreated: ((TaredRealtimeMessageCreatedPayload) -> Void)?
    var onTypingUpdated: ((TaredTypingUpdatedPayload) -> Void)?
    var onError: ((String) -> Void)?

    private let socketURL: URL
    private let session: URLSession
    private var task: URLSessionWebSocketTask?
    private var token: String?
    private var deviceId: String?

    init(socketURL: URL, session: URLSession = .shared) {
        self.socketURL = socketURL
        self.session = session
    }

    func connect(token: String, deviceId: String) {
        disconnect()
        self.token = token
        self.deviceId = deviceId

        let task = session.webSocketTask(with: socketURL)
        self.task = task
        task.resume()
        receiveLoop()
    }

    func disconnect() {
        task?.cancel(with: .goingAway, reason: nil)
        task = nil
    }

    func joinConversation(_ conversationId: String) {
        emit("client:conversation.join", payload: ["conversationId": conversationId])
    }

    func leaveConversation(_ conversationId: String) {
        emit("client:conversation.leave", payload: ["conversationId": conversationId])
    }

    func typingStarted(conversationId: String) {
        emit("client:typing.start", payload: ["conversationId": conversationId])
    }

    func typingStopped(conversationId: String) {
        emit("client:typing.stop", payload: ["conversationId": conversationId])
    }

    private func receiveLoop() {
        task?.receive { [weak self] result in
            guard let self else { return }

            switch result {
            case .success(let message):
                if case .string(let text) = message {
                    self.handleEngineMessage(text)
                }
                self.receiveLoop()
            case .failure(let error):
                self.onError?(error.localizedDescription)
            }
        }
    }

    private func handleEngineMessage(_ text: String) {
        if text == "2" {
            sendRaw("3")
            return
        }

        if text.first == "0" {
            guard let token else { return }
            sendRaw("40/v2/realtime,{\"token\":\"\(escapeJSON(token))\"}")
            return
        }

        if text.hasPrefix("40/v2/realtime") {
            if let deviceId {
                emit("client:hello", payload: ["deviceId": deviceId, "clientVersion": "ios-alpha"])
            }
            return
        }

        guard text.hasPrefix("42/v2/realtime,") else {
            return
        }

        let payloadStart = text.index(text.startIndex, offsetBy: "42/v2/realtime,".count)
        let jsonText = String(text[payloadStart...])

        guard
            let data = jsonText.data(using: .utf8),
            let eventArray = try? JSONSerialization.jsonObject(with: data) as? [Any],
            let eventName = eventArray.first as? String,
            eventArray.count > 1,
            JSONSerialization.isValidJSONObject(eventArray[1])
        else {
            return
        }

        do {
            let payloadData = try JSONSerialization.data(withJSONObject: eventArray[1])
            switch eventName {
            case "server:message.created":
                onMessageCreated?(try JSONDecoder().decode(TaredRealtimeMessageCreatedPayload.self, from: payloadData))
            case "server:typing.updated":
                onTypingUpdated?(try JSONDecoder().decode(TaredTypingUpdatedPayload.self, from: payloadData))
            case "server:error":
                onError?(String(data: payloadData, encoding: .utf8) ?? "Realtime error")
            default:
                break
            }
        } catch {
            onError?(error.localizedDescription)
        }
    }

    private func emit(_ eventName: String, payload: [String: Any]) {
        guard JSONSerialization.isValidJSONObject(payload) else {
            return
        }

        do {
            let payloadData = try JSONSerialization.data(withJSONObject: [eventName, payload])
            guard let payloadText = String(data: payloadData, encoding: .utf8) else {
                return
            }
            sendRaw("42/v2/realtime,\(payloadText)")
        } catch {
            onError?(error.localizedDescription)
        }
    }

    private func sendRaw(_ text: String) {
        task?.send(.string(text)) { [weak self] error in
            if let error {
                self?.onError?(error.localizedDescription)
            }
        }
    }

    private func escapeJSON(_ value: String) -> String {
        value
            .replacingOccurrences(of: "\\", with: "\\\\")
            .replacingOccurrences(of: "\"", with: "\\\"")
    }
}
