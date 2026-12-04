/**
 * Environment configuration for DevStudio frontend.
 * Future HTTP API calls will target `API_BASE_URL` when `USE_MOCK_API` is false.
 */
export const ENV_CONFIG = {
  API_BASE_URL:
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
    'http://localhost:8080/api/v1',
  USE_MOCK_API:
    (import.meta.env.VITE_USE_MOCK_API as string | undefined) !== 'false',
  STUDIO_MODULE:
    (import.meta.env.VITE_STUDIO_MODULE as
      | 'all'
      | 'design'
      | 'presentations'
      | undefined) || 'all',
} as const;
