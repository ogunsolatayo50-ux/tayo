import type { Request } from 'express';

export type AuthenticatedRequestUser = {
  id?: string;
  sub: string;
  userId: string;
  phoneNumber: string;
  fullName: string;
  username?: string | null;
};

export type AuthenticatedRequest = Request & {
  user: AuthenticatedRequestUser;
};
