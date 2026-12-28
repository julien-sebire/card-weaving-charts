// width of a cell in pixels, borders included, for all chart types
const CELL_WIDTH = 14;
// step of the +/- buttons changing the cell ratio (cell height / cell width), also its minimum
const RATIO_STEP = 0.5;

// Chart types, by the id saved as "notation" in chart files (see docs/file-format.md).
// name: shown to the user.
// defaultSettings: settings of a new chart, and of a loaded chart for the settings its file doesn't have.
//     ratio: cell height / cell width.
// cellContent(w, h): SVG drawn in each cell, over its background rect and its 4 border lines.
// displayCell(chart, x, y): updates the classes of cell (x, y), and of its neighbours if needed, from the chart data.
const chartTypes = {
    'double-face': {
        name: 'Double-Face',
        defaultSettings: {
            ratio: 3
        },

        cellContent: function (w, h) {
            return '';
        },

        // a toggled cell is surrounded by borders where its neighbours are not toggled, and at the edges of the chart
        displayCell: function (chart, x, y) {
            let data = chart.data;
            // background
            if (data.cells[x][y]) {
                chart.getCell(x, y).classList.add("toggled");
            } else {
                chart.getCell(x, y).classList.remove("toggled");
            }
            // borders
            if (this.checkNeighborX(data, x, y, -1)) {
                chart.getCell(x, y).classList.add("border_left");
                chart.getCell(x - 1, y).classList.add("border_right");
            } else {
                chart.getCell(x, y).classList.remove("border_left");
                chart.getCell(x - 1, y).classList.remove("border_right");
            }
            if (this.checkNeighborX(data, x, y, 1)) {
                chart.getCell(x, y).classList.add("border_right");
                chart.getCell(x + 1, y).classList.add("border_left");
            } else {
                chart.getCell(x, y).classList.remove("border_right");
                chart.getCell(x + 1, y).classList.remove("border_left");
            }
            if (this.checkNeighborY(data, x, y, -1)) {
                chart.getCell(x, y).classList.add("border_top");
                chart.getCell(x, y - 1).classList.add("border_bottom");
            } else {
                chart.getCell(x, y).classList.remove("border_top");
                chart.getCell(x, y - 1).classList.remove("border_bottom");
            }
            if (this.checkNeighborY(data, x, y, 1)) {
                chart.getCell(x, y).classList.add("border_bottom");
                chart.getCell(x, y + 1).classList.add("border_top");
            } else {
                chart.getCell(x, y).classList.remove("border_bottom");
                chart.getCell(x, y + 1).classList.remove("border_top");
            }
        },

        checkNeighborX: function (data, x, y, dx) {
            let neighbor = x + dx;
            if (neighbor === -1 || neighbor === data.cols) {
                return data.cells[x][y] === 1;
            }
            return data.cells[x][y] !== data.cells[neighbor][y];
        },

        checkNeighborY: function (data, x, y, dy) {
            let neighbor = y + dy;
            if (neighbor === -1 || neighbor === data.rows) {
                return data.cells[x][y] === 1;
            }
            return data.cells[x][y] !== data.cells[x][neighbor];
        }
    }
};

// type used when nothing else is said: at startup, and for chart files without a notation
const defaultChartType = 'double-face';
