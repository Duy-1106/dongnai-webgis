import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("mode") === "ehi" ? "ehi" : "hotspots";

    const sql =
      mode === "hotspots"
        ? `SELECT
            gid, cell_code, unit_gid, unit_name,
            ndvi_2020::float, ndvi_2021::float, ndvi_2022::float,
            ndvi_2023::float, ndvi_2024::float, ndvi_2025::float,
            ndvi_delta_20_25::float,
            ndwi_2025::float, ehi_score::float, eco_status, is_eco_hotspot,
            ST_AsGeoJSON(geom, 4)::json AS geometry
           FROM ecology_grid_1km
           WHERE is_eco_hotspot = TRUE`
        : `SELECT
            gid, cell_code, unit_gid, unit_name,
            ndvi_2020::float, ndvi_2021::float, ndvi_2022::float,
            ndvi_2023::float, ndvi_2024::float, ndvi_2025::float,
            ndvi_delta_20_25::float,
            ndwi_2025::float, ehi_score::float, eco_status, is_eco_hotspot,
            ST_AsGeoJSON(geom, 4)::json AS geometry
           FROM ecology_grid_1km`;

    const res = await pool.query(sql);
    const features = res.rows.map((r) => {
      const { geometry, ...props } = r;
      return {
        type: "Feature" as const,
        geometry,
        properties: props,
      };
    });

    return NextResponse.json({
      type: "FeatureCollection",
      features,
    });
  } catch (error) {
    console.error("API /api/ecology/grid error:", error);
    return NextResponse.json(
      { error: "Không thể tải lưới chỉ báo sinh thái từ PostGIS." },
      { status: 500 }
    );
  }
}
