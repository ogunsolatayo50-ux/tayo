/**
 * CORS configuration — strict whitelist for production.
 * Only https://babble.app and https://app.babble.app are allowed in production.
 */
export function getAllowedOrigins(): string[] {
  if (process.env.NODE_ENV === 'production') {
    return [
      'https://babble.app',
      'https://app.babble.app',
    ];
  }
  // Development: allow localhost variants
  return [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3000',
    ...(process.env.EXTRA_CORS_ORIGINS
      ? process.env.EXTRA_CORS_ORIGINS.split(',').map((o) => o.trim())
      : []),
  ];
}
