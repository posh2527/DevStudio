import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';

const API = 'https://api.github.com';
const MAX_FILE_BYTES = 1024 * 1024;
const SKIP_PARTS = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', '.next']);
const BINARY_EXTENSIONS = /\.(?:png|jpe?g|gif|webp|ico|pdf|zip|7z|rar|gz|woff2?|ttf|otf|mp[34]|mov|exe|dll|so|dylib|class|jar|sqlite|db|bin|wasm|psd)$/i;

export interface GitHubRepository {
  id: number;
  full_name: string;
  name: string;
  description: string | null;
  private: boolean;
  default_branch: string;
  updated_at: string;
}

function encryptionKey(): Buffer {
  const secret = process.env.GITHUB_TOKEN_ENCRYPTION_KEY ?? process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET must be set to at least 32 characters to encrypt GitHub credentials.');
  }
  return scryptSync(secret, 'devstudio-github-token-v1', 32);
}

export function encryptToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encryptedToken = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return {
    encryptedToken: encryptedToken.toString('base64'),
    encryptionIv: iv.toString('base64'),
    encryptionTag: cipher.getAuthTag().toString('base64'),
  };
}

export function decryptToken(connection: { encryptedToken: string; encryptionIv: string; encryptionTag: string }) {
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(connection.encryptionIv, 'base64'));
  decipher.setAuthTag(Buffer.from(connection.encryptionTag, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(connection.encryptedToken, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}

export async function githubRequest<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!response.ok) {
    if (response.status === 401) throw new Error('GitHub connection expired. Reconnect your account.');
    if (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0') {
      const reset = response.headers.get('x-ratelimit-reset');
      const resetTime = reset ? new Date(Number(reset) * 1000).toLocaleTimeString() : 'later';
      throw new Error(`GitHub API rate limit reached. Try again at ${resetTime}.`);
    }
    if (response.status === 403) throw new Error('GitHub denied access. Check that the repository is accessible to your account.');
    if (response.status === 404) throw new Error('Repository or branch not found, or you do not have permission to access it.');
    const body = await response.json().catch(() => null) as { message?: string } | null;
    throw new Error(body?.message ?? `GitHub request failed (${response.status}).`);
  }
  return response.json() as Promise<T>;
}

export function shouldSkipFile(path: string, size: number): boolean {
  return size > MAX_FILE_BYTES || BINARY_EXTENSIONS.test(path) || path.split('/').some((part) => SKIP_PARTS.has(part));
}

export function languageForPath(path: string): string | null {
  const extension = path.split('.').pop()?.toLowerCase();
  const languages: Record<string, string> = {
    ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript', mjs: 'javascript',
    py: 'python', html: 'html', css: 'css', scss: 'scss', json: 'json', md: 'markdown',
    yml: 'yaml', yaml: 'yaml', sql: 'sql', sh: 'shell', rs: 'rust', go: 'go', java: 'java',
    rb: 'ruby', php: 'php', vue: 'vue', svelte: 'svelte',
  };
  return extension ? languages[extension] ?? null : null;
}

export function decodeBlob(encoded: string): string | null {
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.includes(0)) return null;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}