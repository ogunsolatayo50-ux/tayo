import 'dotenv/config';
import type { JwtModuleOptions } from '@nestjs/jwt';
import type { SignOptions } from 'jsonwebtoken';

const DEVELOPMENT_JWT_SECRET = 'babble-super-secret';
const DEFAULT_JWT_EXPIRES_IN: SignOptions['expiresIn'] = '7d';

let hasWarnedAboutDevelopmentSecret = false;

function isProduction() {
  return process.env.NODE_ENV === 'production';
}

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET?.trim();

  if (secret) {
    return secret;
  }

  if (isProduction()) {
    throw new Error(
      'JWT_SECRET is required in production. Set JWT_SECRET before starting the API.',
    );
  }

  if (process.env.NODE_ENV !== 'test' && !hasWarnedAboutDevelopmentSecret) {
    console.warn(
      'JWT_SECRET is not set. Using the local development JWT secret. Set JWT_SECRET to override it.',
    );
    hasWarnedAboutDevelopmentSecret = true;
  }

  return DEVELOPMENT_JWT_SECRET;
}

export function getJwtExpiresIn(): SignOptions['expiresIn'] {
  const expiresIn = process.env.JWT_EXPIRES_IN?.trim();

  return (expiresIn || DEFAULT_JWT_EXPIRES_IN) as SignOptions['expiresIn'];
}

export function getJwtModuleOptions(): JwtModuleOptions {
  return {
    secret: getJwtSecret(),
    signOptions: {
      expiresIn: getJwtExpiresIn(),
    },
  };
}
