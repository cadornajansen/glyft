import type { CanvasDocument, CanvasObjectData } from "./documentContract";

export type CanvasDocumentWarningCode =
  | "invalid-object"
  | "invalid-number"
  | "unsupported-object-type"
  | "invalid-group"
  | "invalid-image"
  | "invalid-path";

export interface CanvasDocumentWarning {
  code: CanvasDocumentWarningCode;
  message: string;
  objectPath: string;
}

export interface ValidatedCanvasDocument {
  document: CanvasDocument;
  warnings: CanvasDocumentWarning[];
}

const SUPPORTED_TYPES = new Set([
  "rect",
  "circle",
  "line",
  "path",
  "image",
  "group",
  "itext",
  "i-text",
]);

const NUMERIC_OBJECT_FIELDS = [
  "left",
  "top",
  "width",
  "height",
  "x1",
  "y1",
  "x2",
  "y2",
  "radius",
  "cornerRadius",
  "rx",
  "ry",
  "scaleX",
  "scaleY",
  "angle",
  "strokeWidth",
  "opacity",
  "fontSize",
  "charSpacing",
  "lineHeight",
  "shadowBlur",
  "shadowOffsetX",
  "shadowOffsetY",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Filters untrusted persisted object data before it reaches Fabric. A bad
 * object becomes a warning; the rest of the document stays usable.
 */
export class CanvasDocumentValidator {
  public validate(document: CanvasDocument): ValidatedCanvasDocument {
    const warnings: CanvasDocumentWarning[] = [];
    const objects = this.validateObjects(document.objects, "objects", warnings);

    return {
      document: { ...document, objects },
      warnings,
    };
  }

  private validateObjects(
    value: unknown,
    path: string,
    warnings: CanvasDocumentWarning[],
  ): CanvasObjectData[] {
    if (!Array.isArray(value)) {
      this.warn(warnings, "invalid-group", "Group children must be an array.", path);
      return [];
    }

    const objects: CanvasObjectData[] = [];
    value.forEach((candidate, index) => {
      const objectPath = `${path}[${index}]`;
      const object = this.validateObject(candidate, objectPath, warnings);
      if (object) objects.push(object);
    });
    return objects;
  }

  private validateObject(
    candidate: unknown,
    objectPath: string,
    warnings: CanvasDocumentWarning[],
  ): CanvasObjectData | null {
    if (!isRecord(candidate)) {
      this.warn(warnings, "invalid-object", "Object must be a record.", objectPath);
      return null;
    }

    if (typeof candidate.type !== "string") {
      this.warn(warnings, "invalid-object", "Object type is required.", objectPath);
      return null;
    }

    const objectType = candidate.type.toLowerCase();
    if (!SUPPORTED_TYPES.has(objectType)) {
      this.warn(
        warnings,
        "unsupported-object-type",
        `Unsupported object type: ${candidate.type}.`,
        objectPath,
      );
      return null;
    }

    for (const field of NUMERIC_OBJECT_FIELDS) {
      if (field in candidate && !this.isFiniteNumber(candidate[field])) {
        this.warn(
          warnings,
          "invalid-number",
          `${field} must be a finite number when supplied.`,
          objectPath,
        );
        return null;
      }
    }

    if (
      objectType === "image" &&
      (typeof candidate.src !== "string" || candidate.src.length === 0)
    ) {
      this.warn(warnings, "invalid-image", "Image source is required.", objectPath);
      return null;
    }

    if (
      objectType === "path" &&
      typeof candidate.path !== "string" &&
      !Array.isArray(candidate.path)
    ) {
      this.warn(warnings, "invalid-path", "Path data is required.", objectPath);
      return null;
    }

    const object: CanvasObjectData = { ...candidate };
    if (objectType === "group") {
      if (!Array.isArray(candidate.objects)) {
        this.warn(warnings, "invalid-group", "Group children must be an array.", objectPath);
        return null;
      }
      object.objects = this.validateObjects(candidate.objects, `${objectPath}.objects`, warnings);
    }

    return object;
  }

  private isFiniteNumber(value: unknown): value is number {
    return typeof value === "number" && Number.isFinite(value);
  }

  private warn(
    warnings: CanvasDocumentWarning[],
    code: CanvasDocumentWarningCode,
    message: string,
    objectPath: string,
  ): void {
    warnings.push({ code, message, objectPath });
  }
}
