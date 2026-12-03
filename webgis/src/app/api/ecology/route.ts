import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const unitGid = searchParams.get("unit_gid") || "VNM.17_1";
    const schemeParam = searchParams.get("scheme");
    const scheme = schemeParam === "costanza_2014" ? "costanza_2014" : "costanza_1997";
    const isProvince = unitGid === "VNM.17_1";

    const [
      ecoAggRes,
      esvYearRes,
      sensRes,
      convRes,
      waterRes,
      distRes,
    ] = await Promise.all([
      isProvince
        ? pool.query(`
            SELECT
              'Toàn tỉnh Đồng Nai' AS unit_name,
              ROUND(AVG(ndvi_2020)::numeric, 4)::float AS ndvi_2020,
              ROUND(AVG(ndvi_2021)::numeric, 4)::float AS ndvi_2021,
              ROUND(AVG(ndvi_2022)::numeric, 4)::float AS ndvi_2022,
              ROUND(AVG(ndvi_2023)::numeric, 4)::float AS ndvi_2023,
              ROUND(AVG(ndvi_2024)::numeric, 4)::float AS ndvi_2024,
              ROUND(AVG(ndvi_2025)::numeric, 4)::float AS ndvi_2025,
              ROUND(AVG(ndvi_delta_20_25)::numeric, 4)::float AS ndvi_delta_20_25,
              ROUND(AVG(ndwi_2020)::numeric, 4)::float AS ndwi_2020,
              ROUND(AVG(ndwi_2025)::numeric, 4)::float AS ndwi_2025,
              ROUND(AVG(ehi_score)::numeric, 2)::float AS avg_ehi_score,
              COUNT(*) FILTER (WHERE is_eco_hotspot)::int AS eco_hotspot_cells,
              COUNT(*) FILTER (WHERE ndvi_delta_20_25 <= -0.12)::int AS severe_drop_cells
            FROM ecology_grid_1km
          `)
        : pool.query(
            `SELECT
              unit_type || ' ' || unit_name AS unit_name,
              ndvi_2020::float, ndvi_2021::float, ndvi_2022::float,
              ndvi_2023::float, ndvi_2024::float, ndvi_2025::float,
              ndvi_delta_20_25::float, ndwi_2020::float, ndwi_2025::float,
              avg_ehi_score::float, eco_hotspot_cells, severe_drop_cells
            FROM v_ecology_by_district
            WHERE unit_gid = $1`,
            [unitGid]
          ),
      pool.query(
        `SELECT
          year,
          ROUND(SUM(esv_mil_usd)::numeric, 2)::float AS total_mil_usd,
          ROUND(COALESCE(SUM(esv_mil_usd) FILTER (WHERE class_id = 3), 0)::numeric, 2)::float AS forest_mil_usd,
          ROUND(COALESCE(SUM(esv_mil_usd) FILTER (WHERE class_id = 4), 0)::numeric, 2)::float AS water_mil_usd,
          ROUND(COALESCE(SUM(esv_mil_usd) FILTER (WHERE class_id = 2), 0)::numeric, 2)::float AS agri_mil_usd,
          ROUND(COALESCE(SUM(esv_mil_usd) FILTER (WHERE class_id = 5), 0)::numeric, 2)::float AS bare_mil_usd
        FROM v_esv_annual
        WHERE unit_gid = $1 AND scheme_code = $2
        GROUP BY year
        ORDER BY year ASC`,
        [unitGid, scheme]
      ),
      pool.query(
        `WITH base AS (
          SELECT
            c.scheme_name, c.price_year, c.class_id, l.class_name, c.biome_proxy,
            c.vc_usd_ha_yr::float, c.citation, c.notes,
            COALESCE(a.area_ha, 0)::float AS area_2025_ha,
            ROUND(((COALESCE(a.area_ha, 0) * c.vc_usd_ha_yr) / 1000000.0)::numeric, 4)::float AS esv_2025_mil_usd
          FROM esv_coefficients c
          JOIN landcover_classes l ON c.class_id = l.class_id
          LEFT JOIN area_stats a
            ON a.class_id = c.class_id AND a.unit_gid = $1 AND a.year = 2025
          WHERE c.scheme_code = $2
        )
        SELECT *,
          ROUND((esv_2025_mil_usd / NULLIF(SUM(esv_2025_mil_usd) OVER (), 0))::numeric, 4)::float AS cs_value
        FROM base
        ORDER BY class_id ASC`,
        [unitGid, scheme]
      ),
      pool.query(
        `SELECT
          from_class,
          area_ha::float
        FROM transition_matrix
        WHERE unit_gid = $1 AND year_from = 2020 AND year_to = 2025
          AND to_class = 1 AND from_class IN (2, 3)`,
        [unitGid]
      ),
      pool.query(
        `SELECT year, area_ha::float
        FROM area_stats
        WHERE unit_gid = $1 AND class_id = 4 AND year IN (2020, 2025)`,
        [unitGid]
      ),
      pool.query(
        `WITH esv_dist AS (
          SELECT
            unit_gid,
            ROUND(COALESCE(SUM(esv_mil_usd) FILTER (WHERE year = 2020), 0)::numeric, 2)::float AS esv_2020,
            ROUND(COALESCE(SUM(esv_mil_usd) FILTER (WHERE year = 2025), 0)::numeric, 2)::float AS esv_2025
          FROM v_esv_annual
          WHERE scheme_code = $1 AND unit_gid <> 'VNM.17_1'
          GROUP BY unit_gid
        )
        SELECT
          e.unit_gid, e.unit_name, e.unit_type,
          e.ndvi_2020::float, e.ndvi_2025::float, e.ndvi_delta_20_25::float,
          e.avg_ehi_score::float, e.eco_hotspot_cells, e.severe_drop_cells,
          COALESCE(v.esv_2020, 0)::float AS esv_2020_mil_usd,
          COALESCE(v.esv_2025, 0)::float AS esv_2025_mil_usd,
          ROUND((COALESCE(v.esv_2025, 0) - COALESCE(v.esv_2020, 0))::numeric, 2)::float AS esv_delta_mil_usd
        FROM v_ecology_by_district e
        LEFT JOIN esv_dist v ON e.unit_gid = v.unit_gid
        ORDER BY esv_delta_mil_usd ASC`,
        [scheme]
      ),
    ]);

    const eco = ecoAggRes.rows[0];
    const esvRows = esvYearRes.rows;
    const esv2020 = esvRows.find((r) => r.year === 2020)?.total_mil_usd ?? 0;
    const esv2025 = esvRows.find((r) => r.year === 2025)?.total_mil_usd ?? 0;
    const esvDelta = Number((esv2025 - esv2020).toFixed(2));
    const esvDeltaPct = esv2020 > 0 ? Number(((esvDelta / esv2020) * 100).toFixed(2)) : 0;

    const forestToUrban = convRes.rows.find((r) => r.from_class === 3)?.area_ha ?? 0;
    const agriToUrban = convRes.rows.find((r) => r.from_class === 2)?.area_ha ?? 0;
    const vcForest = sensRes.rows.find((r) => r.class_id === 3)?.vc_usd_ha_yr ?? 0;
    const vcAgri = sensRes.rows.find((r) => r.class_id === 2)?.vc_usd_ha_yr ?? 0;
    const urbanLossEsv = Number(
      (((forestToUrban * vcForest) + (agriToUrban * vcAgri)) / 1_000_000).toFixed(2)
    );

    const water2020 = waterRes.rows.find((r) => r.year === 2020)?.area_ha ?? 0;
    const water2025 = waterRes.rows.find((r) => r.year === 2025)?.area_ha ?? 0;

    const firstSens = sensRes.rows[0];
    return NextResponse.json({
      unit_gid: unitGid,
      unit_name: eco?.unit_name ?? unitGid,
      scheme,
      scheme_name: firstSens?.scheme_name ?? scheme,
      price_year: firstSens?.price_year ?? (scheme === "costanza_2014" ? 2007 : 1994),
      summary: {
        avg_ehi_score: eco?.avg_ehi_score ?? 0,
        ndvi_2020: eco?.ndvi_2020 ?? 0,
        ndvi_2025: eco?.ndvi_2025 ?? 0,
        ndvi_delta_20_25: eco?.ndvi_delta_20_25 ?? 0,
        ndwi_2020: eco?.ndwi_2020 ?? 0,
        ndwi_2025: eco?.ndwi_2025 ?? 0,
        eco_hotspot_cells: eco?.eco_hotspot_cells ?? 0,
        severe_drop_cells: eco?.severe_drop_cells ?? 0,
        esv_2020_mil_usd: esv2020,
        esv_2025_mil_usd: esv2025,
        esv_delta_mil_usd: esvDelta,
        esv_delta_pct: esvDeltaPct,
        forest_to_urban_ha: forestToUrban,
        agri_to_urban_ha: agriToUrban,
        urban_conversion_esv_loss_mil_usd: urbanLossEsv,
        water_2020_ha: water2020,
        water_2025_ha: water2025,
      },
      ndviSeries: eco
        ? [
            { year: 2020, ndvi: eco.ndvi_2020 },
            { year: 2021, ndvi: eco.ndvi_2021 },
            { year: 2022, ndvi: eco.ndvi_2022 },
            { year: 2023, ndvi: eco.ndvi_2023 },
            { year: 2024, ndvi: eco.ndvi_2024 },
            { year: 2025, ndvi: eco.ndvi_2025 },
          ]
        : [],
      esvSeries: esvRows,
      sensitivity: sensRes.rows,
      districts: distRes.rows,
    });
  } catch (error) {
    console.error("API /api/ecology error:", error);
    return NextResponse.json(
      { error: "Không thể tải dữ liệu sinh thái và ESV từ PostgreSQL/PostGIS." },
      { status: 500 }
    );
  }
}
