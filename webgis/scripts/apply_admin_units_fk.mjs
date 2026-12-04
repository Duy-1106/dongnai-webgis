import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

const sqlPath = path.resolve(process.cwd(), "../sql/06_add_admin_units_fk.sql");
const sqlText = fs.readFileSync(sqlPath, "utf-8");

const targetUrl =
  process.env.TARGET_DATABASE_URL ||
  "postgresql://postgres:dongnai2026@localhost:5432/dongnai_webgis";

const isLocal =
  targetUrl.includes("localhost") || targetUrl.includes("127.0.0.1");

async function main() {
  const client = new Client({
    connectionString: targetUrl,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });
  await client.connect();
  try {
    console.log(`Connected (${isLocal ? "LOCAL PostGIS" : "CLOUD PostGIS"})...`);
    await client.query(sqlText);
    const fkRes = await client.query(`
      SELECT conname AS fk_name,
             conrelid::regclass::text AS table_name,
             confrelid::regclass::text AS ref_table
      FROM pg_constraint
      WHERE contype = 'f' AND connamespace = 'public'::regnamespace
      ORDER BY table_name, fk_name
    `);
    const unitRes = await client.query(`SELECT COUNT(*)::int AS cnt FROM admin_units`);
    console.log(`admin_units rows: ${unitRes.rows[0].cnt}`);
    console.log(`Total FOREIGN KEY constraints in public schema: ${fkRes.rows.length}`);
    for (const r of fkRes.rows) {
      console.log(`  - ${r.table_name} -> ${r.ref_table} (${r.fk_name})`);
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Apply FK error:", err.message);
  process.exit(1);
});
