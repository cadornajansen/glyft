import type { FabricObject, Point } from "fabric";

type RectangleGeometryTarget = FabricObject & {
  width?: number;
  height?: number;
  scaleX?: number;
  scaleY?: number;
  flipX?: boolean;
  flipY?: boolean;
  rx?: number;
  ry?: number;
  strokeUniform?: boolean;
  cornerRadius?: number;
  locked?: boolean;
};

const MIN_DIMENSION = 1;
const MIN_SCALE = 0.0001;

export function isCanvasRectangle(
  object: FabricObject | null | undefined,
): object is RectangleGeometryTarget {
  return Boolean(
    object &&
      object.type === "rect" &&
      !(object as { isArtboard?: boolean }).isArtboard,
  );
}

export function isEditableRectangle(
  object: FabricObject | null | undefined,
): object is RectangleGeometryTarget {
  return isCanvasRectangle(object) && !object.locked;
}

export function getCanonicalCornerRadius(rectangle: RectangleGeometryTarget): number {
  const storedRadius = toNonNegativeNumber(rectangle.cornerRadius);
  if (storedRadius !== null) return storedRadius;

  const legacyRadii = [rectangle.rx, rectangle.ry]
    .map(toNonNegativeNumber)
    .filter((value): value is number => value !== null);

  return legacyRadii.length > 0 ? Math.min(...legacyRadii) : 0;
}

export function clampCornerRadius(
  cornerRadius: number,
  width: number,
  height: number,
): number {
  return Math.min(
    Math.max(0, cornerRadius),
    Math.max(0, width) / 2,
    Math.max(0, height) / 2,
  );
}

export function normalizeRectangleRadius(
  rectangle: RectangleGeometryTarget,
): number {
  const width = effectiveDimension(rectangle.width, rectangle.scaleX);
  const height = effectiveDimension(rectangle.height, rectangle.scaleY);
  const cornerRadius = clampCornerRadius(
    getCanonicalCornerRadius(rectangle),
    width,
    height,
  );

  rectangle.set({
    cornerRadius,
    rx: cornerRadius,
    ry: cornerRadius,
    strokeUniform: true,
  });

  return cornerRadius;
}

/** Keeps rounded corners visually circular while Fabric temporarily scales a rect. */
export function counterScaleRectangleRadius(
  rectangle: RectangleGeometryTarget,
): number {
  const scaleX = absoluteScale(rectangle.scaleX);
  const scaleY = absoluteScale(rectangle.scaleY);
  const cornerRadius = clampCornerRadius(
    getCanonicalCornerRadius(rectangle),
    effectiveDimension(rectangle.width, scaleX),
    effectiveDimension(rectangle.height, scaleY),
  );

  rectangle.set({
    cornerRadius,
    rx: cornerRadius / scaleX,
    ry: cornerRadius / scaleY,
    strokeUniform: true,
  });

  return cornerRadius;
}

/** Converts Fabric's temporary scale into persisted dimensions without moving the center. */
export function bakeRectangleScale(
  rectangle: RectangleGeometryTarget,
): void {
  const center = rectangle.getCenterPoint();
  const rawScaleX = rectangle.scaleX ?? 1;
  const rawScaleY = rectangle.scaleY ?? 1;
  const width = effectiveDimension(rectangle.width, rawScaleX);
  const height = effectiveDimension(rectangle.height, rawScaleY);
  const cornerRadius = clampCornerRadius(
    getCanonicalCornerRadius(rectangle),
    width,
    height,
  );

  rectangle.set({
    width,
    height,
    scaleX: 1,
    scaleY: 1,
    flipX: Boolean(rectangle.flipX) !== rawScaleX < 0,
    flipY: Boolean(rectangle.flipY) !== rawScaleY < 0,
    cornerRadius,
    rx: cornerRadius,
    ry: cornerRadius,
    strokeUniform: true,
  });
  rectangle.setPositionByOrigin(center as Point, "center", "center");
  rectangle.setCoords();
}

function effectiveDimension(value: number | undefined, scale: number | undefined): number {
  return Math.max(MIN_DIMENSION, Math.abs(value ?? 0) * absoluteScale(scale));
}

function absoluteScale(value: number | undefined): number {
  return Math.max(MIN_SCALE, Math.abs(value ?? 1));
}

function toNonNegativeNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null;
}
