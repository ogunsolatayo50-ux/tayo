import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-2xl w-full text-center">
        <div className="mb-8 inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-500 text-4xl shadow-2xl shadow-blue-500/30">
          💬
        </div>
        <h1 className="text-5xl md:text-6xl font-bold mb-4 bg-gradient-to-br from-blue-400 to-purple-400 bg-clip-text text-transparent">
          Welcome to Babble
        </h1>
        <p className="text-lg text-slate-400 mb-10 max-w-lg mx-auto">
          Secure messaging with end-to-end encryption, voice transcription, and
          intelligent organization.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/register"
            className="btn-primary inline-block w-full sm:w-auto text-center"
          >
            Get started
          </Link>
          <Link
            href="/login"
            className="text-slate-300 hover:text-white px-6 py-2.5 transition-colors"
          >
            Sign in →
          </Link>
        </div>
      </div>
    </main>
  );
}
