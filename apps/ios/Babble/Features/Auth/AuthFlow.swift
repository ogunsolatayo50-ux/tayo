import SwiftUI

// MARK: - Auth Flow Navigator

struct AuthFlow: View {
    @EnvironmentObject private var appState: AppState
    @State private var path = NavigationPath()

    var body: some View {
        NavigationStack(path: $path) {
            LoginView(path: $path)
                .navigationDestination(for: AuthRoute.self) { route in
                    switch route {
                    case .signup:       SignupView(path: $path)
                    case .otp(let p):   OTPView(path: $path, phoneNumber: p)
                    }
                }
        }
        .tint(Color("Accent"))
    }
}

enum AuthRoute: Hashable {
    case signup
    case otp(phoneNumber: String)
}

// MARK: - Login View

struct LoginView: View {
    @Binding var path: NavigationPath
    @EnvironmentObject private var appState: AppState
    @StateObject private var vm = AuthViewModel()
    @FocusState private var focused: Field?

    enum Field { case identifier, password }

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                // Hero
                BrandHero()

                // Card
                VStack(spacing: 20) {
                    Text("Welcome back")
                        .font(.title2.weight(.heavy))
                        .frame(maxWidth: .infinity, alignment: .leading)

                    // Identifier field
                    BabbleField("Phone or username", text: $vm.identifier, icon: "person.fill")
                        .keyboardType(.emailAddress)
                        .autocorrectionDisabled()
                        .textInputAutocapitalization(.never)
                        .focused($focused, equals: .identifier)
                        .submitLabel(.next)
                        .onSubmit { focused = .password }

                    // Password field
                    BabbleSecureField("Password (optional)", text: $vm.password, show: $vm.showPassword)
                        .focused($focused, equals: .password)
                        .submitLabel(.go)
                        .onSubmit { Task { await vm.login() } }

                    // Error
                    if let err = vm.errorMessage {
                        ErrorBanner(message: err)
                    }

                    // Login button
                    PrimaryButton("Log In", isLoading: vm.isLoading) {
                        Task { await vm.login() }
                    }

                    // Biometric
                    BiometricButton { Task { await vm.loginWithBiometric() } }

                    Divider()

                    // OTP alternative
                    Button("Use phone OTP instead") {
                        guard !vm.identifier.isEmpty else { return }
                        path.append(AuthRoute.otp(phoneNumber: vm.identifier))
                    }
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Color("Accent"))
                }
                .padding(24)
                .background(Color(.systemBackground))
                .clipShape(RoundedRectangle(cornerRadius: 24))
                .shadow(color: .black.opacity(0.08), radius: 16, y: 4)
                .padding(.horizontal, 20)

                // Sign up link
                HStack {
                    Text("Don't have an account?")
                        .foregroundStyle(.secondary)
                    Button("Sign Up") { path.append(AuthRoute.signup) }
                        .fontWeight(.bold)
                        .foregroundStyle(Color("Accent"))
                }
                .font(.subheadline)
                .padding(.top, 24)
            }
            .padding(.bottom, 40)
        }
        .background(Color(.systemGroupedBackground))
        .navigationBarHidden(true)
        .onAppear {
            vm.onLoginSuccess = { user, access, refresh in
                appState.login(user: user, accessToken: access, refreshToken: refresh)
            }
        }
    }
}

// MARK: - Signup View

struct SignupView: View {
    @Binding var path: NavigationPath
    @EnvironmentObject private var appState: AppState
    @StateObject private var vm = AuthViewModel()

    var body: some View {
        ScrollView {
            VStack(spacing: 20) {
                Text("Create Account")
                    .font(.title.weight(.heavy))
                    .frame(maxWidth: .infinity, alignment: .leading)
                Text("Register with your name and phone number.")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity, alignment: .leading)

                BabbleField("Full name", text: $vm.fullName, icon: "person.fill")
                    .textContentType(.name)
                BabbleField("Phone (+1234567890)", text: $vm.phoneNumber, icon: "phone.fill")
                    .keyboardType(.phonePad)
                BabbleField("Username (optional)", text: $vm.username, icon: "at")
                    .autocorrectionDisabled()
                    .textInputAutocapitalization(.never)
                BabbleSecureField("Password (optional)", text: $vm.password, show: $vm.showPassword)

                if let err = vm.errorMessage { ErrorBanner(message: err) }

                PrimaryButton("Create Account", isLoading: vm.isLoading) {
                    Task { await vm.signup() }
                }
            }
            .padding(24)
        }
        .background(Color(.systemGroupedBackground))
        .navigationTitle("Sign Up")
        .onAppear {
            vm.onLoginSuccess = { user, access, refresh in
                appState.login(user: user, accessToken: access, refreshToken: refresh)
            }
        }
    }
}

// MARK: - OTP View

struct OTPView: View {
    @Binding var path: NavigationPath
    @EnvironmentObject private var appState: AppState
    @StateObject private var vm = AuthViewModel()
    let phoneNumber: String
    @State private var countdown = 60
    @State private var timer: Timer?

