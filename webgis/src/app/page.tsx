"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  Box,
  Columns2,
  Compass,
  Flame,
  Info,
  Layers,
  Leaf,
  Map as MapIcon,
  Mountain,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  Route,
  SlidersHorizontal,
  SplitSquareHorizontal,
  Waves,
  X,
} from "lucide-react";
import AnalyticsPanel from "@/components/AnalyticsPanel";
import DeerMascot from "@/components/DeerMascot";
import GeoChatbot from "@/components/GeoChatbot";
import type { ChatMapAction } from "@/app/api/chat/route";
import {
  CAMERA_PRESETS_3D,
  type BasemapType,
  type CameraPreset3D,
  type CompareStyle,
  type DistrictFeatureCollection,
  type EcoGridFeatureCollection,
  type EcoOverlayMode,
  type HotspotFeatureCollection,
  type LayerMode,
  type Metric3DMode,
  type OverviewResponse,
  type ViewMode,
} from "@/types/webgis";

const DongNaiMap = dynamic(() => import("@/components/DongNaiMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-100 text-sm text-slate-500">
      Đang khởi tạo bản đồ 2D Leaflet.js...
    </div>
  ),
});

const DualSyncMap = dynamic(() => import("@/components/DualSyncMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-100 text-sm text-slate-500">
      Đang khởi tạo chế độ 2 bản đồ đồng bộ...
    </div>
  ),
});

const Urban3DMap = dynamic(() => import("@/components/Urban3DMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-900 text-sm text-slate-300">
      Đang khởi tạo bản đồ Cỗ máy thời gian 3D (MapLibre GL JS)...
    </div>
  ),
});

const YEARS = [2020, 2021, 2022, 2023, 2024, 2025];

