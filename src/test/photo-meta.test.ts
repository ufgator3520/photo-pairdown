import { describe, expect, it } from "vitest";

import { photosSearchUrl, summarize } from "@/lib/probe/photo-meta";

describe("photo metadata", () => {
  it("reads date taken, camera and location", () => {
    const meta = summarize({
      ifd0: { Make: "Google", Model: "Pixel 8" },
      exif: { DateTimeOriginal: "2024:05:01 12:30:00" },
      gps: { latitude: 45.5, longitude: -73.6 },
    });
    expect(meta.dateTaken).toBe("2024:05:01 12:30:00");
    expect(meta.camera).toBe("Google Pixel 8");
    expect(meta.gps).toEqual({ lat: 45.5, lon: -73.6 });
  });

  it("does not repeat the maker when the model already names it", () => {
    expect(summarize({ ifd0: { Make: "samsung", Model: "Samsung SM-G991B" } }).camera).toBe(
      "Samsung SM-G991B",
    );
  });

  it("reports nothing for a file with no metadata", () => {
    const meta = summarize({});
    expect(meta).toMatchObject({ dateTaken: null, camera: null, gps: null });
    expect(meta.links).toEqual([]);
    expect(meta.identifiers).toEqual([]);
  });

  it("counts only a Google Photos address as a link; unique IDs are identifiers", () => {
    const meta = summarize({
      exif: { ImageUniqueID: "abc123", ISO: 100 },
      xmp: { Source: "https://photos.google.com/photo/AF1Qip" },
    });
    expect(meta.links.map((t) => t.name)).toEqual(["Source"]);
    expect(meta.identifiers.map((t) => t.name)).toEqual(["ImageUniqueID"]);
  });

  it("builds a Google Photos search address from the file name", () => {
    expect(photosSearchUrl("PXL 2024#1.jpg")).toBe(
      "https://photos.google.com/search/PXL%202024%231.jpg",
    );
  });
});
