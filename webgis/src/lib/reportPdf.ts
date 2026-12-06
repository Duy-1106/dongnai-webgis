export interface ReportClassRow {
  classId: number;
  name: string;
  ha20: number;
  pct20: number;
  ha25: number;
  pct25: number;
  delta: number;
}

export interface ReportFlowRow {
  fromName: string;
  toName: string;
  ha: number;
  pct: number;
}

export interface ReportEcoSummary {
  avgEhi: number;
  ndvi2025: number;
  ndviDelta: number;
  ecoHotspots: number;
  severeDrop: number;
  esv2025: number;
  esvDelta: number;
  esvDeltaPct: number;
  urbanLoss: number;
  forestToUrbanHa: number;
  agriToUrbanHa: number;
}

export interface ReportData {
  unitGid: string;
  unitName: string;
  yearFrom: number;
  yearTo: number;
  dateStr: string;
  kpi: {
    totalHa: number;
    urban2025: number;
    urbanDelta: number;
    forest2025: number;
    forestDelta: number;
    agri2025: number;
    agriDelta: number;
  };
  rows: ReportClassRow[];
  topFlows: ReportFlowRow[];
  eco: ReportEcoSummary | null;
}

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

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Tao HTML chuan kho giay A4 de hien thi xem truoc (iframe) va in an (window.print).
 */
