/**
 * Export helpers: turn stored weather records into CSV, JSON, XML, PDF or Markdown.
 * All formats are produced with plain string building plus a minimal, dependency-free
 * PDF writer so everything runs inside the edge runtime.
 */

export type ExportFormat = "csv" | "json" | "xml" | "pdf" | "md";

export const EXPORT_FORMATS: ExportFormat[] = ["csv", "json", "xml", "pdf", "md"];

export type WeatherRecordRow = {
  id: string;
  location_query: string;
  resolved_name: string;
  country: string | null;
  latitude: number;
  longitude: number;
  start_date: string;
  end_date: string;
  weather_data: DayRow[];
  notes: string | null;
  created_at: string;
  updated_at: string;
};

type DayRow = {
  date: string;
  temp_min_c: number;
  temp_max_c: number;
  temp_avg_c: number;
  humidity_avg_pct: number;
  wind_avg_ms: number;
  condition: string;
  description: string;
};

const DAY_COLUMNS: (keyof DayRow)[] = [
  "date",
  "temp_min_c",
  "temp_max_c",
  "temp_avg_c",
  "humidity_avg_pct",
  "wind_avg_ms",
  "condition",
  "description",
];

export function contentTypeFor(format: ExportFormat): string {
  switch (format) {
    case "csv":
      return "text/csv; charset=utf-8";
    case "json":
      return "application/json; charset=utf-8";
    case "xml":
      return "application/xml; charset=utf-8";
    case "pdf":
      return "application/pdf";
    case "md":
      return "text/markdown; charset=utf-8";
  }
}

export function renderExport(
  records: WeatherRecordRow[],
  format: ExportFormat,
): string | Uint8Array {
  switch (format) {
    case "csv":
      return toCsv(records);
    case "json":
      return JSON.stringify(records, null, 2);
    case "xml":
      return toXml(records);
    case "md":
      return toMarkdown(records);
    case "pdf":
      return toPdf(records);
  }
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(records: WeatherRecordRow[]): string {
  const header = [
    "record_id",
    "location_query",
    "resolved_name",
    "country",
    "latitude",
    "longitude",
    "start_date",
    "end_date",
    ...DAY_COLUMNS,
    "created_at",
  ];
  const lines = [header.join(",")];

  for (const record of records) {
    const days = record.weather_data?.length ? record.weather_data : [null];
    for (const day of days) {
      lines.push(
        [
          record.id,
          record.location_query,
          record.resolved_name,
          record.country,
          record.latitude,
          record.longitude,
          record.start_date,
          record.end_date,
          ...DAY_COLUMNS.map((column) => (day ? day[column] : "")),
          record.created_at,
        ]
          .map(csvCell)
          .join(","),
      );
    }
  }
  return lines.join("\n");
}

function escapeXml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function toXml(records: WeatherRecordRow[]): string {
  const body = records
    .map(
      (record) => `  <record id="${escapeXml(record.id)}">
    <locationQuery>${escapeXml(record.location_query)}</locationQuery>
    <resolvedName>${escapeXml(record.resolved_name)}</resolvedName>
    <country>${escapeXml(record.country)}</country>
    <latitude>${escapeXml(record.latitude)}</latitude>
    <longitude>${escapeXml(record.longitude)}</longitude>
    <startDate>${escapeXml(record.start_date)}</startDate>
    <endDate>${escapeXml(record.end_date)}</endDate>
    <createdAt>${escapeXml(record.created_at)}</createdAt>
    <days>
${(record.weather_data ?? [])
  .map(
    (day) => `      <day date="${escapeXml(day.date)}">
        <tempMinC>${escapeXml(day.temp_min_c)}</tempMinC>
        <tempMaxC>${escapeXml(day.temp_max_c)}</tempMaxC>
        <tempAvgC>${escapeXml(day.temp_avg_c)}</tempAvgC>
        <humidityAvgPct>${escapeXml(day.humidity_avg_pct)}</humidityAvgPct>
        <windAvgMs>${escapeXml(day.wind_avg_ms)}</windAvgMs>
        <condition>${escapeXml(day.condition)}</condition>
        <description>${escapeXml(day.description)}</description>
      </day>`,
  )
  .join("\n")}
    </days>
  </record>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<weatherRecords count="${records.length}">\n${body}\n</weatherRecords>\n`;
}

function toMarkdown(records: WeatherRecordRow[]): string {
  const parts: string[] = ["# Weather Records Export", "", `Exported: ${new Date().toISOString()}`, ""];

  for (const record of records) {
    parts.push(
      `## ${record.resolved_name}`,
      "",
      `- **Record ID**: ${record.id}`,
      `- **Original query**: ${record.location_query}`,
      `- **Coordinates**: ${record.latitude}, ${record.longitude}`,
      `- **Date range**: ${record.start_date} to ${record.end_date}`,
      `- **Saved**: ${record.created_at}`,
      "",
      "| Date | Min (C) | Max (C) | Avg (C) | Humidity (%) | Wind (m/s) | Condition |",
      "| --- | --- | --- | --- | --- | --- | --- |",
    );
    for (const day of record.weather_data ?? []) {
      parts.push(
        `| ${day.date} | ${day.temp_min_c} | ${day.temp_max_c} | ${day.temp_avg_c} | ${day.humidity_avg_pct} | ${day.wind_avg_ms} | ${day.description} |`,
      );
    }
    parts.push("");
  }
  return parts.join("\n");
}

/** Minimal single/multi-page PDF writer (Helvetica, plain text lines). */
function toPdf(records: WeatherRecordRow[]): Uint8Array {
  const lines: string[] = ["Weather Records Export", `Generated ${new Date().toISOString()}`, ""];

  for (const record of records) {
    lines.push(
      record.resolved_name,
      `Query: ${record.location_query}   Coords: ${record.latitude}, ${record.longitude}`,
      `Range: ${record.start_date} to ${record.end_date}   Saved: ${record.created_at.slice(0, 19)}`,
      "Date        Min   Max   Avg   Hum%  Wind   Condition",
    );
    for (const day of record.weather_data ?? []) {
      lines.push(
        `${pad(day.date, 12)}${pad(day.temp_min_c, 6)}${pad(day.temp_max_c, 6)}${pad(day.temp_avg_c, 6)}${pad(
          day.humidity_avg_pct,
          6,
        )}${pad(day.wind_avg_ms, 7)}${day.description}`,
      );
    }
    lines.push("");
  }

  const perPage = 48;
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += perPage) pages.push(lines.slice(i, i + perPage));
  if (pages.length === 0) pages.push(["No records."]);

  const objects: string[] = [];
  const pageObjectIds = pages.map((_, index) => 4 + index * 2);

  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  objects.push(
    `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`,
  );
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");

  pages.forEach((pageLines, index) => {
    const contentId = pageObjectIds[index]! + 1;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    const text = pageLines
      .map((line, lineIndex) => `BT /F1 9 Tf 36 ${752 - lineIndex * 15} Td (${escapePdf(line)}) Tj ET`)
      .join("\n");
    objects.push(`<< /Length ${text.length} >>\nstream\n${text}\nendstream`);
  });

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new TextEncoder().encode(pdf);
}

function escapePdf(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    // Drop non-Latin-1 characters the base-14 font cannot render.
    .replace(/[^\x20-\x7E]/g, "");
}

function pad(value: unknown, width: number): string {
  return String(value ?? "").padEnd(width, " ");
}

export function exportFilename(format: ExportFormat, id?: string): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return `weather-${id ? id.slice(0, 8) : "records"}-${stamp}.${format}`;
}
