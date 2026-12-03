import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;

const CSV_PATH = "C:\\dongnai-webgis\\data\\03_processed\\indices\\dongnai_ndvi_ecology_1km.csv";
const SCHEMA_SQL = "C:\\dongnai-webgis\\sql\\05_ecology_esv_schema.sql";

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

function parseCsvLine(line) {
  const result = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  result.push(cur);
  return result;
}

function toNum(v) {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function roundN(v, digits = 4) {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

async function main() {
  const t0 = Date.now();
  if (!fs.existsSync(CSV_PATH)) {
    throw new Error(`Khong tim thay file CSV NDVI: ${CSV_PATH}`);
  }

  console.log("=== 1. DOC FILE CSV NDVI & NDWI (2020-2025) TU GEE ===");
  const rawText = fs.readFileSync(CSV_PATH, "utf8");
  const lines = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const headers = parseCsvLine(lines[0]);
  const colIdx = Object.fromEntries(headers.map((h, i) => [h.trim(), i]));

  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    if (cols.length < 14) continue;

    const lon = toNum(cols[colIdx["lon"]]);
    const lat = toNum(cols[colIdx["lat"]]);
    const minLng = toNum(cols[colIdx["min_lng"]]);
    const minLat = toNum(cols[colIdx["min_lat"]]);
    const maxLng = toNum(cols[colIdx["max_lng"]]);
    const maxLat = toNum(cols[colIdx["max_lat"]]);

    const n20 = toNum(cols[colIdx["ndvi_2020"]]);
    const n21 = toNum(cols[colIdx["ndvi_2021"]]);
    const n22 = toNum(cols[colIdx["ndvi_2022"]]);
    const n23 = toNum(cols[colIdx["ndvi_2023"]]);
    const n24 = toNum(cols[colIdx["ndvi_2024"]]);
    const n25 = toNum(cols[colIdx["ndvi_2025"]]);
    const w20 = toNum(cols[colIdx["ndwi_2020"]]);
    const w25 = toNum(cols[colIdx["ndwi_2025"]]);

    if (lon === null || lat === null || n20 === null || n25 === null || w20 === null || w25 === null) {
      continue;
    }

    const ndviDelta = roundN(n25 - n20, 4);
    const ndwiDelta = roundN(w25 - w20, 4);

    // Chi bao Suc khoe Sinh thai tong hop (EHI: 0-100)
    // Khong dong nhat NDVI = toan bo suc khoe sinh thai:
    // - 55% chat luong tham thuc vat hien trang (NDVI 2025, xu ly rieng mat nuoc NDWI > 0.15)
    // - 25% do on dinh / xu huong tham thuc vat (Delta NDVI 2020-2025)
    // - 20% can bang am & mat nuoc (NDWI 2025)
    const isWaterCell = w25 > 0.15 && n25 < 0.05;
    const vegScore = isWaterCell ? 78 : clamp(((n25 + 0.05) / 0.85) * 100, 0, 100);
    const trendScore = clamp(55 + ndviDelta * 180, 0, 100);
    const moistureScore = isWaterCell
      ? 92
      : clamp(((w25 + 0.75) / 0.9) * 100, 15, 95);
    const ehi = roundN(0.55 * vegScore + 0.25 * trendScore + 0.20 * moistureScore, 2);

    let ecoStatus = "Ổn định";
    if (ndviDelta <= -0.12) ecoStatus = "Suy giảm nghiêm trọng";
    else if (ndviDelta <= -0.05) ecoStatus = "Suy giảm trung bình";
    else if (ndviDelta >= 0.05) ecoStatus = "Phục hồi / Xanh hóa";

    // Diem nong suy giam sinh thai: mat tham thuc vat ro ret (Delta NDVI <= -0.07) va khong phai mat nuoc
    const isEcoHotspot = !isWaterCell && ndviDelta <= -0.07;

    rows.push({
      cell_code: (cols[colIdx["system:index"]] || `e_${i}`).slice(0, 28),
      lon,
      lat,
      ndvi_2020: roundN(n20, 4),
      ndvi_2021: roundN(n21 ?? n20, 4),
      ndvi_2022: roundN(n22 ?? n20, 4),
      ndvi_2023: roundN(n23 ?? n25, 4),
      ndvi_2024: roundN(n24 ?? n25, 4),
      ndvi_2025: roundN(n25, 4),
      ndvi_delta_20_25: ndviDelta,
      ndwi_2020: roundN(w20, 4),
      ndwi_2025: roundN(w25, 4),
      ndwi_delta_20_25: ndwiDelta,
      ehi_score: ehi,
      eco_status: ecoStatus,
      is_eco_hotspot: isEcoHotspot,
      geom_json: JSON.stringify({
        type: "Polygon",
        coordinates: [
          [
            [roundN(minLng, 6), roundN(minLat, 6)],
            [roundN(maxLng, 6), roundN(minLat, 6)],
            [roundN(maxLng, 6), roundN(maxLat, 6)],
            [roundN(minLng, 6), roundN(maxLat, 6)],
            [roundN(minLng, 6), roundN(minLat, 6)],
          ],
        ],
      }),
    });
  }

  console.log(`  Doc duoc ${rows.length.toLocaleString("en-US")} o luoi NDVI/NDWI hop le.`);

  const pool = new Pool({ connectionString: loadDatabaseUrl() });
  const client = await pool.connect();

  try {
    console.log("\n=== 2. TAO BANG esv_coefficients, ecology_grid_1km & CAC VIEW ===");
    const schemaSql = fs.readFileSync(SCHEMA_SQL, "utf8");
    await client.query(schemaSql);

    console.log("=== 3. NAP & CAT CHUAN THEO 11 HUYEN/TP DONG NAI (ST_Contains) ===");
    const BATCH = 300;
    let inserted = 0;
    for (let i = 0; i < rows.length; i += BATCH) {
      const chunk = rows.slice(i, i + BATCH);
      const sql = `
        WITH src AS (
          SELECT *
          FROM jsonb_to_recordset($1::jsonb) AS x(
            cell_code TEXT, lon DOUBLE PRECISION, lat DOUBLE PRECISION,
            ndvi_2020 NUMERIC, ndvi_2021 NUMERIC, ndvi_2022 NUMERIC,
            ndvi_2023 NUMERIC, ndvi_2024 NUMERIC, ndvi_2025 NUMERIC,
            ndvi_delta_20_25 NUMERIC, ndwi_2020 NUMERIC, ndwi_2025 NUMERIC,
            ndwi_delta_20_25 NUMERIC, ehi_score NUMERIC, eco_status TEXT,
            is_eco_hotspot BOOLEAN, geom_json TEXT
          )
        )
        INSERT INTO ecology_grid_1km (
          cell_code, unit_gid, unit_name, unit_type, lon, lat,
          ndvi_2020, ndvi_2021, ndvi_2022, ndvi_2023, ndvi_2024, ndvi_2025,
          ndvi_delta_20_25, ndwi_2020, ndwi_2025, ndwi_delta_20_25,
          ehi_score, eco_status, is_eco_hotspot, geom
        )
        SELECT
          s.cell_code, d.gid_2, d.name_2, d.type_2, s.lon, s.lat,
          s.ndvi_2020, s.ndvi_2021, s.ndvi_2022, s.ndvi_2023, s.ndvi_2024, s.ndvi_2025,
          s.ndvi_delta_20_25, s.ndwi_2020, s.ndwi_2025, s.ndwi_delta_20_25,
          s.ehi_score, s.eco_status, s.is_eco_hotspot,
          ST_SetSRID(ST_GeomFromGeoJSON(s.geom_json), 4326)::geometry(Polygon, 4326)
        FROM src s
        JOIN admin_districts d
          ON ST_Contains(d.geom, ST_SetSRID(ST_Point(s.lon, s.lat), 4326));
      `;
      const res = await client.query(sql, [JSON.stringify(chunk)]);
      inserted += res.rowCount || 0;
    }

    console.log(`  Da nap ${inserted.toLocaleString("en-US")} o luoi sinh thai 1 km thuoc 11 huyen/TP.\n`);

    console.log("=== 4. KET QUA SUC KHOE SINH THAI & DIEM NONG SUY GIAM (11 HUYEN/TP) ===");
    const ecoDist = await client.query(`SELECT * FROM v_ecology_by_district;`);
    console.log("  Don vi          | O 1km | NDVI 20 | NDVI 25 | dNDVI   | EHI(/100) | Diem nong suy giam");
    console.log("  " + "-".repeat(88));
    for (const r of ecoDist.rows) {
      const sign = Number(r.ndvi_delta_20_25) >= 0 ? "+" : "";
      console.log(
        `  ${r.unit_name.padEnd(15)} | ${String(r.total_cells).padStart(5)} | ` +
        `${Number(r.ndvi_2020).toFixed(4).padStart(7)} | ${Number(r.ndvi_2025).toFixed(4).padStart(7)} | ` +
        `${(sign + Number(r.ndvi_delta_20_25).toFixed(4)).padStart(7)} | ${Number(r.avg_ehi_score).toFixed(2).padStart(9)} | ` +
        `${String(r.eco_hotspot_cells).padStart(4)} o (${r.severe_drop_cells} nghiem trong)`
      );
    }

    console.log("\n=== 5. GIA TRI DICH VU HE SINH THAI (ESV) TOAN TINH DONG NAI (2020-2025) ===");
    const esvProv = await client.query(`
      SELECT scheme_code, year, ROUND(SUM(esv_mil_usd)::numeric, 2) AS total_mil_usd
      FROM v_esv_annual
      WHERE unit_gid = 'VNM.17_1'
      GROUP BY scheme_code, year
      ORDER BY scheme_code, year;
    `);
    for (const scheme of ["costanza_1997", "costanza_2014"]) {
      const sRows = esvProv.rows.filter((x) => x.scheme_code === scheme);
      const line = sRows.map((x) => `${x.year}: $${x.total_mil_usd}M`).join(" | ");
      console.log(`  [${scheme}] ${line}`);
    }

    console.log("\n=== 6. PHAN TICH DO NHAY ESV (CS — Kreuter et al., 2001) NAM 2025 ===");
    const csRes = await client.query(`
      WITH base AS (
        SELECT scheme_code, class_id, class_name, esv_mil_usd,
               SUM(esv_mil_usd) OVER (PARTITION BY scheme_code) AS total_esv
        FROM v_esv_annual
        WHERE unit_gid = 'VNM.17_1' AND year = 2025
      )
      SELECT scheme_code, class_id, class_name, esv_mil_usd,
             ROUND((esv_mil_usd / NULLIF(total_esv, 0))::numeric, 4) AS cs_value
      FROM base
      WHERE scheme_code = 'costanza_1997'
      ORDER BY class_id;
    `);
    for (const r of csRes.rows) {
      console.log(
        `  - Lop ${r.class_id} (${r.class_name.padEnd(24)}): ESV 2025 = $${String(r.esv_mil_usd).padStart(7)}M | CS = ${r.cs_value} (< 1 -> Khong nhay cam)`
      );
    }

    console.log(`\n=== HOAN TAT BUOC 3.2 TRONG ${((Date.now() - t0) / 1000).toFixed(1)} GIAY ===`);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("LOI NAP DU LIEU SINH THAI:", err);
  process.exit(1);
});
