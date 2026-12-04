export interface LandcoverClass {
  class_id: number;
  class_code: string;
  class_name: string;
  color_hex: string;
  description: string;
}

export interface AdminUnit {
  unit_gid: string;
  unit_name: string;
  unit_type: string;
  sort_order: number;
}

export interface DistrictRanking {
  rank: number;
  unit_gid: string;
  unit_name: string;
  unit_type: string;
  total_ha: number;
  changed_ha: number;
  changed_pct: number;
  urban_2020_ha: number;
  urban_2025_ha: number;
  urban_new_ha: number;
  urban_net_ha: number;
  forest_net_ha: number;
}

export interface ModelEvaluation {
  model_code: string;
  model_name: string;
  is_selected: boolean;
  train_samples: number;
  val_samples: number;
  runtime_sec: number;
  oa_pct: number;
  kappa: number;
  macro_f1_pct: number;
  f1_built_pct: number;
  f1_agri_pct: number;
  f1_forest_pct: number;
  f1_water_pct: number;
  f1_bare_pct: number;
}

export interface HotspotSummary {
  total_cells: number;
  very_high_cells: number;
  high_cells: number;
  medium_cells: number;
}

export interface OverviewResponse {
  classes: LandcoverClass[];
  units: AdminUnit[];
  provinceUnitGid: string;
  ranking: DistrictRanking[];
  models: ModelEvaluation[];
  hotspotSummary: HotspotSummary;
}

export interface AreaStatRow {
  year: number;
  unit_gid: string;
  unit_name: string;
  unit_type: string;
  class_id: number;
  class_name: string;
  pixel_count: number;
  area_ha: number;
  area_pct: number;
}

export interface TransitionRow {
  year_from: number;
  year_to: number;
  unit_gid: string;
  unit_name: string;
  from_class: number;
  to_class: number;
  pixel_count: number;
  area_ha: number;
  pct_of_from: number;
}

export interface MarkovForecastRow {
  class_id: number;
  class_name: string;
  area_2025_ha: number;
  area_2030_ha: number;
  pct_2030: number;
  delta_25_30_ha: number;
}

export interface StatsResponse {
  unit_gid: string;
  unit_name: string;
  year_from: number;
  year_to: number;
  areaByYear: AreaStatRow[];
  transitions: TransitionRow[];
  forecast2030: MarkovForecastRow[];
}

export interface DistrictFeatureProperties extends DistrictRanking {
  gid: number;
  min_lng: number;
  min_lat: number;
  max_lng: number;
  max_lat: number;
}

export interface DistrictFeature {
  type: "Feature";
  geometry: GeoJSON.Geometry;
  properties: DistrictFeatureProperties;
}

export interface DistrictFeatureCollection {
  type: "FeatureCollection";
  features: DistrictFeature[];
}

export interface HotspotFeatureProperties {
  gid: number;
  cell_id: number;
  unit_gid: string;
  unit_name: string;
  valid_ha: number;
  changed_ha: number;
  changed_pct: number;
  hotspot_level: string;
  urban_gain_ha: number;
  forest_loss_ha: number;
}

export interface HotspotFeature {
  type: "Feature";
  geometry: GeoJSON.Geometry;
  properties: HotspotFeatureProperties;
}

export interface HotspotFeatureCollection {
  type: "FeatureCollection";
  count: number;
  features: HotspotFeature[];
}

export interface IdentifyResponse {
  lat: number;
  lng: number;
  year: number;
  district: {
    unit_gid: string;
    unit_name: string;
    unit_type: string;
    rank: number;
    total_ha: number;
    changed_ha: number;
    changed_pct: number;
    urban_new_ha: number;
    forest_net_ha: number;
  } | null;
  hotspot: HotspotFeatureProperties | null;
  landcover: { id: number; name: string; color: string } | null;
  landcover2020: { id: number; name: string; color: string } | null;
  change: { id: number; name: string; color: string } | null;
}

export type LayerMode = "landcover" | "change";
export type BasemapType = "light" | "osm" | "satellite" | "terrain";
export type CompareStyle = "off" | "swipe" | "split";
export type MeasureMode = "off" | "distance" | "area";
export type ViewMode = "2d" | "3d";
export type Metric3DMode = "landcover" | "volume" | "height" | "growth";

export interface CameraPreset3D {
  id: string;
  label: string;
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
}

export const CAMERA_PRESETS_3D: CameraPreset3D[] = [
  { id: "prov", label: "Toàn tỉnh", center: [107.16, 11.03], zoom: 9.2, pitch: 52, bearing: -14 },
  { id: "bh", label: "TP. Biên Hòa", center: [106.855, 10.955], zoom: 12.1, pitch: 60, bearing: -25 },
  { id: "lt", label: "Long Thành", center: [107.045, 10.79], zoom: 11.6, pitch: 58, bearing: -18 },
  { id: "nt", label: "Nhơn Trạch", center: [106.89, 10.72], zoom: 11.8, pitch: 58, bearing: 15 },
];
export type EcoOverlayMode = "off" | "hotspots" | "ehi";
export type EsvSchemeCode = "costanza_1997" | "costanza_2014";

