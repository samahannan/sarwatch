# @sarwatch/feed-client

Framework-agnostic client for the Price Feed. Pure TypeScript, depends only on `@sarwatch/protocol`; no React or DOM. Works in browsers, React Native and Node.

```ts
import { createFeedClient } from "@sarwatch/feed-client";

const feed = createFeedClient({ url: "ws://localhost:4000" });
feed.onStatusChange((status) => console.log(status)); // connecting | live | reconnecting | offline
const stop = feed.subscribe("AAPL", (msg) => {
  console.log(msg.type, msg.price); // "snapshot" first, then coalesced "tick"s
});
// later
stop(); // last listener for a Symbol sends one `unsubscribe`
feed.close(); // status becomes "offline", all timers cleared
```

Options: `createSocket(url)` (inject a fake in tests), `backoff` (`initialMs` 500, `factor` 2, `maxMs` 15000), `pongTimeoutMs`, `maxAttempts`. `getLastTickAt()` returns the time the last Tick arrived.

## Guarantees

- One socket, opened lazily on the first `subscribe` (or `connect()`).
- N listeners of a Symbol cost one `subscribe`; the last one leaving sends one `unsubscribe`.
- After a reconnect every Symbol that still has listeners is re-subscribed; the server's new snapshot is delivered.
- A late subscriber to an already-subscribed Symbol immediately receives the cached snapshot and latest Tick.
- Ticks are coalesced: at most one per Symbol per animation frame (16 ms timer without `requestAnimationFrame`), always the latest. Snapshots are delivered immediately.
- Invalid frames are dropped with one `console.warn` per kind; they never throw.
- Reconnects use exponential backoff with full jitter; silence for `pongTimeoutMs` (two missed pings) counts as a disconnect.
