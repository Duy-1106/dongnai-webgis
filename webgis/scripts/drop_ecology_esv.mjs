import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

const sqlPath = path.resolve(process.cwd(), "../sql/07_drop_ecology_esv.sql");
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

    const tblRes = await client.query(`
      SELECT tablename
      FROM pg_tables
      WHERE schemaname = 'public' AND tablename <> 'spatial_ref_sys'
      ORDER BY tablename
    `);
    const viewRes = await client.query(`
      SELECT viewname
      FROM pg_views
      WHERE schemaname = 'public' AND viewname NOT IN ('geography_columns', 'geometry_columns')
      ORDER BY viewname
    `);
    const fkRes = await client.query(`
      SELECT conname AS fk_name,
             conrelid::regclass::text AS table_name,
             confrelid::regclass::text AS ref_table
      FROM pg_constraint
      WHERE contype = 'f' AND connamespace = 'public'::regnamespace
      ORDER BY table_name, fk_name
    `);

    console.log(`\nPhysical tables (${tblRes.rows.length}):`);
    for (const r of tblRes.rows) console.log(`  - ${r.tablename}`);
    console.log(`\nViews (${viewRes.rows.length}):`);
    for (const r of viewRes.rows) console.log(`  - ${r.viewname}`);
    console.log(`\nFOREIGN KEY constraints (${fkRes.rows.length}):`);
    for (const r of fkRes.rows) console.log(`  - ${r.table_name} -> ${r.ref_table} (${r.fk_name})`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Drop ecology/ESV error:", err.message);
  process.exit(1);
});
