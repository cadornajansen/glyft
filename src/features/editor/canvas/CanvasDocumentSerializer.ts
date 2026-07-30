import {
  CANVAS_DOCUMENT_VERSION,
  type CanvasDocument,
  type CanvasObjectData,
} from "./documentContract";
import {
  CanvasDocumentValidator,
  type CanvasDocumentWarning,
} from "./CanvasDocumentValidator";

export interface ParsedCanvasDocument {
  document: CanvasDocument;
  migrated: boolean;
  warnings: CanvasDocumentWarning[];
}

export interface SerializeCanvasDocumentInput {
  background?: string;
  objects: CanvasObjectData[];
  templateVersion?: number;
}

type UnknownCanvasDocument = Partial<CanvasDocument> &
  Record<string, unknown>;

/**
 * Owns the versioned Glyft canvas document format.
 *
 * Fabric object construction stays outside this module so parsing and
 * migrations remain deterministic and independently testable.
 */
export class CanvasDocumentSerializer {
  private readonly validator = new CanvasDocumentValidator();

  public parse(canvasData: string): ParsedCanvasDocument {
    const parsedValue = JSON.parse(canvasData) as unknown;
    if (!this.isRecord(parsedValue)) {
      throw new Error("Canvas document must be an object.");
    }
    const parsed = parsedValue as UnknownCanvasDocument;

    if (!Array.isArray(parsed.objects)) {
      throw new Error("Canvas document objects must be an array.");
    }

    const version = this.readDocumentVersion(parsed.version);
    const templateVersion = this.readOptionalFiniteNumber(
      parsed.templateVersion,
      "Canvas document templateVersion must be a finite number.",
    );
    const background = this.readOptionalString(
      parsed.background,
      "Canvas document background must be a string.",
    );
    const objects = parsed.objects;

    if (version === CANVAS_DOCUMENT_VERSION) {
      const validated = this.validator.validate({
        version: CANVAS_DOCUMENT_VERSION,
        templateVersion,
        background,
        objects: objects as CanvasObjectData[],
      });
      return { ...validated, migrated: false };
    }

    const legacyOriginX = this.readLegacyOrigin(parsed, [
      "artboardLeft",
      "documentOriginX",
    ]);
    const legacyOriginY = this.readLegacyOrigin(parsed, [
      "artboardTop",
      "documentOriginY",
    ]);

    const validated = this.validator.validate({
      version: CANVAS_DOCUMENT_VERSION,
      templateVersion,
      background,
      objects: objects.map((object) =>
        this.migrateLegacyObject(object, legacyOriginX, legacyOriginY),
      ),
    });
    return { ...validated, migrated: true };
  }

  public serialize({
    background = "#ffffff",
    objects,
    templateVersion,
  }: SerializeCanvasDocumentInput): string {
    const document: CanvasDocument = {
      version: CANVAS_DOCUMENT_VERSION,
      background,
      objects,
    };

    if (typeof templateVersion === "number") {
      document.templateVersion = templateVersion;
    }

    return JSON.stringify(document);
  }

  private readDocumentVersion(value: unknown): number {
    if (value === undefined) return 0;
    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      !Number.isInteger(value) ||
      value < 0
    ) {
      throw new Error("Canvas document version must be a non-negative integer.");
    }
    if (value > CANVAS_DOCUMENT_VERSION) {
      throw new Error(`Unsupported canvas document version: ${value}.`);
    }
    return value;
  }

  private readLegacyOrigin(
    parsed: UnknownCanvasDocument,
    keys: string[],
  ): number {
    for (const key of keys) {
      const value = this.readFiniteNumber(parsed[key]);
      if (value !== undefined) return value;
    }

    return 0;
  }

  private migrateLegacyObject(
    object: CanvasObjectData,
    legacyOriginX: number,
    legacyOriginY: number,
  ): CanvasObjectData {
    const migrated = { ...object };

    if (legacyOriginX === 0 && legacyOriginY === 0) {
      return migrated;
    }

    if (typeof migrated.left === "number") migrated.left -= legacyOriginX;
    if (typeof migrated.top === "number") migrated.top -= legacyOriginY;
    if (typeof migrated.x1 === "number") migrated.x1 -= legacyOriginX;
    if (typeof migrated.y1 === "number") migrated.y1 -= legacyOriginY;
    if (typeof migrated.x2 === "number") migrated.x2 -= legacyOriginX;
    if (typeof migrated.y2 === "number") migrated.y2 -= legacyOriginY;

    return migrated;
  }

  private readFiniteNumber(value: unknown): number | undefined {
    return typeof value === "number" && Number.isFinite(value)
      ? value
      : undefined;
  }

  private readOptionalFiniteNumber(value: unknown, errorMessage: string): number | undefined {
    if (value === undefined) return undefined;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new Error(errorMessage);
    }
    return value;
  }

  private readOptionalString(value: unknown, errorMessage: string): string | undefined {
    if (value === undefined) return undefined;
    if (typeof value !== "string") throw new Error(errorMessage);
    return value;
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
}
