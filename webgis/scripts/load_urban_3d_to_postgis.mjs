import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;

const CSV_PATH = "C:\\dongnai-webgis\\data\\01_raw\\3d_buildings\\dongnai_urban_3d_1km.csv";
const SCHEMA_SQL = "C:\\dongnai-webgis\\sql\\04_urban_3d_schema.sql";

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
  if (v === undefined || v === null || v === "") return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function roundN(v, digits = 2) {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

async function main() {
  const t0 = Date.now();
  if (!fs.existsSync(CSV_PATH)) {
    throw new Error(`Khong tim thay file CSV 3D: ${CSV_PATH}`);
  }

  console.log("=== 1. DOC FILE CSV DU LIEU 3D THUC TE TU GEE ===");
  const rawText = fs.readFileSync(CSV_PATH, "utf8");
  const lines = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const headers = parseCsvLine(lines[0]);
  const colIdx = Object.fromEntries(headers.map((h, i) => [h.trim(), i]));

  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    if (cols.length < 15) continue;

    const lon = toNum(cols[colIdx["lon"]]);
    const lat = toNum(cols[colIdx["lat"]]);
    const minLng = toNum(cols[colIdx["min_lng"]]);
    const minLat = toNum(cols[colIdx["min_lat"]]);
    const maxLng = toNum(cols[colIdx["max_lng"]]);
    const maxLat = toNum(cols[colIdx["max_lat"]]);
    const demM = roundN(toNum(cols[colIdx["dem_m"]]), 2);

    const h20 = roundN(toNum(cols[colIdx["ob_h_2020"]]), 2);
    const h21 = roundN(toNum(cols[colIdx["ob_h_2021"]]), 2);
    const h22 = roundN(toNum(cols[colIdx["ob_h_2022"]]), 2);
    const h23 = roundN(toNum(cols[colIdx["ob_h_2023"]]), 2);

    const p20 = roundN(toNum(cols[colIdx["ob_p_2020"]]), 4);
    const p21 = roundN(toNum(cols[colIdx["ob_p_2021"]]), 4);
    const p22 = roundN(toNum(cols[colIdx["ob_p_2022"]]), 4);
    const p23 = roundN(toNum(cols[colIdx["ob_p_2023"]]), 4);

    const ghsl20 = roundN(toNum(cols[colIdx["ghsl_v_2020"]]), 1);
    const ghsl25 = roundN(toNum(cols[colIdx["ghsl_v_2025"]]), 1);

    // Chi giu cac o co cong trinh / khoi tich xay dung thuc te de ban do 3D sac net & nhe
    const hasUrban =
      Math.max(h20, h21, h22, h23) >= 1.5 ||
      Math.max(p20, p23) >= 0.015 ||
      Math.max(ghsl20, ghsl25) >= 25000;
    if (!hasUrban) continue;

    // Uoc tinh/mo phong co co so cho 2024-2025 (ket hop xu huong OB 2020-2023 + GHSL 2020-2025)
    const ghslRatio =
      ghsl20 > 1000 ? clamp(ghsl25 / ghsl20, 0.95, 1.35) : ghsl25 > 1000 ? 1.15 : 1.0;

    const hSlopeAnnual =
      h20 > 0 && h23 > 0 ? clamp((h23 - h20) / 3.0, -0.3, 1.2) : 0;
    const hBase23 = h23 > 0 ? h23 : h22 > 0 ? h22 : h21 > 0 ? h21 : h20;
    const h24 = hBase23 > 0 ? roundN(clamp(hBase23 + hSlopeAnnual, 0.5, 55.0), 2) : 0;
    const h25 = hBase23 > 0 ? roundN(clamp(hBase23 + hSlopeAnnual * 2.0, 0.5, 60.0), 2) : 0;

    const pSlopeAnnual = clamp((p23 - p20) / 3.0, -0.01, 0.04);
    const pScaleGhsl = Math.pow(ghslRatio, 0.2); // he so dieu chinh nhe theo GHSL 2025
    const p24 = roundN(clamp((p23 + pSlopeAnnual) * Math.sqrt(pScaleGhsl), 0, 0.85), 4);
    const p25 = roundN(clamp((p23 + pSlopeAnnual * 2.0) * pScaleGhsl, 0, 0.85), 4);

    // Khoi tich xay dung (m3) = Dien tich phu cong trinh (p * 1,000,000 m2) * Chieu cao TB (m)
    const CELL_M2 = 1_000_000;
    const vol20 = roundN(p20 * CELL_M2 * h20, 1);
    const vol21 = roundN(p21 * CELL_M2 * h21, 1);
    const vol22 = roundN(p22 * CELL_M2 * h22, 1);
    const vol23 = roundN(p23 * CELL_M2 * h23, 1);
    const vol24 = roundN(p24 * CELL_M2 * h24, 1);
    const vol25 = roundN(p25 * CELL_M2 * h25, 1);

    const hDelta2023 = roundN(h23 - h20, 2);
    const volDelta = roundN(vol25 - vol20, 1);
    const volGrowthPct =
      vol20 >= 10000
        ? roundN(clamp(((vol25 - vol20) / vol20) * 100.0, -100, 500), 2)
        : vol25 >= 25000
        ? 100.0
        : 0.0;

    // Vung do thi phat trien manh: tang >= 15% khoi tich va tang >= 40,000 m3 (hoac tang cao >= 1.5m)
    const isGrowthZone =
      (volGrowthPct >= 15.0 && volDelta >= 40000) ||
      (hDelta2023 >= 1.5 && p23 >= 0.05);

    // Thu gon nhe 5% moi canh o luoi 1km de cac khoi cot 3D co khe tach dep mat
    const padLng = (maxLng - minLng) * 0.05;
    const padLat = (maxLat - minLat) * 0.05;
    const x0 = roundN(minLng + padLng, 6);
    const x1 = roundN(maxLng - padLng, 6);
    const y0 = roundN(minLat + padLat, 6);
    const y1 = roundN(maxLat - padLat, 6);

    rows.push({
      cell_code: (cols[colIdx["system:index"]] || `c_${i}`).slice(0, 28),
      lon,
      lat,
      dem_m: demM,
      h_2020: h20,
      h_2021: h21,
      h_2022: h22,
      h_2023: h23,
      h_2024: h24,
      h_2025: h25,
      p_2020: p20,
      p_2021: p21,
      p_2022: p22,
      p_2023: p23,
      p_2024: p24,
      p_2025: p25,
      vol_2020: vol20,
      vol_2021: vol21,
      vol_2022: vol22,
      vol_2023: vol23,
      vol_2024: vol24,
      vol_2025: vol25,
      ghsl_v_2020: ghsl20,
      ghsl_v_2025: ghsl25,
      h_delta_20_23: hDelta2023,
      vol_delta_20_25: volDelta,
      vol_growth_pct: volGrowthPct,
      is_growth_zone: isGrowthZone,
      geom_json: JSON.stringify({
        type: "Polygon",
        coordinates: [
          [
            [x0, y0],
            [x1, y0],
            [x1, y1],
            [x0, y1],
            [x0, y0],
          ],
        ],
      }),
    });
  }

  console.log(`  Doc duoc ${lines.length - 1} o goc -> loc con ${rows.length} o co cong trinh/khoi tich xay dung.`);

  const pool = new Pool({ connectionString: loadDatabaseUrl() });
  const client = await pool.connect();

  try {
    console.log("\n=== 2. TAO BANG urban_3d_grid_1km & VIEW v_urban_3d_by_district ===");
    const schemaSql = fs.readFileSync(SCHEMA_SQL, "utf8");
    await client.query(schemaSql);

    console.log("=== 3. NAP & GAN DON VI HANH CHINH DONG NAI (ST_Contains) ===");
    const BATCH = 250;
    let inserted = 0;
    for (let i = 0; i < rows.length; i += BATCH) {
      const chunk = rows.slice(i, i + BATCH);
      const sql = `
        WITH src AS (
          SELECT *
          FROM jsonb_to_recordset($1::jsonb) AS x(
            cell_code TEXT, lon DOUBLE PRECISION, lat DOUBLE PRECISION, dem_m NUMERIC,
            h_2020 NUMERIC, h_2021 NUMERIC, h_2022 NUMERIC, h_2023 NUMERIC, h_2024 NUMERIC, h_2025 NUMERIC,
            p_2020 NUMERIC, p_2021 NUMERIC, p_2022 NUMERIC, p_2023 NUMERIC, p_2024 NUMERIC, p_2025 NUMERIC,
            vol_2020 NUMERIC, vol_2021 NUMERIC, vol_2022 NUMERIC, vol_2023 NUMERIC, vol_2024 NUMERIC, vol_2025 NUMERIC,
            ghsl_v_2020 NUMERIC, ghsl_v_2025 NUMERIC,
            h_delta_20_23 NUMERIC, vol_delta_20_25 NUMERIC, vol_growth_pct NUMERIC,
            is_growth_zone BOOLEAN, geom_json TEXT
          )
        )
        INSERT INTO urban_3d_grid_1km (
          cell_code, unit_gid, unit_name, unit_type, lon, lat, dem_m,
          h_2020, h_2021, h_2022, h_2023, h_2024, h_2025,
          p_2020, p_2021, p_2022, p_2023, p_2024, p_2025,
          vol_2020, vol_2021, vol_2022, vol_2023, vol_2024, vol_2025,
          ghsl_v_2020, ghsl_v_2025,
          h_delta_20_23, vol_delta_20_25, vol_growth_pct, is_growth_zone, geom
        )
        SELECT
          s.cell_code, d.gid_2, d.name_2, d.type_2, s.lon, s.lat, s.dem_m,
          s.h_2020, s.h_2021, s.h_2022, s.h_2023, s.h_2024, s.h_2025,
          s.p_2020, s.p_2021, s.p_2022, s.p_2023, s.p_2024, s.p_2025,
          s.vol_2020, s.vol_2021, s.vol_2022, s.vol_2023, s.vol_2024, s.vol_2025,
          s.ghsl_v_2020, s.ghsl_v_2025,
          s.h_delta_20_23, s.vol_delta_20_25, s.vol_growth_pct, s.is_growth_zone,
          ST_SetSRID(ST_GeomFromGeoJSON(s.geom_json), 4326)::geometry(Polygon, 4326)
        FROM src s
        JOIN admin_districts d
          ON ST_Contains(d.geom, ST_SetSRID(ST_Point(s.lon, s.lat), 4326));
      `;
      const res = await client.query(sql, [JSON.stringify(chunk)]);
      inserted += res.rowCount || 0;
    }

    console.log(`  Da nap ${inserted.toLocaleString("en-US")} o luoi do thi 3D thuoc 11 huyen/TP tinh Dong Nai.\n`);

    console.log("=== 4. THONG KE 3D THEO 11 HUYEN/TP (DOI CHIEU OB 2.5D & GHSL) ===");
    const summary = await client.query(`SELECT * FROM v_urban_3d_by_district;`);
    console.log("  Don vi          | O 3D | Cao20 | Cao23 | Max23 | OB20(tr m3) | OB25(tr m3) | GHSL25(tr m3) | Vung tang");
    console.log("  " + "-".repeat(102));
    for (const r of summary.rows) {
      console.log(
        `  ${r.unit_name.padEnd(15)} | ${String(r.active_cells).padStart(4)} | ` +
        `${String(r.avg_h_2020 ?? 0).padStart(5)} | ${String(r.avg_h_2023 ?? 0).padStart(5)} | ` +
        `${String(r.max_h_2023 ?? 0).padStart(5)} | ${String(r.vol_2020_mil_m3).padStart(11)} | ` +
        `${String(r.vol_2025_mil_m3).padStart(11)} | ${String(r.ghsl_2025_mil_m3).padStart(13)} | ${String(r.growth_cells).padStart(9)}`
      );
    }

    const provTot = await client.query(`
      SELECT
        COUNT(*)::int AS cells,
        ROUND((SUM(vol_2020)/1e6)::numeric, 2) AS ob20,
        ROUND((SUM(vol_2023)/1e6)::numeric, 2) AS ob23,
        ROUND((SUM(vol_2025)/1e6)::numeric, 2) AS ob25,
        ROUND((SUM(ghsl_v_2020)/1e6)::numeric, 2) AS g20,
        ROUND((SUM(ghsl_v_2025)/1e6)::numeric, 2) AS g25,
        COUNT(*) FILTER (WHERE is_growth_zone)::int AS growth_cells
      FROM urban_3d_grid_1km;
    `);
    const p = provTot.rows[0];
    console.log(`\n  >>> TOAN TINH DONG NAI (${p.cells} o 3D | ${p.growth_cells} o phat trien manh):`);
    console.log(`      - Khoi tich OB 2.5D : 2020 = ${p.ob20} tr m3 -> 2023 = ${p.ob23} tr m3 -> 2025 (mo phong) = ${p.ob25} tr m3`);
    console.log(`      - Doi chieu GHSL    : 2020 = ${p.g20} tr m3 -> 2025 = ${p.g25} tr m3`);
    console.log(`\n=== HOAN TAT BUOC 2.2 TRONG ${((Date.now() - t0) / 1000).toFixed(1)} GIAY ===`);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("LOI NAP DU LIEU 3D:", err);
  process.exit(1);
});
