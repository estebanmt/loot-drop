import { config } from "dotenv";

// Same lookup order as drizzle.config.ts. Import this first in every script.
config({ path: [".env.local", ".env"], quiet: true });
