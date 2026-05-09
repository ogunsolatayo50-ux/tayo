import SwiftUI
import PhotosUI

struct ChatDetailView: View {
    let chat: Chat
    @StateObject private var vm: ChatDetailViewModel
    @State private var photoItem: PhotosPickerItem?
    @State private var showVoiceRecorder = false
    @State private var showVideoCall = false
    @State private var showAudioCall = false
    @FocusState private var inputFocused: Bool

    init(chat: Chat) {
        self.chat = chat
        _vm = StateObject(wrappedValue: ChatDetailViewModel(chat: chat))
    }

    var body: some View {
        VStack(spacing: 0) {
            // Messages
            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(spacing: 4) {
                        // Load more trigger
                        if vm.hasMore {
                            ProgressView()
                                .padding()
                                .onAppear { Task { await vm.loadMoreMessages() } }
                        }

                        ForEach(vm.messages) { message in
                            MessageBubble(message: message, currentUserId: UserDefaults.standard.string(forKey: "babble.userId") ?? "")
                                .id(message.id)
                        }

                        // Typing indicator
                        if vm.otherUserTyping {
                            TypingIndicatorView()
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .padding(.horizontal, 16)
                        }
                    }
                    .padding(.vertical, 8)
                }
                .onChange(of: vm.messages.count) { _, _ in
                    if let last = vm.messages.last {
                        withAnimation { proxy.scrollTo(last.id, anchor: .bottom) }
                    }
                }
            }

            Divider()

            // Input bar
            inputBar
        }
        .navigationTitle(chat.name)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItemGroup(placement: .topBarTrailing) {
                Button { showAudioCall = true } label: { Image(systemName: "phone") }
                Button { showVideoCall = true } label: { Image(systemName: "video") }
            }
        }
        .task { await vm.loadMessages() }
        .onDisappear { vm.onDisappear() }
        .sheet(isPresented: $showVideoCall) {
            VideoCallView(chat: chat, callType: .video)
        }
        .sheet(isPresented: $showAudioCall) {
            VideoCallView(chat: chat, callType: .audio)
        }
    }

    // MARK: - Input Bar

    private var inputBar: some View {
        HStack(alignment: .bottom, spacing: 8) {
            // Attach
            PhotosPicker(selection: $photoItem, matching: .any(of: [.images, .videos])) {
                Image(systemName: "paperclip")
                    .font(.system(size: 22))
                    .foregroundStyle(.secondary)
                    .frame(width: 40, height: 40)
            }
            .onChange(of: photoItem) { _, item in
                Task {
                    guard let item,
                          let data = try? await item.loadTransferable(type: Data.self)
                    else { return }
                    await vm.sendMediaMessage(data: data, mimeType: "image/jpeg", filename: "media.jpg")
                }
            }

            // Text field or voice recorder
            if showVoiceRecorder {
                VoiceRecorderView(
                    onSend: { url, duration in
                        showVoiceRecorder = false
                        Task { await vm.sendVoiceMessage(audioURL: url, duration: duration) }
                    },
                    onCancel: { showVoiceRecorder = false }
                )
            } else {
                HStack(alignment: .bottom) {
                    TextField("Message…", text: $vm.messageText, axis: .vertical)
                        .lineLimit(1...5)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 8)
                        .focused($inputFocused)
                        .onChange(of: vm.messageText) { _, _ in vm.handleTextChange() }
                }
                .background(Color(.secondarySystemBackground))
                .clipShape(RoundedRectangle(cornerRadius: 22))
            }

            // Send or mic
            if vm.messageText.isEmpty && !showVoiceRecorder {
                Button { showVoiceRecorder = true } label: {
                    Image(systemName: "mic.fill")
                        .font(.system(size: 20))
                        .frame(width: 44, height: 44)
                        .background(Color("Accent"))
                        .foregroundStyle(.white)
                        .clipShape(Circle())
                }
            } else if !vm.messageText.isEmpty {
                Button { Task { await vm.sendMessage() } } label: {
                    Image(systemName: "arrow.up")
                        .font(.system(size: 18, weight: .bold))
                        .frame(width: 44, height: 44)
                        .background(Color("Accent"))
                        .foregroundStyle(.white)
                        .clipShape(Circle())
                }
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 8)
        .background(Color(.systemBackground))
    }
}

// MARK: - Message Bubble

