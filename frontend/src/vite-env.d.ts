
// Extension for runtime env vars injected by the host page.
declare global {
  interface Window {
    ENV_API_BASE_URL?: string;
  }
}
