"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  Crosshair,
  Loader2,
  X,
  Layers,
  MapPin,
  Navigation,
  Ruler,
  Pentagon,
  Maximize2,
  Minimize2,
  Search,
  Undo2,
  Trash2,
  ChevronDown,
  ChevronUp,
  ScanSearch,
  Activity,
} from "lucide-react";
import {
  AoiAnalysisPanel,
  ProfileChartDrawer,
  ProfileControlBox,
  type AoiPreset,
  type AoiSubMode,
  type ProfilePreset,
} from "@/components/SpatialToolsPanel";
import type { AoiAnalysisResponse } from "@/app/api/spatial/aoi/route";
import type {
  ProfileSamplePoint,
  SpatialProfileResponse,
} from "@/app/api/spatial/profile/route";
import type {
  BasemapType,
  DistrictFeatureCollection,
  DistrictFeatureProperties,
  EcoGridFeatureCollection,
  EcoGridFeatureProperties,
  EcoOverlayMode,
  HotspotFeatureCollection,
  HotspotFeatureProperties,
  IdentifyResponse,
  LandcoverClass,
  LayerMode,
  MeasureMode,
} from "@/types/webgis";

const GEOSERVER_WMS =
  (process.env.NEXT_PUBLIC_GEOSERVER_URL || "/geoserver") + "/dongnai/wms";

const DONGNAI_BOUNDS: L.LatLngBoundsExpression = [
  [10.52, 106.72],
  [11.58, 107.58],
];

const BASEMAPS: Record<BasemapType, { url: string; attribution: string }> = {
  light: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    attribution: "&copy; Esri &mdash; World Light Gray Canvas",
  },
  osm: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors",
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "&copy; Esri World Imagery",
  },
  terrain: {
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenTopoMap (CC-BY-SA) &amp; SRTM",
  },
};

const HILLSHADE_URL =
  "https://services.arcgisonline.com/arcgis/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}";

const CHANGE_LEGEND = [
  { id: 1, name: "Ổn định (Không đổi)", color: "#CFD8DC" },
  { id: 2, name: "Đô thị hóa mới", color: "#D32F2F" },
  { id: 3, name: "Suy giảm rừng/CLN", color: "#F57C00" },
  { id: 4, name: "Biến động khác", color: "#FDD835" },
  { id: 5, name: "Phục hồi rừng/CLN", color: "#2E7D32" },
];

const KEY_LANDMARKS = [
  { name: "Cảng HKQT Long Thành (Sân bay Long Thành)", lat: 10.7765, lng: 107.0745, zoom: 13 },
  { name: "Hồ Trị An", lat: 11.175, lng: 107.115, zoom: 11 },
  { name: "Vườn Quốc gia Cát Tiên (Đồng Nai)", lat: 11.425, lng: 107.428, zoom: 12 },
  { name: "Trung tâm TP. Biên Hòa", lat: 10.9574, lng: 106.8426, zoom: 13 },
  { name: "KCN Amata (Biên Hòa)", lat: 10.9465, lng: 106.8855, zoom: 14 },
  { name: "KCN Biên Hòa 2", lat: 10.9165, lng: 106.868, zoom: 14 },
  { name: "KCN Nhơn Trạch", lat: 10.742, lng: 106.925, zoom: 13 },
  { name: "KCN Giang Điền (Trảng Bom)", lat: 10.909, lng: 107.002, zoom: 14 },
  { name: "KCN Long Đức (Long Thành)", lat: 10.824, lng: 106.993, zoom: 14 },
  { name: "Trung tâm TP. Long Khánh", lat: 10.9355, lng: 107.243, zoom: 13 },
  { name: "KDL Bửu Long (Biên Hòa)", lat: 10.9718, lng: 106.7985, zoom: 14 },
  { name: "Núi Chứa Chan (Xuân Lộc)", lat: 10.9455, lng: 107.3755, zoom: 13 },
];

// Cong thuc trac dia cau WGS84 tinh khoang cach (met) & dien tich da giac (m2)
function haversineMeters(a: L.LatLng, b: L.LatLng): number {
  const R = 6371008.8;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function sphericalPolygonAreaSqm(pts: L.LatLng[]): number {
  if (pts.length < 3) return 0;
  const R = 6378137.0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    total +=
      toRad(p2.lng - p1.lng) *
      (2 + Math.sin(toRad(p1.lat)) + Math.sin(toRad(p2.lat)));
  }
  return Math.abs((total * R * R) / 2.0);
}

