import SwiftUI

enum AppTab: String, CaseIterable, Identifiable {
    case chats
    case stories
    case calls
    case profile

    var id: String { rawValue }

    var title: String {
        switch self {
        case .chats:
            "Chats"
        case .stories:
            "Stories"
        case .calls:
            "Calls"
        case .profile:
            "Profile"
        }
    }

    var systemImage: String {
        switch self {
        case .chats:
            "bubble.left.and.bubble.right.fill"
        case .stories:
            "circle.grid.2x2.fill"
        case .calls:
            "video.fill"
        case .profile:
            "person.crop.circle.fill"
        }
    }

    @ViewBuilder
    var rootView: some View {
        switch self {
        case .chats:
            ChatListView()
        case .stories:
            StoriesView()
        case .calls:
            CallsView()
        case .profile:
            ProfileSettingsView()
        }
    }
}

