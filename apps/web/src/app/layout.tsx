import type { Metadata } from 'next';
import '../globals.css';

export const metadata: Metadata = {
  title: 'Babble - Messaging App',
  description: 'A secure messaging app with E2EE, voice messaging, and intelligent search',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
