import app from "./app.js";
import { config } from "./config/env.js";
import { connectDatabase } from "./config/database.js";

await connectDatabase();

app.listen(config.port, () => {
  console.info(`ReleaseRadar API listening on port ${config.port}`);
});
