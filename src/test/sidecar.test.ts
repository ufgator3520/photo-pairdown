import { describe, expect, it } from "vitest";

import { classify, isPhotosUrl, maskUrl, parseSidecar, sidecarTargets } from "@/lib/probe/sidecar";

const SIDECAR = JSON.stringify({
  title: "IMG_0001.jpg",
  creationTime: { timestamp: "1700000100", formatted: "x" },
  photoTakenTime: { timestamp: "1700000000", formatted: "x" },
  url: "https://photos.google.com/photo/AF1QipExample",
});

describe("Takeout sidecars", () => {
  it("reads the time taken and the Google Photos link", () => {
    const s = parseSidecar(SIDECAR);
    expect(s?.takenAt).toBe(1700000000);
    expect(s?.url).toBe("https://photos.google.com/photo/AF1QipExample");
    expect(isPhotosUrl(s?.url ?? "")).toBe(true);
  });

  it("reports a missing link as missing", () => {
    const s = parseSidecar(JSON.stringify({ title: "a.jpg", photoTakenTime: { timestamp: "5" } }));
    expect(s?.url).toBeNull();
  });

  it("ignores album metadata and broken JSON", () => {
    expect(parseSidecar(JSON.stringify({ title: "Holiday", description: "" }))).toBeNull();
    expect(parseSidecar("{not json")).toBeNull();
  });

  it("only accepts links to photos.google.com", () => {
    expect(isPhotosUrl("https://lh3.googleusercontent.com/abc")).toBe(false);
    expect(isPhotosUrl("nonsense")).toBe(false);
  });

  it("hides the photo id when sharing a link shape", () => {
    expect(maskUrl("https://photos.google.com/photo/AF1QipSecret")).toBe(
      "https://photos.google.com/photo/…",
    );
  });

  it("finds the photo a sidecar belongs to", () => {
    expect(sidecarTargets("A/IMG.jpg.json", null)).toContain("A/IMG.jpg");
    expect(sidecarTargets("A/IMG.jpg.supplemental-metadata.json", null)).toContain("A/IMG.jpg");
    expect(sidecarTargets("A/IMG.jpg.supplemental-me.json", null)).toContain("A/IMG.jpg");
    expect(sidecarTargets("A/IMG.jpg(1).json", null)).toContain("A/IMG(1).jpg");
    expect(sidecarTargets("A/IMG.jpg.supplemental-metadata(2).json", null)).toContain(
      "A/IMG(2).jpg",
    );
    expect(sidecarTargets("A/very-long-na.json", "very-long-name.jpg")).toContain(
      "A/very-long-name.jpg",
    );
  });

  it("tells photos, videos and sidecars apart", () => {
    expect(classify("Takeout/Google Photos/A/IMG.HEIC")).toBe("image");
    expect(classify("A/clip.MP4")).toBe("video");
    expect(classify("A/IMG.jpg.json")).toBe("json");
  });
});
