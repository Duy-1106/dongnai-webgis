# HỒ SƠ TỔNG HỢP KHÓA LUẬN TỐT NGHIỆP (DÙNG ĐỂ VIẾT BÁO CÁO & SLIDE)

> **HƯỚNG DẪN CHO CHATGPT KHI VIẾT BÁO CÁO:**
> 1. Chỉ sử dụng **chính xác 100% số liệu thực nghiệm** trong tài liệu này — **tuyệt đối không bịa thêm số liệu, bảng biểu hay tài liệu tham khảo**.
> 2. Giữ đúng chuẩn học thuật: phân tách rõ giữa **(a) kết quả phân loại ảnh Sentinel-2 10 m (2020–2025)**, **(b) dữ liệu ước tính viễn thám 3D (Google Open Buildings 2.5D 2020–2023, JRC GHSL 2020 & 2025)**, và **(c) mô phỏng có bất định (OB 2024–2025, dự báo Chuỗi Markov 2030)**.
> 3. Không đồng nhất DEM địa hình với chiều cao nhà; không đồng nhất NDVI đơn lẻ với toàn bộ sức khỏe hệ sinh thái; ghi rõ đơn vị giá trị ESV là ước tính chuyển giao (Benefit Transfer) quy mô vùng, không thay thế thiệt hại tài chính thực tế.

---

## 1. THÔNG TIN ĐỀ TÀI & SẢN PHẨM TRIỂN KHAI

- **Tên đề tài:** *Xây dựng WebGIS giám sát biến động lớp phủ đất tỉnh Đồng Nai bằng học máy và dữ liệu viễn thám*
- **Sinh viên thực hiện:** Phạm Hồng Duy — MSSV: `1150070008` — Lớp: `11_TTMT`
- **Đơn vị:** Khoa Công nghệ Thông tin — Trường Đại học Tài nguyên và Môi trường TP. Hồ Chí Minh (HCMUNRE)
- **Giảng viên hướng dẫn:** TS. Báo Văn Tuy
- **Phạm vi không gian:** Toàn tỉnh Đồng Nai theo ranh giới hành chính **11 đơn vị cấp huyện/TP** (trước sáp nhập 2025): TP. Biên Hòa, TP. Long Khánh, Huyện Long Thành, Nhơn Trạch, Trảng Bom, Vĩnh Cửu, Thống Nhất, Cẩm Mỹ, Xuân Lộc, Định Quán, Tân Phú. Tổng diện tích phân tích hợp lệ: **~586.852 ha** (~5.868,5 km²).
- **Phạm vi thời gian:** Chuỗi ảnh đa thời gian **6 năm liên tiếp (2020, 2021, 2022, 2023, 2024, 2025)** + mô phỏng xu thế nền năm **2030** (Chuỗi Markov).
- **Hệ thống chạy trực tuyến (Production Cloud):**
  - **WebGIS Live (Vercel HTTPS):** https://dongnai-webgis.vercel.app
  - **GeoServer WMS Cloud (Railway Docker HTTPS):** https://dongnai-webgis-production.up.railway.app/geoserver
  - **CSDL Không gian Cloud:** PostgreSQL 16 / PostGIS 3.x trên **Neon Cloud (Singapore)** — 15 bảng vật lý (`13` ràng buộc khóa ngoại `FOREIGN KEY`) + 4 View.
  - **Mã nguồn GitHub:** https://github.com/Duy-1106/dongnai-webgis

---

## 2. DỮ LIỆU ĐẦU VÀO & NGUỒN KHOA HỌC

