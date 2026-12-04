import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";

export interface ChatMapAction {
  label: string;
  unitGid?: string;
  viewMode?: "2d" | "3d";
  layerMode?: "landcover" | "change";
  ecoOverlay?: "off" | "hotspots" | "ehi";
}

const DISTRICT_MATCHERS: { gid: string; name: string; aliases: string[] }[] = [
  { gid: "VNM.17.1_1", name: "TP. Biên Hòa", aliases: ["bien hoa", "tp bien hoa"] },
  { gid: "VNM.17.2_1", name: "Huyện Cẩm Mỹ", aliases: ["cam my"] },
  { gid: "VNM.17.3_1", name: "Huyện Định Quán", aliases: ["dinh quan"] },
  { gid: "VNM.17.4_1", name: "TP. Long Khánh", aliases: ["long khanh", "tp long khanh"] },
  { gid: "VNM.17.5_1", name: "Huyện Long Thành", aliases: ["long thanh", "san bay"] },
  { gid: "VNM.17.6_1", name: "Huyện Nhơn Trạch", aliases: ["nhon trach"] },
  { gid: "VNM.17.7_1", name: "Huyện Tân Phú", aliases: ["tan phu", "cat tien"] },
  { gid: "VNM.17.8_1", name: "Huyện Thống Nhất", aliases: ["thong nhat"] },
  { gid: "VNM.17.9_1", name: "Huyện Trảng Bom", aliases: ["trang bom"] },
  { gid: "VNM.17.10_1", name: "Huyện Vĩnh Cửu", aliases: ["vinh cuu", "tri an"] },
  { gid: "VNM.17.11_1", name: "Huyện Xuân Lộc", aliases: ["xuan loc", "chua chan"] },
];

