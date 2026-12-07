// Turns the metadata blocks read from a photo into the few facts the test page shows.
// No browser APIs here, so the rules are unit-tested in src/test/.

export type Segments = Record<string, Record<string, unknown> | undefined>;

export interface Tag {
  group: string;
  name: string;
  value: string;
}

export interface PhotoMeta {
  dateTaken: string | null;
  camera: string | null;
  gps: { lat: number; lon: number } | null;
  /** Tags whose value is a Google Photos address: the only thing that could be tapped. */
  links: Tag[];
  /** Tags that identify the picture (unique IDs, other addresses) but are not a Photos link. */
  identifiers: Tag[];
  tags: Tag[];
}

const PHOTOS_LINK = /photos\.google\.com|photos\.app\.goo\.gl|lh\d\.googleusercontent\.com/i;
const ID_NAME = /(unique|document|instance|asset|media)id|identifier|url|uri/i;
const ANY_LINK = /https?:\/\//i;

export function show(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Date) return value.toISOString();
  if (ArrayBuffer.isView(value)) return `(${value.byteLength} bytes)`;
  if (Array.isArray(value)) return value.map(show).join(", ");
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function text(block: Record<string, unknown> | undefined, name: string): string | null {
  const value = show(block?.[name]);
  return value === "" ? null : value;
}

export function summarize(segments: Segments): PhotoMeta {
  const tags: Tag[] = [];
  for (const [group, block] of Object.entries(segments)) {
    if (!block) continue;
    for (const [name, raw] of Object.entries(block)) {
      const value = show(raw);
      if (value !== "") tags.push({ group, name, value });
    }
  }

  const ifd0 = segments["ifd0"];
  const exif = segments["exif"];
  const gps = segments["gps"];

  const make = text(ifd0, "Make");
  const model = text(ifd0, "Model");
  // Many phones repeat the maker in the model name ("Google" + "Google Pixel 8").
  const camera =
    make && model
      ? model.toLowerCase().startsWith(make.toLowerCase())
        ? model
        : `${make} ${model}`
      : (model ?? make);

  const lat = gps?.["latitude"];
  const lon = gps?.["longitude"];

  const links = tags.filter((t) => PHOTOS_LINK.test(t.value));
  const identifiers = tags.filter(
    (t) => !links.includes(t) && (ID_NAME.test(t.name) || ANY_LINK.test(t.value)),
  );

  return {
    dateTaken:
      text(exif, "DateTimeOriginal") ?? text(exif, "CreateDate") ?? text(ifd0, "ModifyDate"),
    camera,
    gps:
      typeof lat === "number" && typeof lon === "number" && Number.isFinite(lat + lon)
        ? { lat, lon }
        : null,
    links,
    identifiers,
    tags,
  };
}

/** Google Photos can search by file name; whether it finds the photo is what the test checks. */
export function photosSearchUrl(fileName: string): string {
  return `https://photos.google.com/search/${encodeURIComponent(fileName)}`;
}
