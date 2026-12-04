"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  Orbit,
  RotateCcw,
  RotateCw,
  Sparkles,
  TrendingUp,
  View,
} from "lucide-react";
import Urban3DGuideModal from "@/components/Urban3DGuideModal";
import type {
  CameraPreset3D,
  DistrictFeatureCollection,
  LandcoverClass,
  Metric3DMode,
  Urban3DFeatureProperties,
  Urban3DResponse,
} from "@/types/webgis";

interface Urban3DMapProps {
  year: number;
  opacity: number;
  metricMode: Metric3DMode;
  enableTerrain: boolean;
  terrainExag: number;
  columnScale: number;
  showLandcover3D: boolean;
  baseStyle: "satellite" | "light";
  cameraCommand: { preset: CameraPreset3D; seq: number } | null;
  selectedUnitGid: string;
  provinceUnitGid: string;
  classes: LandcoverClass[];
  districtsGeoJson: DistrictFeatureCollection | null;
}

export default function Urban3DMap({
  year,
  opacity,
  metricMode,
  enableTerrain,
  terrainExag,
  columnScale,
  showLandcover3D,
  baseStyle,
  cameraCommand,
  selectedUnitGid,
  provinceUnitGid,
  classes,
  districtsGeoJson,
}: Urban3DMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const [urbanData, setUrbanData] = useState<Urban3DResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [kpiExpanded, setKpiExpanded] = useState(true);
  const [guideOpen, setGuideOpen] = useState(false);
  const [isOrbiting, setIsOrbiting] = useState(false);
  const orbitRafRef = useRef<number | null>(null);

  const yearRef = useRef(year);
  const opacityRef = useRef(opacity);
  const showLcEffectiveRef = useRef(showLandcover3D || metricMode === "landcover");
  useEffect(() => {
    yearRef.current = year;
  }, [year]);
  useEffect(() => {
    opacityRef.current = opacity;
  }, [opacity]);
  useEffect(() => {
    showLcEffectiveRef.current = showLandcover3D || metricMode === "landcover";
  }, [showLandcover3D, metricMode]);

  // Tai du lieu do thi 3D thuc te tu PostGIS
  useEffect(() => {
    let cancelled = false;
    fetch("/api/urban3d")
      .then((r) => r.json())
      .then((data: Urban3DResponse) => {
        if (!cancelled) setUrbanData(data);
      })
      .catch((err) => console.error("Load /api/urban3d error:", err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Khoi tao MapLibre GL JS 3D
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const origin = window.location.origin;
    const gsBase = process.env.NEXT_PUBLIC_GEOSERVER_URL || "/geoserver";
    const gsUrl = gsBase.startsWith("http") ? gsBase : `${origin}${gsBase}`;

    maplibregl.setWorkerUrl(`${origin}/maplibre-gl-worker.js`);

    const map = new maplibregl.Map({
      container: containerRef.current,
      center: [107.16, 11.03],
      zoom: 9.2,
      pitch: 52,
      bearing: -14,
      maxPitch: 75,
      style: {
        version: 8,
        sources: {
          "esri-satellite": {
            type: "raster",
            tiles: [
              "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
            attribution: "&copy; Esri World Imagery",
          },
          "esri-light": {
            type: "raster",
            tiles: [
              "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
            attribution: "&copy; Esri Light Gray",
          },
          "terrarium-dem": {
            type: "raster-dem",
            tiles: [
              "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
            ],
            encoding: "terrarium",
            tileSize: 256,
            maxzoom: 14,
          },
          "geoserver-lc": {
            type: "raster",
            tiles: [
              `${gsUrl}/dongnai/wms?service=WMS&version=1.1.1&request=GetMap&layers=dongnai:landcover_${yearRef.current}&styles=&format=image/png&transparent=true&srs=EPSG:3857&width=256&height=256&bbox={bbox-epsg-3857}`,
            ],
            tileSize: 256,
          },
        },
        layers: [
          {
            id: "base-satellite",
            type: "raster",
            source: "esri-satellite",
            layout: { visibility: "visible" },
          },
          {
            id: "base-light",
            type: "raster",
            source: "esri-light",
            layout: { visibility: "none" },
          },
          {
            id: "landcover-wms",
            type: "raster",
            source: "geoserver-lc",
            paint: { "raster-opacity": 0.65 },
          },
          {
            id: "hillshade-3d",
            type: "hillshade",
            source: "terrarium-dem",
            paint: {
              "hillshade-exaggeration": 0.42,
              "hillshade-shadow-color": "#0f172a",
            },
          },
        ],
        terrain: {
          source: "terrarium-dem",
          exaggeration: 2.0,
        },
      },
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
    map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-right");

    // Bat loi tai tile tam thoi khi keo nhanh thanh nam / zoom de khong hien bang loi do
    map.on("error", (ev) => {
      const msg = String(ev?.error?.message || "");
      if (
        msg.includes("could not be decoded") ||
        msg.includes("AbortError") ||
        msg.includes("Failed to fetch")
      ) {
        return;
      }
      console.warn("MapLibre 3D warning:", msg);
    });

    map.on("load", () => {
      map.addSource("districts-src", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "districts-outline",
        type: "line",
        source: "districts-src",
        paint: {
          "line-color": "#ffffff",
          "line-width": 1.6,
          "line-opacity": 0.85,
        },
      });

      map.addSource("urban-3d-src", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });

      map.addLayer({
        id: "urban-3d-columns",
        type: "fill-extrusion",
        source: "urban-3d-src",
        paint: {
          "fill-extrusion-height": 0,
          "fill-extrusion-base": 0,
          "fill-extrusion-color": "#f97316",
          "fill-extrusion-opacity": 0.9,
        },
      });

      map.on("mouseenter", "urban-3d-columns", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "urban-3d-columns", () => {
        map.getCanvas().style.cursor = "";
      });

      map.on("click", "urban-3d-columns", (e: maplibregl.MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat || !feat.properties) return;
        const p = feat.properties as unknown as Urban3DFeatureProperties;
        const y = yearRef.current;
        const hCur = Number((p as unknown as Record<string, unknown>)[`h_${y}`] ?? 0);
        const vCur = Number((p as unknown as Record<string, unknown>)[`vol_${y}`] ?? 0);
        const isSim = y >= 2024;

        new maplibregl.Popup({ maxWidth: "320px" })
          .setLngLat(e.lngLat)
          .setHTML(`
            <div style="font-family:system-ui,sans-serif;font-size:12px;color:#0f172a;line-height:1.4">
              <div style="font-weight:700;font-size:13px;color:#0369a1;margin-bottom:4px">
                ${p.unit_type} ${p.unit_name} — Ô lưới 1 km (${p.cell_code})
              </div>
              <div style="display:inline-block;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:700;margin-bottom:6px;background:${
                isSim ? "#fef3c7;color:#92400e" : "#dcfce7;color:#166534"
              }">
                Năm ${y}: ${isSim ? "Mô phỏng kết hợp (có bất định)" : "Open Buildings 2.5D thực tế"}
              </div>
              <table style="width:100%;font-size:11px;border-collapse:collapse">
                <tr><td style="color:#64748b;padding:2px 0">Chiều cao nhà TB (${y}):</td><td style="text-align:right;font-weight:700">${hCur.toFixed(2)} m</td></tr>
                <tr><td style="color:#64748b;padding:2px 0">Diễn biến chiều cao (20→23):</td><td style="text-align:right">${Number(p.h_2020).toFixed(2)} → ${Number(p.h_2023).toFixed(2)} m</td></tr>
                <tr><td style="color:#64748b;padding:2px 0">Khối tích xây dựng (${y}):</td><td style="text-align:right;font-weight:700;color:#b91c1c">${Math.round(vCur).toLocaleString("vi-VN")} m³</td></tr>
                <tr><td style="color:#64748b;padding:2px 0">Tăng trưởng khối tích 20–25:</td><td style="text-align:right;font-weight:700;color:${Number(p.vol_growth_pct) >= 15 ? "#dc2626" : "#0f172a"}">${Number(p.vol_growth_pct) > 0 ? "+" : ""}${Number(p.vol_growth_pct).toFixed(1)}%</td></tr>
                <tr><td style="color:#64748b;padding:2px 0">Đối chiếu GHSL (2020→2025):</td><td style="text-align:right">${Math.round(Number(p.ghsl_v_2020)).toLocaleString("vi-VN")} → ${Math.round(Number(p.ghsl_v_2025)).toLocaleString("vi-VN")} m³</td></tr>
                <tr><td style="color:#64748b;padding:2px 0">Cao độ nền đất (DEM GLO-30):</td><td style="text-align:right">${Number(p.dem_m).toFixed(1)} m</td></tr>
              </table>
              <div style="margin-top:6px;padding-top:4px;border-top:1px solid #e2e8f0;font-size:10px;color:#64748b">
                * Số liệu thực chưa phóng đại trục Z. Cao độ nền DEM tách biệt hoàn toàn với chiều cao công trình.
              </div>
            </div>
          `)
          .addTo(map);
      });

      setMapReady(true);
    });

    mapRef.current = map;
    map.on("mousedown", () => setIsOrbiting(false));
    map.on("touchstart", () => setIsOrbiting(false));
    map.on("wheel", () => setIsOrbiting(false));

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(containerRef.current);

    return () => {
      if (orbitRafRef.current !== null) cancelAnimationFrame(orbitRafRef.current);
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  // Tu dong xoay 360 do cham (Auto-Orbit) phuc vu thuyet trinh
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !isOrbiting) {
      if (orbitRafRef.current !== null) {
        cancelAnimationFrame(orbitRafRef.current);
        orbitRafRef.current = null;
      }
      return;
    }

    let lastTs = performance.now();
    const step = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      map.setBearing((map.getBearing() + dt * 10) % 360);
      orbitRafRef.current = requestAnimationFrame(step);
    };
    orbitRafRef.current = requestAnimationFrame(step);

    return () => {
      if (orbitRafRef.current !== null) {
        cancelAnimationFrame(orbitRafRef.current);
        orbitRafRef.current = null;
      }
    };
  }, [isOrbiting, mapReady]);

  const rotateBy = (deg: number) => {
    setIsOrbiting(false);
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ bearing: map.getBearing() + deg, duration: 450 });
  };

  const toggleTilt = () => {
    setIsOrbiting(false);
    const map = mapRef.current;
    if (!map) return;
    const nextPitch = map.getPitch() > 25 ? 0 : 58;
    map.easeTo({ pitch: nextPitch, duration: 500 });
  };

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !urbanData) return;
    const src = map.getSource("urban-3d-src") as maplibregl.GeoJSONSource | undefined;
    if (src) src.setData(urbanData.geojson);
  }, [urbanData, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !districtsGeoJson) return;
    const src = map.getSource("districts-src") as maplibregl.GeoJSONSource | undefined;
    if (src) src.setData(districtsGeoJson as unknown as GeoJSON.FeatureCollection);
  }, [districtsGeoJson, mapReady]);

  // Chi doi nguon WMS khi doi nam (tranh tai lai tile khi keo do mo hoac doi che do)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const origin = window.location.origin;
    const gsBase = process.env.NEXT_PUBLIC_GEOSERVER_URL || "/geoserver";
    const gsUrl = gsBase.startsWith("http") ? gsBase : `${origin}${gsBase}`;

    if (map.getLayer("landcover-wms")) map.removeLayer("landcover-wms");
    if (map.getSource("geoserver-lc")) map.removeSource("geoserver-lc");

    map.addSource("geoserver-lc", {
      type: "raster",
      tiles: [
        `${gsUrl}/dongnai/wms?service=WMS&version=1.1.1&request=GetMap&layers=dongnai:landcover_${year}&styles=&format=image/png&transparent=true&srs=EPSG:3857&width=256&height=256&bbox={bbox-epsg-3857}`,
      ],
      tileSize: 256,
    });
    map.addLayer(
      {
        id: "landcover-wms",
        type: "raster",
        source: "geoserver-lc",
        layout: { visibility: showLcEffectiveRef.current ? "visible" : "none" },
        paint: { "raster-opacity": Math.min(0.92, opacityRef.current) },
      },
      "hillshade-3d"
    );
  }, [year, mapReady]);

  // Cap nhat tuc thi do mo & bat/tat lop phu dat 3D (khong tai lai tile)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getLayer("landcover-wms")) return;
    const visible = metricMode === "landcover" || showLandcover3D;
    map.setLayoutProperty("landcover-wms", "visibility", visible ? "visible" : "none");
    map.setPaintProperty(
      "landcover-wms",
      "raster-opacity",
      metricMode === "landcover" ? opacity : Math.min(0.85, opacity)
    );
  }, [metricMode, showLandcover3D, opacity, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.setTerrain(enableTerrain ? { source: "terrarium-dem", exaggeration: terrainExag } : null);
    map.setLayoutProperty("base-satellite", "visibility", baseStyle === "satellite" ? "visible" : "none");
    map.setLayoutProperty("base-light", "visibility", baseStyle === "light" ? "visible" : "none");
  }, [enableTerrain, terrainExag, baseStyle, mapReady]);

  // Cap nhat chieu cao & mau sac cot 3D (an hoan toan cot khi o che do Lop phu 3D thuan)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getLayer("urban-3d-columns")) return;

    if (metricMode === "landcover") {
      map.setLayoutProperty("urban-3d-columns", "visibility", "none");
      return;
    }
    map.setLayoutProperty("urban-3d-columns", "visibility", "visible");

    const volField = `vol_${year}`;
    const hField = `h_${year}`;

    if (metricMode === "volume") {
      map.setPaintProperty("urban-3d-columns", "fill-extrusion-height", [
        "min",
        3600,
        ["*", ["coalesce", ["get", volField], 0], 0.00055 * columnScale],
      ]);
      map.setPaintProperty("urban-3d-columns", "fill-extrusion-color", [
        "interpolate",
        ["linear"],
        ["coalesce", ["get", volField], 0],
        0, "#e2e8f0",
        60000, "#fde047",
        250000, "#fb923c",
        800000, "#ef4444",
        2000000, "#991b1b",
      ]);
    } else if (metricMode === "height") {
      map.setPaintProperty("urban-3d-columns", "fill-extrusion-height", [
        "min",
        3200,
        ["*", ["coalesce", ["get", hField], 0], 42 * columnScale],
      ]);
      map.setPaintProperty("urban-3d-columns", "fill-extrusion-color", [
        "interpolate",
        ["linear"],
        ["coalesce", ["get", hField], 0],
        0, "#cbd5e1",
        3, "#38bdf8",
        5, "#2563eb",
        8, "#7c3aed",
        14, "#db2777",
      ]);
    } else {
      map.setPaintProperty("urban-3d-columns", "fill-extrusion-height", [
        "case",
        ["==", ["get", "is_growth_zone"], true],
        ["min", 3400, ["*", ["+", 260, ["*", ["max", 0, ["coalesce", ["get", "vol_delta_20_25"], 0]], 0.0022]], columnScale]],
        ["min", 280, ["*", ["coalesce", ["get", volField], 0], 0.00012 * columnScale]],
      ]);
      map.setPaintProperty("urban-3d-columns", "fill-extrusion-color", [
        "case",
        ["==", ["get", "is_growth_zone"], true],
        "#e11d48",
        "#64748b",
      ]);
    }
  }, [year, metricMode, columnScale, mapReady]);

  // Bay theo lenh chon goc nhin nhanh tu Sidebar 3D
  useEffect(() => {
    if (!cameraCommand || !mapRef.current || !mapReady) return;
    const p = cameraCommand.preset;
    mapRef.current.flyTo({
      center: p.center,
      zoom: p.zoom,
      pitch: p.pitch,
      bearing: p.bearing,
      duration: 950,
    });
  }, [cameraCommand, mapReady]);

  // Bay theo huyen/TP dang chon tren Header
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (!selectedUnitGid || selectedUnitGid === provinceUnitGid) {
      map.flyTo({ center: [107.16, 11.03], zoom: 9.2, pitch: 52, bearing: -14, duration: 900 });
      return;
    }
    const found = districtsGeoJson?.features.find((f) => f.properties.unit_gid === selectedUnitGid);
    if (found) {
      const { min_lat, max_lat, min_lng, max_lng } = found.properties;
      map.flyTo({
        center: [(min_lng + max_lng) / 2, (min_lat + max_lat) / 2],
        zoom: 11.4,
        pitch: 58,
        bearing: -18,
        duration: 1000,
      });
    }
  }, [selectedUnitGid, provinceUnitGid, districtsGeoJson, mapReady]);

  const activeStats = useMemo(() => {
    if (!urbanData) return null;
    const isProv = !selectedUnitGid || selectedUnitGid === provinceUnitGid;
    if (isProv) {
      return {
        label: "Toàn tỉnh Đồng Nai",
        activeCells: urbanData.provinceTotals.active_cells,
        growthCells: urbanData.provinceTotals.growth_cells,
        avgHeight: urbanData.provinceTotals.avg_h_by_year[year] ?? 0,
        volCur: urbanData.provinceTotals.vol_mil_m3_by_year[year] ?? 0,
        vol2020: urbanData.provinceTotals.vol_mil_m3_by_year[2020] ?? 0,
        ghsl2020: urbanData.provinceTotals.ghsl_2020_mil_m3,
        ghsl2025: urbanData.provinceTotals.ghsl_2025_mil_m3,
      };
    }
    const d = urbanData.byDistrict.find((x) => x.unit_gid === selectedUnitGid);
    if (!d) return null;
    const avgHeight = year <= 2020 ? d.avg_h_2020 : year <= 2023 ? d.avg_h_2023 : d.avg_h_2025;
    const volCur =
      year <= 2020
        ? d.vol_2020_mil_m3
        : year <= 2023
        ? d.vol_2020_mil_m3 + ((d.vol_2023_mil_m3 - d.vol_2020_mil_m3) * (year - 2020)) / 3
        : d.vol_2023_mil_m3 + ((d.vol_2025_mil_m3 - d.vol_2023_mil_m3) * (year - 2023)) / 2;
    return {
      label: `${d.unit_type} ${d.unit_name}`,
      activeCells: d.active_cells,
      growthCells: d.growth_cells,
      avgHeight,
      volCur,
      vol2020: d.vol_2020_mil_m3,
      ghsl2020: d.ghsl_2020_mil_m3,
      ghsl2025: d.ghsl_2025_mil_m3,
    };
  }, [urbanData, selectedUnitGid, provinceUnitGid, year]);

  const isSimulatedYear = year >= 2024;

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-900">
      <div ref={containerRef} className="h-full w-full" />

      {loading && (
        <div className="absolute inset-0 z-[500] flex items-center justify-center bg-slate-900/60 text-sm text-white backdrop-blur-xs">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-sky-400" />
          Đang tải 3.752 khối đô thị 3D từ PostGIS...
        </div>
      )}

      {/* Thanh trang thai & nut mo Giai thich khoa hoc 3D (Goc tren trai, sieu gon) */}
      <div className="absolute top-3 left-3 z-[460] flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 rounded-full border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 text-xs text-white shadow-lg backdrop-blur">
          <span className="font-bold text-amber-400">3D • {year}</span>
          <span className="text-slate-500">|</span>
          <span
            className={`text-[11px] font-semibold ${
              metricMode === "landcover"
                ? "text-sky-300"
                : isSimulatedYear
                ? "text-amber-300"
                : "text-emerald-300"
            }`}
          >
            {metricMode === "landcover"
              ? "Lớp phủ đất 10m trên địa hình 3D"
              : isSimulatedYear
              ? "Mô phỏng kết hợp (có bất định)"
              : "Open Buildings 2.5D thực tế"}
          </span>
        </div>

        <button
          onClick={() => setGuideOpen(true)}
          className="flex items-center gap-1.5 rounded-full border border-sky-400/50 bg-sky-600/95 px-3 py-1.5 text-[11px] font-bold text-white shadow-lg transition hover:bg-sky-500"
          title="Xem giải thích ngắn gọn các chỉ số & nguồn dữ liệu 3D"
        >
          <BookOpen className="h-3.5 w-3.5" />
          Giải thích 3D
        </button>
      </div>

      {/* Cum nut xoay 3D & Tu xoay 360 (dung muot tren ca touchpad) */}
      <div className="absolute top-[112px] right-[10px] z-[460] flex flex-col gap-1">
        <button
          onClick={() => rotateBy(-45)}
          title="Xoay trái 45°"
          className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 bg-slate-900/90 text-slate-200 shadow hover:border-sky-400 hover:text-white"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          onClick={() => rotateBy(45)}
          title="Xoay phải 45°"
          className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 bg-slate-900/90 text-slate-200 shadow hover:border-sky-400 hover:text-white"
        >
          <RotateCw className="h-4 w-4" />
        </button>
        <button
          onClick={toggleTilt}
          title="Đổi góc nghiêng (Thẳng đứng 0° ↔ Nghiêng 3D 58°)"
          className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 bg-slate-900/90 text-slate-200 shadow hover:border-sky-400 hover:text-white"
        >
          <View className="h-4 w-4" />
        </button>
        <button
          onClick={() => setIsOrbiting((v) => !v)}
          title={isOrbiting ? "Dừng tự xoay 360°" : "Tự xoay 360° chậm"}
          className={`flex h-8 w-8 items-center justify-center rounded-md border shadow transition ${
            isOrbiting
              ? "border-amber-400 bg-amber-500 text-slate-950"
              : "border-slate-700 bg-slate-900/90 text-slate-200 hover:border-amber-400 hover:text-white"
          }`}
        >
          <Orbit className={`h-4 w-4 ${isOrbiting ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Chu giai mau 3D dong theo che do (Goc duoi trai, gon nhe) */}
      <div className="absolute bottom-3 left-3 z-[460] rounded-xl border border-slate-700/80 bg-slate-900/88 px-3 py-2 text-[11px] text-white shadow-lg backdrop-blur">
        {metricMode === "landcover" ? (
          <div>
            <div className="mb-1 font-semibold text-sky-300">
              Lớp phủ đất 3D ({year}) • 10 m
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px] text-slate-200">
              {classes.map((c) => (
                <span key={c.class_id} className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: c.color_hex }}
                  />
                  <span className="truncate">{c.class_name}</span>
                </span>
              ))}
            </div>
          </div>
        ) : metricMode === "volume" ? (
          <div>
            <div className="mb-1 font-semibold text-slate-200">
              Khối tích xây dựng / ô 1 km² (m³)
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-300">
              <span>Thấp</span>
              <div className="h-2 w-32 rounded-full bg-gradient-to-r from-[#e2e8f0] via-[#fde047] via-[#fb923c] to-[#991b1b]" />
              <span>&ge;2 tr m³</span>
            </div>
          </div>
        ) : metricMode === "height" ? (
          <div>
            <div className="mb-1 font-semibold text-slate-200">
              Chiều cao công trình TB (m)
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-300">
              <span>&lt;3 m</span>
              <div className="h-2 w-32 rounded-full bg-gradient-to-r from-[#cbd5e1] via-[#38bdf8] via-[#7c3aed] to-[#db2777]" />
              <span>&ge;14 m</span>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 text-[10.5px]">
            <span className="flex items-center gap-1.5 font-semibold text-rose-300">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#e11d48]" /> Vùng phát triển mạnh (437 ô)
            </span>
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#64748b]" /> Khu vực ổn định
            </span>
          </div>
        )}
        <div className="mt-1 text-[9.5px] text-slate-400">
          {metricMode === "landcover"
            ? "Giữ chuột phải kéo xoay 3D • Phủ trực tiếp bản đồ lớp phủ lên địa hình nổi"
            : "Giữ chuột phải kéo xoay góc 3D • Bấm vào cột để xem chi tiết"}
        </div>
      </div>

      {/* The KPI 3D thu gon duoc (Goc duoi phai, phia tren thanh ty le) */}
      {activeStats && (
        <div className="absolute bottom-9 right-3 z-[460] w-64 rounded-xl border border-slate-700/80 bg-slate-900/90 text-white shadow-xl backdrop-blur">
          <button
            onClick={() => setKpiExpanded((v) => !v)}
            className="flex w-full items-center justify-between px-3 py-2 text-left"
          >
            <span className="truncate text-xs font-bold text-sky-300">{activeStats.label}</span>
            <span className="flex items-center gap-1 text-[10px] text-slate-300">
              {kpiExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            </span>
          </button>

          {kpiExpanded && (
            <div className="border-t border-slate-700/80 px-3 pb-2.5 pt-2 space-y-2">
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div className="rounded-lg bg-slate-800/90 p-2">
                  <div className="text-[10px] text-slate-400">Khối tích ({year})</div>
                  <div className="font-mono text-sm font-bold text-amber-300">
                    {activeStats.volCur.toFixed(1)} <span className="text-[10px] font-normal">tr m³</span>
                  </div>
                  <div className="flex items-center gap-0.5 text-[9.5px] text-emerald-400">
                    <TrendingUp className="h-2.5 w-2.5" />
                    {activeStats.volCur - activeStats.vol2020 >= 0 ? "+" : ""}
                    {(activeStats.volCur - activeStats.vol2020).toFixed(1)} tr m³
                  </div>
                </div>
                <div className="rounded-lg bg-slate-800/90 p-2">
                  <div className="text-[10px] text-slate-400">Chiều cao nhà TB</div>
                  <div className="font-mono text-sm font-bold text-sky-300">
                    {activeStats.avgHeight.toFixed(2)} <span className="text-[10px] font-normal">m</span>
                  </div>
                  <div className="text-[9.5px] text-slate-400">
                    GHSL: {activeStats.ghsl2020.toFixed(0)}→{activeStats.ghsl2025.toFixed(0)} tr
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] text-rose-300">
                <span className="flex items-center gap-1 font-semibold">
                  <Sparkles className="h-3 w-3" /> {activeStats.growthCells} / {activeStats.activeCells} ô phát triển mạnh
                </span>
                <button
                  onClick={() => setGuideOpen(true)}
                  className="flex items-center gap-0.5 text-sky-400 underline hover:text-sky-300"
                >
                  <Info className="h-3 w-3" /> Xem cách tính
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <Urban3DGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
