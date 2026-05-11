import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { AuthService } from "./auth.service";
import { RequestWithPrincipal } from "./auth.types";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const token = extractBearerToken(request.headers.authorization);

    if (token === null) {
      throw new UnauthorizedException("Authentication required");
    }

    request.user = await this.authService.validateAccessToken(token);
    return true;
  }
}

export function extractBearerToken(header: string | string[] | undefined): string | null {
  const rawHeader = Array.isArray(header) ? header[0] : header;

  if (typeof rawHeader !== "string") {
    return null;
  }

  const [scheme, token] = rawHeader.split(" ");

  if (scheme !== "Bearer" || typeof token !== "string" || token.length === 0) {
    return null;
  }

  return token;
}
