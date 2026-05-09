import SwiftUI
import PhotosUI

struct StoriesView: View {
    @StateObject private var vm = StoriesViewModel()
    @State private var selectedStory: StoryGroup?
    @State private var photoItem: PhotosPickerItem?

    var body: some View {
        NavigationStack {
            Group {
                if vm.isLoading && vm.groups.isEmpty {
                    ProgressView()
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else if vm.groups.isEmpty {
                    ContentUnavailableView("No Stories", systemImage: "play.circle", description: Text("Share a moment with your friends"))
                } else {
                    ScrollView {
                        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 12) {
                            ForEach(vm.groups) { group in
                                StoryGroupCard(group: group)
                                    .onTapGesture { selectedStory = group }
                            }
                        }
                        .padding()
                    }
                    .refreshable { await vm.load() }
                }
            }
            .navigationTitle("Stories")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    PhotosPicker(selection: $photoItem, matching: .images) {
                        Image(systemName: "plus.circle.fill")
                    }
                }
            }
            .onChange(of: photoItem) { _, item in
                Task { await vm.createStory(item: item) }
            }
        }
        .task { await vm.load() }
        .fullScreenCover(item: $selectedStory) { group in
            StoryViewerView(group: group, onClose: { selectedStory = nil })
        }
    }
}

// MARK: - Story Group Card

struct StoryGroupCard: View {
    let group: StoryGroup

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            if let url = group.stories.first?.mediaUrl, let imageURL = URL(string: "\(APIConfig.baseURL)\(url)") {
                AsyncImage(url: imageURL) { image in
                    image.resizable().scaledToFill()
                } placeholder: { Color(.systemGray5) }
            } else {
                Color(.systemGray5)
            }

            LinearGradient(colors: [.clear, .black.opacity(0.6)], startPoint: .center, endPoint: .bottom)

            VStack(alignment: .leading, spacing: 4) {
                AsyncAvatarView(name: group.userName, url: group.avatarUrl, size: 32)
                    .overlay(Circle().stroke(.white, lineWidth: 2))
                Text(group.userName)
                    .font(.caption.bold())
                    .foregroundStyle(.white)
            }
            .padding(10)
        }
        .aspectRatio(9/16, contentMode: .fit)
        .clipShape(RoundedRectangle(cornerRadius: 16))
        .overlay(
            RoundedRectangle(cornerRadius: 16)
                .stroke(group.isViewed ? Color.gray : Color("Accent"), lineWidth: 2)
        )
    }
}

// MARK: - Story Viewer

struct StoryViewerView: View {
    let group: StoryGroup
    let onClose: () -> Void
    @State private var currentIndex = 0
    @State private var progress: CGFloat = 0
    private let duration: CGFloat = 5

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()

            // Media
            if let url = URL(string: "\(APIConfig.baseURL)\(group.stories[currentIndex].mediaUrl)") {
                AsyncImage(url: url) { image in
                    image.resizable().scaledToFit()
                } placeholder: { ProgressView().tint(.white) }
            }

            // Caption
            if let caption = group.stories[currentIndex].caption {
                Text(caption)
                    .font(.headline)
                    .foregroundStyle(.white)
                    .multilineTextAlignment(.center)
                    .padding()
                    .background(.black.opacity(0.4))
                    .clipShape(RoundedRectangle(cornerRadius: 10))
                    .frame(maxHeight: .infinity, alignment: .bottom)
                    .padding(.bottom, 60)
            }

            // Progress bars + header
            VStack(spacing: 0) {
                // Progress bars
                HStack(spacing: 4) {
                    ForEach(Array(group.stories.enumerated()), id: \.offset) { i, _ in
                        GeometryReader { geo in
                            ZStack(alignment: .leading) {
                                Capsule().fill(.white.opacity(0.4)).frame(height: 3)
                                Capsule().fill(.white)
                                    .frame(width: i < currentIndex ? geo.size.width : (i == currentIndex ? geo.size.width * progress : 0), height: 3)
                            }
                        }
                        .frame(height: 3)
                    }
                }
                .padding(.horizontal, 16)
                .padding(.top, 60)

                // Header
                HStack(spacing: 10) {
                    AsyncAvatarView(name: group.userName, url: group.avatarUrl, size: 36)
                    Text(group.userName).font(.subheadline.bold()).foregroundStyle(.white)
                    Spacer()
                    Button { onClose() } label: {
                        Image(systemName: "xmark").foregroundStyle(.white).font(.title3)
                    }
                }
                .padding(.horizontal, 16)
                .padding(.top, 8)

                Spacer()
            }

            // Tap zones
            HStack(spacing: 0) {
                Color.clear.frame(maxWidth: .infinity).contentShape(Rectangle())
                    .onTapGesture { goBack() }
                Color.clear.frame(maxWidth: .infinity).contentShape(Rectangle())
                    .onTapGesture { goNext() }
            }
        }
        .onAppear { startProgress() }
        .preferredColorScheme(.dark)
    }

    private func startProgress() {
        progress = 0
        withAnimation(.linear(duration: Double(duration))) { progress = 1 }
        DispatchQueue.main.asyncAfter(deadline: .now() + Double(duration)) { goNext() }
    }

    private func goNext() {
        if currentIndex < group.stories.count - 1 {
            currentIndex += 1
            startProgress()
        } else {
            onClose()
        }
    }

    private func goBack() {
        if currentIndex > 0 { currentIndex -= 1; startProgress() }
    }
}

// MARK: - ViewModel & Models

struct StoryGroup: Identifiable {
    let id: String
    let userId: String
    let userName: String
    var avatarUrl: String?
    var stories: [Story]
    var isViewed: Bool
}

@MainActor
final class StoriesViewModel: ObservableObject {
    @Published var groups: [StoryGroup] = []
    @Published var isLoading = false

    private let api = APIClient.shared

    func load() async {
        isLoading = true
        defer { isLoading = false }
        do {
            let stories: [Story] = try await api.request(Endpoint("/stories"))
            var map: [String: StoryGroup] = [:]
            for story in stories {
                guard let user = story.user else { continue }
                var group = map[user.id] ?? StoryGroup(id: user.id, userId: user.id, userName: user.fullName, avatarUrl: user.avatarUrl, stories: [], isViewed: false)
                group.stories.append(story)
                map[user.id] = group
            }
            groups = Array(map.values)
        } catch { /* ignore */ }
    }

    func createStory(item: PhotosPickerItem?) async {
        guard let item, let data = try? await item.loadTransferable(type: Data.self) else { return }
        var form = MultipartForm()
        form.addFile("file", filename: "story.jpg", mimeType: "image/jpeg", data: data)
        do {
            let _: Story = try await api.upload(Endpoint("/stories", method: .post), multipart: form)
            await load()
        } catch { /* ignore */ }
    }
}
