const runtimeHost =
  typeof window !== 'undefined' && window.location.hostname
    ? window.location.hostname
    : 'localhost';

const isHttpsRuntime =
  typeof window !== 'undefined' && window.location.protocol === 'https:';

function resolveLanUrl(configuredUrl: string | undefined, fallback: string): string {
  const url = configuredUrl || fallback;
  if (runtimeHost !== 'localhost' && runtimeHost !== '127.0.0.1') {
    return url.replace('localhost', runtimeHost).replace('127.0.0.1', runtimeHost);
  }
  return url;
}

const configuredApiBase = import.meta.env.VITE_API_BASE_URL as string | undefined;
const configuredUseMock = import.meta.env.VITE_USE_MOCK_API as string | undefined;

/**
 * Environment configuration for DevStudio frontend.
 * Automatically resolves LAN hostnames in local dev and uses same-origin /api
 * proxy in HTTPS production when VITE_API_BASE_URL is omitted.
 */
export const ENV_CONFIG = {
  API_BASE_URL: configuredApiBase
    ? resolveLanUrl(configuredApiBase, configuredApiBase)
    : isHttpsRuntime
      ? '/api'
      : `http://${runtimeHost}:8080/api`,
  USE_MOCK_API: import.meta.env.PROD
    ? configuredUseMock === 'true'
    : configuredUseMock !== 'false',
} as const;
