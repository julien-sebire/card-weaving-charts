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
| `turns`      | array  | Threaded-in only: the turning direction of each row, `"F"` (forward) or `"B"` (backward), from row 0 (the top row) like the cells. Optional: without it, or if it has not one valid value per row, the rows turn as in a new chart: from the bottom row, 4 forward, then 4 backward, and so on. |
| `palette`    | array  | Threaded-in only: the colours of the threads, as CSS hex colours (`"#rrggbb"`). The holes of the cards refer to them by their index, from 0. Optional: without it, the chart keeps the palette of the chart it replaces. |
| `cards`      | array  | Threaded-in only: one object per card, from the left-most one. See [Threaded-in](#threaded-in). Missing cards, or missing fields of a card, take the default. |

## Settings

| Setting | Type   | Description |
|---------|--------|-------------|
| `ratio` | number | Cell height divided by cell width, a multiple of 0.5 and at least 0.5. Default: depends on the chart type. |
| `start` | number | Diagonal only. Direction of the top-left cell when it is `0`: `0` for `\`, `1` for `/`. Default: `0`. |
| `repeat` | boolean | Diagonal and Threaded-in. `true`: the chart is shown a second time, below itself in Diagonal, above itself in Threaded-in. Default: `false`. |

## Chart types

| `notation`    | Name        | Default `ratio` |
|---------------|-------------|-----------------|
| `double-face` | Double-Face | 3               |
| `diagonal`    | Diagonal    | 2               |
| `threaded-in` | Threaded-in | 1.5             |

### Double-Face

Each cell value is a number:

- `0`: the cell is off (background).
- `1`: the cell is on (part of the pattern).

### Diagonal

Each cell is a diagonal stroke, either `\` or `/`. Each cell value is a number:

- `0`: the cell has its starting direction (grey stroke).
- `1`: the cell has the other direction (blue stroke, part of the pattern).

Starting directions alternate like a checkerboard: the cell at column `col` and row `row` starts as `\` when `col + row + start` is even, and as `/` otherwise. Rows go in cycles of 2. Files from earlier versions may have a `cycleOffset` setting: it is ignored.

### Threaded-in

The cells are not drawn on yet: each cell value is `0`. Their colours come from the threading of the cards, in `cards`. Each card is an object:

| Field   | Type   | Description |
|---------|--------|-------------|
| `slant` | string | `"S"` (cells slanted as `\`) or `"Z"` (cells slanted as `/`). Default: `"S"` for the cards of the left half, `"Z"` for those of the right half. |
| `holes` | array  | Colours of holes 1 to 4, as indexes in `palette`, from 0. Default: `0` for each. Files from earlier versions may have CSS hex colours (`"#rrggbb"`) here: each one is read as the index of that colour in `palette`, which gets it added if it is not there. |

Each row has the colour of a hole. From the row just above the threading chart (the last row, `size.rows - 1`) upwards, the cards turn by a quarter for each row, from position 0. A forward row shows the hole at the current position (hole 1 at position 0, hole 4 at position 3, then again hole 1 at position 4), then moves to the next position. A backward row moves to the previous position, then shows its hole. So 4 forward rows then 4 backward rows show holes 1 2 3 4 4 3 2 1.

A forward row is slanted as its card's `slant`, a backward row the other way.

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