    var body: some View {
        VStack(spacing: 24) {
            Image(systemName: "shield.checkered")
                .font(.system(size: 56))
                .foregroundStyle(Color("Accent"))

            Text("Verify Phone")
                .font(.title.weight(.heavy))

            Text("We sent a 6-digit code to\n\(phoneNumber)")
                .multilineTextAlignment(.center)
                .foregroundStyle(.secondary)

            // OTP digit boxes
            OTPInputView(otp: $vm.otp)

            if let err = vm.errorMessage { ErrorBanner(message: err) }

            PrimaryButton("Verify", isLoading: vm.isLoading) {
                Task { await vm.verifyOTP() }
            }
            .disabled(vm.otp.count < 6)

            // Resend
            Group {
                if countdown > 0 {
                    Text("Resend code in \(countdown)s")
                        .foregroundStyle(.secondary)
                } else {
                    Button("Resend code") {
                        Task {
                            vm.phoneNumber = phoneNumber
                            await vm.sendOTP()
                            countdown = 60
                            startTimer()
                        }
                    }
                    .foregroundStyle(Color("Accent"))
                }
            }
            .font(.subheadline.weight(.semibold))
        }
        .padding(24)
        .background(Color(.systemGroupedBackground))
        .navigationTitle("Verify")
        .onAppear {
            vm.phoneNumber = phoneNumber
            vm.onLoginSuccess = { user, access, refresh in
                appState.login(user: user, accessToken: access, refreshToken: refresh)
            }
            Task { await vm.sendOTP() }
            startTimer()
        }
        .onDisappear { timer?.invalidate() }
    }

    private func startTimer() {
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { _ in
            if countdown > 0 { countdown -= 1 } else { timer?.invalidate() }
        }
    }
}

// MARK: - OTP Input

struct OTPInputView: View {
    @Binding var otp: String
    private let length = 6
    @FocusState private var isFocused: Bool

    var body: some View {
        ZStack {
            // Hidden text field
            TextField("", text: $otp)
                .keyboardType(.numberPad)
                .focused($isFocused)
                .opacity(0)
                .frame(width: 1, height: 1)
                .onChange(of: otp) { _, val in
                    otp = String(val.filter(\.isNumber).prefix(length))
                }

            // Digit boxes
            HStack(spacing: 10) {
                ForEach(0..<length, id: \.self) { i in
                    let char = otp.count > i ? String(otp[otp.index(otp.startIndex, offsetBy: i)]) : ""
                    Text(char)
                        .font(.title.monospacedDigit().bold())
                        .frame(width: 48, height: 58)
                        .background(Color(.secondarySystemBackground))
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                        .overlay(
                            RoundedRectangle(cornerRadius: 12)
                                .stroke(otp.count == i ? Color("Accent") : Color.clear, lineWidth: 2)
                        )
                }
            }
            .onTapGesture { isFocused = true }
        }
        .onAppear { isFocused = true }
    }
}

// MARK: - Shared UI Components

struct BrandHero: View {
    var body: some View {
        VStack(spacing: 8) {
            RoundedRectangle(cornerRadius: 24)
                .fill(Color("Accent"))
                .frame(width: 80, height: 80)
                .overlay(
                    Image(systemName: "bubble.left.and.bubble.right.fill")
                        .font(.system(size: 36))
                        .foregroundStyle(.white)
                )
            Text("Babble")
                .font(.largeTitle.weight(.black))
            Text("Talk freely")
                .font(.subheadline)
                .foregroundStyle(.secondary)
        }
        .padding(.vertical, 40)
    }
}

struct BabbleField: View {
    let placeholder: String
    @Binding var text: String
    let icon: String

    init(_ placeholder: String, text: Binding<String>, icon: String) {
        self.placeholder = placeholder
        self._text = text
        self.icon = icon
    }

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: icon)
                .foregroundStyle(Color("Accent"))
                .frame(width: 20)
            TextField(placeholder, text: $text)
        }
        .padding(14)
        .background(Color(.secondarySystemBackground))
        .clipShape(RoundedRectangle(cornerRadius: 14))
    }
}

struct BabbleSecureField: View {
    let placeholder: String
    @Binding var text: String
    @Binding var show: Bool

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: "lock.fill")
                .foregroundStyle(Color("Accent"))
                .frame(width: 20)
            Group {
                if show { TextField(placeholder, text: $text) }
                else { SecureField(placeholder, text: $text) }
            }
            Button { show.toggle() } label: {
                Image(systemName: show ? "eye.slash" : "eye")
                    .foregroundStyle(.secondary)
            }
        }
        .padding(14)
        .background(Color(.secondarySystemBackground))
        .clipShape(RoundedRectangle(cornerRadius: 14))
    }
}

struct PrimaryButton: View {
    let title: String
    let isLoading: Bool
    let action: () -> Void

    init(_ title: String, isLoading: Bool = false, action: @escaping () -> Void) {
        self.title = title
        self.isLoading = isLoading
        self.action = action
    }

    var body: some View {
        Button(action: action) {
            Group {
                if isLoading { ProgressView().tint(.white) }
                else { Text(title).fontWeight(.bold) }
            }
            .frame(maxWidth: .infinity)
            .frame(height: 52)
        }
        .buttonStyle(.borderedProminent)
        .tint(Color("Accent"))
        .clipShape(RoundedRectangle(cornerRadius: 14))
        .disabled(isLoading)
    }
}

struct ErrorBanner: View {
    let message: String
    var body: some View {
        Text(message)
            .font(.subheadline)
            .foregroundStyle(.red)
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.red.opacity(0.08))
            .clipShape(RoundedRectangle(cornerRadius: 12))
    }
}

struct BiometricButton: View {
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            Label("Use Face ID / Touch ID", systemImage: "faceid")
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(Color("Accent"))
                .frame(maxWidth: .infinity)
                .frame(height: 48)
                .background(Color("Accent").opacity(0.08))
                .clipShape(RoundedRectangle(cornerRadius: 14))
        }
    }
}
