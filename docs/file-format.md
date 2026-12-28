# Chart file format

Charts are saved as `.cwc` files. A `.cwc` file is a JSON document (UTF-8) made of one object.

## Common fields

These fields are the same for every chart type.

| Field        | Type   | Description |
|--------------|--------|-------------|
| `version`    | number | Version of the file format. It has its own numbering, separate from the CWC version. Currently `0.1`. CWC refuses to open a file whose format version is greater than the one it knows. |
| `notation`   | string | Chart type. See [Chart types](#chart-types). Optional: a file without it is read as `double-face`. |
| `settings`   | object | Optional settings of the chart. Each one is optional: a missing setting takes the default of the chart type. See [Settings](#settings). |
| `size.cols`  | number | Number of cards (columns), at least 1. |
| `size.rows`  | number | Number of rows, at least 1. |
| `cells`      | array  | The cells, column by column: `cells[col][row]`. It holds `size.cols` arrays of `size.rows` values each. Column 0 is the left-most card and row 0 is the top row. What a value means depends on the chart type. |

## Settings

| Setting | Type   | Description |
|---------|--------|-------------|
| `ratio` | number | Cell height divided by cell width, a multiple of 0.5 and at least 0.5. Default: depends on the chart type. |
| `start` | number | Diagonal only. Direction of the top-left cell when it is `0`: `0` for `\`, `1` for `/`. Default: `0`. |
| `cycleOffset` | number | Diagonal only. The cycle separators are moved down by this number of rows: `0` to `3`. Default: `0`. |
| `repeat` | boolean | Diagonal only. `true`: the chart is shown a second time below itself. Default: `false`. |

## Chart types

| `notation`    | Name        | Default `ratio` |
|---------------|-------------|-----------------|
| `double-face` | Double-Face | 3               |
| `diagonal`    | Diagonal    | 2               |

### Double-Face

Each cell value is a number:

- `0`: the cell is off (background).
- `1`: the cell is on (part of the pattern).

### Diagonal

Each cell is a diagonal stroke, either `\` or `/`. Each cell value is a number:

- `0`: the cell has its starting direction (grey stroke).
- `1`: the cell has the other direction (blue stroke, part of the pattern).

Starting directions alternate like a checkerboard: the cell at column `col` and row `row` starts as `\` when `col + row + start` is even, and as `/` otherwise. Rows go in cycles of 4.

## Example

A Double-Face chart of 4 cards and 3 rows. The two middle cards are on in the middle row:

```json
{
    "version": 0.1,
    "notation": "double-face",
    "settings": {
        "ratio": 3
    },
    "size": {
        "cols": 4,
        "rows": 3
    },
    "cells": [
        [0, 0, 0],
        [0, 1, 0],
        [0, 1, 0],
        [0, 0, 0]
    ]
}
```

CWC writes the file on a single line. Line breaks and indentation are allowed when reading.
