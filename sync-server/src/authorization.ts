import type { IncomingMessage } from 'node:http';
import type { SyncServerConfig } from './config.js';

export interface AuthorizationRequest {
  projectId: string;
  token: string | null;
  origin: string | undefined;
  remoteAddress: string | undefined;
}

export interface AuthorizationResult {
  authorized: boolean;
  userId?: string;
  reason?: string;
}

/**
 * Injectable authorization adapter for Task 3 (REST backend) integration.
 * Replace or inject an HTTP/JWT verification function when Task 3 is ready.
 */
export type AuthorizeConnectionFn = (
  request: AuthorizationRequest,
) => Promise<AuthorizationResult>;

function isLocalhostAddress(addr: string | undefined): boolean {
  if (!addr) return false;
  const clean = addr.replace(/^::ffff:/, '');
  return (
    clean === '127.0.0.1' ||
    clean === '::1' ||
    clean === 'localhost' ||
    clean.startsWith('192.168.') ||
    clean.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(clean)
  );
}

export function extractAuthParams(req: IncomingMessage): {
  projectId: string;
  token: string | null;
} {
  const url = new URL(req.url || '/', 'http://localhost');
  const projectId = decodeURIComponent(url.pathname.replace(/^\/+/, '').split('/')[0] || '');
  const token =
    url.searchParams.get('token') ||
    (typeof req.headers.authorization === 'string' &&
    req.headers.authorization.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : null);

  return { projectId, token };
}

export function createAuthorizer(
  config: SyncServerConfig,
  customVerifier?: AuthorizeConnectionFn,
): AuthorizeConnectionFn {
  return async (request: AuthorizationRequest): Promise<AuthorizationResult> => {
    if (!request.projectId) {
      return { authorized: false, reason: 'Missing project room identifier.' };
    }

    if (customVerifier) {
      return customVerifier(request);
    }

    if (config.devAuthMode) {
      if (!isLocalhostAddress(request.remoteAddress)) {
        return {
          authorized: false,
          reason: 'Development auth mode is restricted to localhost.',
        };
      }
      return { authorized: true, userId: 'dev-local-user' };
    }

    return {
      authorized: false,
      reason:
        'Authorization backend not configured and development auth mode is disabled.',
    };
  };
}

/**
 * Verifies project membership against Task 3's REST backend (`GET /api/projects/:id`).
 */
export function createBackendSessionVerifier(
  backendBaseUrl: string,
): AuthorizeConnectionFn {
  const normalizedBase = backendBaseUrl.replace(/\/+$/, '');
  return async (request: AuthorizationRequest): Promise<AuthorizationResult> => {
    try {
      const headers: Record<string, string> = {};
      if (request.token) {
        headers.Authorization = `Bearer ${request.token}`;
      }
      const res = await fetch(
        `${normalizedBase}/api/projects/${encodeURIComponent(request.projectId)}`,
        { headers },
      );
      if (!res.ok) {
        return {
          authorized: false,
          reason: `Backend rejected project access (${res.status}).`,
        };
      }
      return { authorized: true };
    } catch {
      return {
        authorized: false,
        reason: 'Unable to reach Task 3 authorization backend.',
      };
    }
  };
}