| STT | Bộ dữ liệu | Nguồn / Giấy phép | Độ phân giải / Thời gian | Vai trò trong đề tài |
|---|---|---|---|---|
| 1 | **Sentinel-2 SR Harmonized** | ESA Copernicus / Google Earth Engine | 10 m, chuỗi 2020–2025 (6 mốc năm) | Ảnh vệ tinh chính để tính chỉ số phổ (NDVI, NDBI, MNDWI, BSI) và phân loại 5 lớp phủ đất bằng học máy. |
| 2 | **Ranh giới hành chính Đồng Nai** | GADM (tỉnh + 11 huyện/TP) | Vector EPSG:4326 | Cắt vùng nghiên cứu, thống kê và xếp hạng biến động theo 11 huyện/TP. |
| 3 | **OpenStreetMap (OSM) Tham khảo** | Overpass API (ODbL 1.0), cắt đúng ranh giới tỉnh | Vector EPSG:4326 (2.755 đoạn đường, 151 tuyến sông/suối, 139 hồ) | Lớp nền tham khảo giao thông – thủy văn (Hồ Trị An: `29.498,86 ha`), tìm kiếm đường phố và chồng lớp cắt không gian AOI. |
| 4 | **Google Open Buildings 2.5D Temporal V1** | Google Research (GEE, CC BY 4.0) | 4 m hiệu dụng → tổng hợp lưới 1 km (2020–2023 thực tế; 2024–2025 mô phỏng kết hợp) | Ước tính chiều cao công trình TB (`h_m`), mật độ mái (`p`) và khối tích xây dựng (`V = A_mái × h̄`) theo 3.752 ô lưới 1 km. |
| 5 | **JRC GHSL Built-up Volume R2023A** | Ủy ban Châu Âu (JRC, CC BY 4.0) | 100 m → lưới 1 km (mốc 2020 & 2025) | Nguồn độc lập để đối chiếu khoa học khối tích đô thị 3D. |
| 6 | **Copernicus DEM GLO-30 & Terrarium DEM** | ESA / Mapzen AWS | 30 m (GLO-30) & Raster-DEM 3D | Cao độ nền địa hình (`dem_m`), dựng địa hình nổi 3D và mặt cắt địa hình 3D (tách biệt hoàn toàn với chiều cao công trình). |
| 7 | **Sentinel-2 NDVI & NDWI hàng năm** | ESA Copernicus / GEE | Tổng hợp lưới 1 km (5.866 ô, 2020–2025) | Tính Chỉ báo Sức khỏe Sinh thái (`EHI`), phát hiện điểm nóng suy giảm thảm phủ thực vật. |
| 8 | **Hệ số định giá ESV** | Costanza et al. (1997, *Nature*) & Costanza et al. (2014, *Global Env. Change*) | 1994 USD/ha/năm & 2007 USD/ha/năm | Ước tính giá trị dịch vụ hệ sinh thái (Benefit Transfer) và kiểm định độ nhạy `CS` (±50%, Kreuter et al., 2001). |

---

## 3. KIẾN TRÚC HỆ THỐNG & CÔNG NGHỆ

### Luồng xử lý 4 tầng (End-to-End Pipeline)
1. **Tầng xử lý viễn thám & Học máy (Google Earth Engine + Python):**
   - Lọc mây Sentinel-2 SR (`2020–2025`), tạo ảnh tổng hợp trung vị (*median composite*), tính các chỉ số phổ (NDVI, NDBI, MNDWI...).
   - Huấn luyện và đối sánh 3 thuật toán học máy có giám sát (**Random Forest 150 cây**, **SVM nhân RBF**, **CART**) trên tập mẫu độc lập chia tỷ lệ **70/30** (`1.079` mẫu huấn luyện / `471` mẫu kiểm định).
   - Xuất 6 ảnh phân loại 5 lớp phủ 10 m (`dongnai_landcover_2020..2025_10m.tif`), 1 ảnh biến động 2020–2025 (`dongnai_change_2020_2025_10m.tif`), lưới điểm nóng 1 km (`dongnai_hotspots_1km.geojson`), lưới đô thị 3D (`dongnai_urban_3d_1km.csv`), lưới sinh thái NDVI/NDWI (`dongnai_ndvi_ecology_1km.csv`) và các bảng thống kê CSV.
