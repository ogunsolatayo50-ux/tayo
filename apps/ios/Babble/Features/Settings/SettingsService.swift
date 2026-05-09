import Foundation

final class SettingsService {
    static let shared = SettingsService()
    private init() {}

    private let defaults = UserDefaults.standard

    var languageCode: String {
        get { defaults.string(forKey: "babble.language") ?? Locale.current.language.languageCode?.identifier ?? "en" }
        set { defaults.set(newValue, forKey: "babble.language") }
    }

    var themeCode: String {
        get { defaults.string(forKey: "babble.theme") ?? "system" }
        set { defaults.set(newValue, forKey: "babble.theme") }
    }

    var notificationsEnabled: Bool {
        get { defaults.bool(forKey: "babble.notifications") }
        set { defaults.set(newValue, forKey: "babble.notifications") }
    }

    var biometricEnabled: Bool {
        get { defaults.bool(forKey: "babble.biometric") }
        set { defaults.set(newValue, forKey: "babble.biometric") }
    }
}

// MARK: - Locale Config (22 languages)

struct LanguageOption: Identifiable {
    let id: String
    let code: String
    let label: String
    let english: String
    let flag: String
    let isRTL: Bool
}

enum LocaleConfig {
    static let languages: [LanguageOption] = [
        .init(id: "en",  code: "en",  label: "English",          english: "English",          flag: "🇬🇧", isRTL: false),
        .init(id: "ar",  code: "ar",  label: "العربية",           english: "Arabic",           flag: "🇸🇦", isRTL: true),
        .init(id: "de",  code: "de",  label: "Deutsch",           english: "German",           flag: "🇩🇪", isRTL: false),
        .init(id: "es",  code: "es",  label: "Español",           english: "Spanish",          flag: "🇪🇸", isRTL: false),
        .init(id: "fr",  code: "fr",  label: "Français",          english: "French",           flag: "🇫🇷", isRTL: false),
        .init(id: "he",  code: "he",  label: "עברית",             english: "Hebrew",           flag: "🇮🇱", isRTL: true),
        .init(id: "hi",  code: "hi",  label: "हिन्दी",             english: "Hindi",            flag: "🇮🇳", isRTL: false),
        .init(id: "id",  code: "id",  label: "Bahasa Indonesia",  english: "Indonesian",       flag: "🇮🇩", isRTL: false),
        .init(id: "it",  code: "it",  label: "Italiano",          english: "Italian",          flag: "🇮🇹", isRTL: false),
        .init(id: "ja",  code: "ja",  label: "日本語",             english: "Japanese",         flag: "🇯🇵", isRTL: false),
        .init(id: "ko",  code: "ko",  label: "한국어",             english: "Korean",           flag: "🇰🇷", isRTL: false),
        .init(id: "nl",  code: "nl",  label: "Nederlands",        english: "Dutch",            flag: "🇳🇱", isRTL: false),
        .init(id: "pcm", code: "pcm", label: "Naija",             english: "Nigerian Pidgin",  flag: "🇳🇬", isRTL: false),
        .init(id: "pl",  code: "pl",  label: "Polski",            english: "Polish",           flag: "🇵🇱", isRTL: false),
        .init(id: "pt",  code: "pt",  label: "Português",         english: "Portuguese",       flag: "🇵🇹", isRTL: false),
        .init(id: "ru",  code: "ru",  label: "Русский",           english: "Russian",          flag: "🇷🇺", isRTL: false),
        .init(id: "sw",  code: "sw",  label: "Kiswahili",         english: "Swahili",          flag: "🇰🇪", isRTL: false),
        .init(id: "tr",  code: "tr",  label: "Türkçe",            english: "Turkish",          flag: "🇹🇷", isRTL: false),
        .init(id: "uk",  code: "uk",  label: "Українська",        english: "Ukrainian",        flag: "🇺🇦", isRTL: false),
        .init(id: "vi",  code: "vi",  label: "Tiếng Việt",        english: "Vietnamese",       flag: "🇻🇳", isRTL: false),
        .init(id: "yo",  code: "yo",  label: "Yorùbá",            english: "Yoruba",           flag: "🇳🇬", isRTL: false),
        .init(id: "zh",  code: "zh",  label: "中文",               english: "Chinese",          flag: "🇨🇳", isRTL: false),
    ]

    static func language(for code: String) -> LanguageOption? {
        languages.first { $0.code == code }
    }
}