function formatDistance(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${Math.round(meters)} m`;
}

function formatArea(sqm: number): string {
  const ha = sqm / 10000;
  if (ha >= 100) return `${(sqm / 1_000_000).toFixed(2)} km² (${ha.toFixed(1)} ha)`;
  if (ha >= 0.5) return `${ha.toFixed(2)} ha`;
  return `${Math.round(sqm).toLocaleString("vi-VN")} m²`;
}

// Tao da giac vong tron trac dia WGS84 tu tam (lat, lng) va ban kinh (km)
function makeGeodesicCirclePolygon(
  lat: number,
  lng: number,
  radiusKm: number,
  steps = 48
): GeoJSON.Polygon {
  const coords: GeoJSON.Position[] = [];
  const latRad = (lat * Math.PI) / 180;
  const dLat = radiusKm / 111.32;
  const dLng = radiusKm / (111.32 * Math.max(0.1, Math.cos(latRad)));
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * 2 * Math.PI;
    coords.push([
      Number((lng + dLng * Math.cos(theta)).toFixed(6)),
      Number((lat + dLat * Math.sin(theta)).toFixed(6)),
    ]);
  }
  return { type: "Polygon", coordinates: [coords] };
}

type SpatialToolMode = "off" | "aoi" | "profile";

interface SearchResultItem {
  id: string;
  label: string;
  sublabel: string;
  lat?: number;
  lng?: number;
  zoom?: number;
  unitGid?: string;
}

interface DongNaiMapProps {
  year: number;
  compareMode: boolean;
  compareYear: number;
  layerMode: LayerMode;
  opacity: number;
  basemap: BasemapType;
  showDistricts: boolean;
  showLabels: boolean;
  showRoads: boolean;
  showWater: boolean;
  showHillshade: boolean;
  showHotspots: boolean;
  hotspotMinPct: number;
  ecoOverlay: EcoOverlayMode;
  ecoGridGeoJson: EcoGridFeatureCollection | null;
  selectedUnitGid: string;
  provinceUnitGid: string;
  classes: LandcoverClass[];
  districtsGeoJson: DistrictFeatureCollection | null;
  hotspotsGeoJson: HotspotFeatureCollection | null;
  onSelectUnit: (unitGid: string) => void;
}

export default function DongNaiMap({
  year,
  compareMode,
  compareYear,
  layerMode,
  opacity,
  basemap,
  showDistricts,
  showLabels,
  showRoads,
  showWater,
  showHillshade,
  showHotspots,
  hotspotMinPct,
  ecoOverlay,
  ecoGridGeoJson,
  selectedUnitGid,
  provinceUnitGid,
  classes,
  districtsGeoJson,
  hotspotsGeoJson,
  onSelectUnit,
}: DongNaiMapProps) {
  const shellRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  const basemapLayerRef = useRef<L.TileLayer | null>(null);
  const primaryWmsRef = useRef<L.TileLayer.WMS | null>(null);
  const compareWmsRef = useRef<L.TileLayer.WMS | null>(null);
  const hillshadeLayerRef = useRef<L.TileLayer | null>(null);
  const waterWmsRef = useRef<L.TileLayer.WMS | null>(null);
  const roadsWmsRef = useRef<L.TileLayer.WMS | null>(null);
  const districtsLayerRef = useRef<L.GeoJSON | null>(null);
  const labelsLayerRef = useRef<L.LayerGroup | null>(null);
  const hotspotsLayerRef = useRef<L.GeoJSON | null>(null);
  const ecoLayerRef = useRef<L.GeoJSON | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const searchMarkerRef = useRef<L.Marker | null>(null);
  const measureGroupRef = useRef<L.LayerGroup | null>(null);
  const spatialGroupRef = useRef<L.LayerGroup | null>(null);
  const profileHoverMarkerRef = useRef<L.CircleMarker | null>(null);
  const canvasRendererRef = useRef<L.Canvas | null>(null);

  const yearRef = useRef(year);
  const opacityRef = useRef(opacity);

  const [splitPct, setSplitPct] = useState(50);
  const splitPctRef = useRef(splitPct);

  const [cursorCoords, setCursorCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [identifyLoading, setIdentifyLoading] = useState(false);
  const [identifyData, setIdentifyData] = useState<IdentifyResponse | null>(null);
  const [wmsLoading, setWmsLoading] = useState(false);

  // Do khoang cach & dien tich
  const [measureMode, setMeasureMode] = useState<MeasureMode>("off");
  const measureModeRef = useRef<MeasureMode>("off");
  const [measurePoints, setMeasurePoints] = useState<L.LatLng[]>([]);

  // Cong cu phan tich khong gian PostGIS: Khoanh vung AOI & Mat cat doc tuyen
  const [spatialTool, setSpatialTool] = useState<SpatialToolMode>("off");
  const spatialToolRef = useRef<SpatialToolMode>("off");

  const [aoiSubMode, setAoiSubMode] = useState<AoiSubMode>("radius");
  const aoiSubModeRef = useRef<AoiSubMode>("radius");
  const [aoiRadiusKm, setAoiRadiusKm] = useState<number>(5);
  const aoiRadiusKmRef = useRef<number>(5);
  const [aoiVertices, setAoiVertices] = useState<L.LatLng[]>([]);
  const [aoiGeoJson, setAoiGeoJson] = useState<GeoJSON.GeoJsonObject | null>(null);
  const [aoiTitle, setAoiTitle] = useState<string>("Vùng AOI phân tích");
  const [aoiLoading, setAoiLoading] = useState<boolean>(false);
  const [aoiError, setAoiError] = useState<string | null>(null);
  const [aoiResult, setAoiResult] = useState<AoiAnalysisResponse | null>(null);

  const [profilePoints, setProfilePoints] = useState<L.LatLng[]>([]);
  const [profileTitle, setProfileTitle] = useState<string>("Mặt cắt dọc tuyến");
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileResult, setProfileResult] = useState<SpatialProfileResponse | null>(null);

  const runAoiGeoJson = async (
    geojson: GeoJSON.GeoJsonObject,
    title: string,
    fitToBounds = true
  ) => {
    setAoiGeoJson(geojson);
    setAoiTitle(title);
    setAoiError(null);
    setAoiLoading(true);
    try {
      if (fitToBounds && mapRef.current) {
        const tmp = L.geoJSON(geojson);
        const b = tmp.getBounds();
        if (b.isValid()) {
          mapRef.current.fitBounds(b, { padding: [50, 50], maxZoom: 13, animate: true });
        }
      }
      const res = await fetch("/api/spatial/aoi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ geojson }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAoiError(data?.error || "Không phân tích được vùng AOI.");
        setAoiResult(null);
      } else {
        setAoiResult(data as AoiAnalysisResponse);
      }
    } catch {
      setAoiError("Lỗi kết nối API phân tích không gian PostGIS.");
      setAoiResult(null);
    } finally {
      setAoiLoading(false);
    }
  };

  const runAoiGeoJsonRef = useRef(runAoiGeoJson);

  useEffect(() => {
    yearRef.current = year;
  }, [year]);

  useEffect(() => {
    opacityRef.current = opacity;
  }, [opacity]);

  useEffect(() => {
    splitPctRef.current = splitPct;
  }, [splitPct]);

  useEffect(() => {
    measureModeRef.current = measureMode;
  }, [measureMode]);

  useEffect(() => {
    spatialToolRef.current = spatialTool;
  }, [spatialTool]);

  useEffect(() => {
    aoiSubModeRef.current = aoiSubMode;
  }, [aoiSubMode]);

  useEffect(() => {
    aoiRadiusKmRef.current = aoiRadiusKm;
  }, [aoiRadiusKm]);

  useEffect(() => {
    runAoiGeoJsonRef.current = runAoiGeoJson;
  });

  // Toan man hinh & thu gon chu giai
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [legendExpanded, setLegendExpanded] = useState(true);

  // Tim kiem duong pho, xa/phuong & dia danh Dong Nai (thu gon thanh icon khi khong dung)
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [dbResults, setDbResults] = useState<SearchResultItem[]>([]);
  const [remoteResults, setRemoteResults] = useState<SearchResultItem[]>([]);
  const [searchingRemote, setSearchingRemote] = useState(false);

  const updateCompareClip = useCallback(() => {
    const map = mapRef.current;
    const compareLayer = compareWmsRef.current;
    if (!map || !compareLayer) return;
    const container = compareLayer.getContainer();
    if (!container) return;

    const size = map.getSize();
    const splitX = Math.round((size.x * splitPctRef.current) / 100);
    const nw = map.containerPointToLayerPoint([splitX, 0]);
    const se = map.containerPointToLayerPoint([size.x, size.y]);
    container.style.clip = `rect(${nw.y}px, ${se.x}px, ${se.y}px, ${nw.x}px)`;
  }, []);

  // Khoi tao ban do Leaflet
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const handleIdentifyAt = async (lat: number, lng: number) => {
      const map = mapRef.current;
      if (!map) return;

      if (markerRef.current) {
        map.removeLayer(markerRef.current);
      }
      const pinIcon = L.divIcon({
        className: "custom-identify-pin",
        html: `<div style="width:16px;height:16px;border-radius:9999px;background:#0284c7;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.45);"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });
      markerRef.current = L.marker([lat, lng], { icon: pinIcon, interactive: false }).addTo(map);

      setIdentifyLoading(true);
      try {
        const res = await fetch(
          `/api/identify?lat=${lat.toFixed(6)}&lng=${lng.toFixed(6)}&year=${yearRef.current}`
        );
        if (res.ok) {
          const data: IdentifyResponse = await res.json();
          setIdentifyData(data);
        }
      } catch (e) {
        console.error("Identify error:", e);
      } finally {
        setIdentifyLoading(false);
      }
    };

    const map = L.map(containerRef.current, {
      center: [11.05, 107.16],
      zoom: 9,
      minZoom: 8,
      maxZoom: 17,
      zoomControl: false,
    });

    L.control.zoom({ position: "topright" }).addTo(map);
    L.control.scale({ imperial: false, position: "bottomleft" }).addTo(map);
    map.fitBounds(DONGNAI_BOUNDS, { padding: [20, 20] });

    measureGroupRef.current = L.layerGroup().addTo(map);
    spatialGroupRef.current = L.layerGroup().addTo(map);
    canvasRendererRef.current = L.canvas({ padding: 0.5 });

    map.on("mousemove", (e: L.LeafletMouseEvent) => {
      setCursorCoords({ lat: e.latlng.lat, lng: e.latlng.lng });
    });

    map.on("click", (e: L.LeafletMouseEvent) => {
      if (spatialToolRef.current === "aoi") {
        if (aoiSubModeRef.current === "radius") {
          const rKm = aoiRadiusKmRef.current;
          const circlePoly = makeGeodesicCirclePolygon(e.latlng.lat, e.latlng.lng, rKm);
          void runAoiGeoJsonRef.current(
            circlePoly,
            `Bán kính ${rKm} km (${e.latlng.lat.toFixed(3)}°N, ${e.latlng.lng.toFixed(3)}°E)`,
            false
          );
        } else if (aoiSubModeRef.current === "polygon") {
          setAoiGeoJson(null);
          setAoiResult(null);
          setAoiVertices((prev) => [...prev, e.latlng]);
        }
        return;
      }
      if (spatialToolRef.current === "profile") {
        setProfilePoints((prev) => [...prev, e.latlng]);
        return;
      }
      if (measureModeRef.current !== "off") {
        setMeasurePoints((prev) => [...prev, e.latlng]);
        return;
      }
      void handleIdentifyAt(e.latlng.lat, e.latlng.lng);
    });

    map.on("move zoom resize", () => {
      updateCompareClip();
    });

    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
      updateCompareClip();
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [updateCompareClip]);

  // Theo doi trang thai Fullscreen cua trinh duyet
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      setTimeout(() => mapRef.current?.invalidateSize({ animate: false }), 120);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Cap nhat con tro chuot khi dang bat che do do dac hoac phan tich khong gian
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.style.cursor = measureMode !== "off" || spatialTool !== "off" ? "crosshair" : "";
  }, [measureMode, spatialTool]);

  // Ve vung AOI hoac tuyen Mat cat len ban do
  useEffect(() => {
    const grp = spatialGroupRef.current;
    if (!grp) return;
    grp.clearLayers();

    if (spatialTool === "aoi") {
      if (aoiGeoJson) {
        L.geoJSON(aoiGeoJson, {
          style: {
            color: "#4338ca",
            weight: 2.8,
            dashArray: "6 4",
            fillColor: "#6366f1",
            fillOpacity: 0.2,
          },
        }).addTo(grp);
      } else if (aoiVertices.length > 0) {
        const latlngs = aoiVertices.map((p) => [p.lat, p.lng] as L.LatLngTuple);
        if (aoiVertices.length >= 3) {
          L.polygon(latlngs, {
            color: "#4338ca",
            weight: 2.5,
            dashArray: "5 4",
            fillColor: "#6366f1",
            fillOpacity: 0.2,
          }).addTo(grp);
        } else if (aoiVertices.length === 2) {
          L.polyline(latlngs, { color: "#4338ca", weight: 2.5, dashArray: "5 4" }).addTo(grp);
        }
        aoiVertices.forEach((pt, idx) => {
          L.circleMarker(pt, {
            radius: 5,
            color: "#ffffff",
            weight: 2,
            fillColor: "#4338ca",
            fillOpacity: 1,
          })
            .bindTooltip(`Đỉnh ${idx + 1}`, { direction: "top", offset: [0, -6] })
            .addTo(grp);
        });
      }
    } else if (spatialTool === "profile" && profilePoints.length > 0) {
      const latlngs = profilePoints.map((p) => [p.lat, p.lng] as L.LatLngTuple);
      if (profilePoints.length >= 2) {
        L.polyline(latlngs, {
          color: "#059669",
          weight: 3.5,
          dashArray: "8 5",
        }).addTo(grp);
      }
      profilePoints.forEach((pt, idx) => {
        L.circleMarker(pt, {
          radius: 5.5,
          color: "#ffffff",
          weight: 2,
          fillColor: idx === 0 ? "#0284c7" : "#059669",
          fillOpacity: 1,
        })
          .bindTooltip(idx === 0 ? "Điểm đầu" : `Điểm ${idx + 1}`, {
            direction: "top",
            offset: [0, -6],
          })
          .addTo(grp);
      });
    }
  }, [spatialTool, aoiGeoJson, aoiVertices, profilePoints]);

  // Ve hinh do khoang cach / dien tich len ban do
  const measureSummary = useMemo(() => {
    let totalDist = 0;
    for (let i = 1; i < measurePoints.length; i++) {
      totalDist += haversineMeters(measurePoints[i - 1], measurePoints[i]);
    }
    const areaSqm =
      measureMode === "area" && measurePoints.length >= 3
        ? sphericalPolygonAreaSqm(measurePoints)
        : 0;
    return { totalDist, areaSqm };
  }, [measurePoints, measureMode]);

  useEffect(() => {
    const grp = measureGroupRef.current;
    if (!grp) return;
    grp.clearLayers();
    if (measurePoints.length === 0) return;

    const latlngs = measurePoints.map((p) => [p.lat, p.lng] as L.LatLngTuple);

    if (measureMode === "area" && measurePoints.length >= 3) {
      L.polygon(latlngs, {
        color: "#0284c7",
        weight: 2.4,
        dashArray: "5 4",
        fillColor: "#38bdf8",
        fillOpacity: 0.22,
      }).addTo(grp);
    } else if (measurePoints.length >= 2) {
      L.polyline(latlngs, {
        color: "#dc2626",
        weight: 2.8,
        dashArray: "6 4",
      }).addTo(grp);
    }

    measurePoints.forEach((pt, idx) => {
      L.circleMarker(pt, {
        radius: 5,
        color: "#ffffff",
        weight: 2,
        fillColor: measureMode === "area" ? "#0284c7" : "#dc2626",
        fillOpacity: 1,
      })
        .bindTooltip(`Điểm ${idx + 1}`, { direction: "top", offset: [0, -6] })
        .addTo(grp);
    });
  }, [measurePoints, measureMode]);

  // Ban do nen
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (basemapLayerRef.current) map.removeLayer(basemapLayerRef.current);

    const cfg = BASEMAPS[basemap];
    const layer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 18,
    }).addTo(map);
    layer.bringToBack();
    basemapLayerRef.current = layer;
  }, [basemap]);

  // Lop WMS chuyen de (tileSize 512 giam 75% so request & doi nam muot khong nhay trang)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const wmsLayerName =
      layerMode === "landcover"
        ? `dongnai:landcover_${year}`
        : "dongnai:change_2020_2025";

    if (primaryWmsRef.current) {
      primaryWmsRef.current.setParams({ layers: wmsLayerName });
      return;
    }

    const wms = L.tileLayer.wms(GEOSERVER_WMS, {
      layers: wmsLayerName,
      format: "image/png",
      transparent: true,
      version: "1.1.1",
      tileSize: 512,
      updateWhenIdle: true,
      keepBuffer: 1,
      opacity: opacityRef.current,
      zIndex: 200,
    });
    wms.on("loading", () => setWmsLoading(true));
    wms.on("load", () => setWmsLoading(false));
    wms.on("tileerror", () => setWmsLoading(false));
    wms.addTo(map);
    primaryWmsRef.current = wms;
  }, [year, layerMode]);

  useEffect(() => {
    primaryWmsRef.current?.setOpacity(opacity);
    compareWmsRef.current?.setOpacity(opacity);
  }, [opacity]);

  // Lop WMS keo rem so sanh (Swipe)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (compareWmsRef.current) {
      map.removeLayer(compareWmsRef.current);
      compareWmsRef.current = null;
    }

    if (compareMode && layerMode === "landcover") {
      const compareLayer = L.tileLayer.wms(GEOSERVER_WMS, {
        layers: `dongnai:landcover_${compareYear}`,
        format: "image/png",
        transparent: true,
        version: "1.1.1",
        tileSize: 512,
        updateWhenIdle: true,
        keepBuffer: 1,
        opacity: opacityRef.current,
        zIndex: 220,
      });
      compareLayer.addTo(map);
      compareWmsRef.current = compareLayer;
      setTimeout(() => updateCompareClip(), 60);
    }
  }, [compareMode, compareYear, layerMode, updateCompareClip]);

  useEffect(() => {
    updateCompareClip();
  }, [splitPct, updateCompareClip]);

  // Lop Dia hinh / Doi nui (Hillshade ban trong suot)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (hillshadeLayerRef.current) {
      map.removeLayer(hillshadeLayerRef.current);
      hillshadeLayerRef.current = null;
    }
    if (showHillshade) {
      hillshadeLayerRef.current = L.tileLayer(HILLSHADE_URL, {
        opacity: 0.36,
        zIndex: 245,
        maxZoom: 16,
        attribution: "&copy; Esri World Hillshade",
      }).addTo(map);
    }
  }, [showHillshade]);

  // Lop Song, suoi, ho tham khao (OSM -> PostGIS -> GeoServer WMS)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (waterWmsRef.current) {
      map.removeLayer(waterWmsRef.current);
      waterWmsRef.current = null;
    }
    if (showWater) {
      waterWmsRef.current = L.tileLayer.wms(GEOSERVER_WMS, {
        layers: "dongnai:osm_lakes_ref,dongnai:osm_waterways_ref",
        format: "image/png",
        transparent: true,
        version: "1.1.1",
        zIndex: 255,
      }).addTo(map);
    }
  }, [showWater]);

  // Lop Duong giao thong chinh tham khao (OSM -> PostGIS -> GeoServer WMS)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (roadsWmsRef.current) {
      map.removeLayer(roadsWmsRef.current);
      roadsWmsRef.current = null;
    }
    if (showRoads) {
      roadsWmsRef.current = L.tileLayer.wms(GEOSERVER_WMS, {
        layers: "dongnai:osm_roads_ref",
        format: "image/png",
        transparent: true,
        version: "1.1.1",
        zIndex: 260,
      }).addTo(map);
    }
  }, [showRoads]);

  // Lop Ranh gioi 11 huyen/TP
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (districtsLayerRef.current) {
      map.removeLayer(districtsLayerRef.current);
      districtsLayerRef.current = null;
    }

    if (!showDistricts || !districtsGeoJson) return;

    const geoLayer = L.geoJSON(districtsGeoJson as GeoJSON.GeoJsonObject, {
      style: (feature) => {
        const props = feature?.properties as DistrictFeatureProperties | undefined;
        const isSelected = props?.unit_gid === selectedUnitGid;
        return {
          color: isSelected ? "#0284c7" : "#0f172a",
          weight: isSelected ? 3.2 : 1.3,
          dashArray: isSelected ? undefined : "4 3",
          fillColor: isSelected ? "#38bdf8" : "#ffffff",
          fillOpacity: isSelected ? 0.14 : 0.01,
        };
      },
      onEachFeature: (feature, layer) => {
        const props = feature.properties as DistrictFeatureProperties;
        layer.bindTooltip(
          `<div style="font-size:12px;line-height:1.35">
            <strong>${props.unit_type} ${props.unit_name}</strong> <span style="color:#64748b">(#${props.rank})</span><br/>
            Biến động: <strong style="color:#dc2626">${props.changed_pct.toFixed(2)}%</strong><br/>
            Đô thị mới: <strong>+${props.urban_new_ha.toLocaleString("vi-VN")} ha</strong>
          </div>`,
          { sticky: true, direction: "top", opacity: 0.96 }
        );
      },
    }).addTo(map);

    districtsLayerRef.current = geoLayer;
  }, [showDistricts, districtsGeoJson, selectedUnitGid]);

  // Lop Nhan ten 11 don vi hanh chinh tren ban do
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (labelsLayerRef.current) {
      map.removeLayer(labelsLayerRef.current);
      labelsLayerRef.current = null;
    }

    if (!showDistricts || !showLabels || !districtsGeoJson) return;

    const group = L.layerGroup();
    for (const feat of districtsGeoJson.features) {
      const p = feat.properties;
      const centerLat = (p.min_lat + p.max_lat) / 2;
      const centerLng = (p.min_lng + p.max_lng) / 2;
      const icon = L.divIcon({
        className: "district-label-icon",
        html: `<span class="district-label-text">${p.unit_name}</span>`,
        iconSize: [0, 0],
      });
      L.marker([centerLat, centerLng], { icon, interactive: false }).addTo(group);
    }
    group.addTo(map);
    labelsLayerRef.current = group;
  }, [showDistricts, showLabels, districtsGeoJson]);

  // Lop Diem nong 1km
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (hotspotsLayerRef.current) {
      map.removeLayer(hotspotsLayerRef.current);
      hotspotsLayerRef.current = null;
    }

    if (!showHotspots || !hotspotsGeoJson) return;

    const filteredFeatures = hotspotsGeoJson.features.filter((f) => {
      const p = f.properties;
      const matchPct = p.changed_pct >= hotspotMinPct;
      const matchUnit =
        !selectedUnitGid ||
        selectedUnitGid === provinceUnitGid ||
        p.unit_gid === selectedUnitGid;
      return matchPct && matchUnit;
    });

    const filteredCollection: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: filteredFeatures,
    };

    const hLayer = L.geoJSON(filteredCollection, {
      style: (feature) => {
        const p = feature?.properties as HotspotFeatureProperties | undefined;
        const pct = p?.changed_pct ?? 25;
        const fillColor = pct >= 60 ? "#b71c1c" : pct >= 40 ? "#f57c00" : "#fbc02d";
        return {
          renderer: canvasRendererRef.current ?? undefined,
          color: "#7f1d1d",
          weight: 0.35,
          fillColor,
          fillOpacity: pct >= 60 ? 0.72 : pct >= 40 ? 0.58 : 0.45,
        };
      },
      onEachFeature: (feature, layer) => {
        const p = feature.properties as HotspotFeatureProperties;
        layer.bindTooltip(
          `<div style="font-size:11px;line-height:1.35">
            <strong>Ô điểm nóng #${p.cell_id} (${p.unit_name})</strong><br/>
            Mức độ: <strong>${p.hotspot_level} (${p.changed_pct.toFixed(1)}%)</strong><br/>
            Đô thị mới: +${p.urban_gain_ha} ha | Mất rừng/CLN: ${p.forest_loss_ha} ha
          </div>`,
          { sticky: true, direction: "top" }
        );
      },
    }).addTo(map);

    hotspotsLayerRef.current = hLayer;
  }, [showHotspots, hotspotsGeoJson, hotspotMinPct, selectedUnitGid, provinceUnitGid]);

  // Lop Giam sat Sinh thai (Canvas 60FPS — doi nam cap nhat tuc thi khong can keo ban do)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (ecoLayerRef.current) {
      map.removeLayer(ecoLayerRef.current);
      ecoLayerRef.current = null;
    }

    if (ecoOverlay === "off" || !ecoGridGeoJson) return;

    const filteredFeatures = ecoGridGeoJson.features.filter((f) => {
      const p = f.properties;
      const matchUnit =
        !selectedUnitGid ||
        selectedUnitGid === provinceUnitGid ||
        p.unit_gid === selectedUnitGid;
      if (!matchUnit) return false;
      if (ecoOverlay === "hotspots") return p.is_eco_hotspot;
      return true;
    });

    const getYearMetrics = (p: EcoGridFeatureProperties, y: number) => {
      const ndviByY: Record<number, number | undefined> = {
        2020: p.ndvi_2020,
        2021: p.ndvi_2021,
        2022: p.ndvi_2022,
        2023: p.ndvi_2023,
        2024: p.ndvi_2024,
        2025: p.ndvi_2025,
      };
      const ndviCur = ndviByY[y] ?? p.ndvi_2025;
      const ehiCur =
        y === 2025
          ? p.ehi_score
          : Math.max(0, Math.min(100, p.ehi_score + (ndviCur - p.ndvi_2025) * 90));
      const statusCur =
        ehiCur >= 75 ? "Tốt" : ehiCur >= 60 ? "Khá" : ehiCur >= 45 ? "Trung bình" : "Yếu";
      return { ndviCur, ehiCur, statusCur };
    };

    const yNow = yearRef.current;
    const eLayer = L.geoJSON(
      { type: "FeatureCollection", features: filteredFeatures } as GeoJSON.FeatureCollection,
      {
        style: (feature) => {
          const p = feature?.properties as EcoGridFeatureProperties | undefined;
          if (ecoOverlay === "hotspots") {
            const severe = (p?.ndvi_delta_20_25 ?? 0) <= -0.12;
            return {
              renderer: canvasRendererRef.current ?? undefined,
              color: severe ? "#701a75" : "#9d174d",
              weight: 0.6,
              fillColor: severe ? "#a21caf" : "#ec4899",
              fillOpacity: severe ? 0.78 : 0.6,
            };
          }
          const ehi = p ? getYearMetrics(p, yNow).ehiCur : 50;
          const fillColor =
            ehi >= 75 ? "#15803d" : ehi >= 60 ? "#65a30d" : ehi >= 45 ? "#f59e0b" : "#dc2626";
          return {
            renderer: canvasRendererRef.current ?? undefined,
            color: fillColor,
            weight: 0.2,
            fillColor,
            fillOpacity: 0.62,
          };
        },
        onEachFeature: (feature, layer) => {
          const p = feature.properties as EcoGridFeatureProperties;
          const { ndviCur, ehiCur, statusCur } = getYearMetrics(p, yNow);
          const sign = p.ndvi_delta_20_25 >= 0 ? "+" : "";
          layer.bindTooltip(
            `<div style="font-size:11px;line-height:1.35">
              <strong>Ô sinh thái ${p.cell_code} (${p.unit_name})</strong><br/>
              Chỉ báo EHI (${yNow}): <strong>${ehiCur.toFixed(1)} / 100</strong> (${statusCur})<br/>
              NDVI (${yNow}): <strong>${ndviCur.toFixed(3)}</strong> • 20→25: <strong>${sign}${p.ndvi_delta_20_25.toFixed(3)}</strong>
            </div>`,
            { sticky: true, direction: "top" }
          );
        },
      }
    ).addTo(map);
    eLayer.bringToFront();

    ecoLayerRef.current = eLayer;
  }, [ecoOverlay, ecoGridGeoJson, selectedUnitGid, provinceUnitGid]);

  // Cap nhat mau sac & tooltip lop Suc khoe EHI tuc thi (<5ms) khi doi nam
  useEffect(() => {
    const eLayer = ecoLayerRef.current;
    if (!eLayer || ecoOverlay === "off") return;

    const getYearMetrics = (p: EcoGridFeatureProperties, y: number) => {
      const ndviByY: Record<number, number | undefined> = {
        2020: p.ndvi_2020,
        2021: p.ndvi_2021,
        2022: p.ndvi_2022,
        2023: p.ndvi_2023,
        2024: p.ndvi_2024,
        2025: p.ndvi_2025,
      };
      const ndviCur = ndviByY[y] ?? p.ndvi_2025;
      const ehiCur =
        y === 2025
          ? p.ehi_score
          : Math.max(0, Math.min(100, p.ehi_score + (ndviCur - p.ndvi_2025) * 90));
      const statusCur =
        ehiCur >= 75 ? "Tốt" : ehiCur >= 60 ? "Khá" : ehiCur >= 45 ? "Trung bình" : "Yếu";
      return { ndviCur, ehiCur, statusCur };
    };

    if (ecoOverlay === "ehi") {
      eLayer.setStyle((feature) => {
        const p = feature?.properties as EcoGridFeatureProperties | undefined;
        const ehi = p ? getYearMetrics(p, year).ehiCur : 50;
        const fillColor =
          ehi >= 75 ? "#15803d" : ehi >= 60 ? "#65a30d" : ehi >= 45 ? "#f59e0b" : "#dc2626";
        return {
          color: fillColor,
          weight: 0.2,
          fillColor,
          fillOpacity: 0.62,
        };
      });
      eLayer.eachLayer((subLayer) => {
        const feat = (subLayer as L.GeoJSON & { feature?: GeoJSON.Feature }).feature;
        const p = feat?.properties as EcoGridFeatureProperties | undefined;
        if (!p) return;
        const { ndviCur, ehiCur, statusCur } = getYearMetrics(p, year);
        const sign = p.ndvi_delta_20_25 >= 0 ? "+" : "";
        subLayer.setTooltipContent(
          `<div style="font-size:11px;line-height:1.35">
            <strong>Ô sinh thái ${p.cell_code} (${p.unit_name})</strong><br/>
            Chỉ báo EHI (${year}): <strong>${ehiCur.toFixed(1)} / 100</strong> (${statusCur})<br/>
            NDVI (${year}): <strong>${ndviCur.toFixed(3)}</strong> • 20→25: <strong>${sign}${p.ndvi_delta_20_25.toFixed(3)}</strong>
          </div>`
        );
      });
    }
    eLayer.bringToFront();
  }, [year, ecoOverlay]);

  // Thu phong khi chon don vi hanh chinh
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!selectedUnitGid || selectedUnitGid === provinceUnitGid) {
      map.fitBounds(DONGNAI_BOUNDS, { padding: [20, 20], animate: true });
      return;
    }

    const found = districtsGeoJson?.features.find(
      (f) => f.properties.unit_gid === selectedUnitGid
    );
    if (found) {
      const { min_lat, min_lng, max_lat, max_lng } = found.properties;
      map.fitBounds(
        [
          [min_lat, min_lng],
          [max_lat, max_lng],
        ],
        { padding: [36, 36], animate: true }
      );
    }
  }, [selectedUnitGid, provinceUnitGid, districtsGeoJson]);

  // Danh sach ket qua tim kiem cuc bo (11 huyen/TP + dia danh trong diem)
  const localSuggestions = useMemo<SearchResultItem[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const distItems: SearchResultItem[] = (districtsGeoJson?.features || []).map((f) => ({
      id: `dist-${f.properties.unit_gid}`,
      label: `${f.properties.unit_type} ${f.properties.unit_name}`,
      sublabel: `Hành chính • Hạng #${f.properties.rank} biến động (${f.properties.changed_pct.toFixed(1)}%)`,
      unitGid: f.properties.unit_gid,
    }));
    const landmarkItems: SearchResultItem[] = KEY_LANDMARKS.map((lm, i) => ({
      id: `lm-${i}`,
      label: lm.name,
      sublabel: "Địa điểm tiêu biểu tỉnh Đồng Nai",
      lat: lm.lat,
      lng: lm.lng,
      zoom: lm.zoom,
    }));

    const all = [...distItems, ...landmarkItems];
    if (!q) return all.slice(0, 7);
    return all.filter(
      (it) =>
        it.label.toLowerCase().includes(q) || it.sublabel.toLowerCase().includes(q)
    );
  }, [searchQuery, districtsGeoJson]);

  // Tu dong tim kiem duong pho/song ho PostGIS + dia danh/phuong xa OSM Dong Nai (debounce 350ms)
  useEffect(() => {
    const q = searchQuery.trim();
    if (!searchExpanded || q.length < 2) {
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearchingRemote(true);
      try {
        const [pgRes, nomRes] = await Promise.all([
          fetch(`/api/search?q=${encodeURIComponent(q)}`).then((r) =>
            r.ok ? r.json() : { results: [] }
          ),
          fetch(
            `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=8&countrycodes=vn` +
              `&viewbox=106.70,11.60,107.60,10.50&bounded=1&q=${encodeURIComponent(q + ", Đồng Nai")}`,
            { headers: { "Accept-Language": "vi" } }
          ).then((r) => (r.ok ? r.json() : [])),
        ]);

        if (cancelled) return;
        const pgItems: SearchResultItem[] = Array.isArray(pgRes?.results)
          ? pgRes.results
          : [];
        setDbResults(pgItems);

        const nomRows = Array.isArray(nomRes)
          ? (nomRes as { place_id: number; display_name: string; lat: string; lon: string }[])
          : [];
        setRemoteResults(
          nomRows.map((r) => ({
            id: `osm-${r.place_id}`,
            label: r.display_name.split(",")[0],
            sublabel: r.display_name,
            lat: Number(r.lat),
            lng: Number(r.lon),
            zoom: 15,
          }))
        );
      } catch (e) {
        console.error("Search error:", e);
      } finally {
        if (!cancelled) setSearchingRemote(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, searchExpanded]);

  const handleSelectSearchItem = (item: SearchResultItem) => {
    const map = mapRef.current;
    setSearchExpanded(false);
    if (item.unitGid) {
      onSelectUnit(item.unitGid);
      return;
    }
    if (map && item.lat !== undefined && item.lng !== undefined) {
      if (searchMarkerRef.current) map.removeLayer(searchMarkerRef.current);
      const pin = L.divIcon({
        className: "search-pin",
        html: `<div style="width:18px;height:18px;border-radius:9999px;background:#dc2626;border:3px solid #ffffff;box-shadow:0 2px 10px rgba(0,0,0,0.45);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      searchMarkerRef.current = L.marker([item.lat, item.lng], { icon: pin })
        .bindPopup(`<strong>${item.label}</strong><br/><span style="font-size:11px;color:#475569">${item.sublabel}</span>`)
        .addTo(map)
        .openPopup();
      map.flyTo([item.lat, item.lng], item.zoom ?? 14, { duration: 0.9 });
    }
  };

  const toggleMeasure = (next: MeasureMode) => {
    setMeasurePoints([]);
    setSpatialTool("off");
    setProfileResult(null);
    setMeasureMode((cur) => (cur === next ? "off" : next));
  };

  const toggleSpatialTool = (next: SpatialToolMode) => {
    setMeasureMode("off");
    setMeasurePoints([]);
    if (profileHoverMarkerRef.current && mapRef.current) {
      mapRef.current.removeLayer(profileHoverMarkerRef.current);
      profileHoverMarkerRef.current = null;
    }
    setSpatialTool((cur) => {
      if (cur === next) {
        setProfileResult(null);
        return "off";
      }
      return next;
    });
  };

  const handleRunAoiPolygon = () => {
    if (aoiVertices.length < 3) return;
    const ring: GeoJSON.Position[] = aoiVertices.map((p) => [
      Number(p.lng.toFixed(6)),
      Number(p.lat.toFixed(6)),
    ]);
    ring.push(ring[0]);
    const poly: GeoJSON.Polygon = { type: "Polygon", coordinates: [ring] };
    void runAoiGeoJson(poly, `Vùng tự vẽ (${aoiVertices.length} đỉnh)`, false);
  };

  const handleRunAoiPreset = (preset: AoiPreset) => {
    setAoiSubMode("radius");
    setAoiRadiusKm(preset.radiusKm);
    setAoiVertices([]);
    const circlePoly = makeGeodesicCirclePolygon(preset.lat, preset.lng, preset.radiusKm);
    void runAoiGeoJson(circlePoly, preset.label, true);
  };

  const handleUploadAoiFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as GeoJSON.GeoJsonObject;
      setAoiVertices([]);
      void runAoiGeoJson(parsed, `File: ${file.name}`, true);
    } catch {
      setAoiError("File không đúng định dạng JSON/GeoJSON hợp lệ.");
    }
  };

  const runProfileCoords = async (pts: L.LatLng[], title: string, fitLine = false) => {
    if (pts.length < 2) return;
    setProfileTitle(title);
    setProfileError(null);
    setProfileLoading(true);
    try {
      if (fitLine && mapRef.current) {
        const b = L.latLngBounds(pts);
        if (b.isValid()) mapRef.current.fitBounds(b, { padding: [60, 60], animate: true });
      }
      const coordinates = pts.map((p) => [Number(p.lng.toFixed(6)), Number(p.lat.toFixed(6))]);
      const res = await fetch("/api/spatial/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coordinates, samples: 48 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileError(data?.error || "Không trích xuất được mặt cắt.");
        setProfileResult(null);
      } else {
        setProfileResult(data as SpatialProfileResponse);
      }
    } catch {
      setProfileError("Lỗi kết nối API mặt cắt địa hình PostGIS.");
      setProfileResult(null);
    } finally {
      setProfileLoading(false);
    }
  };

  const handleRunProfilePreset = (preset: ProfilePreset) => {
    const pts = preset.points.map(([lat, lng]) => L.latLng(lat, lng));
    setProfilePoints(pts);
    void runProfileCoords(pts, preset.label, true);
  };

  const handleHoverProfilePoint = (pt: ProfileSamplePoint | null) => {
    const map = mapRef.current;
    if (!map) return;
    if (!pt) {
      if (profileHoverMarkerRef.current) {
        map.removeLayer(profileHoverMarkerRef.current);
        profileHoverMarkerRef.current = null;
      }
      return;
    }
    if (!profileHoverMarkerRef.current) {
      profileHoverMarkerRef.current = L.circleMarker([pt.lat, pt.lng], {
        radius: 8,
        color: "#ffffff",
        weight: 3,
        fillColor: "#0284c7",
        fillOpacity: 1,
      }).addTo(map);
    } else {
      profileHoverMarkerRef.current.setLatLng([pt.lat, pt.lng]);
    }
  };

  const toggleFullscreen = async () => {
    if (!shellRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await shellRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (e) {
      console.error("Fullscreen error:", e);
    }
  };

  const resetView = () => {
    mapRef.current?.fitBounds(DONGNAI_BOUNDS, { padding: [20, 20], animate: true });
  };

  const combinedResults = useMemo(() => {
    const q = searchQuery.trim();
    if (q.length < 2) return localSuggestions;
    const seen = new Set<string>();
    const merged: SearchResultItem[] = [];
    for (const item of [...localSuggestions, ...dbResults, ...remoteResults]) {
      const k = `${item.label.toLowerCase()}-${item.lat?.toFixed(3) ?? item.unitGid ?? ""}`;
      if (!seen.has(k)) {
        seen.add(k);
        merged.push(item);
      }
    }
    return merged.slice(0, 14);
  }, [searchQuery, localSuggestions, dbResults, remoteResults]);

  return (
    <div ref={shellRef} className="relative h-full w-full overflow-hidden bg-slate-100">
      <div ref={containerRef} className="h-full w-full z-0" />

      {/* Bao hieu nhe khi WMS dang tai o anh nam moi */}
      {wmsLoading && (
        <div className="pointer-events-none absolute top-3 left-1/2 z-[462] -translate-x-1/2 flex items-center gap-1.5 rounded-full border border-sky-200 bg-white/95 px-3 py-1 text-[11px] font-semibold text-sky-700 shadow-md backdrop-blur">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />
          Đang tải {layerMode === "landcover" ? `lớp phủ ${year}` : "bản đồ biến động"}...
        </div>
      )}

      {/* Cong cu tim kiem thu gon duoc (khi khong dung thu thanh nut kinh lup gon) */}
      <div className="absolute top-3 left-3 z-[465]">
        {!searchExpanded ? (
          <button
            onClick={() => setSearchExpanded(true)}
            title="Tìm đường phố, phường/xã, huyện/TP, KCN tại Đồng Nai"
            className="flex h-9 items-center gap-1.5 rounded-full border border-slate-300 bg-white/95 px-3 text-xs font-semibold text-slate-700 shadow-md backdrop-blur transition hover:border-sky-500 hover:text-sky-700"
          >
            <Search className="h-4 w-4 text-sky-600" />
            <span className="hidden sm:inline">Tìm đường, địa danh...</span>
          </button>
        ) : (
          <div className="w-72 sm:w-80">
            <div className="flex items-center rounded-xl border border-sky-400 bg-white/98 px-2.5 py-2 shadow-lg backdrop-blur">
              <Search className="mr-2 h-4 w-4 shrink-0 text-sky-600" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  if (val.trim().length < 2) {
                    setDbResults([]);
                    setRemoteResults([]);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setSearchExpanded(false);
                }}
                placeholder="Nhập tên đường, xã/phường, KCN, huyện..."
                className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400"
              />
              {searchingRemote && (
                <Loader2 className="ml-1 h-3.5 w-3.5 shrink-0 animate-spin text-sky-600" />
              )}
              {searchQuery && (
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setDbResults([]);
                    setRemoteResults([]);
                    if (searchMarkerRef.current && mapRef.current) {
                      mapRef.current.removeLayer(searchMarkerRef.current);
                      searchMarkerRef.current = null;
                    }
                  }}
                  className="ml-1 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  title="Xóa từ khóa"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                onClick={() => setSearchExpanded(false)}
                className="ml-1 rounded-md bg-slate-100 p-1 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                title="Thu gọn thanh tìm kiếm"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-1 max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white/98 py-1 shadow-xl">
              {combinedResults.length === 0 ? (
                <div className="px-3 py-3 text-center text-[11px] text-slate-400">
                  {searchingRemote
                    ? "Đang tìm đường phố & địa danh Đồng Nai..."
                    : "Không tìm thấy địa danh phù hợp tại Đồng Nai."}
                </div>
              ) : (
                combinedResults.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleSelectSearchItem(item)}
                    className="flex w-full flex-col border-b border-slate-50 px-3 py-1.5 text-left last:border-0 hover:bg-sky-50"
                  >
                    <span className="text-xs font-semibold text-slate-800">{item.label}</span>
                    <span className="truncate text-[10px] text-slate-500">{item.sublabel}</span>
                  </button>
                ))
              )}
              <button
                onClick={() => setSearchExpanded(false)}
                className="w-full border-t border-slate-100 py-1.5 text-center text-[10.5px] font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800"
              >
                Thu gọn tìm kiếm
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Thanh keo rem so sanh 2 nam (Swipe) */}
      {compareMode && layerMode === "landcover" && (
        <>
          <div
            className="pointer-events-none absolute top-0 bottom-0 z-[450] w-0.5 bg-white shadow-[0_0_10px_rgba(0,0,0,0.6)]"
            style={{ left: `${splitPct}%` }}
          >
            <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-sky-600 text-xs font-bold text-white shadow-lg">
              ⇄
            </div>
          </div>

          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-[458] flex items-center gap-3 rounded-full border border-slate-200 bg-white/95 px-4 py-1.5 shadow-md backdrop-blur">
            <span className="rounded bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white">
              Trái: {year}
            </span>
            <input
              type="range"
              min={5}
              max={95}
              value={splitPct}
              onChange={(e) => setSplitPct(Number(e.target.value))}
              className="w-28 sm:w-36 accent-sky-600 cursor-ew-resize"
              aria-label="Thanh kéo so sánh 2 năm"
            />
            <span className="rounded bg-sky-600 px-2 py-0.5 text-xs font-semibold text-white">
              Phải: {compareYear}
            </span>
          </div>
        </>
      )}

      {/* Cum nut cong cu ben phai: Reset view, Toan man hinh, Do khoang cach, Do dien tich */}
      <div className="absolute top-[86px] right-[10px] z-[450] flex flex-col gap-1.5">
        <button
          onClick={resetView}
          title="Thu phóng toàn tỉnh Đồng Nai"
          className="flex h-8 w-8 items-center justify-center rounded border-2 border-slate-300/80 bg-white text-slate-700 shadow hover:bg-slate-50"
        >
          <Navigation className="h-4 w-4" />
        </button>
        <button
          onClick={toggleFullscreen}
          title={isFullscreen ? "Thoát toàn màn hình" : "Xem bản đồ toàn màn hình"}
          className="flex h-8 w-8 items-center justify-center rounded border-2 border-slate-300/80 bg-white text-slate-700 shadow hover:bg-slate-50"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
        <button
          onClick={() => toggleMeasure("distance")}
          title="Đo khoảng cách trên bản đồ"
          className={`flex h-8 w-8 items-center justify-center rounded border-2 shadow transition ${
            measureMode === "distance"
              ? "border-red-600 bg-red-600 text-white"
              : "border-slate-300/80 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Ruler className="h-4 w-4" />
        </button>
        <button
          onClick={() => toggleMeasure("area")}
          title="Đo diện tích vùng trên bản đồ"
          className={`flex h-8 w-8 items-center justify-center rounded border-2 shadow transition ${
            measureMode === "area"
              ? "border-sky-600 bg-sky-600 text-white"
              : "border-slate-300/80 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Pentagon className="h-4 w-4" />
        </button>

        <div className="my-0.5 h-px w-8 bg-slate-300/80" />

        <button
          onClick={() => toggleSpatialTool("aoi")}
          title="Khoanh vùng AOI phân tích không gian PostGIS (Bán kính / Vẽ vùng / GeoJSON)"
          className={`flex h-8 w-8 items-center justify-center rounded border-2 shadow transition ${
            spatialTool === "aoi"
              ? "border-indigo-600 bg-indigo-600 text-white"
              : "border-slate-300/80 bg-white text-indigo-700 hover:bg-indigo-50"
          }`}
        >
          <ScanSearch className="h-4 w-4" />
        </button>
        <button
          onClick={() => toggleSpatialTool("profile")}
          title="Mặt cắt dọc tuyến (Địa hình DEM + Công trình 3D + Phủ xanh NDVI)"
          className={`flex h-8 w-8 items-center justify-center rounded border-2 shadow transition ${
            spatialTool === "profile"
              ? "border-emerald-600 bg-emerald-600 text-white"
              : "border-slate-300/80 bg-white text-emerald-700 hover:bg-emerald-50"
          }`}
        >
          <Activity className="h-4 w-4" />
        </button>
      </div>

      {/* Panel Phan tich khong gian vung AOI (PostGIS ST_Intersects) */}
      {spatialTool === "aoi" && (
        <AoiAnalysisPanel
          subMode={aoiSubMode}
          onChangeSubMode={(m) => {
            setAoiSubMode(m);
            setAoiVertices([]);
            setAoiError(null);
          }}
          radiusKm={aoiRadiusKm}
          onChangeRadiusKm={setAoiRadiusKm}
          polygonVertexCount={aoiVertices.length}
          loading={aoiLoading}
          error={aoiError}
          result={aoiResult}
          aoiTitle={aoiTitle}
          onUndoVertex={() => setAoiVertices((pts) => pts.slice(0, -1))}
          onRunPolygon={handleRunAoiPolygon}
          onRunPreset={handleRunAoiPreset}
          onUploadGeoJson={(f) => void handleUploadAoiFile(f)}
          onClear={() => {
            setAoiVertices([]);
            setAoiGeoJson(null);
            setAoiResult(null);
            setAoiError(null);
          }}
          onClose={() => {
            setSpatialTool("off");
            setAoiVertices([]);
            setAoiGeoJson(null);
            setAoiResult(null);
            setAoiError(null);
          }}
        />
      )}

      {/* Hop dieu khien & Bieu do Mat cat doc tuyen */}
      {spatialTool === "profile" && (
        <>
          <ProfileControlBox
            pointCount={profilePoints.length}
            loading={profileLoading}
            error={profileError}
            onUndo={() => setProfilePoints((pts) => pts.slice(0, -1))}
            onRun={() => void runProfileCoords(profilePoints, "Mặt cắt tuyến tự vẽ", false)}
            onRunPreset={handleRunProfilePreset}
            onClear={() => {
              setProfilePoints([]);
              setProfileResult(null);
              setProfileError(null);
              handleHoverProfilePoint(null);
            }}
            onClose={() => {
              setSpatialTool("off");
              setProfilePoints([]);
              setProfileResult(null);
              setProfileError(null);
              handleHoverProfilePoint(null);
            }}
          />
          {profileResult && (
            <ProfileChartDrawer
              data={profileResult}
              title={profileTitle}
              onHoverPoint={handleHoverProfilePoint}
              onClose={() => {
                setProfileResult(null);
                handleHoverProfilePoint(null);
              }}
            />
          )}
        </>
      )}

      {/* Hop ket qua do dac khi bat cong cu do */}
      {measureMode !== "off" && (
        <div className="absolute top-14 left-3 z-[460] w-72 rounded-xl border border-sky-200 bg-white/96 p-3 text-xs text-slate-800 shadow-lg backdrop-blur">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-bold text-sky-800">
              {measureMode === "distance" ? "Công cụ đo khoảng cách" : "Công cụ đo diện tích"}
            </span>
            <button
              onClick={() => {
                setMeasureMode("off");
                setMeasurePoints([]);
              }}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            Bấm lần lượt các điểm trên bản đồ ({measurePoints.length} điểm đã chọn).
          </p>
          <div className="mt-2 rounded-lg bg-slate-50 p-2 font-mono text-xs">
            {measureMode === "distance" ? (
              <div>
                Chiều dài:{" "}
                <strong className="text-red-700">{formatDistance(measureSummary.totalDist)}</strong>
              </div>
            ) : (
              <>
                <div>
                  Diện tích:{" "}
                  <strong className="text-sky-700">
                    {measurePoints.length >= 3
                      ? formatArea(measureSummary.areaSqm)
                      : "Chọn ≥ 3 điểm"}
                  </strong>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Chu vi tạm tính: {formatDistance(measureSummary.totalDist)}
                </div>
              </>
            )}
          </div>
          <div className="mt-2 flex gap-1.5">
            <button
              onClick={() => setMeasurePoints((pts) => pts.slice(0, -1))}
              disabled={measurePoints.length === 0}
              className="flex flex-1 items-center justify-center gap-1 rounded border border-slate-200 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <Undo2 className="h-3 w-3" /> Hoàn tác
            </button>
            <button
              onClick={() => setMeasurePoints([])}
              disabled={measurePoints.length === 0}
              className="flex flex-1 items-center justify-center gap-1 rounded border border-red-200 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40"
            >
              <Trash2 className="h-3 w-3" /> Xóa đo
            </button>
          </div>
        </div>
      )}

      {/* Hop truy van diem toa do (Identify 10m) */}
      {(identifyLoading || identifyData) && measureMode === "off" && spatialTool === "off" && (
        <div className="absolute top-14 left-3 z-[460] w-72 sm:w-76 rounded-xl border border-slate-200 bg-white/96 p-3.5 text-slate-800 shadow-xl backdrop-blur">
          <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-sky-700">
              <MapPin className="h-4 w-4" />
              Truy vấn điểm tọa độ
            </div>
            <button
              onClick={() => {
                setIdentifyData(null);
                if (markerRef.current && mapRef.current) {
                  mapRef.current.removeLayer(markerRef.current);
                  markerRef.current = null;
                }
              }}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {identifyLoading ? (
            <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-sky-600" />
              Đang truy vấn PostGIS &amp; GeoServer (10 m)...
            </div>
          ) : identifyData ? (
            <div className="space-y-2 text-xs">
              <div className="text-[11px] text-slate-500">
                Tọa độ: {identifyData.lat.toFixed(5)}°N, {identifyData.lng.toFixed(5)}°E
              </div>

              {identifyData.district ? (
                <div className="rounded-lg bg-slate-50 p-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      {identifyData.district.unit_type} {identifyData.district.unit_name}
                    </span>
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                      Hạng #{identifyData.district.rank}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-600">
                    Biến động 2020–2025:{" "}
                    <strong className="text-red-600">
                      {identifyData.district.changed_pct.toFixed(2)}%
                    </strong>{" "}
                    | Đô thị mới:{" "}
                    <strong>+{identifyData.district.urban_new_ha.toLocaleString("vi-VN")} ha</strong>
                  </div>
                  {identifyData.district.unit_gid !== selectedUnitGid && (
                    <button
                      onClick={() => onSelectUnit(identifyData.district!.unit_gid)}
                      className="mt-1.5 w-full rounded bg-sky-600 py-1 text-[11px] font-medium text-white hover:bg-sky-700"
                    >
                      Chọn xem riêng {identifyData.district.unit_name}
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded bg-slate-100 p-2 text-slate-500">
                  Điểm nằm ngoài ranh giới tỉnh Đồng Nai.
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <div className="rounded border border-slate-100 p-2">
                  <div className="text-[10px] text-slate-500">Lớp phủ năm 2020</div>
                  {identifyData.landcover2020 ? (
                    <div className="mt-1 flex items-center gap-1.5 font-semibold">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: identifyData.landcover2020.color }}
                      />
                      <span className="leading-tight">{identifyData.landcover2020.name}</span>
                    </div>
                  ) : (
                    <span className="text-slate-400">Không có dữ liệu</span>
                  )}
                </div>
                <div className="rounded border border-slate-100 p-2">
                  <div className="text-[10px] text-slate-500">Lớp phủ năm {identifyData.year}</div>
                  {identifyData.landcover ? (
                    <div className="mt-1 flex items-center gap-1.5 font-semibold">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: identifyData.landcover.color }}
                      />
                      <span className="leading-tight">{identifyData.landcover.name}</span>
                    </div>
                  ) : (
                    <span className="text-slate-400">Không có dữ liệu</span>
                  )}
                </div>
              </div>

              {identifyData.change && (
                <div className="flex items-center justify-between rounded border border-slate-100 px-2.5 py-1.5">
                  <span className="text-[11px] text-slate-500">Biến động 20–25:</span>
                  <span
                    className="rounded px-2 py-0.5 text-[11px] font-semibold text-white"
                    style={{ backgroundColor: identifyData.change.color }}
                  >
                    {identifyData.change.name}
                  </span>
                </div>
              )}

              {identifyData.hotspot && (
                <div className="rounded-lg border border-red-200 bg-red-50/80 p-2 text-[11px] text-red-900">
                  <div className="font-bold">
                    Ô điểm nóng 1 km (#{identifyData.hotspot.cell_id}) —{" "}
                    {identifyData.hotspot.hotspot_level} ({identifyData.hotspot.changed_pct.toFixed(1)}%)
                  </div>
                  <div className="mt-0.5 text-red-700">
                    Đô thị mới: +{identifyData.hotspot.urban_gain_ha} ha | Mất rừng/CLN:{" "}
                    {identifyData.hotspot.forest_loss_ha} ha
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* Toa do con tro chuot */}
      <div className="pointer-events-none absolute bottom-8 left-3 z-[450] flex items-center gap-1.5 rounded bg-slate-900/80 px-2.5 py-1 text-[11px] font-mono text-white shadow">
        <Crosshair className="h-3.5 w-3.5 text-sky-400" />
        {cursorCoords
          ? `${cursorCoords.lat.toFixed(5)}°N, ${cursorCoords.lng.toFixed(5)}°E | ${
              spatialTool === "aoi"
                ? aoiSubMode === "radius"
                  ? `AOI: bấm chọn tâm bán kính ${aoiRadiusKm} km`
                  : "AOI: bấm vẽ các đỉnh vùng"
                : spatialTool === "profile"
                ? "Mặt cắt: bấm chọn các điểm tuyến"
                : measureMode === "off"
                ? "Bấm bản đồ truy vấn 10m"
                : "Đang ở chế độ đo đạc"
            }`
          : "Di chuyển chuột trên bản đồ Đồng Nai"}
      </div>

      {/* Bang chu giai goc duoi phai (thu gon duoc de khong che ban do) */}
      <div className="absolute bottom-4 right-3 z-[450] w-52 rounded-xl border border-slate-200 bg-white/95 text-xs text-slate-800 shadow-lg backdrop-blur">
        <button
          onClick={() => setLegendExpanded((v) => !v)}
          className="flex w-full items-center justify-between px-3 py-2 font-bold text-slate-900"
        >
          <span className="flex items-center gap-1.5 truncate">
            <Layers className="h-3.5 w-3.5 shrink-0 text-sky-600" />
            {layerMode === "landcover"
              ? `Chú giải (${year})`
              : "Biến động (20–25)"}
          </span>
          {legendExpanded ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          )}
        </button>

        {legendExpanded && (
          <div className="border-t border-slate-100 px-3 pb-2.5 pt-2">
            <div className="space-y-1">
              {layerMode === "landcover"
                ? classes.map((c) => (
                    <div key={c.class_id} className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 shrink-0 rounded-sm border border-black/10"
                        style={{ backgroundColor: c.color_hex }}
                      />
                      <span className="truncate text-[11px]">{c.class_name}</span>
                    </div>
                  ))
                : CHANGE_LEGEND.map((c) => (
                    <div key={c.id} className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 shrink-0 rounded-sm border border-black/10"
                        style={{ backgroundColor: c.color }}
                      />
                      <span className="truncate text-[11px]">{c.name}</span>
                    </div>
                  ))}
            </div>

            {(showRoads || showWater) && (
              <div className="mt-2 border-t border-slate-200 pt-2 space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Nền tham khảo OSM
                </div>
                {showRoads && (
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="h-0.5 w-4 rounded bg-orange-500 border border-amber-900" />
                    <span>Giao thông chính</span>
                  </div>
                )}
                {showWater && (
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="h-2.5 w-4 rounded-sm border border-sky-700 bg-sky-400/40" />
                    <span>Sông ngòi &amp; Hồ</span>
                  </div>
                )}
              </div>
            )}

            {ecoOverlay !== "off" && (
              <div className="mt-2 border-t border-slate-200 pt-2">
                <div className="mb-1 text-[11px] font-semibold text-emerald-800">
                  {ecoOverlay === "hotspots"
                    ? "Điểm nóng suy giảm (20–25)"
                    : `Chỉ báo Sinh thái EHI (${year})`}
                </div>
                {ecoOverlay === "hotspots" ? (
                  <div className="flex items-center gap-2 text-[10px]">
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#a21caf]" /> ≤-0,12
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#ec4899]" /> -0,12→-0,07
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1 text-[10px]">
                    <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#15803d]" /> Tốt (≥75)</span>
                    <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#65a30d]" /> Khá (60–75)</span>
                    <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#f59e0b]" /> TB (45–60)</span>
                    <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#dc2626]" /> Yếu (&lt;45)</span>
                  </div>
                )}
              </div>
            )}

            {showHotspots && (
              <div className="mt-2 border-t border-slate-200 pt-2">
                <div className="mb-1 text-[11px] font-semibold text-slate-700">
                  Điểm nóng 1 km (&ge;{hotspotMinPct}%)
                </div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#b71c1c]" /> &ge;60%
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#f57c00]" /> 40–60%
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#fbc02d]" /> 25–40%
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
