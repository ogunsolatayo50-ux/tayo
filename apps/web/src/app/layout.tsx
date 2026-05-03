import "./globals.css";
import type { Metadata } from "next";
import AuthProvider from "@/components/auth/AuthProvider";
import CallProvider from "@/components/calls/CallProvider";
import AppSettingsProvider from "@/components/settings/AppSettingsProvider";
import I18nProvider from "@/components/i18n/I18nProvider";

export const metadata: Metadata = {
  title: "Babble",
  description: "Messaging app",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <AuthProvider>
          <AppSettingsProvider>
            <I18nProvider>
              <CallProvider>{children}</CallProvider>
            </I18nProvider>
          </AppSettingsProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
