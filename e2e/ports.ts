/** Ports for the E2E servers; override with E2E_WEB_PORT / E2E_FEED_PORT to run beside another suite. */
const port = (name: string, fallback: number) => {
  const value = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isInteger(value) && value > 0 ? value : fallback;
};

export const WEB_PORT = port("E2E_WEB_PORT", 3100);
export const FEED_PORT = port("E2E_FEED_PORT", 4100);
export const FEED_URL = `http://localhost:${FEED_PORT}`;
/** Pattern for `page.routeWebSocket` that matches the feed's socket. */
export const FEED_SOCKET_PATTERN = new RegExp(`localhost:${FEED_PORT}`);
