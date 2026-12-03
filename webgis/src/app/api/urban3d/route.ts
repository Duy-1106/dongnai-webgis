import { NextResponse } from "next/server";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [gridRes, distRes, totRes] = await Promise.all([
      pool.query(`
        SELECT
          gid, cell_code, unit_gid, unit_name, unit_type,
          dem_m::float,
          h_2020::float, h_2021::float, h_2022::float, h_2023::float, h_2024::float, h_2025::float,
          p_2020::float, p_2023::float, p_2025::float,
          vol_2020::float, vol_2021::float, vol_2022::float, vol_2023::float, vol_2024::float, vol_2025::float,
          ghsl_v_2020::float, ghsl_v_2025::float,
          h_delta_20_23::float, vol_delta_20_25::float, vol_growth_pct::float,
          is_growth_zone,
          ST_AsGeoJSON(geom, 5)::json AS geometry
        FROM urban_3d_grid_1km
      `),
      pool.query(`
        SELECT
          unit_gid, unit_name, unit_type, active_cells,
          COALESCE(avg_h_2020, 0)::float AS avg_h_2020,
          COALESCE(avg_h_2023, 0)::float AS avg_h_2023,
          COALESCE(avg_h_2025, 0)::float AS avg_h_2025,
          COALESCE(max_h_2023, 0)::float AS max_h_2023,
          vol_2020_mil_m3::float,
          vol_2023_mil_m3::float,
          vol_2025_mil_m3::float,
          ghsl_2020_mil_m3::float,
          ghsl_2025_mil_m3::float,
          growth_cells
        FROM v_urban_3d_by_district
      `),
      pool.query(`
        SELECT
          COUNT(*)::int AS active_cells,
          COUNT(*) FILTER (WHERE is_growth_zone)::int AS growth_cells,
          ROUND(AVG(NULLIF(h_2020, 0))::numeric, 2)::float AS ah20,
          ROUND(AVG(NULLIF(h_2021, 0))::numeric, 2)::float AS ah21,
          ROUND(AVG(NULLIF(h_2022, 0))::numeric, 2)::float AS ah22,
          ROUND(AVG(NULLIF(h_2023, 0))::numeric, 2)::float AS ah23,
          ROUND(AVG(NULLIF(h_2024, 0))::numeric, 2)::float AS ah24,
          ROUND(AVG(NULLIF(h_2025, 0))::numeric, 2)::float AS ah25,
          ROUND((SUM(vol_2020)/1e6)::numeric, 2)::float AS v20,
          ROUND((SUM(vol_2021)/1e6)::numeric, 2)::float AS v21,
          ROUND((SUM(vol_2022)/1e6)::numeric, 2)::float AS v22,
          ROUND((SUM(vol_2023)/1e6)::numeric, 2)::float AS v23,
          ROUND((SUM(vol_2024)/1e6)::numeric, 2)::float AS v24,
          ROUND((SUM(vol_2025)/1e6)::numeric, 2)::float AS v25,
          ROUND((SUM(ghsl_v_2020)/1e6)::numeric, 2)::float AS g20,
          ROUND((SUM(ghsl_v_2025)/1e6)::numeric, 2)::float AS g25
        FROM urban_3d_grid_1km
      `),
    ]);

    const features = gridRes.rows.map((r) => {
      const { geometry, ...props } = r;
      return {
        type: "Feature" as const,
        geometry,
        properties: props,
      };
    });

    const t = totRes.rows[0];
    return NextResponse.json({
      geojson: {
        type: "FeatureCollection",
        features,
      },
      byDistrict: distRes.rows,
      provinceTotals: {
        active_cells: t?.active_cells ?? 0,
        growth_cells: t?.growth_cells ?? 0,
        avg_h_by_year: {
          2020: t?.ah20 ?? 0,
          2021: t?.ah21 ?? 0,
          2022: t?.ah22 ?? 0,
          2023: t?.ah23 ?? 0,
          2024: t?.ah24 ?? 0,
          2025: t?.ah25 ?? 0,
        },
        vol_mil_m3_by_year: {
          2020: t?.v20 ?? 0,
          2021: t?.v21 ?? 0,
          2022: t?.v22 ?? 0,
          2023: t?.v23 ?? 0,
          2024: t?.v24 ?? 0,
          2025: t?.v25 ?? 0,
        },
        ghsl_2020_mil_m3: t?.g20 ?? 0,
        ghsl_2025_mil_m3: t?.g25 ?? 0,
      },
    });
  } catch (error) {
    console.error("API /api/urban3d error:", error);
    return NextResponse.json(
      { error: "Không thể tải dữ liệu đô thị 3D từ PostgreSQL/PostGIS." },
      { status: 500 }
    );
  }
}
