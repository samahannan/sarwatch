import { createFeedServer, resolvePort } from "./server.js";

const port = resolvePort(process.env.PORT);

createFeedServer().listen(port, () => {
  console.log(`feed listening on http://localhost:${port}`);
});
