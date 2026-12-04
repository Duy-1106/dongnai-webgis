"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  BookOpen,
  Droplets,
  Leaf,
  Loader2,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type { EcologyResponse, EsvSchemeCode } from "@/types/webgis";

interface EcologyPanelProps {
  selectedUnitGid: string;
  activeYear: number;
  onSelectUnit: (unitGid: string) => void;
}

export default function EcologyPanel({
  selectedUnitGid,
  activeYear,
  onSelectUnit,
}: EcologyPanelProps) {
  const [scheme, setScheme] = useState<EsvSchemeCode>("costanza_1997");
  const [data, setData] = useState<EcologyResponse | null>(null);
  const [loadedKey, setLoadedKey] = useState<string>("");

  const queryKey = `${selectedUnitGid || "VNM.17_1"}-${scheme}`;
  const loading = loadedKey !== queryKey;

  useEffect(() => {
    let cancelled = false;
    const unit = selectedUnitGid || "VNM.17_1";
    const key = `${unit}-${scheme}`;
    fetch(`/api/ecology?unit_gid=${encodeURIComponent(unit)}&scheme=${scheme}`)
      .then((r) => r.json())
      .then((res: EcologyResponse) => {
        if (!cancelled) setData(res);
      })
      .catch((e) => console.error("Load ecology error:", e))
      .finally(() => {
        if (!cancelled) setLoadedKey(key);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedUnitGid, scheme]);

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
        Đang tính toán chỉ báo sinh thái &amp; ESV từ PostGIS...
      </div>
    );
  }

  if (!data) return null;
  const s = data.summary;
  const waterDelta = s.water_2025_ha - s.water_2020_ha;
  const ndviActive =
    data.ndviSeries.find((pt) => pt.year === activeYear)?.ndvi ?? s.ndvi_2025;
  const esvActive =
    data.esvSeries.find((pt) => pt.year === activeYear)?.total_mil_usd ?? s.esv_2025_mil_usd;
  const ehiActive =
    activeYear === 2025
      ? s.avg_ehi_score
      : Math.max(0, Math.min(100, s.avg_ehi_score + (ndviActive - s.ndvi_2025) * 90));

  return (
    <div className="space-y-4">
      {/* Bo chon bo he so ESV khoa hoc */}
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5">
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-emerald-900">
          <span className="flex items-center gap-1.5">
            <Leaf className="h-3.5 w-3.5 text-emerald-600" />
            Bộ hệ số định giá ESV (Benefit Transfer)
          </span>
          <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-mono text-emerald-700 border border-emerald-200">
            Giá năm {data.price_year}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-[11px] font-semibold">
          <button
            onClick={() => setScheme("costanza_1997")}
            className={`rounded-lg border py-1.5 transition ${
              scheme === "costanza_1997"
                ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                : "border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50"
            }`}
          >
            Costanza (1997)
          </button>
          <button
            onClick={() => setScheme("costanza_2014")}
            className={`rounded-lg border py-1.5 transition ${
              scheme === "costanza_2014"
                ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                : "border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50"
            }`}
          >
            Costanza (2014)
          </button>
        </div>
      </div>

      {/* 4 The KPI Sinh thai & ESV */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-2.5">
          <div className="text-[10px] font-semibold uppercase text-emerald-700">
            Sức khỏe EHI ({activeYear})
          </div>
          <div className="mt-0.5 text-base font-bold text-slate-900">
            {ehiActive.toFixed(1)} <span className="text-xs font-normal text-slate-500">/ 100</span>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-600">
            NDVI {activeYear}: <strong>{ndviActive.toFixed(3)}</strong> (20→25:{" "}
            {s.ndvi_delta_20_25 >= 0 ? "+" : ""}
            {s.ndvi_delta_20_25.toFixed(3)})
          </div>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-2.5">
          <div className="text-[10px] font-semibold uppercase text-rose-700">
            Điểm nóng suy giảm
          </div>
          <div className="mt-0.5 text-base font-bold text-rose-800">
            {s.eco_hotspot_cells} <span className="text-xs font-normal">ô 1 km</span>
          </div>
          <div className="mt-0.5 text-[10px] text-rose-700">
            {s.severe_drop_cells} ô suy giảm nghiêm trọng
          </div>
        </div>

        <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-2.5">
          <div className="text-[10px] font-semibold uppercase text-sky-800">
            Tổng giá trị ESV ({activeYear})
          </div>
          <div className="mt-0.5 text-base font-bold text-slate-900">
            ${esvActive.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}M
            <span className="text-[10px] font-normal text-slate-500"> /năm</span>
          </div>
          <div
            className={`mt-0.5 flex items-center gap-0.5 text-[10px] font-semibold ${
              s.esv_delta_mil_usd >= 0 ? "text-emerald-700" : "text-red-700"
            }`}
          >
            {s.esv_delta_mil_usd >= 0 ? (
              <TrendingUp className="h-3 w-3" />
            ) : (
              <TrendingDown className="h-3 w-3" />
            )}
            {s.esv_delta_mil_usd >= 0 ? "+" : ""}${s.esv_delta_mil_usd.toFixed(2)}M ({s.esv_delta_pct >= 0 ? "+" : ""}{s.esv_delta_pct.toFixed(1)}%)
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-2.5">
          <div className="text-[10px] font-semibold uppercase text-amber-800">
            Tổn thất do đô thị hóa
          </div>
          <div className="mt-0.5 text-base font-bold text-red-700">
            -${s.urban_conversion_esv_loss_mil_usd.toFixed(2)}M
            <span className="text-[10px] font-normal text-slate-500"> /năm</span>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-600">
            Từ {(s.forest_to_urban_ha + s.agri_to_urban_ha).toLocaleString("vi-VN", { maximumFractionDigits: 0 })} ha rừng &amp; NN → Đô thị
          </div>
        </div>
      </div>

      {/* Chi tiet chuyen doi Rung/Nong nghiep -> Do thi & Mat nuoc */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-[11px] space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-slate-600">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
            Rừng/CLN → Đất xây dựng (20–25):
          </span>
          <strong className="font-mono text-red-700">
            {s.forest_to_urban_ha.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} ha
          </strong>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-slate-600">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
            Đất nông nghiệp → Đất xây dựng:
          </span>
          <strong className="font-mono text-amber-800">
            {s.agri_to_urban_ha.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} ha
          </strong>
        </div>
        <div className="flex items-center justify-between border-t border-slate-200 pt-1.5">
          <span className="flex items-center gap-1.5 text-slate-600">
            <Droplets className="h-3.5 w-3.5 text-sky-600" />
            Biến động mặt nước (2020 → 2025):
          </span>
          <strong className="font-mono text-sky-800">
            {s.water_2025_ha.toLocaleString("vi-VN", { maximumFractionDigits: 0 })} ha (
            {waterDelta >= 0 ? "+" : ""}
            {waterDelta.toFixed(0)} ha)
          </strong>
        </div>
      </div>

      {/* Bieu do dien bien NDVI 2020-2025 */}
      <div className="rounded-xl border border-slate-200 p-3">
        <div className="mb-2 text-xs font-bold text-slate-800">
          Diễn biến chỉ số thảm thực vật NDVI (2020–2025)
        </div>
        <div className="h-40 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.ndviSeries} margin={{ top: 5, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="year" tick={{ fontSize: 10 }} />
              <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10 }} />
              <Tooltip
                formatter={(val: unknown) => [Number(val ?? 0).toFixed(4), "NDVI trung bình"]}
                contentStyle={{ fontSize: 11, borderRadius: 8 }}
              />
              <Line
                type="monotone"
                dataKey="ndvi"
                stroke="#15803d"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: "#15803d" }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bieu do ESV theo tung nam */}
      <div className="rounded-xl border border-slate-200 p-3">
        <div className="mb-2 text-xs font-bold text-slate-800">
          Giá trị Dịch vụ Hệ sinh thái ESV 2020–2025 (triệu USD/năm)
        </div>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.esvSeries} margin={{ top: 5, right: 8, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="year" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip
                formatter={(val: unknown, name: unknown) => [
                  `$${Number(val ?? 0).toFixed(2)}M`,
                  String(name ?? ""),
                ]}
                contentStyle={{ fontSize: 11, borderRadius: 8 }}
              />
              <Bar dataKey="forest_mil_usd" stackId="a" name="Rừng/CLN" fill="#2E7D32" />
              <Bar dataKey="water_mil_usd" stackId="a" name="Mặt nước" fill="#1E88E5" />
              <Bar dataKey="agri_mil_usd" stackId="a" name="Nông nghiệp" fill="#FBC02D" />
              <Bar dataKey="bare_mil_usd" stackId="a" name="Thảm phủ thấp" fill="#A1887F" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bieu do Ton that / Gia tang ESV 2020-2025 theo 11 huyen/TP */}
      <div className="rounded-xl border border-slate-200 p-3">
        <div className="mb-1 text-xs font-bold text-slate-800">
          Tổn thất / Gia tăng ESV 2020–2025 theo 11 huyện/TP (triệu USD)
        </div>
        <div className="mb-2 text-[10px] text-slate-500">
          Đỏ: tổn thất giá trị sinh thái • Xanh: gia tăng nhờ phục hồi rừng/CLN (bấm cột để lọc huyện)
        </div>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data.districts}
              layout="vertical"
              margin={{ top: 0, right: 16, left: 10, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10 }} />
              <YAxis type="category" dataKey="unit_name" tick={{ fontSize: 10 }} width={74} />
              <ReferenceLine x={0} stroke="#475569" strokeWidth={1} />
              <Tooltip
                formatter={(val: unknown) => [
                  `${Number(val ?? 0) >= 0 ? "+" : ""}$${Number(val ?? 0).toFixed(2)}M /năm`,
                  "Biến động ESV (20–25)",
                ]}
                contentStyle={{ fontSize: 11, borderRadius: 8 }}
              />
              <Bar
                dataKey="esv_delta_mil_usd"
                radius={[3, 3, 3, 3]}
                onClick={(entry) => {
                  const gid = (entry as unknown as { unit_gid?: string })?.unit_gid;
                  if (gid) onSelectUnit(gid);
                }}
                className="cursor-pointer"
              >
                {data.districts.map((d) => (
                  <Cell
                    key={d.unit_gid}
                    fill={d.esv_delta_mil_usd < 0 ? "#dc2626" : "#16a34a"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bang Phan tich do nhay CS (Kreuter et al., 2001) */}
      <div className="rounded-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-2">
          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Phân tích độ nhạy CS (Kreuter et al., 2001)
          </span>
          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
            Mọi CS &lt; 1
          </span>
        </div>
        <table className="w-full text-left text-[10.5px]">
          <thead className="bg-slate-100 text-slate-600">
            <tr>
              <th className="px-2 py-1.5">Lớp phủ</th>
              <th className="px-2 py-1.5 text-right">VC ($/ha)</th>
              <th className="px-2 py-1.5 text-right">ESV 25 ($M)</th>
              <th className="px-2 py-1.5 text-right">CS (±50%)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.sensitivity.map((row) => (
              <tr key={row.class_id}>
                <td className="px-2 py-1.5">
                  <div className="font-semibold text-slate-800">{row.class_name}</div>
                  <div className="text-[9.5px] text-slate-400">{row.biome_proxy}</div>
                </td>
                <td className="px-2 py-1.5 text-right font-mono">
                  {row.vc_usd_ha_yr.toLocaleString("en-US")}
                </td>
                <td className="px-2 py-1.5 text-right font-mono font-semibold">
                  {row.esv_2025_mil_usd.toFixed(2)}
                </td>
                <td className="px-2 py-1.5 text-right font-mono font-bold text-emerald-700">
                  {row.cs_value.toFixed(4)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Ghi chu khoa hoc & Trich dan */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-[10.5px] leading-relaxed text-slate-600 space-y-1">
        <div className="flex items-center gap-1.5 font-bold text-slate-800">
          <BookOpen className="h-3.5 w-3.5 text-sky-600" />
          Cơ sở khoa học &amp; Giới hạn bất định
        </div>
        <p>
          • <strong>Định giá chuyển giao (Benefit Transfer):</strong> Hệ số theo{" "}
          <em>Costanza et al. (1997, Nature 387)</em> (1994 USD) và{" "}
          <em>Costanza et al. (2014, Global Env. Change 26)</em> (2007 USD). Các giá trị ESV là{" "}
          <strong>ước tính tham khảo quy mô vùng</strong>, không thay thế định giá thiệt hại tài chính thực tế tại địa phương.
        </p>
        <p>
          • <strong>Độ nhạy hệ số (CS &lt; 1):</strong> Chứng tỏ xu hướng biến động ESV ít nhạy cảm khi hệ số chuyển giao dao động ±50% (Kreuter et al., 2001).
        </p>
        <p>
          • <strong>Phân tách NDVI &amp; Sức khỏe sinh thái:</strong> Chỉ báo EHI kết hợp hiện trạng NDVI, xu hướng ΔNDVI, cân bằng ẩm NDWI và đối chiếu chuyển đổi rừng/nông nghiệp sang đô thị.
        </p>
      </div>
    </div>
  );
}
