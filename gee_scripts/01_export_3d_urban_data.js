// =========================================================================
// BUOC 2.1 (CHANG 2 - 3D): KHAO SAT & XUAT DU LIEU CHIEU CAO + KHOI TICH
// CONG TRINH THUC TE CHO TINH DONG NAI TREN GOOGLE EARTH ENGINE
// -------------------------------------------------------------------------
// Nguon du lieu khoa hoc chinh thuc:
// 1. Google Open Buildings 2.5D Temporal V1 (2020-2023, 4m):
//    GOOGLE/Research/open-buildings-temporal/v1
//    -> building_height (m), building_presence (0-1)
// 2. JRC GHSL Built-up Volume R2023A (2020 & 2025, 100m):
//    JRC/GHSL/P2023A/GHS_BUILT_V/2020 & /2025
//    -> built_volume_total (m3 / o 100m)
// 3. Copernicus DEM GLO-30 (30m):
//    COPERNICUS/DEM/GLO30 -> DEM (cao do dia hinh tham khao, m)
//
// LUU Y KHOA HOC:
// - KHONG dung DEM dia hinh lam chieu cao cong trinh.
// - Du lieu chieu cao OB 2.5D co chuoi thuc do/uoc tinh 2020-2023;
//   moc 2024-2025 se duoc ket hop voi GHSL 2025 & Sentinel-2 (ghi ro mo phong).
// =========================================================================

// 1. Pham vi tinh Dong Nai (dem them 2km de khong mat vien; se cat chuan GADM 4.1 trong PostGIS)
var gaulDongNai = ee.FeatureCollection('FAO/GAUL/2015/level1')
  .filter(ee.Filter.eq('ADM0_NAME', 'Viet Nam'))
  .filter(ee.Filter.stringContains('ADM1_NAME', 'Dong Nai'));

var region = ee.Algorithms.If(
  gaulDongNai.size().gt(0),
  gaulDongNai.geometry().buffer(2000),
  ee.Geometry.Rectangle([106.70, 10.50, 107.60, 11.60])
);
region = ee.Geometry(region);

Map.centerObject(region, 10);
Map.addLayer(region, {color: '0284c7'}, 'Pham vi nghien cuu Dong Nai', false);

// 2. Ham lay lop chieu cao & mat do cong trinh Open Buildings 2.5D theo tung nam (2020-2023)
var obCol = ee.ImageCollection('GOOGLE/Research/open-buildings-temporal/v1')
  .filterBounds(region);

function getOpenBuildingsYear(year) {
  var yrCol = obCol.filterDate(year + '-01-01', year + '-12-31');
  var proj = yrCol.first().projection();
  var mosaic = yrCol.mosaic().clip(region).setDefaultProjection(proj);

  var presence = mosaic.select('building_presence').unmask(0);
  // Chi lay chieu cao tai cac pixel co xac suat hien dien cong trinh > 0.25
  var height = mosaic.select('building_height')
    .updateMask(presence.gt(0.25))
    .rename('ob_h_' + year);

  return ee.Image.cat([
    height,
    presence.rename('ob_p_' + year)
  ]);
}

var ob2020 = getOpenBuildingsYear(2020);
var ob2021 = getOpenBuildingsYear(2021);
var ob2022 = getOpenBuildingsYear(2022);
var ob2023 = getOpenBuildingsYear(2023);

// 3. Lay khoi tich xay dung GHSL R2023A (moc 2020 va 2025, 100m, don vi m3/pixel 100m)
var ghsl2020 = ee.Image('JRC/GHSL/P2023A/GHS_BUILT_V/2020')
  .select('built_volume_total')
  .unmask(0)
  .clip(region)
  .rename('ghsl_v_2020');

var ghsl2025 = ee.Image('JRC/GHSL/P2023A/GHS_BUILT_V/2025')
  .select('built_volume_total')
  .unmask(0)
  .clip(region)
  .rename('ghsl_v_2025');

// 4. Lay cao do dia hinh Copernicus DEM GLO-30 (chi de tham khao dia hinh)
var dem = ee.ImageCollection('COPERNICUS/DEM/GLO30')
  .filterBounds(region)
  .select('DEM')
  .mosaic()
  .clip(region)
  .rename('dem_m');

// Hien thi truc quan kiem chung ngay tren ban do GEE
Map.addLayer(
  ob2023.select('ob_h_2023'),
  {min: 3, max: 20, palette: ['#fef08a', '#f97316', '#dc2626', '#7f1d1d']},
  'Chieu cao cong trinh 2023 (OB 2.5D, m)',
  true
);
Map.addLayer(
  ghsl2025,
  {min: 0, max: 50000, palette: ['#f8fafc', '#fde047', '#f97316', '#b91c1c']},
  'Khoi tich xay dung 2025 (GHSL, m3/ha)',
  false
);

// 5. Tao luoi vuong 1 km x 1 km (EPSG:32648) phu toan tinh Dong Nai
var grid1km = region.coveringGrid('EPSG:32648', 1000);
print('Tong so o luoi 1km phu tinh Dong Nai:', grid1km.size());

// 6. Tinh chieu cao trung binh & mat do OB 2.5D (scale 30m cho tung o 1km)
var obStack = ee.Image.cat([ob2020, ob2021, ob2022, ob2023, dem]);
var obReduced = obStack.reduceRegions({
  collection: grid1km,
  reducer: ee.Reducer.mean(),
  scale: 30,
  tileScale: 4
});

// 7. Tinh tong khoi tich xay dung GHSL (m3) trong tung o 1km (scale 100m -> sum)
var ghslStack = ee.Image.cat([ghsl2020, ghsl2025]);
var fullGrid = ghslStack.reduceRegions({
  collection: obReduced,
  reducer: ee.Reducer.sum(),
  scale: 100,
  tileScale: 4
});

// 8. Gan toa do tam (lon, lat) & khung bao (min/max lon/lat) de dung cot 3D chuan xac
var exportFc = fullGrid.map(function(feat) {
  var geom = feat.geometry();
  var centroid = geom.centroid(1).coordinates();
  var bounds = ee.List(geom.bounds(1).coordinates().get(0));
  var sw = ee.List(bounds.get(0));
  var ne = ee.List(bounds.get(2));
  return ee.Feature(null, {
    lon: centroid.get(0),
    lat: centroid.get(1),
    min_lng: sw.get(0),
    min_lat: sw.get(1),
    max_lng: ne.get(0),
    max_lat: ne.get(1),
    ob_h_2020: feat.get('ob_h_2020'),
    ob_h_2021: feat.get('ob_h_2021'),
    ob_h_2022: feat.get('ob_h_2022'),
    ob_h_2023: feat.get('ob_h_2023'),
    ob_p_2020: feat.get('ob_p_2020'),
    ob_p_2021: feat.get('ob_p_2021'),
    ob_p_2022: feat.get('ob_p_2022'),
    ob_p_2023: feat.get('ob_p_2023'),
    ghsl_v_2020: feat.get('ghsl_v_2020'),
    ghsl_v_2025: feat.get('ghsl_v_2025'),
    dem_m: feat.get('dem_m')
  });
});

// 9. Xuat file CSV ve Google Drive (chi ~500 KB, chay khoang 1-2 phut)
Export.table.toDrive({
  collection: exportFc,
  description: 'dongnai_urban_3d_1km',
  folder: 'DongNai_WebGIS_3D',
  fileNamePrefix: 'dongnai_urban_3d_1km',
  fileFormat: 'CSV'
});

print('>>> DA SAN SANG! Hay mo tab "Tasks" ben phai va bam RUN tac vu "dongnai_urban_3d_1km".');
