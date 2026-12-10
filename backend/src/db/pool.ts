import { Pool } from "pg";
import { env } from "../config/env";
import { logger } from "../config/logger";

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: env.DB_POOL_MAX,
  idleTimeoutMillis: 30_000, // close idle connections
  connectionTimeoutMillis: 5_000, // fail fast if the database is unreachable
  statement_timeout: 15_000, // no single query may run longer than 15s
  // Managed databases usually need SSL. rejectUnauthorized:false accepts their certificate
  // without a CA file; supply the provider's CA and set it to true for stricter security.
  ssl: env.DATABASE_SSL ? { rejectUnauthorized: false } : undefined,
});

// Without this handler, an error on an idle connection would crash the process.
pool.on("error", (err) => logger.error({ err }, "Unexpected database error on idle client"));