function stripAccents(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function fmt(n: number, digits = 1): string {
  return Number(n || 0).toLocaleString("vi-VN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSigned(n: number, digits = 1): string {
  const v = Number(n || 0);
  return `${v >= 0 ? "+" : ""}${fmt(v, digits)}`;
}

async function fetchUnitSnapshot(unitGid: string) {
  const isProv = unitGid === "VNM.17_1";
  const [areaRes, rankRes, transRes, u3dRes, ecoRes, esvRes] = await Promise.all([
    pool.query(
      `SELECT year, class_id, class_name, area_ha::float, area_pct::float
       FROM area_stats
       WHERE unit_gid = $1 AND year IN (2020, 2025)
       ORDER BY year, class_id`,
      [unitGid]
    ),
    isProv
      ? Promise.resolve({ rows: [] })
      : pool.query(
          `SELECT rank, unit_name, unit_type, total_ha::float, changed_ha::float,
                  changed_pct::float, urban_2020_ha::float, urban_2025_ha::float,
                  urban_new_ha::float, urban_net_ha::float, forest_net_ha::float
           FROM district_ranking WHERE unit_gid = $1`,
          [unitGid]
        ),
    pool.query(
      `SELECT from_class, to_class, area_ha::float, pct_of_from::float
       FROM transition_matrix
       WHERE unit_gid = $1 AND year_from = 2020 AND year_to = 2025
       ORDER BY area_ha DESC`,
      [unitGid]
    ),
    isProv
      ? pool.query(
          `SELECT COUNT(*)::int AS active_cells,
                  COUNT(*) FILTER (WHERE is_growth_zone)::int AS growth_cells,
                  ROUND(AVG(NULLIF(h_2020,0))::numeric, 2)::float AS avg_h_2020,
                  ROUND(AVG(NULLIF(h_2023,0))::numeric, 2)::float AS avg_h_2023,
                  ROUND(AVG(NULLIF(h_2025,0))::numeric, 2)::float AS avg_h_2025,
                  ROUND(MAX(h_2023)::numeric, 2)::float AS max_h_2023,
                  ROUND((SUM(vol_2020)/1e6)::numeric, 2)::float AS vol_2020_mil_m3,
                  ROUND((SUM(vol_2023)/1e6)::numeric, 2)::float AS vol_2023_mil_m3,
                  ROUND((SUM(vol_2025)/1e6)::numeric, 2)::float AS vol_2025_mil_m3,
                  ROUND((SUM(ghsl_v_2020)/1e6)::numeric, 2)::float AS ghsl_2020_mil_m3,
                  ROUND((SUM(ghsl_v_2025)/1e6)::numeric, 2)::float AS ghsl_2025_mil_m3
           FROM urban_3d_grid_1km`
        )
      : pool.query(
          `SELECT active_cells, growth_cells,
                  COALESCE(avg_h_2020,0)::float AS avg_h_2020,
                  COALESCE(avg_h_2023,0)::float AS avg_h_2023,
                  COALESCE(avg_h_2025,0)::float AS avg_h_2025,
                  COALESCE(max_h_2023,0)::float AS max_h_2023,
                  vol_2020_mil_m3::float, vol_2023_mil_m3::float, vol_2025_mil_m3::float,
                  ghsl_2020_mil_m3::float, ghsl_2025_mil_m3::float
           FROM v_urban_3d_by_district WHERE unit_gid = $1`,
          [unitGid]
        ),
    isProv
      ? pool.query(
          `SELECT ROUND(AVG(ndvi_2020)::numeric,4)::float AS ndvi_2020,
                  ROUND(AVG(ndvi_2025)::numeric,4)::float AS ndvi_2025,
                  ROUND(AVG(ndvi_delta_20_25)::numeric,4)::float AS ndvi_delta_20_25,
                  ROUND(AVG(ehi_score)::numeric,2)::float AS avg_ehi_score,
                  COUNT(*) FILTER (WHERE is_eco_hotspot)::int AS eco_hotspot_cells,
                  COUNT(*) FILTER (WHERE ndvi_delta_20_25 <= -0.12)::int AS severe_drop_cells
           FROM ecology_grid_1km`
        )
      : pool.query(
          `SELECT ndvi_2020::float, ndvi_2025::float, ndvi_delta_20_25::float,
                  avg_ehi_score::float, eco_hotspot_cells, severe_drop_cells
           FROM v_ecology_by_district WHERE unit_gid = $1`,
          [unitGid]
        ),
    pool.query(
      `SELECT year, ROUND(SUM(esv_mil_usd)::numeric, 2)::float AS esv_mil_usd
       FROM v_esv_annual
       WHERE unit_gid = $1 AND scheme_code = 'costanza_1997' AND year IN (2020, 2025)
       GROUP BY year`,
      [unitGid]
    ),
  ]);

  const byYear = (y: number, cid: number) =>
    areaRes.rows.find((r) => r.year === y && r.class_id === cid);

  const esv20 = esvRes.rows.find((r) => r.year === 2020)?.esv_mil_usd ?? 0;
  const esv25 = esvRes.rows.find((r) => r.year === 2025)?.esv_mil_usd ?? 0;

  // Tinh du bao Chuoi Markov bac 1 nam 2030: A_2030 = A_2025 * P_(2020->2025)
  const rows2025 = areaRes.rows.filter((r) => r.year === 2025);
  const total2025 = rows2025.reduce((acc, r) => acc + Number(r.area_ha), 0);
  const rowSum = new Map<number, number>();
  for (const t of transRes.rows) {
    const fc = Number(t.from_class);
    rowSum.set(fc, (rowSum.get(fc) || 0) + Number(t.area_ha));
  }
  const predHa = new Map<number, number>([
    [1, 0],
    [2, 0],
    [3, 0],
    [4, 0],
    [5, 0],
  ]);
  for (const r25 of rows2025) {
    const i = Number(r25.class_id);
    const a25 = Number(r25.area_ha);
    const rTot = rowSum.get(i) || 0;
    if (rTot <= 0) {
      predHa.set(i, (predHa.get(i) || 0) + a25);
      continue;
    }
    for (const t of transRes.rows) {
      if (Number(t.from_class) !== i) continue;
      const j = Number(t.to_class);
      predHa.set(j, (predHa.get(j) || 0) + a25 * (Number(t.area_ha) / rTot));
    }
  }
  const forecast2030 = rows2025
    .sort((a, b) => Number(a.class_id) - Number(b.class_id))
    .map((r25) => {
      const cid = Number(r25.class_id);
      const a25 = Number(r25.area_ha);
      const a30 = Number((predHa.get(cid) ?? a25).toFixed(1));
      return {
        class_id: cid,
        area_2025_ha: Number(a25.toFixed(1)),
        area_2030_ha: a30,
        pct_2030: total2025 > 0 ? Number(((a30 * 100) / total2025).toFixed(2)) : 0,
        delta_25_30_ha: Number((a30 - a25).toFixed(1)),
      };
    });

  const topFlows = transRes.rows
    .filter((t) => Number(t.from_class) !== Number(t.to_class))
    .slice(0, 5);

  return {
    unitGid,
    unitName: isProv
      ? "Toàn tỉnh Đồng Nai"
      : rankRes.rows[0]
      ? `${rankRes.rows[0].unit_type} ${rankRes.rows[0].unit_name}`
      : unitGid,
    rank: rankRes.rows[0] || null,
    urban20: byYear(2020, 1)?.area_ha ?? 0,
    urban25: byYear(2025, 1)?.area_ha ?? 0,
    urbanPct25: byYear(2025, 1)?.area_pct ?? 0,
    agri20: byYear(2020, 2)?.area_ha ?? 0,
    agri25: byYear(2025, 2)?.area_ha ?? 0,
    forest20: byYear(2020, 3)?.area_ha ?? 0,
    forest25: byYear(2025, 3)?.area_ha ?? 0,
    forestPct25: byYear(2025, 3)?.area_pct ?? 0,
    water20: byYear(2020, 4)?.area_ha ?? 0,
    water25: byYear(2025, 4)?.area_ha ?? 0,
    bare20: byYear(2020, 5)?.area_ha ?? 0,
    bare25: byYear(2025, 5)?.area_ha ?? 0,
    topFlows,
    forecast2030,
    u3d: u3dRes.rows[0] || null,
    eco: ecoRes.rows[0] || null,
    esv20,
    esv25,
    esvDelta: Number((esv25 - esv20).toFixed(2)),
  };
}

const CLASS_SHORT: Record<number, string> = {
  1: "Đất đô thị",
  2: "Đất nông nghiệp",
  3: "Rừng/cây lâu năm",
  4: "Mặt nước",
  5: "Đất trống/thảm phủ thấp",
};

async function enhanceWithGemini(
  userQuestion: string,
  factualContext: string
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;
    const systemPrompt =
      "Bạn là Nai Chatbot — trợ lý dữ liệu WebGIS tỉnh Đồng Nai (2020–2025 & dự báo Markov 2030). " +
      "QUY TẮC BẮT BUỘC: Chỉ sử dụng chính xác các số liệu thực tế từ PostgreSQL/PostGIS trong phần DỮ LIỆU CUNG CẤP bên dưới, tuyệt đối không bịa thêm số liệu. " +
      "Trả lời ngắn gọn (tối đa 160 từ), thân thiện, rõ ràng, có gạch đầu dòng dễ đọc bằng tiếng Việt.";

    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(7500),
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `${systemPrompt}\n\n[DỮ LIỆU POSTGIS THỰC TẾ]\n${factualContext}\n\n[CÂU HỎI NGƯỜI DÙNG]\n${userQuestion}`,
              },
            ],
          },
        ],
        generationConfig: { temperature: 0.2, maxOutputTokens: 450 },
      }),
    });
    if (!resp.ok) return null;
    const json = await resp.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    return typeof text === "string" && text.trim().length > 0 ? text.trim() : null;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawMsg = String(body?.message || "").trim();
    const currentUnitGid = String(body?.currentUnitGid || "VNM.17_1");

    if (!rawMsg) {
      return NextResponse.json({ error: "Vui lòng nhập câu hỏi." }, { status: 400 });
    }

    const q = stripAccents(rawMsg);

    // 1. Nhan dien ten huyen/TP duoc nhac toi (toi da 2 don vi de so sanh)
    const matchedDistricts = DISTRICT_MATCHERS.filter((d) =>
      d.aliases.some((alias) => q.includes(alias))
    );
    const asksProvince =
      q.includes("toan tinh") || (q.includes("dong nai") && matchedDistricts.length === 0);

    // 2. Nhan dien y dinh cau hoi
    const isCompare =
      matchedDistricts.length >= 2 ||
      (q.includes("so sanh") && matchedDistricts.length >= 1);
    const isRanking =
      q.includes("manh nhat") ||
      q.includes("nhieu nhat") ||
      q.includes("it nhat") ||
      q.includes("xep hang") ||
      q.includes("top ") ||
      q.includes("huyen nao") ||
      q.includes("dung dau");
    const is3D =
      q.includes("3d") ||
      q.includes("chieu cao") ||
      q.includes("khoi tich") ||
      q.includes("ghsl") ||
      q.includes("open building") ||
      q.includes("tang cao");
    const isEco =
      q.includes("sinh thai") ||
      q.includes("suc khoe") ||
      q.includes("ehi") ||
      q.includes("ndvi") ||
      q.includes("esv") ||
      q.includes("costanza") ||
      q.includes("do nhay") ||
      q.includes("suy giam");
    const isForecast =
      q.includes("du bao") ||
      q.includes("2030") ||
      q.includes("tuong lai") ||
      q.includes("markov") ||
      q.includes("xu the") ||
      q.includes("xu huong") ||
      q.includes("du doan");
    const isTransition =
      q.includes("chuyen doi") ||
      q.includes("ma tran") ||
      q.includes("mat rung") ||
      q.includes("sang do thi") ||
      q.includes("sankey");
    const isHelp =
      q.includes("huong dan") ||
      q.includes("cach dung") ||
      q.includes("lam gi") ||
      q.includes("chuc nang") ||
      q === "hi" ||
      q === "hello" ||
      q.includes("xin chao");

    const actions: ChatMapAction[] = [];
    let fallbackReply = "";
    let factualContext = "";

    // ==================== NHANH 1: HUONG DAN / CHAO HOI ====================
    if (isHelp && matchedDistricts.length === 0 && !is3D && !isEco && !isRanking && !isForecast) {
      fallbackReply =
        "Xin chào! Mình là **Nai Chatbot** — trợ lý dữ liệu WebGIS tỉnh Đồng Nai, kết nối trực tiếp cơ sở dữ liệu **PostgreSQL/PostGIS**.\n\n" +
        "Bạn có thể hỏi mình bằng tiếng Việt tự nhiên:\n" +
        "• **Dự báo 2030 (Markov):** *\"Dự báo Đồng Nai năm 2030\"* hoặc *\"Dự báo Long Thành 2030\"*\n" +
        "• **Xếp hạng biến động:** *\"Huyện nào biến động mạnh nhất?\"*\n" +
        "• **So sánh 2 huyện:** *\"So sánh Long Thành và Vĩnh Cửu\"*\n" +
        "• **Dữ liệu 3D:** *\"Khối tích 3D và chiều cao nhà ở Biên Hòa\"*\n" +
        "• **Sinh thái & ESV:** *\"Sức khỏe sinh thái EHI và giá trị ESV toàn tỉnh\"*";
      return NextResponse.json({ reply: fallbackReply, actions, engine: "postgis" });
    }

    // ==================== NHANH 2: SO SANH 2 HUYEN ====================
    if (isCompare && matchedDistricts.length >= 2) {
      const [d1, d2] = matchedDistricts;
      const [s1, s2] = await Promise.all([
        fetchUnitSnapshot(d1.gid),
        fetchUnitSnapshot(d2.gid),
      ]);

      fallbackReply =
        `**So sánh ${s1.unitName} và ${s2.unitName} (2020–2025):**\n\n` +
        `• **Tỷ lệ biến động:** ${s1.unitName} **${s1.rank?.changed_pct.toFixed(2)}%** (#${s1.rank?.rank}) vs ${s2.unitName} **${s2.rank?.changed_pct.toFixed(2)}%** (#${s2.rank?.rank})\n` +
        `• **Đô thị mới (20–25):** ${s1.unitName} **+${fmt(s1.rank?.urban_new_ha ?? 0)} ha** vs ${s2.unitName} **+${fmt(s2.rank?.urban_new_ha ?? 0)} ha**\n` +
        `• **Biến động Rừng/CLN:** ${s1.unitName} **${fmtSigned(s1.rank?.forest_net_ha ?? 0)} ha** vs ${s2.unitName} **${fmtSigned(s2.rank?.forest_net_ha ?? 0)} ha**\n` +
        `• **Khối tích 3D (2025):** ${s1.unitName} **${fmt(s1.u3d?.vol_2025_mil_m3 ?? 0)} tr m³** vs ${s2.unitName} **${fmt(s2.u3d?.vol_2025_mil_m3 ?? 0)} tr m³**\n` +
        `• **Sức khỏe sinh thái EHI & ESV:** ${s1.unitName} **${s1.eco?.avg_ehi_score ?? 0}/100** (ESV ${fmtSigned(s1.esvDelta, 2)}M$) vs ${s2.unitName} **${s2.eco?.avg_ehi_score ?? 0}/100** (ESV ${fmtSigned(s2.esvDelta, 2)}M$)`;

      factualContext = fallbackReply;
      actions.push(
        { label: `Xem ${d1.name}`, unitGid: d1.gid },
        { label: `Xem ${d2.name}`, unitGid: d2.gid }
      );
    }
    // ==================== NHANH 3: XEP HANG 11 HUYEN/TP ====================
    else if (isRanking && matchedDistricts.length === 0) {
      const rankRes = await pool.query(
        `SELECT rank, unit_gid, unit_name, unit_type, changed_pct::float,
                changed_ha::float, urban_new_ha::float, forest_net_ha::float
         FROM district_ranking ORDER BY rank ASC`
      );
      const rows = rankRes.rows;
      const top3 = rows.slice(0, 3);
      const bot2 = rows.slice(-2).reverse();

      fallbackReply =
        "**Xếp hạng mức độ biến động 11 huyện/TP Đồng Nai (2020–2025):**\n\n" +
        "**Top 3 biến động mạnh nhất:**\n" +
        top3
          .map(
            (r) =>
              `• **#${r.rank} ${r.unit_type} ${r.unit_name}:** biến động **${r.changed_pct.toFixed(2)}%** (${fmt(r.changed_ha)} ha) • Đô thị mới **+${fmt(r.urban_new_ha)} ha** • Rừng ròng **${fmtSigned(r.forest_net_ha)} ha**`
          )
          .join("\n") +
        "\n\n**Ổn định nhất (giữ rừng tốt nhất):**\n" +
        bot2
          .map(
            (r) =>
              `• **#${r.rank} ${r.unit_type} ${r.unit_name}:** biến động **${r.changed_pct.toFixed(2)}%** • Rừng/CLN tăng **+${fmt(r.forest_net_ha)} ha**`
          )
          .join("\n");

      factualContext = fallbackReply;
      actions.push(
        { label: `Xem ${top3[0].unit_name}`, unitGid: top3[0].unit_gid, layerMode: "change", viewMode: "2d" },
        { label: `Xem ${bot2[0].unit_name}`, unitGid: bot2[0].unit_gid, viewMode: "2d" }
      );
    }
    // ==================== NHANH 4: CHI TIET 1 DON VI (TINH HOAC HUYEN) ====================
    else {
      const targetGid =
        matchedDistricts.length > 0
          ? matchedDistricts[0].gid
          : asksProvince
          ? "VNM.17_1"
          : currentUnitGid || "VNM.17_1";
      const s = await fetchUnitSnapshot(targetGid);

      if (isForecast) {
        const lines = s.forecast2030
          .map(
            (f) =>
              `• **${CLASS_SHORT[f.class_id]}:** ${fmt(f.area_2025_ha)} ha (2025) → **${fmt(f.area_2030_ha)} ha** (${f.pct_2030.toFixed(1)}%, **${fmtSigned(f.delta_25_30_ha)} ha**)`
          )
          .join("\n");
        fallbackReply =
          `**Dự báo xu thế lớp phủ năm 2030 (Chuỗi Markov) — ${s.unitName}:**\n\n` +
          lines +
          "\n\n*Lưu ý khoa học (Mô phỏng):* Kết quả tính theo công thức **A₂₀₃₀ = A₂₀₂₅ × P(2020→2025)** từ ma trận chuyển đổi PostGIS, giả định xu thế 2020–2025 tiếp diễn (chưa gồm đột biến quy hoạch mới sau 2025).";
        actions.push(
          { label: `Xem biểu đồ ${s.unitName}`, unitGid: s.unitGid, viewMode: "2d" },
          { label: "Xem bản đồ Biến động", unitGid: s.unitGid, viewMode: "2d", layerMode: "change" }
        );
      } else if (is3D) {
        const u = s.u3d;
        fallbackReply =
          `**Dữ liệu đô thị 3D — ${s.unitName}:**\n\n` +
          `• **Quy mô lưới 3D:** **${u?.active_cells ?? 0} ô** (1 km × 1 km), trong đó có **${u?.growth_cells ?? 0} ô phát triển mạnh**.\n` +
          `• **Chiều cao công trình TB (OB 2.5D):** 2020 = **${u?.avg_h_2020 ?? 0} m** → 2023 = **${u?.avg_h_2023 ?? 0} m** (ô cao nhất đạt **${u?.max_h_2023 ?? 0} m**).\n` +
          `• **Khối tích xây dựng ước tính (OB 2.5D):** **${fmt(u?.vol_2020_mil_m3 ?? 0)} tr m³** (2020) → **${fmt(u?.vol_2023_mil_m3 ?? 0)} tr m³** (2023 thực tế) → **${fmt(u?.vol_2025_mil_m3 ?? 0)} tr m³** (2025 mô phỏng kết hợp).\n` +
          `• **Đối chiếu độc lập JRC GHSL:** **${fmt(u?.ghsl_2020_mil_m3 ?? 0)} → ${fmt(u?.ghsl_2025_mil_m3 ?? 0)} tr m³** (2020 → 2025).`;
        actions.push({ label: `Mở bản đồ 3D (${s.unitName})`, unitGid: s.unitGid, viewMode: "3d" });
      } else if (isEco) {
        const e = s.eco;
        fallbackReply =
          `**Sức khỏe & Giá trị Dịch vụ Hệ sinh thái — ${s.unitName}:**\n\n` +
          `• **Chỉ báo Sức khỏe Sinh thái (EHI):** **${e?.avg_ehi_score ?? 0} / 100** (kết hợp NDVI, ΔNDVI & NDWI).\n` +
          `• **Diễn biến NDVI:** ${Number(e?.ndvi_2020 ?? 0).toFixed(3)} (2020) → **${Number(e?.ndvi_2025 ?? 0).toFixed(3)}** (2025, Δ ${fmtSigned(e?.ndvi_delta_20_25 ?? 0, 3)}).\n` +
          `• **Điểm nóng suy giảm sinh thái:** **${e?.eco_hotspot_cells ?? 0} ô 1 km** (${e?.severe_drop_cells ?? 0} ô suy giảm nghiêm trọng).\n` +
          `• **Giá trị ESV (Costanza 1997):** **$${fmt(s.esv20, 2)}M** (2020) → **$${fmt(s.esv25, 2)}M/năm** (2025, biến động **${fmtSigned(s.esvDelta, 2)}M$**).\n` +
          `• **Mặt nước:** **${fmt(s.water25)} ha** (${fmtSigned(s.water25 - s.water20)} ha so với 2020).`;
        actions.push(
          { label: "Bật lớp Suy giảm sinh thái", unitGid: s.unitGid, viewMode: "2d", ecoOverlay: "hotspots" },
          { label: "Bật bản đồ EHI", unitGid: s.unitGid, viewMode: "2d", ecoOverlay: "ehi" }
        );
      } else if (isTransition) {
        const flows = s.topFlows
          .map(
            (f, i) =>
              `• **#${i + 1} ${CLASS_SHORT[f.from_class]} → ${CLASS_SHORT[f.to_class]}:** **${fmt(f.area_ha)} ha** (${Number(f.pct_of_from).toFixed(1)}% lớp gốc)`
          )
          .join("\n");
        fallbackReply =
          `**Top 5 luồng chuyển đổi lớp phủ mạnh nhất — ${s.unitName} (2020 → 2025):**\n\n` +
          (flows || "Chưa có dữ liệu chuyển đổi.");
        actions.push({ label: `Xem bản đồ Biến động`, unitGid: s.unitGid, viewMode: "2d", layerMode: "change" });
      } else {
        const urbDelta = s.urban25 - s.urban20;
        const forDelta = s.forest25 - s.forest20;
        const agriDelta = s.agri25 - s.agri20;
        fallbackReply =
          `**Tổng quan biến động lớp phủ — ${s.unitName} (2020–2025):**\n\n` +
          (s.rank
            ? `• **Mức độ biến động:** Hạng **#${s.rank.rank}/11** (**${s.rank.changed_pct.toFixed(2)}%**, tương đương ${fmt(s.rank.changed_ha)} ha thay đổi).\n`
            : "") +
          `• **Đất đô thị/xây dựng (2025):** **${fmt(s.urban25)} ha** (${s.urbanPct25.toFixed(1)}%), biến động **${fmtSigned(urbDelta)} ha**.\n` +
          `• **Rừng/cây lâu năm (2025):** **${fmt(s.forest25)} ha** (${s.forestPct25.toFixed(1)}%), biến động **${fmtSigned(forDelta)} ha**.\n` +
          `• **Đất nông nghiệp (2025):** **${fmt(s.agri25)} ha**, biến động **${fmtSigned(agriDelta)} ha**.\n` +
          `• **Sinh thái & 3D:** EHI **${s.eco?.avg_ehi_score ?? 0}/100** • ESV 2025 **$${fmt(s.esv25, 1)}M/năm** • Khối tích 3D **${fmt(s.u3d?.vol_2025_mil_m3 ?? 0)} tr m³**.`;
        actions.push(
          { label: `Thu phóng ${s.unitName}`, unitGid: s.unitGid, viewMode: "2d" },
          { label: "Xem ở chế độ 3D", unitGid: s.unitGid, viewMode: "3d" }
        );
      }
      factualContext = fallbackReply;
    }

    // 3. Tuy chon nang cap dien dat bang Gemini API (neu da khai bao GEMINI_API_KEY)
    const geminiReply = await enhanceWithGemini(rawMsg, factualContext);
    return NextResponse.json({
      reply: geminiReply || fallbackReply,
      actions,
      engine: geminiReply ? "postgis+gemini" : "postgis",
    });
  } catch (error) {
    console.error("API /api/chat error:", error);
    return NextResponse.json(
      {
        reply: "Xin lỗi, hiện không truy vấn được dữ liệu từ PostGIS. Vui lòng thử lại sau.",
        actions: [],
        engine: "error",
      },
      { status: 500 }
    );
  }
}
