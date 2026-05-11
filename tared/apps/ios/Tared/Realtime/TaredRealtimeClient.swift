import Foundation

final class TaredRealtimeClient {
    var onMessageCreated: ((TaredRealtimeMessageCreatedPayload) -> Void)?
    var onTypingUpdated: ((TaredTypingUpdatedPayload) -> Void)?
    var onCallRinging: ((TaredRealtimeCallRingingPayload) -> Void)?
    var onCallAccepted: ((TaredRealtimeCallAcceptedPayload) -> Void)?
    var onCallRejected: ((TaredRealtimeCallRejectedPayload) -> Void)?
    var onCallEnded: ((TaredRealtimeCallEndedPayload) -> Void)?
    var onCallOffer: ((TaredRealtimeCallDescriptionPayload) -> Void)?
    var onCallAnswer: ((TaredRealtimeCallDescriptionPayload) -> Void)?
    var onCallIceCandidate: ((TaredRealtimeCallIceCandidatePayload) -> Void)?
    var onCallMediaState: ((TaredRealtimeCallMediaStatePayload) -> Void)?
    var onCallError: ((String) -> Void)?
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

    func ringCall(callId: String) {
        emit("call:ring", payload: ["callId": callId])
    }

    func acceptCall(callId: String) {
        emit("client:call.accept", payload: ["callId": callId])
    }

    func rejectCall(callId: String, reason: String) {
        emit("client:call.reject", payload: ["callId": callId, "reason": reason])
    }

    func endCall(callId: String, reason: String) {
        emit("client:call.end", payload: ["callId": callId, "reason": reason])
    }

    func sendCallOffer(callId: String, targetUserId: String, description: TaredSessionDescription) {
        emit(
            "client:call.offer",
            payload: [
                "callId": callId,
                "targetUserId": targetUserId,
                "type": description.type,
                "sdp": description.sdp
            ]
        )
    }

    func sendCallAnswer(callId: String, targetUserId: String, description: TaredSessionDescription) {
        emit(
            "client:call.answer",
            payload: [
                "callId": callId,
                "targetUserId": targetUserId,
                "type": description.type,
                "sdp": description.sdp
            ]
        )
    }

    func sendIceCandidate(callId: String, targetUserId: String, candidate: TaredIceCandidate) {
        var candidatePayload: [String: Any] = ["candidate": candidate.candidate]
        if let sdpMid = candidate.sdpMid {
            candidatePayload["sdpMid"] = sdpMid
        }
        if let sdpMLineIndex = candidate.sdpMLineIndex {
            candidatePayload["sdpMLineIndex"] = sdpMLineIndex
        }
        emit(
            "client:call.ice_candidate",
            payload: [
                "callId": callId,
                "targetUserId": targetUserId,
                "candidate": candidatePayload
            ]
        )
    }

    func sendMediaState(callId: String, targetUserId: String, audioMuted: Bool, cameraEnabled: Bool) {
        emit(
            "client:call.media_state",
            payload: [
                "callId": callId,
                "targetUserId": targetUserId,
                "audioMuted": audioMuted,
                "cameraEnabled": cameraEnabled
            ]
        )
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
            case "server:call.ringing":
                onCallRinging?(try JSONDecoder().decode(TaredRealtimeCallRingingPayload.self, from: payloadData))
            case "server:call.accepted":
                onCallAccepted?(try JSONDecoder().decode(TaredRealtimeCallAcceptedPayload.self, from: payloadData))
            case "server:call.rejected":
                onCallRejected?(try JSONDecoder().decode(TaredRealtimeCallRejectedPayload.self, from: payloadData))
            case "server:call.ended":
                onCallEnded?(try JSONDecoder().decode(TaredRealtimeCallEndedPayload.self, from: payloadData))
            case "server:call.offer":
                onCallOffer?(try JSONDecoder().decode(TaredRealtimeCallDescriptionPayload.self, from: payloadData))
            case "server:call.answer":
                onCallAnswer?(try JSONDecoder().decode(TaredRealtimeCallDescriptionPayload.self, from: payloadData))
            case "server:call.ice_candidate":
                onCallIceCandidate?(try JSONDecoder().decode(TaredRealtimeCallIceCandidatePayload.self, from: payloadData))
            case "server:call.media_state":
                onCallMediaState?(try JSONDecoder().decode(TaredRealtimeCallMediaStatePayload.self, from: payloadData))
            case "server:call.error", "call:error":
                onCallError?(String(data: payloadData, encoding: .utf8) ?? "Call signaling error")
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
