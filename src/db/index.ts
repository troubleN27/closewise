import "server-only";
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set");
}

// WebSocket pool: supports interactive transactions (needed for imports and multi-step writes).
const pool = new Pool({ connectionString });

export const db = drizzle({ client: pool, schema });
export type Db = typeof db;
