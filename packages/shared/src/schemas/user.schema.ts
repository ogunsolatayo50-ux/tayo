import { z } from 'zod';

export const UserStatusEnum = z.enum(['active', 'inactive', 'banned', 'pending']);

export const UserSchema = z.object({
  id: z.string().uuid(),
  username: z.string().min(3),
  phone_number: z.string(),
  first_name: z.string().nullable().optional(),
  last_name: z.string().nullable().optional(),
  bio: z.string().nullable().optional(),
  avatar_url: z.string().url().nullable().optional(),
  status: UserStatusEnum,
  is_verified: z.boolean(),
  last_seen_at: z.string().datetime().nullable().optional(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
});

export const RegisterDtoSchema = z.object({
  username: z.string().min(3).max(255),
  phone_number: z.string().regex(/^\+?[1-9]\d{6,14}$/, 'Must be E.164 format'),
  password: z.string().min(8),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
});

export const LoginDtoSchema = z.object({
  identifier: z.string().min(1),
  password: z.string().min(1),
});

export const UpdateProfileDtoSchema = z.object({
  first_name: z.string().max(255).optional(),
  last_name: z.string().max(255).optional(),
  bio: z.string().max(2000).optional(),
  avatar_url: z.string().url().optional(),
});

export type User = z.infer<typeof UserSchema>;
export type RegisterDto = z.infer<typeof RegisterDtoSchema>;
export type LoginDto = z.infer<typeof LoginDtoSchema>;
export type UpdateProfileDto = z.infer<typeof UpdateProfileDtoSchema>;
