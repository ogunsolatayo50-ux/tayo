import SwiftUI

enum TaredTheme {
    enum Colors {
        static let backgroundPrimary = Color(red: 0.027, green: 0.067, blue: 0.122)
        static let backgroundSecondary = Color(red: 0.043, green: 0.114, blue: 0.2)
        static let surfacePrimary = Color(red: 0.063, green: 0.149, blue: 0.247)
        static let surfaceRaised = Color(red: 0.09, green: 0.212, blue: 0.329)
        static let textPrimary = Color(red: 0.953, green: 0.973, blue: 1)
        static let textSecondary = Color(red: 0.663, green: 0.745, blue: 0.839)
        static let accentPrimary = Color(red: 0.267, green: 0.718, blue: 1)
        static let accentSecondary = Color(red: 1, green: 0.604, blue: 0.239)
        static let success = Color(red: 0.302, green: 0.902, blue: 0.659)
        static let borderSoft = Color(red: 0.51, green: 0.745, blue: 1).opacity(0.22)
    }

    enum Radius {
        static let card: CGFloat = 22
        static let bubble: CGFloat = 20
        static let control: CGFloat = 16
    }

    enum Spacing {
        static let xs: CGFloat = 6
        static let sm: CGFloat = 10
        static let md: CGFloat = 16
        static let lg: CGFloat = 24
        static let xl: CGFloat = 32
    }

    enum Typography {
        static let title = Font.system(.largeTitle, design: .rounded).weight(.bold)
        static let sectionTitle = Font.system(.title3, design: .rounded).weight(.semibold)
        static let body = Font.system(.body, design: .default)
        static let caption = Font.system(.caption, design: .default).weight(.medium)
    }
}

