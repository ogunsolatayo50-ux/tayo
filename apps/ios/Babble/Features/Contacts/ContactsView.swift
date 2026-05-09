import SwiftUI
import Contacts

struct ContactsView: View {
    @StateObject private var vm = ContactsViewModel()

    var body: some View {
        NavigationStack {
            List {
                if !vm.babbleContacts.isEmpty {
                    Section("On Babble (\(vm.babbleContacts.count))") {
                        ForEach(vm.babbleContacts) { contact in
                            ContactRow(contact: contact, onChat: { Task { await vm.startChat(with: contact) } })
                        }
                    }
                }
                if !vm.otherContacts.isEmpty {
                    Section("Invite to Babble (\(vm.otherContacts.count))") {
                        ForEach(vm.otherContacts) { contact in
                            ContactRow(contact: contact, onInvite: { Task { await vm.invite(contact) } })
                        }
                    }
                }
            }
            .navigationTitle("Contacts")
            .searchable(text: $vm.searchQuery, prompt: "Search contacts")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { Task { await vm.syncContacts() } } label: {
                        if vm.isSyncing { ProgressView() } else { Image(systemName: "arrow.triangle.2.circlepath") }
                    }
                }
            }
            .overlay {
                if vm.isLoading { ProgressView() }
                else if vm.contacts.isEmpty {
                    ContentUnavailableView(
                        "No Contacts",
                        systemImage: "person.2",
                        description: Text("Tap ↻ to sync your phone contacts")
                    )
                }
            }
            .navigationDestination(isPresented: $vm.showChat) {
                if let chat = vm.chatToOpen { ChatDetailView(chat: chat) }
            }
        }
        .task { await vm.load() }
    }
}

// MARK: - Contact Row

struct ContactRow: View {
    let contact: Contact
    var onChat: (() -> Void)? = nil
    var onInvite: (() -> Void)? = nil

    var body: some View {
        HStack(spacing: 12) {
            AsyncAvatarView(name: contact.name, url: contact.contactUser?.avatarUrl, size: 44)
            VStack(alignment: .leading, spacing: 2) {
                Text(contact.name).font(.headline)
                Text(contact.phoneNumber).font(.subheadline).foregroundStyle(.secondary)
                if !contact.isOnBabble {
                    Text("Not on Babble yet").font(.caption).foregroundStyle(.tertiary)
                }
            }
            Spacer()
            if let onChat {
                Button(action: onChat) {
                    Image(systemName: "message.fill")
                        .padding(8)
                        .background(Color("Accent").opacity(0.12))
                        .foregroundStyle(Color("Accent"))
                        .clipShape(Circle())
                }
            } else if let onInvite {
                Button(action: onInvite) {
                    Text(contact.inviteStatus == "pending" ? "Invited" : "Invite")
                        .font(.caption.bold())
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .background(Color(.systemGray5))
                        .clipShape(Capsule())
                }
                .disabled(contact.inviteStatus == "pending")
            }
        }
    }
}

// MARK: - ViewModel

@MainActor
final class ContactsViewModel: ObservableObject {
    @Published var contacts: [Contact] = []
    @Published var searchQuery = ""
    @Published var isLoading = false
    @Published var isSyncing = false
    @Published var showChat = false
    @Published var chatToOpen: Chat?

    var filteredContacts: [Contact] {
        guard !searchQuery.isEmpty else { return contacts }
        return contacts.filter {
            $0.name.localizedCaseInsensitiveContains(searchQuery) ||
            $0.phoneNumber.contains(searchQuery)
        }
    }

    var babbleContacts: [Contact] { filteredContacts.filter { $0.isOnBabble } }
    var otherContacts: [Contact] { filteredContacts.filter { !$0.isOnBabble } }

    private let api = APIClient.shared

    func load() async {
        isLoading = true
        defer { isLoading = false }
        do { contacts = try await api.request(Endpoint("/contacts")) }
        catch { /* ignore */ }
    }

    func syncContacts() async {
        let status = await CNContactStore().requestAccess(for: .contacts)
        guard case .success(true) = Result(catching: { status }) else { return }

        isSyncing = true
        defer { isSyncing = false }

        let store = CNContactStore()
        let keys = [CNContactGivenNameKey, CNContactFamilyNameKey, CNContactPhoneNumbersKey] as [CNKeyDescriptor]
        let request = CNContactFetchRequest(keysToFetch: keys)

        var mapped: [[String: String]] = []
        try? store.enumerateContacts(with: request) { contact, _ in
            let name = [contact.givenName, contact.familyName].joined(separator: " ").trimmingCharacters(in: .whitespaces)
            for phone in contact.phoneNumbers {
                mapped.append(["name": name.isEmpty ? "Unknown" : name, "phoneNumber": phone.value.stringValue])
            }
        }

        struct SyncBody: Encodable { let contacts: [[String: String]] }
        do {
            struct SyncResult: Decodable { let contacts: [Contact] }
            let result: SyncResult = try await api.request(
                Endpoint("/contacts/sync", method: .post, body: SyncBody(contacts: Array(mapped.prefix(500))))
            )
            contacts = result.contacts
        } catch { /* ignore */ }
    }

    func startChat(with contact: Contact) async {
        guard let userId = contact.contactUserId else { return }
        struct Body: Encodable { let name: String; let isGroup: Bool; let members: [String] }
        do {
            chatToOpen = try await api.request(
                Endpoint("/chats", method: .post, body: Body(name: contact.name, isGroup: false, members: [userId]))
            )
            showChat = true
        } catch { /* ignore */ }
    }

    func invite(_ contact: Contact) async {
        do {
            try await api.requestEmpty(Endpoint("/contacts/\(contact.id)/invite", method: .post))
            if let idx = contacts.firstIndex(where: { $0.id == contact.id }) {
                contacts[idx].inviteStatus = "pending"
            }
        } catch { /* ignore */ }
    }
}

private extension CNContactStore {
    func requestAccess(for type: CNEntityType) async -> Bool {
        await withCheckedContinuation { cont in
            requestAccess(for: type) { granted, _ in cont.resume(returning: granted) }
        }
    }
}
