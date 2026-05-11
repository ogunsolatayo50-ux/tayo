export interface AuthenticatedPrincipal {
  userId: string;
  sessionId: string;
  deviceId: string;
  token: string;
}

export interface RequestWithPrincipal {
  user: AuthenticatedPrincipal;
  headers: Record<string, string | string[] | undefined>;
}
