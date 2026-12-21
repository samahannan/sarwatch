import { loadConfig } from "./config.js";
import { createFeedServer } from "./server.js";

const config = loadConfig(process.env);
const feed = await createFeedServer(config);
console.log(`feed listening on http://localhost:${feed.port}`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    void feed.close().then(() => process.exit(0));
  });
}
