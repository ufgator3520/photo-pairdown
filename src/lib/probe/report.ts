import type { PhotoResult } from "./read-photo";

export function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB"];
  let value = n / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit] ?? "GB"}`;
}

export function when(ms: number): string {
  return Number.isFinite(ms) && ms > 0 ? new Date(ms).toLocaleString() : "unknown";
}

/** Plain-text results. Location is reported as present or absent, never as coordinates. */
export function buildReport(results: PhotoResult[], userAgent: string): string {
  const lines = ["Keeper · photo picker test", `Browser: ${userAgent}`, `Files: ${results.length}`];
  results.forEach((r, i) => {
    const m = r.meta;
    lines.push(
      "",
      `--- ${i + 1} · picked with the ${r.source}`,
      `name: ${r.name}`,
      `size: ${r.size}`,
      `type: ${r.type || "(empty)"}`,
      `lastModified: ${r.lastModified > 0 ? new Date(r.lastModified).toISOString() : "none"}`,
      `date taken: ${m?.dateTaken ?? "none"}`,
      `camera: ${m?.camera ?? "none"}`,
      `location: ${m?.gps ? "present" : "absent"}`,
      `tags read: ${m?.tags.length ?? 0}${r.error ? ` (error: ${r.error})` : ""}`,
      `Google Photos links in file: ${m?.links.map((t) => `${t.group}.${t.name}`).join(", ") || "none"}`,
      `identifying tags: ${m?.identifiers.map((t) => `${t.group}.${t.name}=${t.value}`).join("; ") || "none"}`,
      `raw File: ${Object.entries(r.raw)
        .map(([k, v]) => `${k}=${v}`)
        .join("; ")}`,
    );
  });
  return lines.join("\n");
}
