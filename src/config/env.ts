const runtimeHost =
  typeof window !== 'undefined' && window.location.hostname
    ? window.location.hostname
    : 'localhost';

function resolveLanUrl(configuredUrl: string | undefined, fallback: string): string {
  const url = configuredUrl || fallback;
  if (runtimeHost !== 'localhost' && runtimeHost !== '127.0.0.1') {
    return url.replace('localhost', runtimeHost).replace('127.0.0.1', runtimeHost);
  }
  return url;
}

/**
 * Environment configuration for DevStudio frontend.
 * Automatically resolves LAN hostnames when accessed from another device.
 */
export const ENV_CONFIG = {
  API_BASE_URL: resolveLanUrl(
    import.meta.env.VITE_API_BASE_URL as string | undefined,
    `http://${runtimeHost}:8080/api`,
  ),
  USE_MOCK_API:
    (import.meta.env.VITE_USE_MOCK_API as string | undefined) !== 'false',
} as const;