2. **Tầng lưu trữ không gian (PostgreSQL 16 + PostGIS — Neon Cloud & Local):**
   - **15 bảng + 4 View (`13` ràng buộc khóa ngoại `FOREIGN KEY`):** `admin_units` (danh mục chuẩn 1 tỉnh + 11 huyện/TP, tự tham chiếu `parent_gid`), `landcover_classes`, `area_stats`, `transition_matrix` (đủ 15 cặp năm), `district_ranking`, `model_evaluation`, `admin_province`, `admin_districts`, `change_hotspots_1km`, `osm_roads_ref`, `osm_waterways_ref`, `osm_lakes_ref`, `urban_3d_grid_1km`, `ecology_grid_1km`, `esv_coefficients`; các View `v_districts_summary`, `v_urban_3d_by_district`, `v_ecology_by_district`, `v_esv_annual`.
   - Đánh chỉ mục không gian **GiST** trên toàn bộ cột hình học (`geom`) để truy vấn `ST_Intersects`, `ST_Intersection`, `ST_LineInterpolatePoint` dưới 100 ms.
3. **Tầng xuất bản bản đồ chuẩn OGC (GeoServer 2.26.2 Docker trên Railway Cloud):**
   - Tự động tối ưu 7 ảnh GeoTIFF 10 m thành dạng **Tiled + Overviews (kim tự tháp 2, 4, 8, 16, 32, phép lấy mẫu `nearest` giữ nguyên mã lớp 1–5)** bằng `gdal_translate` & `gdaladdo` để tăng tốc đọc WMS ~50 lần.
   - Script `auto_publish_cloud.py` tự động xuất bản **13 lớp bản đồ** (7 lớp Raster GeoTIFF + 6 lớp Vector PostGIS) kèm **8 file SLD** định kiểu màu chuẩn.
   - Bật chế độ **Serverless (App Sleeping)** tiết kiệm tài nguyên đám mây.
4. **Tầng ứng dụng WebGIS (Next.js 16 + React 19 + TypeScript + Tailwind CSS trên Vercel):**
   - **Bản đồ 2D:** `Leaflet.js` (tích hợp Canvas renderer 60 FPS cho 5.866 ô EHI, WMS `512×512` qua HTTPS Reverse Proxy `/geoserver/*` có Edge CDN cache 24 giờ).
   - **Bản đồ 3D:** `MapLibre GL JS v6` (WebGL) hiển thị địa hình nổi 3D Terrarium, phủ lớp phủ 10 m và 3.752 khối đô thị 3D.
   - **Biểu đồ & Trực quan hóa:** `Recharts`, biểu đồ **Sankey SVG** tự thiết kế, **Khối cắt lát 3D tương tác (SVG chiếu phối cảnh xoay tự do)**.
   - **Hệ thống 11 API Route Next.js (kết nối trực tiếp PostGIS):**
     `/api/overview`, `/api/districts`, `/api/stats`, `/api/hotspots`, `/api/identify`, `/api/search`, `/api/urban3d`, `/api/ecology`, `/api/ecology/grid`, `/api/spatial/aoi`, `/api/spatial/profile`.

---

## 4. KẾT QUẢ THỰC NGHIỆM CHÍNH (SỐ LIỆU THỰC 100%)

### 4.1. Đánh giá và so sánh 3 thuật toán học máy (Tập mẫu: 1.079 train / 471 validation)

| Thuật toán | Thời gian (giây) | OA (%) | Kappa | Macro-F1 (%) | F1 Đô thị | F1 Nông nghiệp | F1 Rừng/CLN | F1 Mặt nước | F1 Đất trống |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Random Forest (150 cây) — ĐƯỢC CHỌN** | 135,57 | **88,96** | **0,8518** | **86,98** | **90,90** | 82,10 | **93,80** | **100,00** | 68,10 |
| **SVM (RBF kernel)** | 31,63 | 88,54 | 0,8469 | 86,89 | 87,70 | **83,30** | 93,70 | 100,00 | **69,80** |
| **CART (Decision Tree)** | 28,56 | 83,44 | 0,7782 | 80,68 | 79,00 | 71,90 | 92,70 | 100,00 | 59,80 |

- **Nhận xét:** Random Forest đạt độ chính xác tổng thể cao nhất (**OA = 88,96%**, **Kappa = 0,8518** — mức đồng thuận *rất tốt / Almost Perfect* theo thang Landis & Koch), đặc biệt vượt trội ở lớp **Đất xây dựng/đô thị (F1 = 90,90%)** và **Rừng/cây lâu năm (F1 = 93,80%)**, nên được chọn làm mô hình chính thức phân loại toàn bộ chuỗi 6 năm 2020–2025. Lớp Đất trống/thảm phủ thấp có F1 thấp nhất (`68,10%`) do dễ giao thoa phổ với đất nông nghiệp sau thu hoạch và đất san lấp dự án.

