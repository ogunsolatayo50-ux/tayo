'use client';

import { useEffect, useState } from 'react';
import { messages as messagesApi, Reaction } from '../lib/api';
import { useAuthStore } from '../lib/store';

const QUICK_EMOJI = ['👍', '❤️', '😂', '🎉', '🔥', '👀'];

interface Props {
  messageId: string;
  /** Total reaction count from the message — used to know whether to even fetch */
  reactionCount: number;
  isMine: boolean;
}

interface ReactionGroup {
  emoji: string;
  count: number;
  byMe: boolean;
}

export default function MessageReactions({
  messageId,
  reactionCount,
  isMine,
}: Props) {
  const me = useAuthStore((s) => s.user);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [showPicker, setShowPicker] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (reactionCount === 0) {
      setReactions([]);
      setLoaded(true);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const list = await messagesApi.listReactions(messageId);
        if (!cancelled) {
          setReactions(list);
          setLoaded(true);
        }
      } catch {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [messageId, reactionCount]);

  // Listen for realtime reaction events
  useEffect(() => {
    function onEvent(ev: Event) {
      const detail = (ev as CustomEvent).detail as {
        kind: 'added' | 'removed';
        message_id: string;
        user_id: string;
        emoji: string;
        reaction?: { id: string; created_at: string };
      };
      if (detail.message_id !== messageId) return;
      if (detail.kind === 'added') {
        setReactions((rs) => {
          if (
            rs.some(
              (r) => r.user_id === detail.user_id && r.emoji === detail.emoji,
            )
          )
            return rs;
          return [
            ...rs,
            {
              id: detail.reaction?.id ?? `rt-${Date.now()}`,
              message_id: detail.message_id,
              user_id: detail.user_id,
              emoji: detail.emoji,
              created_at: detail.reaction?.created_at ?? new Date().toISOString(),
            },
          ];
        });
      } else {
        setReactions((rs) =>
          rs.filter(
            (r) => !(r.user_id === detail.user_id && r.emoji === detail.emoji),
          ),
        );
      }
    }
    window.addEventListener('babble:reaction', onEvent);
    return () => window.removeEventListener('babble:reaction', onEvent);
  }, [messageId]);

  // Group by emoji
  const groups: ReactionGroup[] = Array.from(
    reactions.reduce((m, r) => {
      const g = m.get(r.emoji) ?? { emoji: r.emoji, count: 0, byMe: false };
      g.count += 1;
      if (r.user_id === me?.id) g.byMe = true;
      m.set(r.emoji, g);
      return m;
    }, new Map<string, ReactionGroup>()),
  ).map(([, g]) => g);

  async function toggleReaction(emoji: string) {
    if (!me) return;
    const existing = reactions.find(
      (r) => r.emoji === emoji && r.user_id === me.id,
    );
    if (existing) {
      // Optimistic remove
      setReactions((rs) =>
        rs.filter((r) => !(r.emoji === emoji && r.user_id === me.id)),
      );
      try {
        await messagesApi.unreact(messageId, emoji);
      } catch {
        // Reload on failure
        const list = await messagesApi.listReactions(messageId);
        setReactions(list);
      }
    } else {
      // Optimistic add
      const optimistic: Reaction = {
        id: `tmp-${Date.now()}`,
        message_id: messageId,
        user_id: me.id,
        emoji,
        created_at: new Date().toISOString(),
      };
      setReactions((rs) => [...rs, optimistic]);
      try {
        const created = await messagesApi.react(messageId, emoji);
        setReactions((rs) => rs.map((r) => (r.id === optimistic.id ? created : r)));
      } catch {
        setReactions((rs) => rs.filter((r) => r.id !== optimistic.id));
      }
    }
    setShowPicker(false);
  }

  if (!loaded && reactionCount > 0) return null;

  return (
    <div className={`flex items-center gap-1 mt-1 ${isMine ? 'justify-end' : 'justify-start'}`}>
      {groups.map((g) => (
        <button
          key={g.emoji}
          onClick={() => toggleReaction(g.emoji)}
          className={`text-xs px-2 py-0.5 rounded-full transition border ${
            g.byMe
              ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
              : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800'
          }`}
        >
          {g.emoji} {g.count}
        </button>
      ))}

      <div className="relative">
        <button
          onClick={() => setShowPicker((v) => !v)}
          className="text-xs w-6 h-6 rounded-full bg-slate-800/60 hover:bg-slate-700 text-slate-400 hover:text-slate-200 flex items-center justify-center border border-slate-700 transition"
          title="React"
        >
          😊
        </button>
        {showPicker && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={() => setShowPicker(false)}
            />
            <div className="absolute bottom-full mb-1 right-0 z-20 bg-slate-800 border border-slate-700 rounded-lg shadow-xl px-2 py-1.5 flex gap-1 animate-fade-in">
              {QUICK_EMOJI.map((e) => (
                <button
                  key={e}
                  onClick={() => toggleReaction(e)}
                  className="text-lg hover:bg-slate-700 rounded p-1 transition"
                >
                  {e}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
