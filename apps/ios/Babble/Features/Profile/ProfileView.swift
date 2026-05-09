import SwiftUI
import PhotosUI

struct ProfileView: View {
    @EnvironmentObject private var appState: AppState
    @StateObject private var vm = ProfileViewModel()
    @State private var photoItem: PhotosPickerItem?

    var body: some View {
        Form {
            // Avatar
            Section {
                HStack {
                    Spacer()
                    PhotosPicker(selection: $photoItem, matching: .images) {
                        ZStack(alignment: .bottomTrailing) {
                            AsyncAvatarView(name: vm.fullName, url: vm.avatarUrl, size: 96)
                            Image(systemName: "camera.fill")
                                .font(.caption)
                                .padding(6)
                                .background(Color("Accent"))
                                .foregroundStyle(.white)
                                .clipShape(Circle())
                                .offset(x: 4, y: 4)
                        }
                    }
                    .onChange(of: photoItem) { _, item in
                        Task { await vm.uploadAvatar(item: item) }
                    }
                    Spacer()
                }
                .listRowBackground(Color.clear)
            }

            // Editable fields
            Section("Profile") {
                LabeledTextField("Full name", text: $vm.fullName, icon: "person")
                LabeledTextField("Username", text: $vm.username, icon: "at")
                    .autocorrectionDisabled()
                    .textInputAutocapitalization(.never)
                LabeledTextField("Bio", text: $vm.bio, icon: "text.alignleft", multiline: true)
            }

            Section("Contact") {
                LabeledContent("Phone number", value: vm.phoneNumber)
            }

            if let err = vm.errorMessage {
                Section { ErrorBanner(message: err) }
            }

            Section {
                Button("Save Changes") {
                    Task { await vm.saveProfile() }
                }
                .disabled(vm.isSaving)
                .frame(maxWidth: .infinity)
                .foregroundStyle(Color("Accent"))
                .fontWeight(.semibold)
            }
        }
        .navigationTitle("Edit Profile")
        .overlay(loadingOverlay)
        .task { vm.load(from: appState.currentUser) }
    }

    @ViewBuilder
    private var loadingOverlay: some View {
        if vm.isSaving || vm.isUploadingAvatar {
            ZStack {
                Color.black.opacity(0.3).ignoresSafeArea()
                ProgressView(vm.isSaving ? "Saving…" : "Uploading…")
                    .padding(20)
                    .background(.regularMaterial)
                    .clipShape(RoundedRectangle(cornerRadius: 14))
            }
        }
    }
}

// MARK: - Labeled Text Field

struct LabeledTextField: View {
    let label: String
    @Binding var text: String
    let icon: String
    var multiline = false

    init(_ label: String, text: Binding<String>, icon: String, multiline: Bool = false) {
        self.label = label
        self._text = text
        self.icon = icon
        self.multiline = multiline
    }

    var body: some View {
        HStack(alignment: multiline ? .top : .center, spacing: 12) {
            Image(systemName: icon)
                .foregroundStyle(Color("Accent"))
                .frame(width: 20)
                .padding(.top, multiline ? 4 : 0)
            if multiline {
                TextEditor(text: $text)
                    .frame(minHeight: 80)
            } else {
                TextField(label, text: $text)
            }
        }
    }
}

// MARK: - ViewModel

@MainActor
final class ProfileViewModel: ObservableObject {
    @Published var fullName = ""
    @Published var username = ""
    @Published var bio = ""
    @Published var phoneNumber = ""
    @Published var avatarUrl: String?
    @Published var isSaving = false
    @Published var isUploadingAvatar = false
    @Published var errorMessage: String?

    private let api = APIClient.shared

    func load(from user: User?) {
        guard let user else { return }
        fullName = user.fullName
        username = user.username ?? ""
        bio = user.bio ?? ""
        phoneNumber = user.phoneNumber
        avatarUrl = user.avatarUrl
    }

    func saveProfile() async {
        isSaving = true; errorMessage = nil
        struct Body: Encodable { let fullName: String; let username: String?; let bio: String? }
        do {
            let _: User = try await api.request(
                Endpoint("/users/me", method: .patch,
                         body: Body(fullName: fullName.trimmingCharacters(in: .whitespaces),
                                    username: username.isEmpty ? nil : username.trimmingCharacters(in: .whitespaces),
                                    bio: bio.isEmpty ? nil : bio.trimmingCharacters(in: .whitespaces)))
            )
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
        isSaving = false
    }

    func uploadAvatar(item: PhotosPickerItem?) async {
        guard let item else { return }
        isUploadingAvatar = true; errorMessage = nil
        do {
            guard let data = try await item.loadTransferable(type: Data.self) else { return }
            var form = MultipartForm()
            form.addFile("file", filename: "avatar.jpg", mimeType: "image/jpeg", data: data)
            let user: User = try await api.upload(Endpoint("/users/avatar", method: .post), multipart: form)
            avatarUrl = user.avatarUrl
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
        isUploadingAvatar = false
    }
}