export interface EcoNdviYearPoint {
  year: number;
  ndvi: number;
}

export interface EcoEsvYearPoint {
  year: number;
  total_mil_usd: number;
  forest_mil_usd: number;
  water_mil_usd: number;
  agri_mil_usd: number;
  bare_mil_usd: number;
}

export interface EcoSensitivityRow {
  class_id: number;
  class_name: string;
  biome_proxy: string;
  vc_usd_ha_yr: number;
  price_year: number;
  area_2025_ha: number;
  esv_2025_mil_usd: number;
  cs_value: number;
  citation: string;
  notes: string;
}

export interface EcoDistrictRow {
  unit_gid: string;
  unit_name: string;
  unit_type: string;
  ndvi_2020: number;
  ndvi_2025: number;
  ndvi_delta_20_25: number;
  avg_ehi_score: number;
  eco_hotspot_cells: number;
  severe_drop_cells: number;
  esv_2020_mil_usd: number;
  esv_2025_mil_usd: number;
  esv_delta_mil_usd: number;
}

export interface EcologyResponse {
  unit_gid: string;
  unit_name: string;
  scheme: EsvSchemeCode;
  scheme_name: string;
  price_year: number;
  summary: {
    avg_ehi_score: number;
    ndvi_2020: number;
    ndvi_2025: number;
    ndvi_delta_20_25: number;
    ndwi_2020: number;
    ndwi_2025: number;
    eco_hotspot_cells: number;
    severe_drop_cells: number;
    esv_2020_mil_usd: number;
    esv_2025_mil_usd: number;
    esv_delta_mil_usd: number;
    esv_delta_pct: number;
    forest_to_urban_ha: number;
    agri_to_urban_ha: number;
    urban_conversion_esv_loss_mil_usd: number;
    water_2020_ha: number;
    water_2025_ha: number;
  };
  ndviSeries: EcoNdviYearPoint[];
  esvSeries: EcoEsvYearPoint[];
  sensitivity: EcoSensitivityRow[];
  districts: EcoDistrictRow[];
}

export interface EcoGridFeatureProperties {
  gid: number;
  cell_code: string;
  unit_gid: string;
  unit_name: string;
  ndvi_2020: number;
  ndvi_2021: number;
  ndvi_2022: number;
  ndvi_2023: number;
  ndvi_2024: number;
  ndvi_2025: number;
  ndvi_delta_20_25: number;
  ndwi_2025: number;
  ehi_score: number;
  eco_status: string;
  is_eco_hotspot: boolean;
}

export type EcoGridFeatureCollection = GeoJSON.FeatureCollection<
  GeoJSON.Polygon,
  EcoGridFeatureProperties
>;

export interface Urban3DFeatureProperties {
  gid: number;
  cell_code: string;
  unit_gid: string;
  unit_name: string;
  unit_type: string;
  dem_m: number;
  h_2020: number;
  h_2021: number;
  h_2022: number;
  h_2023: number;
  h_2024: number;
  h_2025: number;
  p_2020: number;
  p_2023: number;
  p_2025: number;
  vol_2020: number;
  vol_2021: number;
  vol_2022: number;
  vol_2023: number;
  vol_2024: number;
  vol_2025: number;
  ghsl_v_2020: number;
  ghsl_v_2025: number;
  h_delta_20_23: number;
  vol_delta_20_25: number;
  vol_growth_pct: number;
  is_growth_zone: boolean;
}

export interface Urban3DDistrictSummary {
  unit_gid: string;
  unit_name: string;
  unit_type: string;
  active_cells: number;
  avg_h_2020: number;
  avg_h_2023: number;
  avg_h_2025: number;
  max_h_2023: number;
  vol_2020_mil_m3: number;
  vol_2023_mil_m3: number;
  vol_2025_mil_m3: number;
  ghsl_2020_mil_m3: number;
  ghsl_2025_mil_m3: number;
  growth_cells: number;
}

export interface Urban3DResponse {
  geojson: GeoJSON.FeatureCollection<GeoJSON.Polygon, Urban3DFeatureProperties>;
  byDistrict: Urban3DDistrictSummary[];
  provinceTotals: {
    active_cells: number;
    growth_cells: number;
    avg_h_by_year: Record<number, number>;
    vol_mil_m3_by_year: Record<number, number>;
    ghsl_2020_mil_m3: number;
    ghsl_2025_mil_m3: number;
  };
}