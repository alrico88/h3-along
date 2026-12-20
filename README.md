# h3-along

Find the H3 cells along GeoJSON `LineString` and `MultiLineString` geometries
or Features.

## Installation

```bash
npm install h3-along
```

or

```bash
bun add h3-along
```

## Usage

```ts
import { getH3CellsAlong } from 'h3-along';

const cells = getH3CellsAlong(
  {
    type: 'LineString',
    coordinates: [
      [-3.7038, 40.4168],
      [-4.0273, 39.8628],
    ],
  },
  8
);
```

The package also exports `getH3CellsAlongLineString` and
`getH3CellsAlongMultiLineString`. Results are unique and preserve the order in
which cells are first encountered. H3 resolutions from `0` to `15` are
supported and validated even for empty inputs. Non-object or unsupported inputs
throw an `Error`.

Segments are straight in longitude/latitude, not great-circle arcs. Longitude
jumps greater than 180° cross the antimeridian by the shorter route. Cells that
only touch an edge or vertex are included; simultaneous entries are sorted by
H3 index.

## Development

```bash
bun install
bun run check
bun run coverage
bun run build
```