export default function HomePage() {
  const [viewMode, setViewMode] = useState<ViewMode>("2d");
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [districtsGeoJson, setDistrictsGeoJson] =
    useState<DistrictFeatureCollection | null>(null);
  const [hotspotsGeoJson, setHotspotsGeoJson] =
    useState<HotspotFeatureCollection | null>(null);

  // Trang thai chung 2D & 3D
  const [selectedUnitGid, setSelectedUnitGid] = useState<string>("");
  const [year, setYear] = useState<number>(2025);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [opacity, setOpacity] = useState<number>(0.85);

  // Trang thai rieng cho 2D
  const [layerMode, setLayerMode] = useState<LayerMode>("landcover");
  const [compareStyle, setCompareStyle] = useState<CompareStyle>("off");
  const [compareYear, setCompareYear] = useState<number>(2020);
  const [basemap, setBasemap] = useState<BasemapType>("light");
  const [showDistricts, setShowDistricts] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showRoads, setShowRoads] = useState<boolean>(false);
  const [showWater, setShowWater] = useState<boolean>(false);
  const [showHillshade, setShowHillshade] = useState<boolean>(false);
  const [showHotspots, setShowHotspots] = useState<boolean>(false);
  const [hotspotMinPct, setHotspotMinPct] = useState<number>(40);
  const [ecoOverlay, setEcoOverlay] = useState<EcoOverlayMode>("off");
  const [ecoHotspotsGeoJson, setEcoHotspotsGeoJson] =
    useState<EcoGridFeatureCollection | null>(null);
  const [ecoEhiGeoJson, setEcoEhiGeoJson] =
    useState<EcoGridFeatureCollection | null>(null);

  // Trang thai rieng cho 3D (dieu khien gon trong Sidebar trai, khong che ban do)
  const [metric3D, setMetric3D] = useState<Metric3DMode>("volume");
  const [enableTerrain3D, setEnableTerrain3D] = useState<boolean>(true);
  const [terrainExag3D, setTerrainExag3D] = useState<number>(2.0);
  const [columnScale3D, setColumnScale3D] = useState<number>(1.0);
  const [showLandcover3D, setShowLandcover3D] = useState<boolean>(true);
  const [baseStyle3D, setBaseStyle3D] = useState<"satellite" | "light">("satellite");
  const [cameraCommand3D, setCameraCommand3D] = useState<{
    preset: CameraPreset3D;
    seq: number;
  } | null>(null);

  // Bo cuc linh hoat: bat/tat Sidebar trai, Panel Thong ke phai & Tro ly Chat
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [showAnalytics, setShowAnalytics] = useState<boolean>(true);
  const [chatOpen, setChatOpen] = useState<boolean>(false);

  // Tu dong thu gon 2 bang ben khi mo tren dien thoai de hien toan man hinh ban do
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      if (window.innerWidth < 1024) {
        setSidebarOpen(false);
        setShowAnalytics(false);
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleToggleSidebar = () => {
    const isSmall = typeof window !== "undefined" && window.innerWidth < 1024;
    setSidebarOpen((prev) => {
      const next = !prev;
      if (isSmall && next) {
        setShowAnalytics(false);
        setChatOpen(false);
      }
      return next;
    });
  };

  const handleToggleAnalytics = () => {
    const isSmall = typeof window !== "undefined" && window.innerWidth < 1024;
    setShowAnalytics((prev) => {
      const next = !prev;
      if (isSmall && next) {
        setSidebarOpen(false);
        setChatOpen(false);
      }
      return next;
    });
  };

  const handleToggleChat = () => {
    const isSmall = typeof window !== "undefined" && window.innerWidth < 1024;
    setChatOpen((prev) => {
      const next = !prev;
      if (isSmall && next) {
        setSidebarOpen(false);
        setShowAnalytics(false);
      }
      return next;
    });
  };

  const handleChatAction = (act: ChatMapAction) => {
    if (act.unitGid) setSelectedUnitGid(act.unitGid);
    if (act.viewMode) {
      setViewMode(act.viewMode);
      if (act.viewMode === "3d") {
        setLayerMode("landcover");
        setCompareStyle("off");
      }
    }
    if (act.layerMode) {
      setLayerMode(act.layerMode);
      if (act.layerMode === "change") setCompareStyle("off");
    }
    if (act.ecoOverlay) setEcoOverlay(act.ecoOverlay);
  };

  useEffect(() => {
    Promise.all([
      fetch("/api/overview").then((r) => r.json()),
      fetch("/api/districts").then((r) => r.json()),
    ])
      .then(([ov, dist]: [OverviewResponse, DistrictFeatureCollection]) => {
        setOverview(ov);
        setSelectedUnitGid(ov.provinceUnitGid || "");
        setDistrictsGeoJson(dist);
      })
      .catch((err) => console.error("Load initial data error:", err));
  }, []);

  useEffect(() => {
    if (showHotspots && !hotspotsGeoJson) {
      fetch("/api/hotspots?min_pct=25")
        .then((r) => r.json())
        .then((data: HotspotFeatureCollection) => setHotspotsGeoJson(data))
        .catch((err) => console.error("Load hotspots error:", err));
    }
  }, [showHotspots, hotspotsGeoJson]);

  useEffect(() => {
    if (ecoOverlay === "hotspots" && !ecoHotspotsGeoJson) {
      fetch("/api/ecology/grid?mode=hotspots")
        .then((r) => r.json())
        .then((data: EcoGridFeatureCollection) => setEcoHotspotsGeoJson(data))
        .catch((err) => console.error("Load eco hotspots error:", err));
    }
    if (ecoOverlay === "ehi" && !ecoEhiGeoJson) {
      fetch("/api/ecology/grid?mode=ehi")
        .then((r) => r.json())
        .then((data: EcoGridFeatureCollection) => setEcoEhiGeoJson(data))
        .catch((err) => console.error("Load eco EHI grid error:", err));
    }
  }, [ecoOverlay, ecoHotspotsGeoJson, ecoEhiGeoJson]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setYear((prev) => (prev >= 2025 ? 2020 : prev + 1));
    }, 1500);
    return () => clearInterval(timer);
  }, [isPlaying]);

  return (
    <div className="flex h-[100dvh] w-screen flex-col overflow-hidden bg-slate-100">
      {/* ==================== HEADER RESPONSIVE (MOBILE 2 HANG DE BAM / DESKTOP 1 HANG CAN GIUA) ==================== */}
      <header className="shrink-0 border-b border-slate-800 bg-slate-900 text-white shadow-sm">
        {/* Mobile & Tablet (< 1024px): Hang 1 Logo + Tieu de can giua sach se */}
        <div className="flex items-center justify-center gap-2 px-3 py-1.5 lg:hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-dongnai.webp"
            alt="Biểu trưng tỉnh Đồng Nai"
            className="h-7 w-7 shrink-0 rounded-full bg-white/95 object-contain p-0.5 shadow-sm ring-1 ring-white/30"
          />
          <h1 className="truncate text-[12.5px] font-extrabold tracking-wide uppercase text-white">
            WebGIS Lớp phủ Đất tỉnh Đồng Nai
          </h1>
        </div>

        {/* Mobile & Tablet (< 1024px): Hang 2 Thanh nut dieu khien lon, de bam bang ngon cai */}
        <div className="flex items-center gap-1.5 border-t border-slate-800/90 bg-slate-950/45 px-2 py-1.5 lg:hidden">
          <button
            onClick={handleToggleSidebar}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition ${
              sidebarOpen
                ? "border-sky-500 bg-sky-600 text-white"
                : "border-slate-700 bg-slate-800 text-slate-200 active:bg-slate-700"
            }`}
            title={sidebarOpen ? "Thu gọn bảng điều khiển" : "Mở bảng điều khiển"}
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" />
            )}
          </button>

          <div className="flex h-9 shrink-0 items-center rounded-lg border border-slate-700 bg-slate-800 p-0.5 text-xs font-bold">
            <button
              onClick={() => setViewMode("2d")}
              className={`flex h-full items-center gap-1 rounded-md px-2 transition ${
                viewMode === "2d" ? "bg-sky-600 text-white shadow-sm" : "text-slate-300"
              }`}
            >
              2D
            </button>
            <button
              onClick={() => {
                setViewMode("3d");
                setLayerMode("landcover");
                setCompareStyle("off");
              }}
              className={`flex h-full items-center gap-1 rounded-md px-2 transition ${
                viewMode === "3d" ? "bg-amber-500 text-slate-950 shadow-sm" : "text-slate-300"
              }`}
            >
              3D
            </button>
          </div>

          <select
            value={selectedUnitGid}
            onChange={(e) => setSelectedUnitGid(e.target.value)}
            aria-label="Chọn đơn vị hành chính"
            className="h-9 min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-800 px-2 text-xs font-medium text-white outline-none focus:border-sky-400"
          >
            {overview?.units.map((u) => (
              <option key={u.unit_gid} value={u.unit_gid}>
                {u.sort_order === 0 ? `${u.unit_name}` : `#${u.sort_order} • ${u.unit_name}`}
              </option>
            ))}
          </select>

          <button
            onClick={handleToggleChat}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition ${
              chatOpen
                ? "border-amber-400 bg-amber-500 text-slate-950 shadow-sm"
                : "border-amber-500/40 bg-slate-800 text-amber-300 active:bg-slate-700"
            }`}
            title="Mở Nai Chatbot"
          >
            <DeerMascot className="h-5 w-5" />
          </button>

          <button
            onClick={handleToggleAnalytics}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition ${
              showAnalytics
                ? "border-sky-500 bg-sky-600 text-white"
                : "border-slate-700 bg-slate-800 text-sky-300 active:bg-slate-700"
            }`}
            title={showAnalytics ? "Ẩn bảng thống kê" : "Mở bảng thống kê"}
          >
            {showAnalytics ? (
              <PanelRightClose className="h-4 w-4" />
            ) : (
              <PanelRightOpen className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Desktop (>= 1024px): 1 hang can giua trang trong */}
        <div className="hidden h-14 grid-cols-[auto_1fr_auto] items-center gap-3 px-3 lg:grid">
          {/* Ben trai: Thu gon Sidebar + Chuyen doi 2D / 3D */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleToggleSidebar}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
              title={sidebarOpen ? "Thu gọn bảng điều khiển trái" : "Mở bảng điều khiển trái"}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
            </button>

            <div className="flex rounded-lg border border-slate-700 bg-slate-800 p-0.5 text-xs font-bold">
              <button
                onClick={() => setViewMode("2d")}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                  viewMode === "2d"
                    ? "bg-sky-600 text-white shadow-sm"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                2D
              </button>
              <button
                onClick={() => {
                  setViewMode("3d");
                  setLayerMode("landcover");
                  setCompareStyle("off");
                }}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                  viewMode === "3d"
                    ? "bg-amber-500 text-slate-950 shadow-sm"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                3D
              </button>
            </div>
          </div>

          {/* Chinh giua: Logo tinh Dong Nai + Tieu de sach se, trang trong */}
          <div className="flex min-w-0 items-center justify-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-dongnai.webp"
              alt="Biểu trưng tỉnh Đồng Nai"
              className="h-10 w-10 shrink-0 rounded-full bg-white/95 object-contain p-0.5 shadow-sm ring-1 ring-white/30"
            />
            <h1 className="truncate text-[15px] font-extrabold tracking-wide uppercase text-white">
              WebGIS Giám sát Biến động Lớp phủ Đất tỉnh Đồng Nai
            </h1>
          </div>

          {/* Ben phai: Chon don vi hanh chinh + Nai Chatbot + Nut Thong ke */}
          <div className="flex shrink-0 items-center gap-2">
            <select
              value={selectedUnitGid}
              onChange={(e) => setSelectedUnitGid(e.target.value)}
              aria-label="Chọn đơn vị hành chính"
              className="max-w-[180px] rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-white outline-none focus:border-sky-400"
            >
              {overview?.units.map((u) => (
                <option key={u.unit_gid} value={u.unit_gid}>
                  {u.sort_order === 0
                    ? `${u.unit_name}`
                    : `#${u.sort_order} • ${u.unit_name}`}
                </option>
              ))}
            </select>

            <button
              onClick={handleToggleChat}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                chatOpen
                  ? "border-amber-400 bg-amber-500 text-slate-950 shadow-sm"
                  : "border-amber-500/40 bg-slate-800 text-amber-300 hover:bg-slate-700"
              }`}
              title="Mở Nai Chatbot — Trợ lý dữ liệu Đồng Nai"
            >
              <DeerMascot className="h-5 w-5 shrink-0" />
              <span>Nai Chatbot</span>
            </button>

            <button
              onClick={handleToggleAnalytics}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-sky-300 hover:bg-slate-700"
              title={showAnalytics ? "Ẩn bảng thống kê" : "Mở bảng thống kê"}
            >
              {showAnalytics ? (
                <PanelRightClose className="h-4 w-4" />
              ) : (
                <PanelRightOpen className="h-4 w-4" />
              )}
              <span>Thống kê</span>
            </button>
          </div>
        </div>
      </header>

      {/* Khong gian chinh */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Nen toi mobile khi mo Sidebar */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-[490] bg-black/40 lg:hidden"
          />
        )}

        {/* Sidebar trai ngu canh (2D chi hien 2D, 3D chi hien 3D) */}
        {sidebarOpen && (
          <aside className="fixed inset-y-0 left-0 z-[500] flex w-64 shrink-0 flex-col gap-3 overflow-y-auto border-r border-slate-200 bg-white p-3 text-slate-800 shadow-2xl lg:static lg:z-auto lg:w-60 lg:shadow-none">
            <div className="flex items-center justify-between lg:hidden border-b border-slate-100 pb-2">
              <span className="text-xs font-bold uppercase text-slate-700">
                {viewMode === "3d" ? "Điều khiển 3D" : "Điều khiển 2D"}
              </span>
              <button
                onClick={() => setSidebarOpen(false)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Thanh thoi gian dung chung cho ca 2D va 3D */}
            {(viewMode === "3d" || layerMode === "landcover") && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Năm: <span className="text-sky-700">{year}</span>
                  </span>
                  <button
                    onClick={() => setIsPlaying((p) => !p)}
                    className={`flex items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-semibold text-white transition ${
                      isPlaying
                        ? "bg-amber-600 hover:bg-amber-700"
                        : "bg-sky-600 hover:bg-sky-700"
                    }`}
                  >
                    {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    {isPlaying ? "Dừng" : "Phát"}
                  </button>
                </div>
                <input
                  type="range"
                  min={2020}
                  max={2025}
                  step={1}
                  value={year}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setYear(Number(e.target.value));
                  }}
                  className="w-full accent-sky-600"
                />
                <div className="mt-1 flex justify-between text-[10px] font-medium text-slate-500">
                  {YEARS.map((y) => (
                    <button
                      key={y}
                      onClick={() => {
                        setIsPlaying(false);
                        setYear(y);
                      }}
                      className={y === year ? "font-bold text-sky-700" : "hover:text-slate-800"}
                    >
                      {y}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ==================== NOI DUNG SIDEBAR CHE DO 2D ==================== */}
            {viewMode === "2d" ? (
              <>
                {/* 1. Che do lop chuyen de & So sanh */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <Layers className="h-3.5 w-3.5 text-sky-600" />
                    Chuyên đề
                  </div>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                    <button
                      onClick={() => setLayerMode("landcover")}
                      className={`rounded-md py-1.5 text-[11px] font-semibold transition ${
                        layerMode === "landcover"
                          ? "bg-white text-sky-700 shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Lớp phủ
                    </button>
                    <button
                      onClick={() => {
                        setLayerMode("change");
                        setCompareStyle("off");
                        setIsPlaying(false);
                      }}
                      className={`rounded-md py-1.5 text-[11px] font-semibold transition ${
                        layerMode === "change"
                          ? "bg-white text-red-700 shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Biến động
                    </button>
                  </div>

                  {layerMode === "landcover" && (
                    <div className="rounded-lg border border-slate-200 p-2 space-y-2">
                      <div className="text-[11px] font-semibold text-slate-600">
                        So sánh
                      </div>
                      <div className="grid grid-cols-3 gap-1 rounded-md bg-slate-100 p-0.5 text-[10px] font-semibold">
                        <button
                          onClick={() => setCompareStyle("off")}
                          className={`rounded py-1 ${
                            compareStyle === "off"
                              ? "bg-white text-slate-900 shadow-xs"
                              : "text-slate-600"
                          }`}
                        >
                          Đơn
                        </button>
                        <button
                          onClick={() => setCompareStyle("swipe")}
                          className={`flex items-center justify-center gap-0.5 rounded py-1 ${
                            compareStyle === "swipe"
                              ? "bg-white text-sky-700 shadow-xs"
                              : "text-slate-600"
                          }`}
                        >
                          <SplitSquareHorizontal className="h-3 w-3" /> Rèm
                        </button>
                        <button
                          onClick={() => setCompareStyle("split")}
                          className={`flex items-center justify-center gap-0.5 rounded py-1 ${
                            compareStyle === "split"
                              ? "bg-white text-sky-700 shadow-xs"
                              : "text-slate-600"
                          }`}
                        >
                          <Columns2 className="h-3 w-3" /> 2 Map
                        </button>
                      </div>
                      {compareStyle !== "off" && (
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-500">So với năm:</span>
                          <select
                            value={compareYear}
                            onChange={(e) => setCompareYear(Number(e.target.value))}
                            className="rounded border border-slate-300 bg-white px-2 py-0.5 text-xs font-semibold"
                          >
                            {YEARS.map((y) => (
                              <option key={y} value={y}>
                                {y}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}

                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1 font-medium text-slate-600">
                        <SlidersHorizontal className="h-3 w-3 text-sky-600" />
                        Độ mờ
                      </span>
                      <span className="font-mono font-bold text-sky-700">
                        {Math.round(opacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={opacity}
                      onChange={(e) => setOpacity(Number(e.target.value))}
                      className="w-full accent-sky-600"
                    />
                  </div>
                </div>

                {/* 2. Lop du lieu */}
                <div className="space-y-1.5 border-t border-slate-200 pt-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Lớp dữ liệu
                  </div>

                  <div className="rounded-lg border border-slate-200 px-2.5 py-1.5 space-y-1">
                    <label className="flex cursor-pointer items-center justify-between text-xs">
                      <span className="font-medium">Ranh giới huyện</span>
                      <input
                        type="checkbox"
                        checked={showDistricts}
                        onChange={(e) => setShowDistricts(e.target.checked)}
                        className="h-3.5 w-3.5 accent-sky-600"
                      />
                    </label>
                    {showDistricts && (
                      <label className="flex cursor-pointer items-center justify-between border-t border-slate-100 pt-1 text-[11px] text-slate-500">
                        <span>Tên huyện/TP</span>
                        <input
                          type="checkbox"
                          checked={showLabels}
                          onChange={(e) => setShowLabels(e.target.checked)}
                          className="h-3.5 w-3.5 accent-sky-600"
                        />
                      </label>
                    )}
                  </div>

                  <div className="rounded-lg border border-slate-200 px-2.5 py-1.5">
                    <label className="flex cursor-pointer items-center justify-between text-xs">
                      <span className="flex items-center gap-1 font-medium text-red-700">
                        <Flame className="h-3.5 w-3.5" />
                        Điểm nóng
                      </span>
                      <input
                        type="checkbox"
                        checked={showHotspots}
                        onChange={(e) => setShowHotspots(e.target.checked)}
                        className="h-3.5 w-3.5 accent-red-600"
                      />
                    </label>
                    {showHotspots && (
                      <div className="mt-1.5 grid grid-cols-3 gap-1 border-t border-slate-100 pt-1.5">
                        {[25, 40, 60].map((v) => (
                          <button
                            key={v}
                            onClick={() => setHotspotMinPct(v)}
                            className={`rounded py-0.5 text-[10px] font-semibold ${
                              hotspotMinPct === v
                                ? "bg-red-600 text-white"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            &ge;{v}%
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-2 space-y-1.5">
                    <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-800">
                      <Leaf className="h-3.5 w-3.5" />
                      Sinh thái
                    </div>
                    <div className="grid grid-cols-3 gap-1 rounded bg-white p-0.5 text-[10px] font-semibold border border-emerald-100">
                      <button
                        onClick={() => setEcoOverlay("off")}
                        className={`rounded py-1 ${
                          ecoOverlay === "off" ? "bg-slate-800 text-white" : "text-slate-600"
                        }`}
                      >
                        Tắt
                      </button>
                      <button
                        onClick={() => setEcoOverlay("hotspots")}
                        className={`rounded py-1 ${
                          ecoOverlay === "hotspots" ? "bg-fuchsia-700 text-white" : "text-slate-600"
                        }`}
                      >
                        Suy giảm
                      </button>
                      <button
                        onClick={() => setEcoOverlay("ehi")}
                        className={`rounded py-1 ${
                          ecoOverlay === "ehi" ? "bg-emerald-600 text-white" : "text-slate-600"
                        }`}
                      >
                        EHI
                      </button>
                    </div>
                  </div>
                </div>

                {/* 3. Nen ban do */}
                <div className="space-y-1.5 border-t border-slate-200 pt-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Nền bản đồ
                  </div>
                  <div className="space-y-1">
                    <label className="flex cursor-pointer items-center justify-between rounded-md px-1.5 py-1 text-xs hover:bg-slate-50">
                      <span className="flex items-center gap-1.5 text-slate-700">
                        <Route className="h-3.5 w-3.5 text-orange-600" />
                        Giao thông
                      </span>
                      <input
                        type="checkbox"
                        checked={showRoads}
                        onChange={(e) => setShowRoads(e.target.checked)}
                        className="h-3.5 w-3.5 accent-orange-600"
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between rounded-md px-1.5 py-1 text-xs hover:bg-slate-50">
                      <span className="flex items-center gap-1.5 text-slate-700">
                        <Waves className="h-3.5 w-3.5 text-sky-600" />
                        Sông hồ
                      </span>
                      <input
                        type="checkbox"
                        checked={showWater}
                        onChange={(e) => setShowWater(e.target.checked)}
                        className="h-3.5 w-3.5 accent-sky-600"
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between rounded-md px-1.5 py-1 text-xs hover:bg-slate-50">
                      <span className="flex items-center gap-1.5 text-slate-700">
                        <Mountain className="h-3.5 w-3.5 text-emerald-700" />
                        Địa hình
                      </span>
                      <input
                        type="checkbox"
                        checked={showHillshade}
                        onChange={(e) => setShowHillshade(e.target.checked)}
                        className="h-3.5 w-3.5 accent-emerald-700"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-1 pt-1">
                    {(
                      [
                        { id: "light", label: "Sáng" },
                        { id: "osm", label: "Đường phố" },
                        { id: "satellite", label: "Vệ tinh" },
                        { id: "terrain", label: "Địa hình" },
                      ] as { id: BasemapType; label: string }[]
                    ).map((b) => (
                      <button
                        key={b.id}
                        onClick={() => setBasemap(b.id)}
                        className={`rounded-md border py-1 text-[11px] font-semibold transition ${
                          basemap === b.id
                            ? "border-sky-600 bg-sky-50 text-sky-700"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              /* ==================== NOI DUNG SIDEBAR CHUYEN BIET CHE DO 3D ==================== */
              <>
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    <Box className="h-3.5 w-3.5" />
                    Chế độ 3D
                  </div>
                  <div className="space-y-1">
                    {(
                      [
                        {
                          id: "landcover",
                          title: "Lớp phủ 3D",
                          desc: "Chỉ lớp phủ 10m + địa hình nổi (ẩn cột)",
                        },
                        {
                          id: "volume",
                          title: "Khối tích (m³)",
                          desc: "Diện tích mái × chiều cao TB",
                        },
                        {
                          id: "height",
                          title: "Chiều cao nhà (m)",
                          desc: "Từ Open Buildings 2.5D",
                        },
                        {
                          id: "growth",
                          title: "Tăng trưởng mạnh",
                          desc: "437 ô tăng ≥15% khối tích",
                        },
                      ] as { id: Metric3DMode; title: string; desc: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setMetric3D(m.id)}
                        className={`w-full rounded-lg border px-2.5 py-2 text-left transition ${
                          metric3D === m.id
                            ? "border-sky-600 bg-sky-50/80 shadow-xs"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-900">{m.title}</div>
                        <div className="text-[10px] text-slate-500">{m.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Hieu chinh truc Z & Dia hinh 3D */}
                <div className="space-y-2.5 border-t border-slate-200 pt-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Tùy chỉnh 3D
                  </div>

                  {metric3D !== "landcover" && (
                    <div>
                      <div className="mb-1 flex justify-between text-[11px]">
                        <span className="text-slate-600 font-medium">Độ cao cột</span>
                        <span className="font-mono font-bold text-sky-700">
                          {columnScale3D.toFixed(1)}×
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={2.5}
                        step={0.1}
                        value={columnScale3D}
                        onChange={(e) => setColumnScale3D(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </div>
                  )}

                  <div className="rounded-lg border border-slate-200 p-2 space-y-1.5">
                    <label className="flex cursor-pointer items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Mountain className="h-3.5 w-3.5 text-emerald-600" />
                        Địa hình 3D
                      </span>
                      <input
                        type="checkbox"
                        checked={enableTerrain3D}
                        onChange={(e) => setEnableTerrain3D(e.target.checked)}
                        className="h-3.5 w-3.5 accent-emerald-600"
                      />
                    </label>
                    {enableTerrain3D && (
                      <div className="pt-1">
                        <div className="mb-0.5 flex justify-between text-[10px] text-slate-500">
                          <span>Độ nổi:</span>
                          <strong className="font-mono">{terrainExag3D.toFixed(1)}×</strong>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={3.5}
                          step={0.5}
                          value={terrainExag3D}
                          onChange={(e) => setTerrainExag3D(Number(e.target.value))}
                          className="w-full accent-emerald-600"
                        />
                      </div>
                    )}
                  </div>

                  {metric3D !== "landcover" ? (
                    <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Layers className="h-3.5 w-3.5 text-sky-600" />
                        Phủ lớp đất ({year})
                      </span>
                      <input
                        type="checkbox"
                        checked={showLandcover3D}
                        onChange={(e) => setShowLandcover3D(e.target.checked)}
                        className="h-3.5 w-3.5 accent-sky-600"
                      />
                    </label>
                  ) : (
                    <div>
                      <div className="mb-1 flex justify-between text-[11px]">
                        <span className="text-slate-600 font-medium">Độ mờ lớp phủ</span>
                        <span className="font-mono font-bold text-sky-700">
                          {Math.round(opacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={1}
                        step={0.05}
                        value={opacity}
                        onChange={(e) => setOpacity(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-1">
                    <button
                      onClick={() => setBaseStyle3D("satellite")}
                      className={`rounded-md border py-1 text-[11px] font-semibold ${
                        baseStyle3D === "satellite"
                          ? "border-sky-600 bg-sky-50 text-sky-700"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      Vệ tinh
                    </button>
                    <button
                      onClick={() => setBaseStyle3D("light")}
                      className={`rounded-md border py-1 text-[11px] font-semibold ${
                        baseStyle3D === "light"
                          ? "border-sky-600 bg-sky-50 text-sky-700"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      Nền sáng
                    </button>
                  </div>
                </div>

                {/* Goc nhin 3D */}
                <div className="space-y-1.5 border-t border-slate-200 pt-2.5">
                  <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <Compass className="h-3.5 w-3.5 text-sky-600" />
                    Góc nhìn
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CAMERA_PRESETS_3D.map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() =>
                          setCameraCommand3D((prev) => ({
                            preset,
                            seq: (prev?.seq ?? 0) + 1,
                          }))
                        }
                        className="rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-sky-500 hover:bg-sky-50 hover:text-sky-700"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Ghi chu ngan */}
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2 text-[10.5px] leading-snug text-amber-950">
                  <div className="mb-0.5 flex items-center gap-1 font-bold text-amber-900">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    Ghi chú 3D
                  </div>
                  Bấm nút <strong>&quot;Giải thích 3D&quot;</strong> trên bản đồ để xem công thức tính khối tích, chiều cao &amp; giả định 2024–2025.
                </div>
              </>
            )}
          </aside>
        )}

        {/* Khong gian ban do trung tam */}
        <main className="relative flex-1 overflow-hidden">
          {viewMode === "3d" ? (
            <Urban3DMap
              year={year}
              opacity={opacity}
              metricMode={metric3D}
              enableTerrain={enableTerrain3D}
              terrainExag={terrainExag3D}
              columnScale={columnScale3D}
              showLandcover3D={showLandcover3D}
              baseStyle={baseStyle3D}
              cameraCommand={cameraCommand3D}
              selectedUnitGid={selectedUnitGid}
              provinceUnitGid={overview?.provinceUnitGid || ""}
              classes={overview?.classes || []}
              districtsGeoJson={districtsGeoJson}
            />
          ) : layerMode === "landcover" && compareStyle === "split" ? (
            <DualSyncMap
              leftYear={year}
              rightYear={compareYear}
              opacity={opacity}
              basemap={basemap}
              showDistricts={showDistricts}
              showRoads={showRoads}
              showWater={showWater}
              showHillshade={showHillshade}
              selectedUnitGid={selectedUnitGid}
              provinceUnitGid={overview?.provinceUnitGid || ""}
              classes={overview?.classes || []}
              districtsGeoJson={districtsGeoJson}
            />
          ) : (
            <DongNaiMap
              year={year}
              compareMode={compareStyle === "swipe"}
              compareYear={compareYear}
              layerMode={layerMode}
              opacity={opacity}
              basemap={basemap}
              showDistricts={showDistricts}
              showLabels={showLabels}
              showRoads={showRoads}
              showWater={showWater}
              showHillshade={showHillshade}
              showHotspots={showHotspots}
              hotspotMinPct={hotspotMinPct}
              ecoOverlay={ecoOverlay}
              ecoGridGeoJson={ecoOverlay === "ehi" ? ecoEhiGeoJson : ecoHotspotsGeoJson}
              selectedUnitGid={selectedUnitGid}
              provinceUnitGid={overview?.provinceUnitGid || ""}
              classes={overview?.classes || []}
              districtsGeoJson={districtsGeoJson}
              hotspotsGeoJson={hotspotsGeoJson}
              onSelectUnit={setSelectedUnitGid}
            />
          )}
        </main>

        {/* Bang phan tich thong ke ben phai */}
        {showAnalytics && (
          <AnalyticsPanel
            overview={overview}
            selectedUnitGid={selectedUnitGid}
            activeYear={year}
            onSelectUnit={setSelectedUnitGid}
            onClose={() => setShowAnalytics(false)}
          />
        )}
      </div>

      {/* Tro ly hoi dap du lieu PostGIS (thu gon tren Header khi khong dung) */}
      <GeoChatbot
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        selectedUnitGid={selectedUnitGid}
        activeYear={year}
        onExecuteAction={handleChatAction}
      />
    </div>
  );
}
