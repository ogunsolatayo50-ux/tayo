import { z } from 'zod';

export const MessageTypeEnum = z.enum([
  'text', 'image', 'video', 'audio', 'file',
  'voice_message', 'location', 'reaction', 'system',
]);

export const MessageStatusEnum = z.enum([
  'sending', 'sent', 'delivered', 'read', 'failed',
]);

export const MessageSchema = z.object({
  id: z.string().uuid(),
  chat_id: z.string().uuid(),
  sender_id: z.string().uuid(),
  message_type: MessageTypeEnum,
  content: z.string().nullable().optional(),
  is_encrypted: z.boolean(),
  media_url: z.string().nullable().optional(),
  media_type: z.string().nullable().optional(),
  status: MessageStatusEnum,
  read_at: z.string().datetime().nullable().optional(),
  reply_to_id: z.string().uuid().nullable().optional(),
  reaction_count: z.number().int(),
  reply_count: z.number().int(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
});

export const SendMessageDtoSchema = z.object({
  content: z.string().max(50000),
  message_type: MessageTypeEnum.optional(),
  is_encrypted: z.boolean().optional(),
  media_url: z.string().url().optional(),
  media_type: z.string().optional(),
  reply_to_id: z.string().uuid().optional(),
});

export const ReactionSchema = z.object({
  id: z.string().uuid(),
  message_id: z.string().uuid(),
  user_id: z.string().uuid(),
  emoji: z.string().min(1).max(10),
  created_at: z.string().datetime(),
});

export type Message = z.infer<typeof MessageSchema>;
export type MessageType = z.infer<typeof MessageTypeEnum>;
export type MessageStatus = z.infer<typeof MessageStatusEnum>;
export type SendMessageDto = z.infer<typeof SendMessageDtoSchema>;
export type Reaction = z.infer<typeof ReactionSchema>;
