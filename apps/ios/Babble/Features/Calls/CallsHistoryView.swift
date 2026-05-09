import SwiftUI

struct CallsHistoryView: View {
    @StateObject private var vm = CallsHistoryViewModel()

    var body: some View {
        NavigationStack {
            Group {
                if vm.calls.isEmpty && !vm.isLoading {
                    ContentUnavailableView("No Call History", systemImage: "phone.slash",
                                          description: Text("Your calls will appear here"))
                } else {
                    List(vm.calls) { call in
                        CallHistoryRow(call: call)
                    }
                    .refreshable { await vm.load() }
                }
            }
            .navigationTitle("Calls")
            .overlay { if vm.isLoading { ProgressView() } }
        }
        .task { await vm.load() }
    }
}

struct CallHistoryRow: View {
    let call: CallHistoryItem

    var body: some View {
        HStack(spacing: 12) {
            AsyncAvatarView(name: call.participantName, url: call.participantAvatar, size: 44)
            VStack(alignment: .leading, spacing: 4) {
                Text(call.participantName).font(.headline)
                HStack(spacing: 4) {
                    Image(systemName: call.direction == "outgoing" ? "arrow.up.right" : "arrow.down.left")
                        .foregroundStyle(call.status == "missed" ? .red : .green)
                        .font(.caption)
                    Text(call.status == "missed" ? "Missed" : call.direction == "outgoing" ? "Outgoing" : "Incoming")
                        .font(.subheadline)
                        .foregroundStyle(call.status == "missed" ? .red : .secondary)
                }
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 4) {
                Text(call.date).font(.caption).foregroundStyle(.secondary)
                Image(systemName: call.callType == "video" ? "video.fill" : "phone.fill")
                    .foregroundStyle(Color("Accent"))
            }
        }
    }
}

struct CallHistoryItem: Identifiable, Decodable {
    let id: String
    let participantName: String
    let participantAvatar: String?
    let callType: String
    let status: String
    let direction: String
    let date: String
}

@MainActor
final class CallsHistoryViewModel: ObservableObject {
    @Published var calls: [CallHistoryItem] = []
    @Published var isLoading = false

    func load() async {
        isLoading = true
        defer { isLoading = false }
        // The calls history endpoint returns sessions; adapt as needed
        do {
            calls = try await APIClient.shared.request(Endpoint("/calls"))
        } catch { calls = [] }
    }
}
