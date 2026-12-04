import { ensureDb } from "../src/lib/db";
import { resetDemoData } from "../src/lib/seed";

const reset = process.env.SEED_RESET === "1";
if (reset) {
  await resetDemoData();
  console.log("Demo data reset. Real non-example contacts block this.");
} else {
  await ensureDb();
  console.log("Database is ready. Demo data is inserted only when the studio is empty.");
}
