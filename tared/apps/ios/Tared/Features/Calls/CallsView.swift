import SwiftUI

struct CallsView: View {
    var body: some View {
        TaredScreen {
            VStack(spacing: TaredTheme.Spacing.md) {
                TaredGlassCard {
                    VStack(spacing: TaredTheme.Spacing.md) {
                        Image(systemName: "video.fill")
                            .font(.system(size: 56))
                            .foregroundStyle(TaredTheme.Colors.accentPrimary)
                        Text("1:1 Calls")
                            .font(TaredTheme.Typography.sectionTitle)
                        Text("Real WebRTC audio/video calling is non-negotiable Day 4 scope. This screen is a scaffold only.")
                            .font(TaredTheme.Typography.body)
                            .foregroundStyle(TaredTheme.Colors.textSecondary)
                            .multilineTextAlignment(.center)
                    }
                    .frame(maxWidth: .infinity)
                }

                HStack(spacing: TaredTheme.Spacing.md) {
                    TaredGlassCard {
                        Label("Ring", systemImage: "bell.fill")
                            .foregroundStyle(TaredTheme.Colors.textPrimary)
                    }
                    TaredGlassCard {
                        Label("Video", systemImage: "camera.fill")
                            .foregroundStyle(TaredTheme.Colors.textPrimary)
                    }
                }

                Spacer()
            }
        }
    }
}

#Preview {
    CallsView()
}

