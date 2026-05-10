'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { auth, tokenStorage, ApiError } from '../../lib/api';
import { useAuthStore } from '../../lib/store';

export default function RegisterPage() {
  const router = useRouter();
  const setUser = useAuthStore((s) => s.setUser);
  const [form, setForm] = useState({
    username: '',
    phone_number: '',
    password: '',
    first_name: '',
    last_name: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update(field: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await auth.register({
        username: form.username.trim(),
        phone_number: form.phone_number.trim(),
        password: form.password,
        first_name: form.first_name.trim() || undefined,
        last_name: form.last_name.trim() || undefined,
      });
      tokenStorage.setTokens(result.access_token, result.refresh_token);
      tokenStorage.setUser(result.user);
      setUser(result.user);
      router.push('/chats');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Network error. Is the API running?');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-6 py-10">
      <div className="glass w-full max-w-md p-8 animate-slide-up">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-gradient-to-br from-blue-500 to-purple-500 text-2xl mb-4">
            💬
          </div>
          <h1 className="text-2xl font-bold mb-1">Create your account</h1>
          <p className="text-sm text-slate-400">
            Join Babble in under a minute
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="label" htmlFor="username">
              Username
            </label>
            <input
              id="username"
              className="input"
              type="text"
              autoComplete="username"
              required
              minLength={3}
              value={form.username}
              onChange={update('username')}
              disabled={submitting}
            />
          </div>
          <div>
            <label className="label" htmlFor="phone">
              Phone number
            </label>
            <input
              id="phone"
              className="input"
              type="tel"
              placeholder="+15555550100"
              autoComplete="tel"
              pattern="\+?[1-9]\d{6,14}"
              required
              value={form.phone_number}
              onChange={update('phone_number')}
              disabled={submitting}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="first_name">
                First name
              </label>
              <input
                id="first_name"
                className="input"
                type="text"
                autoComplete="given-name"
                value={form.first_name}
                onChange={update('first_name')}
                disabled={submitting}
              />
            </div>
            <div>
              <label className="label" htmlFor="last_name">
                Last name
              </label>
              <input
                id="last_name"
                className="input"
                type="text"
                autoComplete="family-name"
                value={form.last_name}
                onChange={update('last_name')}
                disabled={submitting}
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="password">
              Password{' '}
              <span className="text-slate-500 font-normal">(min 8 chars)</span>
            </label>
            <input
              id="password"
              className="input"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={form.password}
              onChange={update('password')}
              disabled={submitting}
            />
          </div>

          {error && (
            <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-md px-3 py-2">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full"
          >
            {submitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          Already have an account?{' '}
          <Link
            href="/login"
            className="text-blue-400 hover:text-blue-300 font-medium"
          >
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
