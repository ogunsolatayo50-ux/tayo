'use client';

import { useEffect, useState, FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { users as usersApi, tokenStorage, ApiError } from '../../lib/api';
import { useAuthStore } from '../../lib/store';

export default function ProfilePage() {
  const router = useRouter();
  const setUser = useAuthStore((s) => s.setUser);
  const hydrate = useAuthStore((s) => s.hydrate);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    bio: '',
    avatar_url: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!isHydrated) return;
    if (!tokenStorage.getAccess()) {
      router.replace('/login');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const me = await usersApi.me();
        if (cancelled) return;
        setForm({
          first_name: me.first_name ?? '',
          last_name: me.last_name ?? '',
          bio: me.bio ?? '',
          avatar_url: me.avatar_url ?? '',
        });
        setUser(me);
        tokenStorage.setUser(me);
      } catch (err) {
        if (!cancelled)
          setError(err instanceof Error ? err.message : 'Failed to load');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isHydrated, router, setUser]);

  function update(field: keyof typeof form) {
    return (
      e:
        | React.ChangeEvent<HTMLInputElement>
        | React.ChangeEvent<HTMLTextAreaElement>,
    ) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    setSaving(true);
    try {
      const updated = await usersApi.updateMe({
        first_name: form.first_name.trim() || undefined,
        last_name: form.last_name.trim() || undefined,
        bio: form.bio.trim() || undefined,
        avatar_url: form.avatar_url.trim() || undefined,
      });
      setUser(updated);
      tokenStorage.setUser(updated);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 2500);
    } catch (err) {
      if (err instanceof ApiError) setError(err.message);
      else setError('Failed to save profile');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-6 py-10">
      <div className="glass w-full max-w-md p-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold">Profile</h1>
          <Link
            href="/chats"
            className="text-sm text-blue-400 hover:text-blue-300"
          >
            ← Back to chats
          </Link>
        </div>

        {loading ? (
          <div className="text-center text-slate-500 py-8">Loading…</div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="first_name">
                  First name
                </label>
                <input
                  id="first_name"
                  className="input"
                  type="text"
                  value={form.first_name}
                  onChange={update('first_name')}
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
                  value={form.last_name}
                  onChange={update('last_name')}
                />
              </div>
            </div>

            <div>
              <label className="label" htmlFor="avatar_url">
                Avatar URL
              </label>
              <input
                id="avatar_url"
                className="input"
                type="url"
                placeholder="https://…"
                value={form.avatar_url}
                onChange={update('avatar_url')}
              />
            </div>

            <div>
              <label className="label" htmlFor="bio">
                Bio
              </label>
              <textarea
                id="bio"
                className="input"
                rows={4}
                value={form.bio}
                onChange={update('bio')}
                maxLength={2000}
              />
              <div className="text-xs text-slate-500 mt-1 text-right">
                {form.bio.length}/2000
              </div>
            </div>

            {error && (
              <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-md px-3 py-2">
                {error}
              </div>
            )}
            {success && (
              <div className="text-sm text-green-400 bg-green-500/10 border border-green-500/20 rounded-md px-3 py-2">
                Profile updated ✓
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="btn-primary w-full"
            >
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
