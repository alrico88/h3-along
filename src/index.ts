import type { Feature, LineString, MultiLineString } from 'geojson';
import type { H3Index } from 'h3-js';
import { getH3CellsAlongCoordinates } from './lineCoverage.ts';

export type H3LineFeature = Feature<LineString | MultiLineString | null>;
export type H3LineInput = H3LineFeature | LineString | MultiLineString;

const UNSUPPORTED_GEOJSON_ERROR =
  'Unsupported GeoJSON type. Only LineString and MultiLineString Features or Geometries are allowed';

function assertGeoJsonObject(value: unknown): void {
  if (value == null || typeof value !== 'object') {
    throw new Error(UNSUPPORTED_GEOJSON_ERROR);
  }
}

function getLineGeometry(input: H3LineInput): LineString | MultiLineString {
  assertGeoJsonObject(input);

  const geometry = input.type === 'Feature' ? input.geometry : input;

  if (geometry?.type === 'LineString' || geometry?.type === 'MultiLineString') {
    return geometry;
  }

  throw new Error(UNSUPPORTED_GEOJSON_ERROR);
}

/**
 * Gets the H3 cells along a LineString geometry.
 */
export function getH3CellsAlongLineString(lineString: LineString, resolution: number): H3Index[] {
  assertGeoJsonObject(lineString);

  return getH3CellsAlongCoordinates([lineString.coordinates], resolution);
}

/**
 * Gets the H3 cells along a MultiLineString geometry.
 */
export function getH3CellsAlongMultiLineString(
  multiLineString: MultiLineString,
  resolution: number
): H3Index[] {
  assertGeoJsonObject(multiLineString);

  return getH3CellsAlongCoordinates(multiLineString.coordinates, resolution);
}

/**
 * Gets the H3 cells along a LineString or MultiLineString Feature or Geometry.
 */
export function getH3CellsAlong(input: H3LineInput, resolution: number): H3Index[] {
  const geometry = getLineGeometry(input);

  if (geometry.type === 'LineString') {
    return getH3CellsAlongLineString(geometry, resolution);
  }

  return getH3CellsAlongMultiLineString(geometry, resolution);
}