export function buildReportHtml(data: ReportData, logoSrc: string): string {
  const tableRows = data.rows
    .map(
      (r) => `<tr>
        <td>${r.classId}. ${escapeHtml(r.name)}</td>
        <td style="text-align:right">${fmtHa(r.ha20, 1)}</td>
        <td style="text-align:right">${r.pct20.toFixed(2)}%</td>
        <td style="text-align:right">${fmtHa(r.ha25, 1)}</td>
        <td style="text-align:right">${r.pct25.toFixed(2)}%</td>
        <td style="text-align:right;font-weight:700;color:${r.delta >= 0 ? "#15803d" : "#b91c1c"}">${r.delta >= 0 ? "+" : ""}${fmtHa(r.delta, 1)}</td>
      </tr>`
    )
    .join("");

  const flowsHtml = data.topFlows
    .map(
      (f, i) =>
        `<tr><td>#${i + 1}</td><td>${escapeHtml(f.fromName)} → ${escapeHtml(f.toName)}</td><td style="text-align:right"><strong>${fmtHa(f.ha, 1)} ha</strong></td><td style="text-align:right">${f.pct.toFixed(1)}%</td></tr>`
    )
    .join("");

  const ecoHtml = data.eco
    ? `
      <h3>3. Đánh giá Sức khỏe &amp; Giá trị Dịch vụ Hệ sinh thái (ESV — Costanza 1997)</h3>
      <table>
        <thead><tr><th>Chỉ số sinh thái</th><th>Giá trị</th><th>Ghi chú</th></tr></thead>
        <tbody>
          <tr><td>Chỉ báo Sức khỏe Sinh thái (EHI)</td><td><strong>${data.eco.avgEhi.toFixed(1)} / 100</strong></td><td>NDVI 2025 = ${data.eco.ndvi2025.toFixed(3)} (Δ ${data.eco.ndviDelta >= 0 ? "+" : ""}${data.eco.ndviDelta.toFixed(3)})</td></tr>
          <tr><td>Điểm nóng suy giảm sinh thái (1 km)</td><td><strong>${data.eco.ecoHotspots} ô</strong></td><td>${data.eco.severeDrop} ô suy giảm nghiêm trọng (ΔNDVI ≤ -0,12)</td></tr>
          <tr><td>Tổng giá trị ESV năm 2025</td><td><strong>$${data.eco.esv2025.toFixed(2)} triệu USD/năm</strong></td><td>Biến động 2020–2025: ${data.eco.esvDelta >= 0 ? "+" : ""}$${data.eco.esvDelta.toFixed(2)}M (${data.eco.esvDeltaPct.toFixed(1)}%)</td></tr>
          <tr><td>Tổn thất ESV trực tiếp do đô thị hóa</td><td><strong style="color:#b91c1c">-$${data.eco.urbanLoss.toFixed(2)} triệu USD/năm</strong></td><td>Rừng→Đô thị: ${fmtHa(data.eco.forestToUrbanHa, 1)} ha; NN→Đô thị: ${fmtHa(data.eco.agriToUrbanHa, 1)} ha</td></tr>
        </tbody>
      </table>`
    : "";

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Báo cáo biến động lớp phủ - ${escapeHtml(data.unitName)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 0; padding: 24px 30px; background: #ffffff; line-height: 1.45; font-size: 13px; }
    .hdr { display: flex; align-items: center; gap: 14px; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; }
    .hdr img { width: 54px; height: 54px; object-fit: contain; }
    h1 { font-size: 16.5px; margin: 0; text-transform: uppercase; letter-spacing: 0.2px; }
    .sub { font-size: 12px; color: #475569; margin-top: 3px; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 14px 0; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; background: #f8fafc; }
    .kpi .lbl { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .kpi .val { font-size: 16px; font-weight: 800; margin-top: 2px; color: #0f172a; }
    h3 { font-size: 13.5px; margin: 18px 0 8px; color: #0369a1; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; }
    th { background: #f1f5f9; text-align: left; font-weight: 700; }
    .ft { margin-top: 24px; padding-top: 10px; border-top: 1px solid #cbd5e1; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; gap: 12px; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <div class="hdr">
    <img src="${escapeHtml(logoSrc)}" alt="Logo Đồng Nai" />
    <div>
      <h1>Báo cáo Biến động Lớp phủ Đất — ${escapeHtml(data.unitName)}</h1>
      <div class="sub">Giai đoạn giám sát: 2020 – 2025 • Hệ thống WebGIS tỉnh Đồng Nai • Ngày xuất: ${escapeHtml(data.dateStr)}</div>
    </div>
  </div>
  <div class="kpis">
    <div class="kpi"><div class="lbl">Tổng diện tích hợp lệ</div><div class="val">${fmtHa(data.kpi.totalHa, 0)} ha</div></div>
    <div class="kpi"><div class="lbl">Đất đô thị (2025)</div><div class="val">${fmtHa(data.kpi.urban2025, 0)} ha</div><div style="font-size:11px;color:#b91c1c;margin-top:2px">${fmtSignedHa(data.kpi.urbanDelta)}</div></div>
    <div class="kpi"><div class="lbl">Rừng / Cây lâu năm</div><div class="val">${fmtHa(data.kpi.forest2025, 0)} ha</div><div style="font-size:11px;color:#15803d;margin-top:2px">${fmtSignedHa(data.kpi.forestDelta)}</div></div>
    <div class="kpi"><div class="lbl">Đất nông nghiệp</div><div class="val">${fmtHa(data.kpi.agri2025, 0)} ha</div><div style="font-size:11px;color:#b45309;margin-top:2px">${fmtSignedHa(data.kpi.agriDelta)}</div></div>
  </div>
  <h3>1. Cơ cấu &amp; Biến động 5 nhóm lớp phủ (2020 – 2025)</h3>
  <table>
    <thead><tr><th>Nhóm lớp phủ</th><th style="text-align:right">2020 (ha)</th><th style="text-align:right">2020 (%)</th><th style="text-align:right">2025 (ha)</th><th style="text-align:right">2025 (%)</th><th style="text-align:right">Biến động (ha)</th></tr></thead>
    <tbody>${tableRows}</tbody>
  </table>
  <h3>2. Top 5 luồng chuyển đổi mạnh nhất (${data.yearFrom} → ${data.yearTo})</h3>
  <table>
    <thead><tr><th>Hạng</th><th>Hướng chuyển đổi</th><th style="text-align:right">Diện tích</th><th style="text-align:right">Tỷ lệ so với lớp gốc</th></tr></thead>
    <tbody>${flowsHtml}</tbody>
  </table>
  ${ecoHtml}
  <div class="ft">
    <span>Nguồn dữ liệu: Phân loại lớp phủ 10 m (Random Forest, OA = 88,96%) • PostGIS</span>
    <span>Sinh viên thực hiện: Phạm Hồng Duy (HCMUNRE)</span>
  </div>
</body>
</html>`;
}

/**
 * Dong goi anh JPEG thanh file PDF 1.4 chuan kho A4 (595.28 x 841.89 pt) khong can thu vien ngoai.
 */
function buildSinglePageA4Pdf(jpegBytes: Uint8Array, imgW: number, imgH: number): Blob {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let cursor = 0;

  const pushBytes = (arr: Uint8Array) => {
    chunks.push(arr);
    cursor += arr.length;
  };
  const pushStr = (str: string) => pushBytes(enc.encode(str));

  // Header PDF 1.4 + binary marker
  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  // Object 1: Catalog
  offsets.push(cursor);
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // Object 2: Pages
  offsets.push(cursor);
  pushStr("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  // Object 3: Page (A4 portrait: 595.28 x 841.89 pt)
  offsets.push(cursor);
  pushStr(
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n"
  );

  // Object 4: JPEG Image XObject
  offsets.push(cursor);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr("\nendstream\nendobj\n");

  // Object 5: Content stream
  const contentStream = "q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n";
  const contentBytes = enc.encode(contentStream);
  offsets.push(cursor);
  pushStr(`5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
  pushBytes(contentBytes);
  pushStr("endstream\nendobj\n");

  // Cross-reference table
  const xrefOffset = cursor;
  pushStr(`xref\n0 ${offsets.length + 1}\n`);
  pushStr("0000000000 65535 f \n");
  for (const off of offsets) {
    pushStr(`${String(off).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const merged = new Uint8Array(cursor);
  let pos = 0;
  for (const c of chunks) {
    merged.set(c, pos);
    pos += c.length;
  }
  return new Blob([merged], { type: "application/pdf" });
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Ve bao cao A4 sac net (200 DPI, 1654 x 2339 px) bang Canvas 2D (ho tro tieng Viet chuan)
 * va tai truc tiep file .pdf ve may nguoi dung.
 */
export async function downloadReportPdf(data: ReportData, logoSrc: string): Promise<void> {
  const W = 1654;
  const H = 2339;
  const M = 105; // Le trang A4 (~13.3 mm)
  const contentW = W - M * 2;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Không khởi tạo được bộ dựng PDF trên trình duyệt.");

  const font = (weight: string, sizePx: number) =>
    `${weight} ${sizePx}px "Segoe UI", Arial, sans-serif`;

  // Nen trang A4
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  let y = M;

  // 1. Header + Logo Dong Nai
  const logoImg = await loadImage(logoSrc);
  const logoSize = 110;
  if (logoImg) {
    ctx.drawImage(logoImg, M, y, logoSize, logoSize);
  }
  const textX = logoImg ? M + logoSize + 28 : M;
  const headerTextMaxW = W - M - textX;
  ctx.fillStyle = "#0f172a";
  ctx.font = font("800", 34);
  ctx.textBaseline = "top";
  ctx.fillText(
    `BÁO CÁO BIẾN ĐỘNG LỚP PHỦ ĐẤT — ${data.unitName.toUpperCase()}`,
    textX,
    y + 12,
    headerTextMaxW
  );

  ctx.fillStyle = "#475569";
  ctx.font = font("500", 24);
  ctx.fillText(
    `Giai đoạn giám sát: 2020 – 2025  •  Hệ thống WebGIS tỉnh Đồng Nai  •  Ngày xuất: ${data.dateStr}`,
    textX,
    y + 62,
    headerTextMaxW
  );

  y += logoSize + 24;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(M, y);
  ctx.lineTo(W - M, y);
  ctx.stroke();

  // 2. 4 The KPI tong quan
  y += 32;
  const gap = 20;
  const cardW = (contentW - gap * 3) / 4;
  const cardH = 148;
  const cards = [
    { lbl: "TỔNG DIỆN TÍCH HỢP LỆ", val: `${fmtHa(data.kpi.totalHa, 0)} ha`, sub: "", subColor: "#64748b" },
    { lbl: "ĐẤT ĐÔ THỊ (2025)", val: `${fmtHa(data.kpi.urban2025, 0)} ha`, sub: fmtSignedHa(data.kpi.urbanDelta), subColor: "#b91c1c" },
    { lbl: "RỪNG / CÂY LÂU NĂM", val: `${fmtHa(data.kpi.forest2025, 0)} ha`, sub: fmtSignedHa(data.kpi.forestDelta), subColor: "#15803d" },
    { lbl: "ĐẤT NÔNG NGHIỆP", val: `${fmtHa(data.kpi.agri2025, 0)} ha`, sub: fmtSignedHa(data.kpi.agriDelta), subColor: "#b45309" },
  ];

  cards.forEach((c, idx) => {
    const cx = M + idx * (cardW + gap);
    drawRoundedRect(ctx, cx, y, cardW, cardH, 16);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#64748b";
    ctx.font = font("700", 19);
    ctx.fillText(c.lbl, cx + 20, y + 20);

    ctx.fillStyle = "#0f172a";
    ctx.font = font("800", 33);
    ctx.fillText(c.val, cx + 20, y + 54);

    if (c.sub) {
      ctx.fillStyle = c.subColor;
      ctx.font = font("700", 22);
      ctx.fillText(c.sub, cx + 20, y + 104);
    }
  });

  y += cardH + 46;

  // Ham ve bang chuan A4
  const drawTable = (
    title: string,
    headers: { text: string; widthPct: number; align: "left" | "right" }[],
    rows: { text: string; align: "left" | "right"; bold?: boolean; color?: string }[][]
  ) => {
    ctx.fillStyle = "#0369a1";
    ctx.font = font("800", 28);
    ctx.textAlign = "left";
    ctx.fillText(title, M, y);
    y += 44;

    const colWidths = headers.map((h) => Math.round((contentW * h.widthPct) / 100));
    const totalW = colWidths.reduce((a, b) => a + b, 0);
    colWidths[colWidths.length - 1] += contentW - totalW;

    const rowH = 58;

    // Header row
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(M, y, contentW, rowH);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.strokeRect(M, y, contentW, rowH);

    let x = M;
    headers.forEach((h, i) => {
      if (i > 0) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
      ctx.fillStyle = "#0f172a";
      ctx.font = font("700", 22);
      ctx.textAlign = h.align;
      const tx = h.align === "right" ? x + colWidths[i] - 16 : x + 16;
      ctx.fillText(h.text, tx, y + 17);
      x += colWidths[i];
    });
    y += rowH;

    // Body rows
    rows.forEach((row) => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(M, y, contentW, rowH);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 2;
      ctx.strokeRect(M, y, contentW, rowH);

      let rx = M;
      row.forEach((cell, i) => {
        if (i > 0) {
          ctx.beginPath();
          ctx.moveTo(rx, y);
          ctx.lineTo(rx, y + rowH);
          ctx.stroke();
        }
        ctx.fillStyle = cell.color || "#0f172a";
        ctx.font = font(cell.bold ? "700" : "400", 22);
        ctx.textAlign = cell.align;
        const tx = cell.align === "right" ? rx + colWidths[i] - 16 : rx + 16;
        ctx.fillText(cell.text, tx, y + 17, colWidths[i] - 30);
        rx += colWidths[i];
      });
      y += rowH;
    });

    ctx.textAlign = "left";
    y += 42;
  };

  // 3. Bang 1: Co cau & bien dong 5 nhom lop phu
  drawTable(
    "1. Cơ cấu & Biến động 5 nhóm lớp phủ (2020 – 2025)",
    [
      { text: "Nhóm lớp phủ", widthPct: 34, align: "left" },
      { text: "2020 (ha)", widthPct: 14, align: "right" },
      { text: "2020 (%)", widthPct: 12, align: "right" },
      { text: "2025 (ha)", widthPct: 14, align: "right" },
      { text: "2025 (%)", widthPct: 12, align: "right" },
      { text: "Biến động (ha)", widthPct: 14, align: "right" },
    ],
    data.rows.map((r) => [
      { text: `${r.classId}. ${r.name}`, align: "left" },
      { text: fmtHa(r.ha20, 1), align: "right" },
      { text: `${r.pct20.toFixed(2)}%`, align: "right" },
      { text: fmtHa(r.ha25, 1), align: "right" },
      { text: `${r.pct25.toFixed(2)}%`, align: "right" },
      {
        text: `${r.delta >= 0 ? "+" : ""}${fmtHa(r.delta, 1)}`,
        align: "right",
        bold: true,
        color: r.delta >= 0 ? "#15803d" : "#b91c1c",
      },
    ])
  );

  // 4. Bang 2: Top 5 luong chuyen doi manh nhat
  drawTable(
    `2. Top 5 luồng chuyển đổi mạnh nhất (${data.yearFrom} → ${data.yearTo})`,
    [
      { text: "Hạng", widthPct: 10, align: "left" },
      { text: "Hướng chuyển đổi", widthPct: 48, align: "left" },
      { text: "Diện tích", widthPct: 22, align: "right" },
      { text: "Tỷ lệ so với lớp gốc", widthPct: 20, align: "right" },
    ],
    data.topFlows.map((f, i) => [
      { text: `#${i + 1}`, align: "left" },
      { text: `${f.fromName} → ${f.toName}`, align: "left" },
      { text: `${fmtHa(f.ha, 1)} ha`, align: "right", bold: true },
      { text: `${f.pct.toFixed(1)}%`, align: "right" },
    ])
  );

  // 5. Bang 3: Suc khoe & gia tri he sinh thai (neu co)
  if (data.eco) {
    const e = data.eco;
    drawTable(
      "3. Đánh giá Sức khỏe & Giá trị Dịch vụ Hệ sinh thái (ESV — Costanza 1997)",
      [
        { text: "Chỉ số sinh thái", widthPct: 33, align: "left" },
        { text: "Giá trị", widthPct: 24, align: "left" },
        { text: "Ghi chú", widthPct: 43, align: "left" },
      ],
      [
        [
          { text: "Chỉ báo Sức khỏe Sinh thái (EHI)", align: "left" },
          { text: `${e.avgEhi.toFixed(1)} / 100`, align: "left", bold: true },
          { text: `NDVI 2025 = ${e.ndvi2025.toFixed(3)} (Δ ${e.ndviDelta >= 0 ? "+" : ""}${e.ndviDelta.toFixed(3)})`, align: "left" },
        ],
        [
          { text: "Điểm nóng suy giảm sinh thái (1 km)", align: "left" },
          { text: `${e.ecoHotspots} ô`, align: "left", bold: true },
          { text: `${e.severeDrop} ô suy giảm nghiêm trọng (ΔNDVI ≤ -0,12)`, align: "left" },
        ],
        [
          { text: "Tổng giá trị ESV năm 2025", align: "left" },
          { text: `$${e.esv2025.toFixed(2)} triệu USD/năm`, align: "left", bold: true },
          { text: `Biến động 2020–2025: ${e.esvDelta >= 0 ? "+" : ""}$${e.esvDelta.toFixed(2)}M (${e.esvDeltaPct.toFixed(1)}%)`, align: "left" },
        ],
        [
          { text: "Tổn thất ESV trực tiếp do đô thị hóa", align: "left" },
          { text: `-$${e.urbanLoss.toFixed(2)} triệu USD/năm`, align: "left", bold: true, color: "#b91c1c" },
          { text: `Rừng→ĐT: ${fmtHa(e.forestToUrbanHa, 1)} ha; NN→ĐT: ${fmtHa(e.agriToUrbanHa, 1)} ha`, align: "left" },
        ],
      ]
    );
  }

  // 6. Footer o cuoi trang A4
  const footerY = Math.max(y + 12, H - M - 46);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(M, footerY);
  ctx.lineTo(W - M, footerY);
  ctx.stroke();

  ctx.fillStyle = "#64748b";
  ctx.font = font("400", 21);
  ctx.textAlign = "left";
  ctx.fillText(
    "Nguồn dữ liệu: Phân loại lớp phủ 10 m (Random Forest, OA = 88,96%) • PostGIS",
    M,
    footerY + 18
  );
  ctx.textAlign = "right";
  ctx.fillText("Sinh viên thực hiện: Phạm Hồng Duy (HCMUNRE)", W - M, footerY + 18);

  // Chuyen Canvas sang JPEG byte array va dong goi thanh PDF A4
  const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.94);
  const base64 = jpegDataUrl.split(",")[1];
  const binStr = atob(base64);
  const jpegBytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    jpegBytes[i] = binStr.charCodeAt(i);
  }

  const pdfBlob = buildSinglePageA4Pdf(jpegBytes, W, H);
  const url = URL.createObjectURL(pdfBlob);
  const safeUnit = data.unitGid.replace(/[^a-zA-Z0-9._-]/g, "_");
  const a = document.createElement("a");
  a.href = url;
  a.download = `bao_cao_dongnai_${safeUnit}_2020_2025.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