### 4.2. Cơ cấu & diễn biến 5 nhóm lớp phủ toàn tỉnh Đồng Nai (2020–2025)

| Nhóm lớp phủ | 2020 (ha / %) | 2021 (ha) | 2022 (ha) | 2023 (ha) | 2024 (ha) | 2025 (ha / %) | Biến động 20–25 (ha) |
|---|---:|---:|---:|---:|---:|---:|---:|
| **1. Đất xây dựng/đô thị** | 58.159,2 *(9,91%)* | 60.908,2 | 58.309,6 | 63.409,6 | 64.156,3 | **64.282,7** *(10,95%)* | **+6.123,6 ha** |
| **2. Đất nông nghiệp** | 94.363,4 *(16,08%)* | 92.459,5 | 84.035,2 | 92.188,5 | 99.478,9 | **89.315,1** *(15,22%)* | **-5.048,3 ha** |
| **3. Rừng/cây lâu năm** | 325.325,0 *(55,44%)* | 328.097,0 | 352.038,9 | 321.647,1 | 316.212,1 | **339.718,8** *(57,89%)* | **+14.393,8 ha** |
| **4. Mặt nước** | 41.435,9 *(7,06%)* | 41.853,1 | 42.938,8 | 40.039,3 | 42.987,6 | **43.090,5** *(7,34%)* | **+1.654,6 ha** |
| **5. Đất trống/thảm phủ thấp** | 67.568,4 *(11,51%)* | 63.535,0 | 49.530,3 | 69.568,2 | 64.017,9 | **50.445,6** *(8,60%)* | **-17.122,8 ha** |

- **Các luồng chuyển đổi mạnh nhất toàn tỉnh (2020 → 2025):**
  - Đất trống/thảm phủ thấp → Rừng/cây lâu năm: **34.083,7 ha** (tái trồng/khép tán cao su & cây lâu năm).
  - Đất nông nghiệp → Rừng/cây lâu năm: **22.201,0 ha**.
  - Rừng/cây lâu năm → Đất trống/thảm phủ thấp: **20.076,5 ha** (san lấp/giải phóng mặt bằng dự án & chu kỳ khai thác cao su).
  - Rừng/cây lâu năm → Đất nông nghiệp: **19.045,8 ha**.
  - **Chuyển đổi trực tiếp sang Đất xây dựng/đô thị:** từ Đất nông nghiệp **8.434,0 ha** (`8,94%`), từ Đất trống **5.905,1 ha** (`8,74%`), và từ Rừng/cây lâu năm **5.411,0 ha** (`1,66%`).

### 4.3. Xếp hạng biến động 11 đơn vị hành chính cấp huyện/TP (2020–2025)

| Hạng | Đơn vị hành chính | Tổng DT (ha) | DT biến động (ha) | Tỷ lệ biến động (%) | Đô thị 2020 (ha) | Đô thị 2025 (ha) | Đô thị mới (ha) | Rừng/CLN ròng (ha) |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| **#1** | Huyện Long Thành | 43.049,5 | 17.666,8 | **41,04%** | 6.611,7 | 9.002,7 | **+3.840,0** | -1.445,3 |
| **#2** | Huyện Trảng Bom | 32.865,9 | 12.712,4 | **38,68%** | 6.700,1 | 7.748,3 | +2.229,3 | -1.269,2 |
| **#3** | Huyện Xuân Lộc | 72.401,9 | 27.510,7 | **38,00%** | 5.568,0 | 6.428,3 | +2.732,7 | +2.926,8 |
| **#4** | Huyện Cẩm Mỹ | 46.657,4 | 14.862,2 | 31,85% | 2.327,3 | 2.921,9 | +1.214,9 | +984,8 |
| **#5** | Huyện Nhơn Trạch | 37.682,7 | 11.899,1 | 31,58% | 5.934,6 | 6.664,0 | +2.154,0 | +1.286,3 |
| **#6** | TP. Long Khánh | 19.169,8 | 5.958,6 | 31,08% | 2.207,6 | 2.774,2 | +968,6 | -449,5 |
| **#7** | Huyện Thống Nhất | 24.696,7 | 7.082,5 | 28,68% | 2.936,9 | 3.505,8 | +1.104,1 | -94,9 |
| **#8** | TP. Biên Hòa | 26.319,6 | 6.902,7 | 26,23% | 14.204,5 | 14.147,6 | +1.887,2 | +224,1 |
| **#9** | Huyện Định Quán | 97.264,3 | 22.990,7 | 23,64% | 3.665,0 | 3.812,2 | +1.594,4 | +4.280,1 |
| **#10** | Huyện Tân Phú | 77.425,1 | 12.464,3 | 16,10% | 2.635,7 | 2.565,7 | +947,9 | +2.962,8 |
| **#11** | Huyện Vĩnh Cửu | 108.985,3 | 14.105,9 | **12,94%** | 5.357,2 | 4.702,5 | +1.228,3 | **+4.979,2** |

