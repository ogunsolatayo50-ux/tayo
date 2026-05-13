import { z } from 'zod';
import { MessageSchema } from './message.schema';

export const SendMessagePayloadSchema = z.object({
  chat_id: z.string().uuid(),
  content: z.string().max(50000),
  message_type: z.string().optional(),
  is_encrypted: z.boolean().optional(),
  reply_to_id: z.string().uuid().optional(),
  client_id: z.string().optional(),
});

export const TypingPayloadSchema = z.object({
  chat_id: z.string().uuid(),
  is_typing: z.boolean(),
});

export const NewMessageEventSchema = MessageSchema.extend({
  client_id: z.string().optional(),
});

export const PresenceEventSchema = z.object({
  user_id: z.string().uuid(),
  online: z.boolean(),
  last_seen_at: z.string().datetime().nullable().optional(),
});

export const TypingEventSchema = z.object({
  chat_id: z.string().uuid(),
  user_id: z.string().uuid(),
  username: z.string().optional(),
  is_typing: z.boolean(),
});

export const ReactionEventSchema = z.object({
  chat_id: z.string().uuid(),
  message_id: z.string().uuid(),
  user_id: z.string().uuid(),
  emoji: z.string(),
  kind: z.enum(['added', 'removed']),
});

export type SendMessagePayload = z.infer<typeof SendMessagePayloadSchema>;
export type TypingPayload = z.infer<typeof TypingPayloadSchema>;
export type NewMessageEvent = z.infer<typeof NewMessageEventSchema>;
export type PresenceEvent = z.infer<typeof PresenceEventSchema>;
export type ReactionEvent = z.infer<typeof ReactionEventSchema>;
