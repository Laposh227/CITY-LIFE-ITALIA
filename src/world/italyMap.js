import { ITALY_BOUNDARY } from "./italyBoundary.js";

const COSINE = Math.cos(41 * Math.PI / 180);
const bounds = ITALY_BOUNDARY.coordinates.flat(2).reduce((result, [longitude, latitude]) => ({
  minX: Math.min(result.minX, longitude * COSINE),
  maxX: Math.max(result.maxX, longitude * COSINE),
  minY: Math.min(result.minY, -latitude),
  maxY: Math.max(result.maxY, -latitude),
}), { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });

export function projectItalyPoint(longitude, latitude) {
  return { x: longitude * COSINE, y: -latitude };
}

export function getItalyMapTransform(width, height, padding = 12) {
  const scale = Math.min(
    (width - padding * 2) / (bounds.maxX - bounds.minX),
    (height - padding * 2) / (bounds.maxY - bounds.minY),
  );
  return {
    scale,
    centerX: width / 2 - ((bounds.minX + bounds.maxX) / 2) * scale,
    centerY: height / 2 - ((bounds.minY + bounds.maxY) / 2) * scale,
  };
}

function isInsideRing(longitude, latitude, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > latitude) !== (yj > latitude)
      && longitude < ((xj - xi) * (latitude - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function isItalianTerritory(longitude, latitude) {
  return ITALY_BOUNDARY.coordinates.some((polygon) => (
    isInsideRing(longitude, latitude, polygon[0])
    && !polygon.slice(1).some((hole) => isInsideRing(longitude, latitude, hole))
  ));
}
