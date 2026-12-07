import { describe, expect, it } from "vitest";

import { isPreviewHost } from "@/lib/pwa/hosts";

describe("where the share worker may run", () => {
  it("is refused in Lovable previews and the editor", () => {
    expect(isPreviewHost("id-preview--777c2834.lovable.app")).toBe(true);
    expect(isPreviewHost("preview-2--keeper.lovable.app")).toBe(true);
    expect(isPreviewHost("project--777c2834-dev.lovable.app")).toBe(true);
    expect(isPreviewHost("abc.lovableproject.com")).toBe(true);
  });

  it("is allowed on hosted copies", () => {
    expect(isPreviewHost("someone.github.io")).toBe(false);
    expect(isPreviewHost("keeper.lovable.app")).toBe(false);
    expect(isPreviewHost("preview-v2--shop.example.com")).toBe(false);
    expect(isPreviewHost("localhost")).toBe(false);
  });
});
