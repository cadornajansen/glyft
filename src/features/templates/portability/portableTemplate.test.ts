import { beforeEach, describe, expect, it } from "vitest";
import "fake-indexeddb/auto";
import { db } from "../../projects/persistence/projectDb";
import {
  GLYFT_TEMPLATE_FORMAT,
  GLYFT_TEMPLATE_VERSION,
  importPortableTemplatePackage,
} from "./portableTemplate";

describe("importPortableTemplatePackage", () => {
  beforeEach(async () => {
    await db.projects.clear();
  });

  it("returns a validated unsaved candidate and preserves validation warnings", async () => {
    const imported = await importPortableTemplatePackage({
      manifest: {
        format: GLYFT_TEMPLATE_FORMAT,
        version: GLYFT_TEMPLATE_VERSION,
        name: "Imported template",
        width: 1200,
        height: 630,
        createdAt: 1,
        documentVersion: 3,
        assetCount: 0,
      },
      document: { version: 3, objects: [{ type: "unsupported" }] },
      assets: [],
    });

    expect(imported.project.name).toBe("Imported template");
    expect(imported.warnings).toHaveLength(1);
    expect(await db.projects.count()).toBe(0);
  });

  it("rejects fatal template input without persisting a partial project", async () => {
    await expect(importPortableTemplatePackage({ manifest: {}, document: {}, assets: [] }))
      .rejects.toThrow("Unsupported template format.");
    expect(await db.projects.count()).toBe(0);
  });
});