- **Điểm nhấn không gian:** **Long Thành (#1, 41,04%)** dẫn đầu toàn tỉnh về cả tỷ lệ biến động lẫn diện tích đô thị mới (`+3.840,0 ha`), phản ánh trực tiếp tác động của đại dự án Cảng HKQT Long Thành và các tuyến cao tốc kết nối. Ngược lại, **Vĩnh Cửu (#11, 12,94%)** và **Tân Phú (#10, 16,10%)** là hai địa phương ổn định nhất, giữ vai trò "lá phổi xanh" (Khu dự trữ sinh quyển Đồng Nai, VQG Cát Tiên, Hồ Trị An). **TP. Biên Hòa (#8)** đã đô thị hóa bão hòa sớm (`>53%` diện tích là đất xây dựng từ 2020) nên biến động theo chiều ngang thấp hơn nhưng phát triển mạnh theo chiều đứng 3D.

### 4.4. Dự báo xu thế lớp phủ năm 2030 theo Chuỗi Markov bậc 1 (Kịch bản mô phỏng cơ sở)

- Công thức: $A_{2030} = A_{2025} \times P_{2020 \to 2025}$ (tính tự động từ ma trận xác suất chuyển đổi trong PostGIS cho toàn tỉnh & từng huyện/TP):
  - **Đất xây dựng/đô thị:** `64.282,7 ha` (2025) → **`67.252,2 ha`** (`11,46%`, **`+2.969,5 ha`**)
  - **Đất nông nghiệp:** `89.315,1 ha` (2025) → **`85.378,9 ha`** (`14,55%`, **`-3.936,2 ha`**)
  - **Rừng/cây lâu năm:** `339.718,8 ha` (2025) → **`342.610,9 ha`** (`58,38%`, **`+2.892,1 ha`**)
  - **Mặt nước:** `43.090,5 ha` (2025) → **`44.540,9 ha`** (`7,59%`, **`+1.450,4 ha`**)
  - **Đất trống/thảm phủ thấp:** `50.445,6 ha` (2025) → **`47.069,8 ha`** (`8,02%`, **`-3.375,8 ha`**)
- *Giới hạn khoa học cần nêu:* Mô hình giả định quy luật chuyển đổi giai đoạn 2020–2025 tiếp diễn ổn định đến 2030, chưa tính đến các yếu tố quy hoạch đột biến sau năm 2025.

### 4.5. Kết quả Mô-đun Đô thị 3D Đa thời gian (2020–2025)

- **Quy mô:** `3.752` ô lưới 1 km có công trình (tổng hợp từ 7.128 ô GEE), xác định được **`437` ô vùng phát triển mạnh** (khối tích tăng ≥ 15% và ≥ 40.000 m³, hoặc chiều cao TB tăng ≥ 1,5 m ở vùng mật độ ≥ 5%).
- **Khối tích xây dựng ước tính (Open Buildings 2.5D):** tăng từ **`804,09 triệu m³`** (2020) → **`827,71 triệu m³`** (2023 — thực tế viễn thám) → **`855,09 triệu m³`** (2025 — mô phỏng kết hợp).
- **Đối chiếu độc lập JRC GHSL R2023A:** tăng từ **`1.188,01 triệu m³`** (2020) → **`1.234,69 triệu m³`** (2025), cùng xác nhận xu hướng tăng khối tích đô thị rõ rệt theo chiều đứng.

### 4.6. Kết quả Giám sát Sức khỏe Sinh thái (EHI) & Định giá Dịch vụ Hệ sinh thái (ESV)

- **Lưới giám sát NDVI/NDWI/EHI:** `5.866` ô lưới 1 km trên toàn tỉnh (2020–2025).
  - Chỉ báo Sức khỏe Sinh thái trung bình toàn tỉnh (2025): **EHI = `63,6 / 100`**.
  - Phát hiện **`145` ô điểm nóng suy giảm sinh thái**, trong đó có **`85` ô suy giảm nghiêm trọng** ($\Delta\text{NDVI} \le -0,12$), tập trung đậm đặc tại khu vực giải phóng mặt bằng Sân bay Long Thành và các trục khu công nghiệp.
- **Định giá Dịch vụ Hệ sinh thái (ESV — Benefit Transfer):**
  - Theo **Costanza et al. (1997)** (1994 USD): Tổng ESV toàn tỉnh năm 2025 ước đạt **`1.067,92 triệu USD/năm`**.
  - Theo **Costanza et al. (2014)** (2007 USD): Tổng ESV toàn tỉnh năm 2025 ước đạt **`2.864,73 triệu USD/năm`**.
  - **Tổn thất ESV trực tiếp do đô thị hóa (2020–2025):** **`-11,64 triệu USD/năm`** (theo Costanza 1997), xuất phát từ chuyển đổi trực tiếp `5.411,0 ha` rừng/CLN và `8.434,0 ha` đất nông nghiệp sang đất xây dựng.
- **Kiểm định độ nhạy hệ số `CS` (±50%, Kreuter et al., 2001):** Cả 5 nhóm lớp phủ đều đạt **`CS < 1`** (Rừng/CLN `CS = 0,6385`, Mặt nước `CS = 0,3429`), khẳng định kết quả đánh giá xu hướng ESV không nhạy cảm quá mức khi hệ số chuyển giao dao động ±50%.

---

## 5. DANH SÁCH CHỨC NĂNG NỔI BẬT CỦA HỆ THỐNG WEBGIS

1. **Giám sát Lớp phủ & Biến động 2D (10 m):** Thanh thời gian `2020–2025` (có nút tự chạy), bản đồ biến động 5 trạng thái, **So sánh Kéo rèm (Swipe)** & **2 Bản đồ đồng bộ (Dual Sync)**, 4 bản đồ nền (Sáng, Đường phố OSM, Vệ tinh, Địa hình), lớp nền tham khảo OSM (Giao thông, Sông hồ, Địa hình Hillshade), truy vấn điểm 10 m (`WMS GetFeatureInfo` + PostGIS), tìm kiếm đường phố/địa danh Đồng Nai, đo khoảng cách & diện tích trắc địa WGS84.
2. **Bản đồ 3D Đa thời gian (MapLibre GL JS):** 4 chế độ gồm **Lớp phủ 3D thuần** (phủ lớp 10 m lên địa hình 3D, ẩn cột), **Khối tích xây dựng (m³)**, **Chiều cao công trình (m)**, **Vùng tăng trưởng mạnh (437 ô)**; hỗ trợ phóng đại trục Z & địa hình, xoay góc nhìn ±45°, đổi góc nghiêng 0°↔58°, tự xoay 360° (*Auto-Orbit*) và 4 góc nhìn nhanh.
3. **Bảng Phân tích & Thống kê PostGIS (4 Tab):**
   - *Diễn biến:* Biểu đồ xu hướng 6 năm, cơ cấu diện tích theo năm, **Dự báo xu thế năm 2030 (Chuỗi Markov)**.
   - *Ma trận:* Ma trận chuyển đổi 5×5 linh hoạt mọi cặp năm (15 cặp) + **Biểu đồ dòng chảy Sankey**.
   - *11 Huyện:* Xếp hạng biến động 11 huyện/TP, bấm để lọc & thu phóng bản đồ.
   - *Sinh thái:* 2 bộ hệ số Costanza (1997 / 2014), diễn biến NDVI/EHI cập nhật tức thì theo năm, tổn thất ESV theo huyện, bảng độ nhạy `CS`, và lớp phủ **EHI / Suy giảm** vẽ bằng Canvas 60 FPS trên bản đồ.
   - **Xuất báo cáo 1 chạm:** Xuất bảng **CSV** cho Excel & **Xuất báo cáo PDF chuẩn A4** tự động có logo Đồng Nai.
4. **Phân tích Không gian PostGIS nâng cao (trên bản đồ 2D):**
   - **Khoanh vùng AOI (`ST_Intersects` / `ST_Intersection`):** Hỗ trợ chấm bán kính (1/2/5/10 km), vẽ đa giác tự do, **tải lên file `.geojson` dự án** và 3 vùng mẫu (Sân bay Long Thành 5 km, TP. Biên Hòa 3 km, Hồ Trị An 5 km) → cắt trực tiếp 6 bảng PostGIS trả về diện tích, tỷ lệ chồng lấn huyện, khối tích 3D, EHI/NDVI, điểm nóng và chiều dài đường/hồ OSM nằm trong vùng.
   - **Mặt cắt không gian 3D dọc tuyến (`ST_LineInterpolatePoint`):** Kẻ tuyến bất kỳ (hoặc chọn tuyến mẫu *Biên Hòa → Long Thành → Nhơn Trạch*, *Hồ Trị An → Núi Chứa Chan*) → dựng **Khối cắt lát 3D xoay tự do** chồng đồng thời Địa hình DEM + Khối nhà 3D + Bề mặt phủ xanh NDVI (chuyển được sang Biểu đồ 2D), rê chuột đồng bộ chấm tọa độ trực tiếp trên bản đồ.
5. **Tối ưu đa thiết bị:** Giao diện Desktop 1 hàng căn giữa với biểu trưng tỉnh Đồng Nai; giao diện Điện thoại tự tách 2 hàng dễ thao tác một tay và tự thu gọn bảng bên để hiện toàn màn hình bản đồ.

---

## 6. TÀI LIỆU THAM KHẢO KHOA HỌC ĐÃ XÁC MINH (DÙNG TRÍCH DẪN TRONG BÁO CÁO)

1. **Thanh Noi, P., & Kappas, M. (2018).** Comparison of Random Forest, k-Nearest Neighbor, and Support Vector Machine Classifiers for Land Cover Classification Using Sentinel-2 Imagery. *Sensors*, 18(1), 18. DOI: `10.3390/s18010018`
2. **Journal of Geomatics (2023).** Evaluation of Machine Learning Classifiers (RF, SVM, CART) on Google Earth Engine with Sentinel-2 Imagery. *Journal of Geomatics*, 17(2). DOI: `10.58825/jog.2023.17.2.96`
3. **Nguyen, T. T., Nguyen, N. T., & Nguyen, H. N. (2025).** Phân tích biến động sử dụng đất và mở rộng đất xây dựng khu vực phía đông TP. Hồ Chí Minh giai đoạn 2019–2025 dựa trên ảnh vệ tinh Sentinel-2 và công nghệ học máy. DOI: `10.71254/pxtmfv37`
4. **Costanza, R., et al. (1997).** The value of the world's ecosystem services and natural capital. *Nature*, 387(6630), 253–260.
5. **Costanza, R., et al. (2014).** Changes in the global value of ecosystem services. *Global Environmental Change*, 26, 152–158.
6. **Kreuter, U. P., Harris, H. G., Matlock, M. D., & Lacey, R. E. (2001).** Change in ecosystem service values in the San Antonio area, Texas. *Ecological Economics*, 39(3), 333–346.
7. **Sirko, W., et al. (2023).** High-Resolution Building and Road Detection from Sentinel-2 (Google Open Buildings 2.5D Temporal Dataset). *arXiv:2310.11622*.
8. **Pesaresi, M., & Politis, P. (2023).** GHS-BUILT-V R2023A — GHS built-up volume grids derived from Sentinel-2 and Landsat. *European Commission, Joint Research Centre (JRC)*.
9. **Gorelick, N., et al. (2017).** Google Earth Engine: Planetary-scale geospatial analysis for everyone. *Remote Sensing of Environment*, 202, 18–27.

---

## 7. GỢI Ý CẤU TRÚC 4 CHƯƠNG BÁO CÁO & PROMPT MẪU GỬI CHATGPT

### Đề xuất bố cục báo cáo chuẩn HCMUNRE
- **Mở đầu:** Tính cấp thiết (đô thị hóa nhanh tại Đồng Nai & Sân bay Long Thành), mục tiêu, đối tượng, phạm vi (11 huyện/TP, 2020–2025), phương pháp, bố cục.
- **Chương 1 — Tổng quan & Cơ sở lý thuyết:** Viễn thám Sentinel-2, GEE, học máy (RF, SVM, CART), chỉ số đánh giá (OA, Kappa, Macro-F1), Chuỗi Markov dự báo LULC, kiến trúc WebGIS chuẩn OGC (PostGIS, GeoServer WMS, Leaflet/MapLibre), cơ sở dữ liệu 3D (OB 2.5D, GHSL) và định giá ESV (Costanza 1997/2014, CS).
- **Chương 2 — Phân tích, thiết kế hệ thống & Quy trình xử lý dữ liệu:** Kiến trúc 4 tầng, lược đồ CSDL PostGIS (14 bảng + 4 View), quy trình GEE → Python → PostGIS → GeoServer Docker → Next.js Cloud, thiết kế các API không gian (`ST_Intersects`, `ST_LineInterpolatePoint`) và giao diện.
- **Chương 3 — Kết quả thực nghiệm & Đánh giá hệ thống:** (1) So sánh 3 thuật toán RF/SVM/CART; (2) Diễn biến 5 lớp phủ 2020–2025 & ma trận chuyển đổi; (3) Xếp hạng 11 huyện/TP & điểm nóng Long Thành; (4) Dự báo Markov 2030; (5) Kết quả Đô thị 3D & đối chiếu GHSL; (6) Kết quả Sinh thái EHI & định giá ESV + kiểm định CS; (7) Minh họa các chức năng WebGIS (kèm ảnh chụp màn hình từ `https://dongnai-webgis.vercel.app`).
- **Chương 4 — Kết luận & Hướng phát triển:** Tổng kết kết quả đạt được, hạn chế/bất định khoa học, hướng phát triển (CA-Markov có ràng buộc quy hoạch, cập nhật dữ liệu mới sau 2025, tích hợp cảm biến môi trường).

### Prompt mẫu để bạn copy dán vào ChatGPT (kèm đính kèm file `.md` này):
```text
Tôi là sinh viên ngành Công nghệ Thông tin (Trường ĐH Tài nguyên & Môi trường TP.HCM) đang viết báo cáo khóa luận tốt nghiệp. Tôi đính kèm file TONG_HOP_KHOA_LUAN_CHO_CHATGPT.md chứa toàn bộ thông tin, kiến trúc, công nghệ, kết quả thực nghiệm thực tế và tài liệu tham khảo đã xác minh của hệ thống WebGIS tỉnh Đồng Nai (đã triển khai online tại https://dongnai-webgis.vercel.app).

Hãy giúp tôi viết chi tiết [CHƯƠNG X — TÊN CHƯƠNG] theo văn phong học thuật tiếng Việt chuẩn khóa luận tốt nghiệp đại học:
1. TUYỆT ĐỐI chỉ dùng đúng số liệu trong file đính kèm, không tự bịa thêm số liệu hay trích dẫn.
2. Trình bày mạch lạc, có bảng biểu chuẩn, phân tích sâu ý nghĩa địa lý - không gian (đặc biệt khu vực Long Thành, Biên Hòa, Vĩnh Cửu) và ghi rõ chỗ nào tôi cần chèn hình ảnh chụp màn hình minh họa (ví dụ: [Chèn Hình 3.1: ...]).
3. Giữ rõ tính trung thực khoa học: phân biệt số liệu phân loại Sentinel-2 10m (2020–2025), ước tính 3D (OB 2.5D 2020–2023, GHSL) và mô phỏng có bất định (2024–2025 & Markov 2030).
```