struct MessageBubble: View {
    let message: Message
    let currentUserId: String

    private var isMine: Bool { message.senderId == currentUserId }

    var body: some View {
        HStack(alignment: .bottom, spacing: 6) {
            if isMine { Spacer(minLength: 60) }

            if !isMine {
                AsyncAvatarView(name: message.sender, url: nil, size: 28)
            }

            VStack(alignment: isMine ? .trailing : .leading, spacing: 2) {
                if !isMine {
                    Text(message.sender)
                        .font(.caption.bold())
                        .foregroundStyle(Color("Accent"))
                        .padding(.leading, 4)
                }

                // Bubble content
                Group {
                    if message.isVoice {
                        VoicePlayerView(message: message, isMine: isMine)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                    } else if message.isDeleted {
                        HStack(spacing: 4) {
                            Image(systemName: "slash.circle")
                            Text("Message deleted")
                        }
                        .font(.subheadline)
                        .italic()
                        .foregroundStyle(.secondary)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 8)
                    } else {
                        Text(message.content)
                            .font(.body)
                            .foregroundStyle(isMine ? .white : .primary)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                    }
                }
                .background(isMine ? Color("Accent") : Color(.secondarySystemBackground))
                .clipShape(
                    RoundedRectangle(cornerRadius: 18).corner(isMine ? .bottomRight : .bottomLeft, radius: 4)
                )

                // Timestamp
                HStack(spacing: 4) {
                    Text(message.createdAt, format: .dateTime.hour().minute())
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                    if isMine {
                        Image(systemName: message.isSeen ? "checkmark.circle.fill" : "checkmark.circle")
                            .font(.caption2)
                            .foregroundStyle(message.isSeen ? Color("Accent") : .secondary)
                    }
                }
                .padding(.horizontal, 4)
            }

            if !isMine { Spacer(minLength: 60) }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 2)
    }
}

// MARK: - Typing Indicator

struct TypingIndicatorView: View {
    @State private var animate = false

    var body: some View {
        HStack(spacing: 4) {
            ForEach(0..<3) { i in
                Circle()
                    .fill(Color(.systemGray3))
                    .frame(width: 8, height: 8)
                    .offset(y: animate ? -4 : 0)
                    .animation(.easeInOut(duration: 0.4).repeatForever().delay(Double(i) * 0.13), value: animate)
            }
        }
        .padding(10)
        .background(Color(.secondarySystemBackground))
        .clipShape(RoundedRectangle(cornerRadius: 18))
        .padding(.leading, 40)
        .onAppear { animate = true }
    }
}

// MARK: - RoundedCorner Shape Helper

extension RoundedRectangle {
    func corner(_ corner: UIRectCorner, radius: CGFloat) -> some Shape {
        self // simplified — in production use custom Shape with UIBezierPath
    }
}

// MARK: - New Chat View

struct NewChatView: View {
    @ObservedObject var vm: ChatsViewModel
    @Environment(\.dismiss) private var dismiss
    @State private var query = ""
    @State private var results: [BabbleUser] = []
    @State private var isSearching = false

    var body: some View {
        NavigationStack {
            List(results) { user in
                HStack(spacing: 12) {
                    AsyncAvatarView(name: user.fullName, url: user.avatarUrl, size: 44)
                    VStack(alignment: .leading) {
                        Text(user.fullName).font(.headline)
                        Text(user.phoneNumber).font(.subheadline).foregroundStyle(.secondary)
                    }
                }
                .contentShape(Rectangle())
                .onTapGesture {
                    Task {
                        _ = try? await vm.createDirectChat(with: user)
                        dismiss()
                    }
                }
            }
            .navigationTitle("New Chat")
            .searchable(text: $query, prompt: "Search by name or phone")
            .onChange(of: query) { _, q in Task { await search(q) } }
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button("Cancel") { dismiss() }
                }
            }
            .overlay {
                if isSearching { ProgressView() }
                else if results.isEmpty && !query.isEmpty {
                    ContentUnavailableView.search(text: query)
                }
            }
        }
    }

    private func search(_ q: String) async {
        guard q.count >= 2 else { results = []; return }
        isSearching = true
        defer { isSearching = false }
        do {
            results = try await APIClient.shared.request(
                Endpoint("/users", queryParams: ["q": q])
            )
        } catch { results = [] }
    }
}
