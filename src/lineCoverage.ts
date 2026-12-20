import { booleanIntersects } from '@turf/boolean-intersects';
import { lineString } from '@turf/helpers';
import { lineIntersect } from '@turf/line-intersect';
import { gridDisk, latLngToCell, type H3Index } from 'h3-js';
import type { Feature, LineString, Polygon, Position } from 'geojson';
import { createCellGeometryLookup, unwrapLongitude, type CellGeometry } from './cellGeometry.ts';

const MIN_RESOLUTION = 0;
const MAX_RESOLUTION = 15;

type SegmentCell = { cell: H3Index; entry: number };

function assertValidResolution(resolution: number): void {
  if (!Number.isInteger(resolution) || resolution < MIN_RESOLUTION || resolution > MAX_RESOLUTION) {
    throw new Error('Resolution should be an integer between 0 and 15');
  }
}

/** Fraction (0..1) of the segment at which it first touches the cell. */
function getSegmentEntry(
  segment: Feature<LineString>,
  cellPolygon: Feature<Polygon>,
  fallbackEntry = 0
): number {
  const [[startX, startY], [endX, endY]] = segment.geometry.coordinates;
  const deltaX = endX - startX;
  const deltaY = endY - startY;
  const lengthSquared = deltaX * deltaX + deltaY * deltaY;
  let entry = Number.POSITIVE_INFINITY;

  for (const { geometry } of lineIntersect(segment, cellPolygon).features) {
    const [x, y] = geometry.coordinates;
    entry = Math.min(entry, ((x - startX) * deltaX + (y - startY) * deltaY) / lengthSquared);
  }

  // Without any edge crossing, fall back to the caller-provided entry fraction.
  return Number.isFinite(entry) ? Math.max(0, entry) : fallbackEntry;
}

function shiftSegmentToLongitude(
  segment: Feature<LineString>,
  start: Position,
  end: Position,
  reference: number,
  longitude: number
): Feature<LineString> {
  // Move the segment next to the cell's copy of the world instead of rebuilding the cell.
  const shift = 360 * Math.round((reference - longitude) / 360);
  return shift === 0
    ? segment
    : lineString([
        [start[0] - shift, start[1]],
        [end[0] - shift, end[1]],
      ]);
}

function assertValidCoordinates(coordinates: Position[]): void {
  if (coordinates.length < 2) {
    throw new Error('A LineString should contain at least two coordinates');
  }

  for (const [longitude, latitude] of coordinates) {
    if (
      !Number.isFinite(longitude) ||
      !Number.isFinite(latitude) ||
      Math.abs(longitude) > 180 ||
      Math.abs(latitude) > 90
    ) {
      throw new Error(
        'Coordinates must be finite longitude/latitude pairs within [-180, 180] and [-90, 90]'
      );
    }
  }
}

function getSegmentCells(
  start: Position,
  end: Position,
  resolution: number,
  getGeometry: (cell: H3Index) => CellGeometry
): H3Index[] {
  const startCell = latLngToCell(start[1], start[0], resolution);

  if (start[0] === end[0] && start[1] === end[1]) return [startCell];

  const endCell = latLngToCell(end[1], end[0], resolution);
  const reference = (start[0] + end[0]) / 2;
  const segment = lineString([start.slice(0, 2), end]);
  const visited = new Set<H3Index>([startCell]);
  const queue: SegmentCell[] = [{ cell: startCell, entry: 0 }];

  if (!visited.has(endCell)) {
    visited.add(endCell);
    const { polygon, longitude } = getGeometry(endCell);
    const shifted = shiftSegmentToLongitude(segment, start, end, reference, longitude);
    queue.push({
      cell: endCell,
      entry: getSegmentEntry(shifted, polygon, 1),
    });
  }

  for (let queueIndex = 0; queueIndex < queue.length; queueIndex += 1) {
    for (const neighbor of gridDisk(queue[queueIndex].cell, 1)) {
      if (visited.has(neighbor)) continue;
      visited.add(neighbor);

      const { polygon, longitude } = getGeometry(neighbor);
      const shifted = shiftSegmentToLongitude(segment, start, end, reference, longitude);

      if (booleanIntersects(shifted, polygon)) {
        queue.push({
          cell: neighbor,
          entry: getSegmentEntry(shifted, polygon),
        });
      }
    }
  }

  return queue
    .sort((a, b) => a.entry - b.entry || (a.cell < b.cell ? -1 : 1))
    .map(({ cell }) => cell);
}

export function getH3CellsAlongCoordinates(lines: Position[][], resolution: number): H3Index[] {
  assertValidResolution(resolution);

  const cells: H3Index[] = [];
  const seen = new Set<H3Index>();
  const getGeometry = createCellGeometryLookup();

  for (const coordinates of lines) {
    assertValidCoordinates(coordinates);

    for (let index = 0; index < coordinates.length - 1; index += 1) {
      const start = coordinates[index];
      const next = coordinates[index + 1];
      const end = [unwrapLongitude(next[0], start[0]), next[1]];

      for (const cell of getSegmentCells(start, end, resolution, getGeometry)) {
        if (!seen.has(cell)) {
          seen.add(cell);
          cells.push(cell);
        }
      }
    }
  }

  return cells;
}
