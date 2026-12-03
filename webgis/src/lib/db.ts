import { Pool } from "pg";

const globalForPg = globalThis as unknown as {
  __dongnaiPgPool?: Pool;
};

const connectionString =
  process.env.DATABASE_URL ||
  "postgresql://postgres:dongnai2026@localhost:5432/dongnai_webgis";

const isLocalHost =
  connectionString.includes("localhost") ||
  connectionString.includes("127.0.0.1");

const pool =
  globalForPg.__dongnaiPgPool ??
  new Pool({
    connectionString,
    // Tu dong bat SSL khi ket noi PostgreSQL/PostGIS tren Cloud (Neon, Supabase, Railway...)
    ssl: isLocalHost ? false : { rejectUnauthorized: false },
    max: isLocalHost ? 10 : 5,
    idleTimeoutMillis: 15000,
    connectionTimeoutMillis: 10000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForPg.__dongnaiPgPool = pool;
}

export default pool;
