import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;

const OSM_DIR = "C:\\dongnai-webgis\\data\\01_raw\\osm";
const SCHEMA_SQL = "C:\\dongnai-webgis\\sql\\03_osm_reference_schema.sql";

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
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

function readGeoJson(filename) {
  const fullPath = path.join(OSM_DIR, filename);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Khong tim thay file: ${fullPath}`);
  }
  const raw = fs.readFileSync(fullPath, "utf8");
  const parsed = JSON.parse(raw);
  return parsed.features || [];
}

async function insertRoads(client, features) {
  const BATCH = 250;
  let inserted = 0;
  for (let i = 0; i < features.length; i += BATCH) {
    const chunk = features.slice(i, i + BATCH).map((f) => ({
      osm_id: f.properties?.osm_id ?? 0,
      name: (f.properties?.name || "").slice(0, 195),
      ref: (f.properties?.ref || "").slice(0, 75),
      highway: (f.properties?.highway || "").slice(0, 38),
      road_group: (f.properties?.road_group || "Tỉnh lộ").slice(0, 58),
      source: (f.properties?.source || "OpenStreetMap (nền tham khảo hiện tại)").slice(0, 118),
      geom_json: JSON.stringify(f.geometry),
    }));

    const sql = `
      WITH src AS (
        SELECT
          x.osm_id, x.name, x.ref, x.highway, x.road_group, x.source,
          ST_SetSRID(ST_GeomFromGeoJSON(x.geom_json), 4326) AS g
        FROM jsonb_to_recordset($1::jsonb) AS x(
          osm_id BIGINT, name TEXT, ref TEXT, highway TEXT,
          road_group TEXT, source TEXT, geom_json TEXT
        )
      ),
      clipped AS (
        SELECT
          s.osm_id, s.name, s.ref, s.highway, s.road_group, s.source,
          ST_Multi(
            ST_CollectionExtract(
              ST_Intersection(ST_MakeValid(s.g), p.geom),
              2
            )
          )::geometry(MultiLineString, 4326) AS geom
        FROM src s
        JOIN admin_province p ON ST_Intersects(s.g, p.geom)
      )
      INSERT INTO osm_roads_ref (osm_id, name, ref, highway, road_group, source, geom)
      SELECT osm_id, name, ref, highway, road_group, source, geom
      FROM clipped
      WHERE geom IS NOT NULL AND NOT ST_IsEmpty(geom);
    `;
    const res = await client.query(sql, [JSON.stringify(chunk)]);
    inserted += res.rowCount || 0;
  }
  return inserted;
}

async function insertWaterways(client, features) {
  const BATCH = 200;
  let inserted = 0;
  for (let i = 0; i < features.length; i += BATCH) {
    const chunk = features.slice(i, i + BATCH).map((f) => ({
      osm_id: f.properties?.osm_id ?? 0,
      name: (f.properties?.name || "Sông/Kênh").slice(0, 195),
      water_type: (f.properties?.water_type || "river").slice(0, 38),
      source: (f.properties?.source || "OpenStreetMap (nền tham khảo hiện tại)").slice(0, 118),
      geom_json: JSON.stringify(f.geometry),
    }));

    const sql = `
      WITH src AS (
        SELECT
          x.osm_id, x.name, x.water_type, x.source,
          ST_SetSRID(ST_GeomFromGeoJSON(x.geom_json), 4326) AS g
        FROM jsonb_to_recordset($1::jsonb) AS x(
          osm_id BIGINT, name TEXT, water_type TEXT, source TEXT, geom_json TEXT
        )
      ),
      clipped AS (
        SELECT
          s.osm_id, s.name, s.water_type, s.source,
          ST_Multi(
            ST_CollectionExtract(
              ST_Intersection(ST_MakeValid(s.g), p.geom),
              2
            )
          )::geometry(MultiLineString, 4326) AS geom
        FROM src s
        JOIN admin_province p ON ST_Intersects(s.g, p.geom)
      )
      INSERT INTO osm_waterways_ref (osm_id, name, water_type, source, geom)
      SELECT osm_id, name, water_type, source, geom
      FROM clipped
      WHERE geom IS NOT NULL AND NOT ST_IsEmpty(geom);
    `;
    const res = await client.query(sql, [JSON.stringify(chunk)]);
    inserted += res.rowCount || 0;
  }
  return inserted;
}

async function insertLakes(client, features) {
  const BATCH = 100;
  let inserted = 0;
  for (let i = 0; i < features.length; i += BATCH) {
    const chunk = features.slice(i, i + BATCH).map((f) => ({
      osm_id: f.properties?.osm_id ?? 0,
      name: (f.properties?.name || "Hồ / Mặt nước").slice(0, 195),
      water_type: (f.properties?.water_type || "water").slice(0, 38),
      source: (f.properties?.source || "OpenStreetMap (nền tham khảo hiện tại)").slice(0, 118),
      geom_json: JSON.stringify(f.geometry),
    }));

    const sql = `
      WITH src AS (
        SELECT
          x.osm_id, x.name, x.water_type, x.source,
          ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(x.geom_json), 4326)) AS g
        FROM jsonb_to_recordset($1::jsonb) AS x(
          osm_id BIGINT, name TEXT, water_type TEXT, source TEXT, geom_json TEXT
        )
      ),
      clipped AS (
        SELECT
          s.osm_id, s.name, s.water_type, s.source,
          ST_Multi(
            ST_CollectionExtract(
              ST_Intersection(s.g, p.geom),
              3
            )
          )::geometry(MultiPolygon, 4326) AS geom
        FROM src s
        JOIN admin_province p ON ST_Intersects(s.g, p.geom)
      ),
      measured AS (
        SELECT
          osm_id, name, water_type, source, geom,
          ROUND((ST_Area(ST_Transform(geom, 32648)) / 10000.0)::numeric, 2) AS area_ha
        FROM clipped
        WHERE geom IS NOT NULL AND NOT ST_IsEmpty(geom)
      )
      INSERT INTO osm_lakes_ref (osm_id, name, water_type, area_ha, source, geom)
      SELECT osm_id, name, water_type, area_ha, source, geom
      FROM measured
      WHERE area_ha >= 0.50;
    `;
    const res = await client.query(sql, [JSON.stringify(chunk)]);
    inserted += res.rowCount || 0;
  }
  return inserted;
}

async function main() {
  const t0 = Date.now();
  const dbUrl = loadDatabaseUrl();
  const pool = new Pool({ connectionString: dbUrl });
  const client = await pool.connect();

  try {
    console.log("=== 1. TAO 3 BANG NEN THAM KHAO OSM TRONG POSTGIS ===");
    const schemaSql = fs.readFileSync(SCHEMA_SQL, "utf8");
    await client.query(schemaSql);
    console.log("  Da tao xong: osm_roads_ref, osm_waterways_ref, osm_lakes_ref.");

    console.log("\n=== 2. NAP & CAT CHUAN THEO RANH GIOI TINH DONG NAI (ST_Intersection) ===");
    const roads = readGeoJson("dongnai_roads_osm.geojson");
    const nRoads = await insertRoads(client, roads);
    console.log(`  - osm_roads_ref     : ${nRoads.toLocaleString("en-US")} / ${roads.length.toLocaleString("en-US")} tuyen trong ranh gioi tinh`);

    const waterways = readGeoJson("dongnai_waterways_osm.geojson");
    const nWaterways = await insertWaterways(client, waterways);
    console.log(`  - osm_waterways_ref : ${nWaterways.toLocaleString("en-US")} / ${waterways.length.toLocaleString("en-US")} doan song/kenh trong tinh`);

    const lakes = readGeoJson("dongnai_lakes_osm.geojson");
    const nLakes = await insertLakes(client, lakes);
    console.log(`  - osm_lakes_ref     : ${nLakes.toLocaleString("en-US")} / ${lakes.length.toLocaleString("en-US")} ho/mat nuoc (>= 0.5 ha) trong tinh`);

    console.log("\n=== 3. THONG KE NHANH KIEM CHUNG TRONG POSTGIS ===");
    const grpRes = await client.query(`
      SELECT road_group, COUNT(*)::int AS cnt,
             ROUND((SUM(ST_Length(ST_Transform(geom, 32648))) / 1000.0)::numeric, 1) AS km
      FROM osm_roads_ref
      GROUP BY road_group
      ORDER BY km DESC;
    `);
    console.log("  [Giao thong chinh trong tinh Dong Nai]");
    for (const r of grpRes.rows) {
      console.log(`    - ${r.road_group.padEnd(18)} : ${String(r.cnt).padStart(5)} doan | ${r.km} km`);
    }

    const lakeRes = await client.query(`
      SELECT name, water_type, area_ha
      FROM osm_lakes_ref
      ORDER BY area_ha DESC
      LIMIT 5;
    `);
    console.log("  [Top 5 ho / mat nuoc lon nhat trong tinh Dong Nai]");
    for (const r of lakeRes.rows) {
      console.log(`    - ${r.name} (${r.water_type}): ${r.area_ha} ha`);
    }

    console.log(`\n=== HOAN TAT NAP POSTGIS TRONG ${((Date.now() - t0) / 1000).toFixed(1)} GIAY ===`);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("LOI NAP OSM VAO POSTGIS:", err);
  process.exit(1);
});
