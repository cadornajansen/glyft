import { describe, expect, it } from "vitest";
import { CANVAS_DOCUMENT_VERSION } from "./documentContract";
import { CanvasDocumentSerializer } from "./CanvasDocumentSerializer";

describe("CanvasDocumentSerializer", () => {
  const serializer = new CanvasDocumentSerializer();

  it("rejects malformed JSON and malformed document shapes", () => {
    expect(() => serializer.parse("{not json")).toThrow();
    expect(() => serializer.parse(JSON.stringify([]))).toThrow(
      "Canvas document must be an object.",
    );
    expect(() => serializer.parse(JSON.stringify({ version: 3 }))).toThrow(
      "Canvas document objects must be an array.",
    );
  });

  it("rejects unsupported future document versions", () => {
    expect(() =>
      serializer.parse(
        JSON.stringify({ version: CANVAS_DOCUMENT_VERSION + 1, objects: [] }),
      ),
    ).toThrow("Unsupported canvas document version");
  });

  it("migrates legacy documents without dropping valid objects", () => {
    const parsed = serializer.parse(
      JSON.stringify({
        artboardLeft: 50,
        artboardTop: 20,
        objects: [{ type: "rect", left: 80, top: 40, width: 10, height: 10 }],
      }),
    );

    expect(parsed.migrated).toBe(true);
    expect(parsed.document.version).toBe(CANVAS_DOCUMENT_VERSION);
    expect(parsed.document.objects[0]).toMatchObject({ left: 30, top: 20 });
    expect(parsed.warnings).toEqual([]);
  });

  it("skips malformed individual objects and keeps valid group children", () => {
    const parsed = serializer.parse(
      JSON.stringify({
        version: CANVAS_DOCUMENT_VERSION,
        objects: [
          { type: "rect", left: 10, top: 20, width: 100, height: 40 },
          { type: "triangle" },
          { type: "circle", left: "not-a-number" },
          {
            type: "group",
            objects: [
              { type: "circle", left: 5, top: 5, radius: 3 },
              { type: "image", src: "" },
            ],
          },
        ],
      }),
    );

    expect(parsed.document.objects).toHaveLength(2);
    expect(parsed.document.objects[1].objects).toHaveLength(1);
    expect(parsed.warnings).toEqual([
      expect.objectContaining({ code: "unsupported-object-type", objectPath: "objects[1]" }),
      expect.objectContaining({ code: "invalid-number", objectPath: "objects[2]" }),
      expect.objectContaining({ code: "invalid-image", objectPath: "objects[3].objects[1]" }),
    ]);
  });

  it("accepts Fabric's i-text spelling", () => {
    const parsed = serializer.parse(
      JSON.stringify({
        version: CANVAS_DOCUMENT_VERSION,
        objects: [{ type: "i-text", text: "Compatible text" }],
      }),
    );

    expect(parsed.document.objects).toHaveLength(1);
    expect(parsed.warnings).toEqual([]);
  });
});
