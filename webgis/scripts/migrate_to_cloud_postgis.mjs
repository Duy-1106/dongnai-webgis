import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;

// =========================================================================
// BUOC 4.2: DI CHUYEN TOAN BO CSDL POSTGIS (13 BANG + 4 VIEW) SANG CLOUD
// Cach dung:
//   $env:CLOUD_DATABASE_URL="postgresql://user:pass@host/neondb?sslmode=require"
//   node scripts/migrate_to_cloud_postgis.mjs
// =========================================================================

const SQL_DIR = "C:\\dongnai-webgis\\sql";

function loadLocalDbUrl() {
  if (process.env.LOCAL_DATABASE_URL) return process.env.LOCAL_DATABASE_URL;
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const m = line.match(/^\s*DATABASE_URL\s*=\s*(.+)\s*$/);
      if (m) return m[1].trim().replace(/^["']|["']$/g, "");
    }
  }
  return "postgresql://postgres:dongnai2026@localhost:5432/dongnai_webgis";
}

function cleanSqlForPgClient(rawSql) {
  return rawSql
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith("\\") && !line.trim().startsWith("SELECT postgis_full_version"))
    .join("\n");
}

async function copyTable(localClient, cloudClient, tableName, geomCol = null, batchSize = 250) {
  const colRes = await localClient.query(
    `SELECT column_name, data_type, udt_name
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1
     ORDER BY ordinal_position`,
    [tableName]
  );
  const cols = colRes.rows.map((r) => r.column_name);
  const selectExprs = cols.map((c) =>
    c === geomCol ? `ST_AsEWKT("${c}") AS "${c}"` : `"${c}"`
  );

  const dataRes = await localClient.query(
    `SELECT ${selectExprs.join(", ")} FROM "${tableName}"`
  );
  const rows = dataRes.rows;
  if (rows.length === 0) {
    console.log(`  - ${tableName.padEnd(22)} : 0 dong (bo qua)`);
    return;
  }

  await cloudClient.query(`TRUNCATE TABLE "${tableName}" RESTART IDENTITY CASCADE`);

  let total = 0;
  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const values = [];
    const placeholders = [];
    let p = 1;

    for (const row of chunk) {
      const rowPh = [];
      for (const c of cols) {
        values.push(row[c]);
        rowPh.push(c === geomCol ? `ST_SetSRID(ST_GeomFromEWKT($${p}), 4326)` : `$${p}`);
        p++;
      }
      placeholders.push(`(${rowPh.join(", ")})`);
    }

    const insertSql = `INSERT INTO "${tableName}" (${cols.map((c) => `"${c}"`).join(", ")}) VALUES ${placeholders.join(", ")}`;
    await cloudClient.query(insertSql, values);
    total += chunk.length;
  }
  console.log(`  - ${tableName.padEnd(22)} : ${total.toLocaleString("en-US")} dong (OK)`);
}

