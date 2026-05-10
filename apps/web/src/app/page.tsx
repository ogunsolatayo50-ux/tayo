export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">Welcome to Babble 🚀</h1>
        <p className="text-xl text-gray-600 mb-8">
          A secure messaging app with E2EE, voice messaging, and intelligent search
        </p>
        <button className="px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition">
          Get Started
        </button>
      </div>
    </main>
  );
}
