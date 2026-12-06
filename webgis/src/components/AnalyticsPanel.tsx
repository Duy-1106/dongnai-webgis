"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  Award,
  BarChart3,
  Download,
  FileText,
  Grid3X3,
  Leaf,
  Loader2,
  Printer,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import SankeyTransitionChart from "@/components/SankeyTransitionChart";
import EcologyPanel from "@/components/EcologyPanel";
import {
  buildReportHtml,
  downloadReportPdf,
  type ReportData,
  type ReportEcoSummary,
} from "@/lib/reportPdf";
import type {
  OverviewResponse,
  StatsResponse,
} from "@/types/webgis";

type TabId = "overview" | "matrix" | "ranking" | "ecology";

const SHORT_NAMES: Record<number, string> = {
  1: "Đô thị",
  2: "Nông nghiệp",
  3: "Rừng/CLN",
  4: "Mặt nước",
  5: "Đất trống",
};

const YEARS = [2020, 2021, 2022, 2023, 2024, 2025];

function fmtHa(val: number, digits = 1): string {
  return val.toLocaleString("vi-VN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSignedHa(val: number): string {
  const sign = val > 0 ? "+" : "";
  return `${sign}${fmtHa(val, 1)} ha`;
}

interface AnalyticsPanelProps {
  overview: OverviewResponse | null;
  selectedUnitGid: string;
  activeYear: number;
  onSelectUnit: (unitGid: string) => void;
  onClose?: () => void;
}

export default function AnalyticsPanel({
  overview,
  selectedUnitGid,
  activeYear,
  onSelectUnit,
  onClose,
}: AnalyticsPanelProps) {
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [yearFrom, setYearFrom] = useState<number>(2020);
  const [yearTo, setYearTo] = useState<number>(2025);
  const [matrixUnit, setMatrixUnit] = useState<"ha" | "pct">("ha");

  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loadedKey, setLoadedKey] = useState<string>("");
  const [reportModal, setReportModal] = useState<{
    data: ReportData;
    html: string;
  } | null>(null);
  const [preparingReport, setPreparingReport] = useState(false);
  const [savingPdf, setSavingPdf] = useState(false);
  const reportIframeRef = useRef<HTMLIFrameElement | null>(null);
  const currentQueryKey = selectedUnitGid
    ? `${selectedUnitGid}-${yearFrom}-${yearTo}`
    : "";
  const loading = Boolean(currentQueryKey) && loadedKey !== currentQueryKey;

  useEffect(() => {
    if (!selectedUnitGid) return;
    let cancelled = false;
    const key = `${selectedUnitGid}-${yearFrom}-${yearTo}`;
    fetch(
      `/api/stats?unit_gid=${encodeURIComponent(selectedUnitGid)}&year_from=${yearFrom}&year_to=${yearTo}`
    )
      .then((r) => r.json())
      .then((data: StatsResponse) => {
        if (!cancelled) setStats(data);
      })
      .catch((e) => console.error("Load stats error:", e))
      .finally(() => {
        if (!cancelled) setLoadedKey(key);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedUnitGid, yearFrom, yearTo]);

  const classMap = useMemo(() => {
    const map = new Map<number, { name: string; color: string }>();
    overview?.classes.forEach((c) => {
      map.set(c.class_id, { name: c.class_name, color: c.color_hex });
    });
    return map;
  }, [overview]);

  // Chuan hoa du lieu bieu do dien bien 6 nam (2020-2025)
  const timeSeriesData = useMemo(() => {
    if (!stats?.areaByYear.length) return [];
    const byYear = new Map<number, Record<string, number>>();
    for (const row of stats.areaByYear) {
      const entry = byYear.get(row.year) || { year: row.year };
      entry[`c${row.class_id}`] = Number(row.area_ha.toFixed(1));
      byYear.set(row.year, entry);
    }
    return Array.from(byYear.values()).sort((a, b) => a.year - b.year);
  }, [stats]);

  // Du lieu co cau lop phu cua nam dang xem tren ban do
  const activeYearData = useMemo(() => {
    if (!stats?.areaByYear.length) return [];
    return stats.areaByYear
      .filter((r) => r.year === activeYear)
      .sort((a, b) => a.class_id - b.class_id)
      .map((r) => ({
        class_id: r.class_id,
        name: SHORT_NAMES[r.class_id] || r.class_name,
        fullName: r.class_name,
        area_ha: Number(r.area_ha.toFixed(1)),
        area_pct: Number(r.area_pct.toFixed(2)),
        color: classMap.get(r.class_id)?.color || "#64748b",
      }));
  }, [stats, activeYear, classMap]);

  // Tinh cac chi so KPI tong hop 2020 -> 2025 cho khu vuc dang chon
  const kpi = useMemo(() => {
    if (!stats?.areaByYear.length) return null;
    const rows2020 = stats.areaByYear.filter((r) => r.year === 2020);
    const rows2025 = stats.areaByYear.filter((r) => r.year === 2025);
    const getHa = (rows: typeof rows2020, cid: number) =>
      rows.find((r) => r.class_id === cid)?.area_ha ?? 0;

    const totalHa = rows2025.reduce((s, r) => s + r.area_ha, 0);
    const urban2020 = getHa(rows2020, 1);
    const urban2025 = getHa(rows2025, 1);
    const forest2020 = getHa(rows2020, 3);
    const forest2025 = getHa(rows2025, 3);
    const agri2020 = getHa(rows2020, 2);
    const agri2025 = getHa(rows2025, 2);

    const distRank = overview?.ranking.find((r) => r.unit_gid === selectedUnitGid) || null;
    return {
      totalHa,
      urban2025,
      urbanDelta: urban2025 - urban2020,
      forest2025,
      forestDelta: forest2025 - forest2020,
      agri2025,
      agriDelta: agri2025 - agri2020,
      distRank,
    };
  }, [stats, overview, selectedUnitGid]);

  // Luoi ma tran chuyen doi 5x5 + Top 5 luong chuyen doi ngoai duong cheo
  const { matrixGrid, maxOffDiag, topFlows } = useMemo(() => {
    const grid = new Map<string, { ha: number; pct: number }>();
    let maxVal = 1;
    const offDiag: { from: number; to: number; ha: number; pct: number }[] = [];

    for (const t of stats?.transitions || []) {
      grid.set(`${t.from_class}-${t.to_class}`, { ha: t.area_ha, pct: t.pct_of_from });
      if (t.from_class !== t.to_class) {
        if (t.area_ha > maxVal) maxVal = t.area_ha;
        offDiag.push({
          from: t.from_class,
          to: t.to_class,
          ha: t.area_ha,
          pct: t.pct_of_from,
        });
      }
    }
    offDiag.sort((a, b) => b.ha - a.ha);
    return { matrixGrid: grid, maxOffDiag: maxVal, topFlows: offDiag.slice(0, 5) };
  }, [stats]);

  // Xuat file CSV bao cao (UTF-8 BOM de Excel hien thi chuan tieng Viet)
  const handleExportCsv = () => {
    if (!stats) return;
    const lines: string[] = [];
    lines.push(`"BÁO CÁO THỐNG KÊ BIẾN ĐỘNG LỚP PHỦ ĐẤT - ${stats.unit_name.toUpperCase()}"`);
    lines.push(`"Giai đoạn ma trận: ${yearFrom} - ${yearTo}"`);
    lines.push("");
    lines.push('"Năm","Mã lớp","Tên lớp phủ","Diện tích (ha)","Tỷ lệ (%)"');
    for (const r of stats.areaByYear) {
      lines.push(`${r.year},${r.class_id},"${r.class_name}",${r.area_ha.toFixed(2)},${r.area_pct.toFixed(2)}`);
    }
    lines.push("");
    lines.push(`"MA TRẬN CHUYỂN ĐỔI (${yearFrom} -> ${yearTo})"`);
    lines.push('"Từ lớp","Sang lớp","Diện tích (ha)","Tỷ lệ so với lớp gốc (%)"');
    for (const t of stats.transitions) {
      const fName = classMap.get(t.from_class)?.name || `Lớp ${t.from_class}`;
      const tName = classMap.get(t.to_class)?.name || `Lớp ${t.to_class}`;
      lines.push(`"${fName}","${tName}",${t.area_ha.toFixed(2)},${t.pct_of_from.toFixed(2)}`);
    }

    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `thongke_dongnai_${stats.unit_gid}_${yearFrom}_${yearTo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Xuat bao cao tong hop tu dong chuan in A4 / Luu PDF theo khu vuc dang chon
  const handlePrintPdfReport = async () => {
    if (!stats || !kpi || preparingReport) return;
    setPreparingReport(true);
    let ecoSummary: ReportEcoSummary | null = null;
    try {
      const res = await fetch(
        `/api/ecology?unit_gid=${encodeURIComponent(stats.unit_gid)}&scheme=costanza_1997`
      );
      if (res.ok) {
        const eco = await res.json();
        const es = eco?.summary;
        if (es) {
          ecoSummary = {
            avgEhi: Number(es.avg_ehi_score),
            ndvi2025: Number(es.ndvi_2025),
            ndviDelta: Number(es.ndvi_delta_20_25),
            ecoHotspots: Number(es.eco_hotspot_cells),
            severeDrop: Number(es.severe_drop_cells),
            esv2025: Number(es.esv_2025_mil_usd),
            esvDelta: Number(es.esv_delta_mil_usd),
            esvDeltaPct: Number(es.esv_delta_pct),
            urbanLoss: Number(es.urban_conversion_esv_loss_mil_usd),
            forestToUrbanHa: Number(es.forest_to_urban_ha),
            agriToUrbanHa: Number(es.agri_to_urban_ha),
          };
        }
      }
    } catch {
      // Bo qua neu khong tai duoc thong tin sinh thai bo tro
    } finally {
      setPreparingReport(false);
    }

    const rows2020 = stats.areaByYear.filter((r) => r.year === 2020);
    const rows2025 = stats.areaByYear.filter((r) => r.year === 2025);
    const reportData: ReportData = {
      unitGid: stats.unit_gid,
      unitName: stats.unit_name,
      yearFrom,
      yearTo,
      dateStr: new Date().toLocaleDateString("vi-VN"),
      kpi: {
        totalHa: kpi.totalHa,
        urban2025: kpi.urban2025,
        urbanDelta: kpi.urbanDelta,
        forest2025: kpi.forest2025,
        forestDelta: kpi.forestDelta,
        agri2025: kpi.agri2025,
        agriDelta: kpi.agriDelta,
      },
      rows: [1, 2, 3, 4, 5].map((cid) => {
        const r20 = rows2020.find((r) => r.class_id === cid);
        const r25 = rows2025.find((r) => r.class_id === cid);
        const ha20 = r20?.area_ha ?? 0;
        const ha25 = r25?.area_ha ?? 0;
        return {
          classId: cid,
          name: classMap.get(cid)?.name || `Lớp ${cid}`,
          ha20,
          pct20: r20?.area_pct ?? 0,
          ha25,
          pct25: r25?.area_pct ?? 0,
          delta: ha25 - ha20,
        };
      }),
      topFlows: topFlows.map((f) => ({
        fromName: SHORT_NAMES[f.from],
        toName: SHORT_NAMES[f.to],
        ha: f.ha,
        pct: f.pct,
      })),
      eco: ecoSummary,
    };

    const logoSrc = `${window.location.origin}/logo-dongnai.webp`;
    const html = buildReportHtml(reportData, logoSrc);
    setReportModal({ data: reportData, html });
  };

  const handleSaveReportPdf = async () => {
    if (!reportModal || savingPdf) return;
    setSavingPdf(true);
    try {
      const logoSrc = `${window.location.origin}/logo-dongnai.webp`;
      await downloadReportPdf(reportModal.data, logoSrc);
    } catch (e) {
      console.error("Save PDF error:", e);
    } finally {
      setSavingPdf(false);
    }
  };

  const handlePrintReportA4 = () => {
    const win = reportIframeRef.current?.contentWindow;
    if (win) {
      win.focus();
      win.print();
    }
  };

  return (
    <aside className="fixed inset-y-0 right-0 z-[520] flex h-full w-full max-w-[395px] shrink-0 flex-col border-l border-slate-200 bg-white text-slate-800 shadow-2xl lg:static lg:z-auto lg:w-[390px] lg:shadow-none">
      {/* Thanh tieu de Panel + Nut xuat CSV & PDF */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
            Thống kê
          </div>
          <div className="truncate text-sm font-bold text-slate-900">
            {stats?.unit_name || "Đang tải..."}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={handlePrintPdfReport}
            disabled={!stats || !kpi || preparingReport}
            title="Xem báo cáo phân tích A4 để Lưu PDF về máy hoặc In"
            className="flex shrink-0 items-center gap-1 rounded-lg border border-sky-600 bg-sky-600 px-2 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-sky-700 disabled:opacity-50"
          >
            {preparingReport ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileText className="h-3.5 w-3.5" />
            )}
            PDF
          </button>
          <button
            onClick={handleExportCsv}
            disabled={!stats}
            title="Xuất bảng số liệu CSV cho Excel"
            className="flex shrink-0 items-center gap-1 rounded-lg border border-emerald-600 bg-emerald-600 px-2 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          {onClose && (
            <button
              onClick={onClose}
              title="Đóng bảng thống kê"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* 4 Tab chuyen doi sach gon */}
      <div className="grid grid-cols-4 border-b border-slate-200 bg-white text-[11px] font-semibold">
        {(
          [
            { id: "overview", label: "Diễn biến", icon: BarChart3 },
            { id: "matrix", label: "Ma trận", icon: Grid3X3 },
            { id: "ranking", label: "11 Huyện", icon: Award },
            { id: "ecology", label: "Sinh thái", icon: Leaf },
          ] as { id: TabId; label: string; icon: typeof BarChart3 }[]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center justify-center gap-1 border-b-2 py-2.5 transition ${
                active
                  ? "border-sky-600 bg-sky-50/60 text-sky-700"
                  : "border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-800"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Noi dung cuon cua tung Tab */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {loading && !stats ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-sky-600" />
            Đang truy vấn dữ liệu từ PostGIS...
          </div>
        ) : null}

        {/* ==================== TAB 1: TONG QUAN & DIEN BIEN 6 NAM ==================== */}
        {activeTab === "overview" && kpi && (
          <>
            {/* 4 The KPI */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
                <div className="text-[10px] font-semibold uppercase text-slate-500">
                  Diện tích hợp lệ
                </div>
                <div className="mt-0.5 text-base font-bold text-slate-900">
                  {fmtHa(kpi.totalHa, 0)} <span className="text-xs font-normal">ha</span>
                </div>
                <div className="mt-0.5 text-[10px] text-slate-500">
                  {kpi.distRank
                    ? `Hạng #${kpi.distRank.rank}/11 • Biến động ${kpi.distRank.changed_pct.toFixed(1)}%`
                    : `${overview?.hotspotSummary.total_cells.toLocaleString("vi-VN")} ô điểm nóng 1 km`}
                </div>
              </div>

              <div className="rounded-xl border border-red-200 bg-red-50/50 p-2.5">
                <div className="text-[10px] font-semibold uppercase text-red-700">
                  Đô thị / Xây dựng (2025)
                </div>
                <div className="mt-0.5 text-base font-bold text-slate-900">
                  {fmtHa(kpi.urban2025, 0)} <span className="text-xs font-normal">ha</span>
                </div>
                <div className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-red-700">
                  {kpi.urbanDelta >= 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {fmtSignedHa(kpi.urbanDelta)} (20–25)
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-2.5">
                <div className="text-[10px] font-semibold uppercase text-emerald-700">
                  Rừng / Cây lâu năm (2025)
                </div>
                <div className="mt-0.5 text-base font-bold text-slate-900">
                  {fmtHa(kpi.forest2025, 0)} <span className="text-xs font-normal">ha</span>
                </div>
                <div
                  className={`mt-0.5 text-[11px] font-semibold ${
                    kpi.forestDelta >= 0 ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {fmtSignedHa(kpi.forestDelta)} (20–25)
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-2.5">
                <div className="text-[10px] font-semibold uppercase text-amber-800">
                  Đất nông nghiệp (2025)
                </div>
                <div className="mt-0.5 text-base font-bold text-slate-900">
                  {fmtHa(kpi.agri2025, 0)} <span className="text-xs font-normal">ha</span>
                </div>
                <div className="mt-0.5 text-[11px] font-semibold text-amber-800">
                  {fmtSignedHa(kpi.agriDelta)} (20–25)
                </div>
              </div>
            </div>

            {/* Bieu do dien bien 6 nam (Stacked Area Chart) */}
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="mb-2 text-xs font-bold text-slate-800">
                Diễn biến diện tích 5 lớp phủ giai đoạn 2020–2025 (ha)
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timeSeriesData} margin={{ top: 5, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                    <YAxis
                      tick={{ fontSize: 10 }}
                      tickFormatter={(v: number) =>
                        v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`
                      }
                    />
                    <Tooltip
                      formatter={(val: unknown, name: unknown) => [
                        `${fmtHa(Number(val ?? 0), 1)} ha`,
                        String(name ?? ""),
                      ]}
                      contentStyle={{ fontSize: 11, borderRadius: 8 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Area type="monotone" dataKey="c3" stackId="1" name="Rừng/CLN" stroke="#2E7D32" fill="#2E7D32" fillOpacity={0.75} />
                    <Area type="monotone" dataKey="c2" stackId="1" name="Nông nghiệp" stroke="#FBC02D" fill="#FBC02D" fillOpacity={0.8} />
                    <Area type="monotone" dataKey="c1" stackId="1" name="Đô thị" stroke="#E53935" fill="#E53935" fillOpacity={0.85} />
                    <Area type="monotone" dataKey="c5" stackId="1" name="Đất trống" stroke="#A1887F" fill="#A1887F" fillOpacity={0.75} />
                    <Area type="monotone" dataKey="c4" stackId="1" name="Mặt nước" stroke="#1E88E5" fill="#1E88E5" fillOpacity={0.8} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Co cau nam dang chon */}
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  Cơ cấu lớp phủ năm {activeYear}
                </span>
                <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                  Đồng bộ thanh năm
                </span>
              </div>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={activeYearData}
                    layout="vertical"
                    margin={{ top: 0, right: 16, left: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10 }} unit="%" />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={76} />
                    <Tooltip
                      formatter={(val: unknown) => [`${Number(val ?? 0).toFixed(2)}%`, "Tỷ lệ"]}
                      contentStyle={{ fontSize: 11, borderRadius: 8 }}
                    />
                    <Bar dataKey="area_pct" radius={[0, 4, 4, 0]}>
                      {activeYearData.map((entry) => (
                        <Cell key={entry.class_id} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-2 divide-y divide-slate-100 text-[11px]">
                {activeYearData.map((row) => (
                  <div key={row.class_id} className="flex items-center justify-between py-1">
                    <span className="flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: row.color }}
                      />
                      {row.fullName}
                    </span>
                    <span className="font-mono font-semibold text-slate-800">
                      {fmtHa(row.area_ha, 1)} ha{" "}
                      <span className="text-slate-400">({row.area_pct.toFixed(1)}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Du bao xu the 2030 theo mo hinh Chuoi Markov (tu ma tran 2020->2025) */}
            {stats?.forecast2030 && stats.forecast2030.length > 0 && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-950">
                    Dự báo xu thế năm 2030 (Chuỗi Markov)
                  </span>
                  <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[9.5px] font-bold text-indigo-700">
                    Mô phỏng
                  </span>
                </div>
                <div className="divide-y divide-indigo-100/80 text-[11px]">
                  {stats.forecast2030.map((f) => (
                    <div key={f.class_id} className="flex items-center justify-between py-1">
                      <span className="flex items-center gap-1.5 text-slate-700">
                        <span
                          className="h-2.5 w-2.5 rounded-sm"
                          style={{ backgroundColor: classMap.get(f.class_id)?.color }}
                        />
                        {SHORT_NAMES[f.class_id] || f.class_name}
                      </span>
                      <span className="font-mono text-slate-900">
                        <strong>{fmtHa(f.area_2030_ha, 0)} ha</strong>{" "}
                        <span
                          className={`text-[10px] font-semibold ${
                            f.delta_25_30_ha >= 0 ? "text-emerald-700" : "text-red-700"
                          }`}
                        >
                          ({f.delta_25_30_ha >= 0 ? "+" : ""}
                          {fmtHa(f.delta_25_30_ha, 0)})
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-1.5 text-[9.5px] leading-snug text-indigo-900/75">
                  * Kịch bản xu thế cơ sở (A₂₀₃₀ = A₂₀₂₅ × P₂₀₂₀→₂₀₂₅) tính từ ma trận chuyển đổi thực nghiệm, chưa xét điều chỉnh quy hoạch mới.
                </p>
              </div>
            )}
          </>
        )}

        {/* ==================== TAB 2: MA TRAN CHUYEN DOI 5x5 ==================== */}
        {activeTab === "matrix" && (
          <>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-slate-600">Giai đoạn:</span>
                  <select
                    value={yearFrom}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setYearFrom(v);
                      if (v >= yearTo) setYearTo(Math.min(2025, v + 1));
                    }}
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-bold"
                  >
                    {YEARS.slice(0, 5).map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  <select
                    value={yearTo}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setYearTo(v);
                      if (v <= yearFrom) setYearFrom(Math.max(2020, v - 1));
                    }}
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-bold"
                  >
                    {YEARS.slice(1).map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>

                <div className="flex rounded-md border border-slate-300 bg-white p-0.5 text-[11px] font-semibold">
                  <button
                    onClick={() => setMatrixUnit("ha")}
                    className={`rounded px-2 py-0.5 ${
                      matrixUnit === "ha" ? "bg-sky-600 text-white" : "text-slate-600"
                    }`}
                  >
                    ha
                  </button>
                  <button
                    onClick={() => setMatrixUnit("pct")}
                    className={`rounded px-2 py-0.5 ${
                      matrixUnit === "pct" ? "bg-sky-600 text-white" : "text-slate-600"
                    }`}
                  >
                    %
                  </button>
                </div>
              </div>
              <p className="mt-1.5 text-[10px] text-slate-500">
                Hàng: Lớp phủ năm {yearFrom} • Cột: Lớp phủ năm {yearTo} • Đường chéo xanh: Diện tích ổn định
              </p>
            </div>

            {/* Bang ma tran 5x5 */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-center text-[11px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="border-b border-r border-slate-200 p-1.5 text-left font-bold">
                      {yearFrom} \ {yearTo}
                    </th>
                    {[1, 2, 3, 4, 5].map((cid) => (
                      <th key={cid} className="border-b border-slate-200 p-1.5 font-bold">
                        L{cid}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4, 5].map((r) => (
                    <tr key={r} className="border-b border-slate-100 last:border-0">
                      <td className="border-r border-slate-200 bg-slate-50 px-2 py-2 text-left font-semibold whitespace-nowrap">
                        <span
                          className="mr-1.5 inline-block h-2 w-2 rounded-sm"
                          style={{ backgroundColor: classMap.get(r)?.color }}
                        />
                        L{r} {SHORT_NAMES[r]}
                      </td>
                      {[1, 2, 3, 4, 5].map((c) => {
                        const cell = matrixGrid.get(`${r}-${c}`);
                        const isDiag = r === c;
                        const ha = cell?.ha ?? 0;
                        const pct = cell?.pct ?? 0;
                        const intensity = isDiag ? 0 : Math.min(0.85, (ha / maxOffDiag) * 0.8 + 0.08);
                        return (
                          <td
                            key={c}
                            title={`${SHORT_NAMES[r]} → ${SHORT_NAMES[c]}: ${fmtHa(ha, 1)} ha (${pct.toFixed(1)}%)`}
                            className="p-1.5 font-mono"
                            style={{
                              backgroundColor: isDiag
                                ? "rgba(14, 165, 233, 0.14)"
                                : ha > 0
                                ? `rgba(239, 68, 68, ${intensity * 0.45})`
                                : "transparent",
                              fontWeight: isDiag ? 700 : 500,
                            }}
                          >
                            {matrixUnit === "ha"
                              ? ha >= 100
                                ? Math.round(ha).toLocaleString("vi-VN")
                                : ha.toFixed(1)
                              : `${pct.toFixed(1)}%`}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bieu do Sankey chuyen doi lop phu */}
            <SankeyTransitionChart
              transitions={stats?.transitions || []}
              yearFrom={yearFrom}
              yearTo={yearTo}
            />

            {/* Top 5 luong chuyen doi manh nhat */}
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="mb-2 text-xs font-bold text-slate-800">
                Top 5 luồng chuyển đổi mạnh nhất ({yearFrom} → {yearTo})
              </div>
              <div className="space-y-2">
                {topFlows.map((flow, idx) => (
                  <div
                    key={`${flow.from}-${flow.to}`}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-2 text-xs"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700">
                        {idx + 1}
                      </span>
                      <span className="font-semibold">{SHORT_NAMES[flow.from]}</span>
                      <ArrowRight className="h-3 w-3 text-slate-400" />
                      <span className="font-semibold text-red-700">{SHORT_NAMES[flow.to]}</span>
                    </div>
                    <div className="text-right font-mono">
                      <div className="font-bold text-slate-900">{fmtHa(flow.ha, 1)} ha</div>
                      <div className="text-[10px] text-slate-500">{flow.pct.toFixed(1)}% lớp gốc</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ==================== TAB 3: XEP HANG 11 HUYEN/TP ==================== */}
        {activeTab === "ranking" && overview && (
          <>
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="mb-2 text-xs font-bold text-slate-800">
                Tỷ lệ biến động 11 huyện/TP giai đoạn 2020–2025 (%)
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={overview.ranking}
                    layout="vertical"
                    margin={{ top: 0, right: 18, left: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10 }} unit="%" />
                    <YAxis type="category" dataKey="unit_name" tick={{ fontSize: 10 }} width={76} />
                    <Tooltip
                      formatter={(val: unknown) => [`${Number(val ?? 0).toFixed(2)}%`, "Tỷ lệ biến động"]}
                      contentStyle={{ fontSize: 11, borderRadius: 8 }}
                    />
                    <Bar dataKey="changed_pct" radius={[0, 4, 4, 0]}>
                      {overview.ranking.map((d) => (
                        <Cell
                          key={d.unit_gid}
                          fill={
                            d.unit_gid === selectedUnitGid
                              ? "#0284c7"
                              : d.changed_pct >= 35
                              ? "#dc2626"
                              : d.changed_pct >= 25
                              ? "#f59e0b"
                              : "#10b981"
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                Bấm vào từng đơn vị để thu phóng bản đồ &amp; lọc thống kê
              </div>
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-100 text-slate-600">
                  <tr>
                    <th className="px-2 py-2">#</th>
                    <th className="px-2 py-2">Huyện / TP</th>
                    <th className="px-2 py-2 text-right">Biến động</th>
                    <th className="px-2 py-2 text-right">Đô thị mới</th>
                    <th className="px-2 py-2 text-right">Rừng ròng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overview.ranking.map((d) => {
                    const isSel = d.unit_gid === selectedUnitGid;
                    return (
                      <tr
                        key={d.unit_gid}
                        onClick={() => onSelectUnit(d.unit_gid)}
                        className={`cursor-pointer transition ${
                          isSel ? "bg-sky-50 font-semibold" : "hover:bg-slate-50"
                        }`}
                      >
                        <td className="px-2 py-2 font-bold text-slate-500">{d.rank}</td>
                        <td className="px-2 py-2 text-slate-900">{d.unit_name}</td>
                        <td className="px-2 py-2 text-right font-mono font-bold text-red-600">
                          {d.changed_pct.toFixed(2)}%
                        </td>
                        <td className="px-2 py-2 text-right font-mono">
                          +{fmtHa(d.urban_new_ha, 0)}
                        </td>
                        <td
                          className={`px-2 py-2 text-right font-mono ${
                            d.forest_net_ha < 0 ? "text-amber-700" : "text-emerald-700"
                          }`}
                        >
                          {d.forest_net_ha > 0 ? "+" : ""}
                          {fmtHa(d.forest_net_ha, 0)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

          </>
        )}

        {/* ==================== TAB 4: GIAM SAT SUC KHOE & GIA TRI SINH THAI (ESV) ==================== */}
        {activeTab === "ecology" && (
          <EcologyPanel
            selectedUnitGid={selectedUnitGid}
            activeYear={activeYear}
            onSelectUnit={onSelectUnit}
          />
        )}

      </div>

      {/* Modal xem truoc bao cao A4 voi 2 nut rieng: Luu PDF ve may & In bao cao */}
      {reportModal && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-[2px] sm:p-5"
          onClick={() => setReportModal(null)}
        >
          <div
            className="flex h-[92vh] w-full max-w-[920px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
                  Xuất báo cáo chuẩn A4
                </div>
                <div className="truncate text-sm font-bold text-slate-900">
                  Báo cáo biến động lớp phủ — {reportModal.data.unitName}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveReportPdf}
                  disabled={savingPdf}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {savingPdf ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  {savingPdf ? "Đang tạo PDF..." : "Lưu về máy (PDF)"}
                </button>
                <button
                  type="button"
                  onClick={handlePrintReportA4}
                  className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-sky-700"
                >
                  <Printer className="h-3.5 w-3.5" />
                  In báo cáo (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setReportModal(null)}
                  title="Đóng xem trước"
                  className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 transition hover:bg-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-3 sm:p-5">
              <iframe
                ref={reportIframeRef}
                title="Xem trước báo cáo A4"
                srcDoc={reportModal.html}
                className="mx-auto h-full min-h-[760px] w-full max-w-[820px] rounded-lg border border-slate-300 bg-white shadow-md"
              />
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}