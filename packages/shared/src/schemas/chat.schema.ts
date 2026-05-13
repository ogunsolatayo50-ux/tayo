import { z } from 'zod';

export const ChatTypeEnum = z.enum(['direct', 'group', 'channel']);
export const ChatMemberRoleEnum = z.enum(['owner', 'admin', 'moderator', 'member']);

export const ChatSchema = z.object({
  id: z.string().uuid(),
  chat_type: ChatTypeEnum,
  name: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  avatar_url: z.string().nullable().optional(),
  created_by_id: z.string().uuid().nullable().optional(),
  is_encrypted: z.boolean(),
  message_count: z.number().int(),
  last_message_at: z.string().datetime().nullable().optional(),
  last_message_preview: z.string().nullable().optional(),
  is_archived: z.boolean(),
  is_muted: z.boolean(),
  unread_count: z.number().int().optional(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
});

export const CreateChatDtoSchema = z.object({
  chat_type: ChatTypeEnum,
  name: z.string().max(255).optional(),
  description: z.string().max(2000).optional(),
  member_ids: z.array(z.string().uuid()),
  is_encrypted: z.boolean().optional(),
});

export type Chat = z.infer<typeof ChatSchema>;
export type CreateChatDto = z.infer<typeof CreateChatDtoSchema>;
export type ChatType = z.infer<typeof ChatTypeEnum>;
export type ChatMemberRole = z.infer<typeof ChatMemberRoleEnum>;
