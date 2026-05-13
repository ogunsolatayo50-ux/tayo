import { z } from 'zod';
import { UserSchema } from './user.schema';

export const AuthResponseSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string(),
  expires_in: z.number().int().positive(),
  user: UserSchema,
});

export const JwtPayloadSchema = z.object({
  sub: z.string().uuid(),
  username: z.string(),
  type: z.enum(['access', 'refresh']),
  iat: z.number().optional(),
  exp: z.number().optional(),
});

export type AuthResponse = z.infer<typeof AuthResponseSchema>;
export type JwtPayload = z.infer<typeof JwtPayloadSchema>;
