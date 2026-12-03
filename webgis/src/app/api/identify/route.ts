import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";

const LANDCOVER_LABELS: Record<number, { name: string; color: string }> = {
  1: { name: "Đất xây dựng/đô thị", color: "#E53935" },
  2: { name: "Đất nông nghiệp", color: "#FBC02D" },
  3: { name: "Rừng/cây lâu năm", color: "#2E7D32" },
  4: { name: "Mặt nước", color: "#1E88E5" },
  5: { name: "Đất trống/thảm phủ thấp", color: "#A1887F" },
};

const CHANGE_LABELS: Record<number, { name: string; color: string }> = {
  1: { name: "Ổn định (Không đổi)", color: "#78909C" },
  2: { name: "Đô thị hóa mới", color: "#D32F2F" },
  3: { name: "Suy giảm rừng/cây lâu năm", color: "#F57C00" },
  4: { name: "Biến động khác", color: "#FBC02D" },
  5: { name: "Phục hồi rừng/cây lâu năm", color: "#2E7D32" },
};

async function queryPixelValue(layer: string, lng: number, lat: number): Promise<number | null> {
  const gsUrl = process.env.GEOSERVER_INTERNAL_URL || "http://localhost:8080/geoserver";
  const d = 0.0005;
  const bbox = `${lng - d},${lat - d},${lng + d},${lat + d}`;
  const url =
    `${gsUrl}/dongnai/wms?service=WMS&version=1.1.1&request=GetFeatureInfo` +
    `&layers=${layer}&query_layers=${layer}&srs=EPSG:4326` +
    `&bbox=${bbox}&width=101&height=101&x=50&y=50&info_format=application/json`;
  try {
    const resp = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!resp.ok) return null;
    const data = await resp.json();
    const val = data?.features?.[0]?.properties?.GRAY_INDEX;
    return typeof val === "number" ? Math.round(val) : null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const lat = Number(searchParams.get("lat"));
    const lng = Number(searchParams.get("lng"));
    let year = Number(searchParams.get("year") || 2025);
    if (Number.isNaN(year) || year < 2020 || year > 2025) year = 2025;

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return NextResponse.json({ error: "Thiếu tọa độ lat/lng hợp lệ." }, { status: 400 });
    }

    const [distRes, hotspotRes, lcVal, lc2020Val, changeVal] = await Promise.all([
      pool.query(
        `SELECT unit_gid, unit_name, unit_type, rank,
                total_ha::float, changed_ha::float, changed_pct::float,
                urban_new_ha::float, forest_net_ha::float
         FROM v_districts_summary
         WHERE ST_Contains(geom, ST_SetSRID(ST_Point($1, $2), 4326))
         LIMIT 1`,
        [lng, lat]
      ),
      pool.query(
        `SELECT to_jsonb(h) - 'geom' AS props
         FROM change_hotspots_1km h
         WHERE ST_Contains(h.geom, ST_SetSRID(ST_Point($1, $2), 4326))
         LIMIT 1`,
        [lng, lat]
      ),
      queryPixelValue(`dongnai:landcover_${year}`, lng, lat),
      queryPixelValue("dongnai:landcover_2020", lng, lat),
      queryPixelValue("dongnai:change_2020_2025", lng, lat),
    ]);

    return NextResponse.json({
      lat,
      lng,
      year,
      district: distRes.rows[0] ?? null,
      hotspot: hotspotRes.rows[0]?.props ?? null,
      landcover: lcVal && LANDCOVER_LABELS[lcVal] ? { id: lcVal, ...LANDCOVER_LABELS[lcVal] } : null,
      landcover2020: lc2020Val && LANDCOVER_LABELS[lc2020Val] ? { id: lc2020Val, ...LANDCOVER_LABELS[lc2020Val] } : null,
      change: changeVal && CHANGE_LABELS[changeVal] ? { id: changeVal, ...CHANGE_LABELS[changeVal] } : null,
    });
  } catch (error) {
    console.error("API /api/identify error:", error);
    return NextResponse.json({ error: "Không thể truy vấn điểm tọa độ." }, { status: 500 });
  }
}