async function main() {
  const cloudUrl = process.env.CLOUD_DATABASE_URL;
  if (!cloudUrl) {
    console.error("THIEU BIEN MOI TRUONG CLOUD_DATABASE_URL!");
    console.error('Hay chay: $env:CLOUD_DATABASE_URL="postgresql://..." ; node scripts/migrate_to_cloud_postgis.mjs');
    process.exit(1);
  }

  const localUrl = loadLocalDbUrl();
  const localPool = new Pool({ connectionString: localUrl });
  const cloudPool = new Pool({
    connectionString: cloudUrl,
    ssl: { rejectUnauthorized: false },
  });

  const localClient = await localPool.connect();
  const cloudClient = await cloudPool.connect();
  const t0 = Date.now();

  try {
    console.log("=== 1. KHOI TAO POSTGIS & LUOC DO BANG TREN CLOUD ===");
    await cloudClient.query("CREATE EXTENSION IF NOT EXISTS postgis;");

    // Tao luoc do tu cac file SQL goc
    const s1 = cleanSqlForPgClient(fs.readFileSync(path.join(SQL_DIR, "01_create_schema.sql"), "utf8"));
    await cloudClient.query(s1);

    // Tao bang vector goc (admin_districts, admin_province, change_hotspots_1km) theo cau truc local
    await cloudClient.query(`
      DROP TABLE IF EXISTS admin_districts CASCADE;
      CREATE TABLE admin_districts (
        gid SERIAL PRIMARY KEY,
        gid_2 VARCHAR(30),
        name_2 VARCHAR(100),
        type_2 VARCHAR(30),
        geom geometry(MultiPolygon, 4326)
      );
      CREATE INDEX idx_admin_districts_geom ON admin_districts USING GIST (geom);
      CREATE INDEX idx_admin_districts_gid2 ON admin_districts (gid_2);

      DROP TABLE IF EXISTS admin_province CASCADE;
      CREATE TABLE admin_province (
        gid SERIAL PRIMARY KEY,
        gid_1 VARCHAR(30),
        name_1 VARCHAR(100),
        area_ha NUMERIC(12, 2),
        geom geometry(MultiPolygon, 4326)
      );
      CREATE INDEX idx_admin_province_geom ON admin_province USING GIST (geom);

      DROP TABLE IF EXISTS change_hotspots_1km CASCADE;
      CREATE TABLE change_hotspots_1km (
        gid SERIAL PRIMARY KEY,
        cell_id INTEGER,
        unit_gid VARCHAR(30),
        unit_name VARCHAR(100),
        valid_ha DOUBLE PRECISION,
        changed_ha DOUBLE PRECISION,
        changed_pct DOUBLE PRECISION,
        urban_gain_ha DOUBLE PRECISION,
        forest_loss_ha DOUBLE PRECISION,
        hotspot_level VARCHAR(40),
        geom geometry(Geometry, 4326)
      );
      CREATE INDEX idx_hotspots_geom ON change_hotspots_1km USING GIST (geom);
      CREATE INDEX idx_hotspots_level ON change_hotspots_1km (hotspot_level);
      CREATE INDEX idx_hotspots_unit ON change_hotspots_1km (unit_gid);
    `);

    const s3 = cleanSqlForPgClient(fs.readFileSync(path.join(SQL_DIR, "03_osm_reference_schema.sql"), "utf8"));
    const s4 = cleanSqlForPgClient(fs.readFileSync(path.join(SQL_DIR, "04_urban_3d_schema.sql"), "utf8"));
    const s5 = cleanSqlForPgClient(fs.readFileSync(path.join(SQL_DIR, "05_ecology_esv_schema.sql"), "utf8"));
    await cloudClient.query(s3);
    await cloudClient.query(s4);
    await cloudClient.query(s5);

    // Tao lai view v_districts_summary
    await cloudClient.query(`
      CREATE OR REPLACE VIEW v_districts_summary AS
      SELECT
        d.gid, d.gid_2 AS unit_gid, d.name_2 AS unit_name, d.type_2 AS unit_type,
        r.rank, r.total_ha, r.changed_ha, r.changed_pct,
        r.urban_2020_ha, r.urban_2025_ha, r.urban_new_ha, r.urban_net_ha, r.forest_net_ha,
        d.geom
      FROM admin_districts d
      LEFT JOIN district_ranking r ON d.gid_2 = r.unit_gid;
    `);
    console.log("  Da tao xong toan bo bang & 4 View tren Cloud PostGIS.\n");

    console.log("=== 2. DONG BO DU LIEU TU LOCAL -> CLOUD POSTGIS ===");
    const tablesToCopy = [
      { name: "area_stats", geom: null, batch: 400 },
      { name: "transition_matrix", geom: null, batch: 500 },
      { name: "district_ranking", geom: null, batch: 50 },
      { name: "admin_districts", geom: "geom", batch: 15 },
      { name: "admin_province", geom: "geom", batch: 5 },
      { name: "change_hotspots_1km", geom: "geom", batch: 250 },
      { name: "osm_roads_ref", geom: "geom", batch: 200 },
      { name: "osm_waterways_ref", geom: "geom", batch: 100 },
      { name: "osm_lakes_ref", geom: "geom", batch: 50 },
      { name: "urban_3d_grid_1km", geom: "geom", batch: 200 },
      { name: "ecology_grid_1km", geom: "geom", batch: 250 },
    ];

    for (const t of tablesToCopy) {
      // Kiem tra cot cho admin_districts truoc khi copy (de khop schema local)
      if (t.name === "admin_districts") {
        const dRows = await localClient.query(
          `SELECT gid, gid_2, name_2, type_2, ST_AsEWKT(ST_Multi(geom)) AS geom FROM admin_districts`
        );
        await cloudClient.query("TRUNCATE TABLE admin_districts RESTART IDENTITY CASCADE");
        for (const r of dRows.rows) {
          await cloudClient.query(
            `INSERT INTO admin_districts (gid, gid_2, name_2, type_2, geom)
             VALUES ($1, $2, $3, $4, ST_SetSRID(ST_Multi(ST_GeomFromEWKT($5)), 4326))`,
            [r.gid, r.gid_2, r.name_2, r.type_2, r.geom]
          );
        }
        console.log(`  - admin_districts        : ${dRows.rows.length} dong (OK)`);
      } else if (t.name === "change_hotspots_1km") {
        const hRows = await localClient.query(
          `SELECT gid, cell_id, unit_gid, unit_name, valid_ha, changed_ha, changed_pct,
                  urban_gain_ha, forest_loss_ha, hotspot_level, ST_AsEWKT(geom) AS geom
           FROM change_hotspots_1km`
        );
        await cloudClient.query("TRUNCATE TABLE change_hotspots_1km RESTART IDENTITY CASCADE");
        for (let i = 0; i < hRows.rows.length; i += 250) {
          const chunk = hRows.rows.slice(i, i + 250);
          const vals = [];
          const phs = [];
          let p = 1;
          for (const r of chunk) {
            vals.push(
              r.gid, r.cell_id, r.unit_gid, r.unit_name, r.valid_ha,
              r.changed_ha, r.changed_pct, r.urban_gain_ha, r.forest_loss_ha,
              r.hotspot_level, r.geom
            );
            phs.push(`($${p},$${p+1},$${p+2},$${p+3},$${p+4},$${p+5},$${p+6},$${p+7},$${p+8},$${p+9},ST_SetSRID(ST_GeomFromEWKT($${p+10}), 4326))`);
            p += 11;
          }
          await cloudClient.query(
            `INSERT INTO change_hotspots_1km
             (gid, cell_id, unit_gid, unit_name, valid_ha, changed_ha, changed_pct, urban_gain_ha, forest_loss_ha, hotspot_level, geom)
             VALUES ${phs.join(",")}`,
            vals
          );
        }
        console.log(`  - change_hotspots_1km    : ${hRows.rows.length.toLocaleString("en-US")} dong (OK)`);
      } else {
        await copyTable(localClient, cloudClient, t.name, t.geom, t.batch);
      }
    }

    console.log(`\n=== HOAN TAT DI CHUYEN CSDL SANG CLOUD TRONG ${((Date.now() - t0) / 1000).toFixed(1)} GIAY ===`);
  } finally {
    localClient.release();
    cloudClient.release();
    await localPool.end();
    await cloudPool.end();
  }
}

main().catch((err) => {
  console.error("LOI DI CHUYEN CLOUD POSTGIS:", err);
  process.exit(1);
});
