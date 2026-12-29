// width of a cell in pixels, borders included, for all chart types
const CELL_WIDTH = 14;
// step of the +/- buttons changing the cell ratio (cell height / cell width), also its minimum
const RATIO_STEP = 0.5;

// Diagonal: gap of the diagonal strokes from the cell corners, in pixels
// (their thickness is in css/styles.css: --diagonal-stroke-width, --diagonal-toggled-stroke-width)
const DIAGONAL_PADDING = 3;
// Diagonal: number of rows in a cycle; a separator is shown after each cycle
const DIAGONAL_CYCLE_ROWS = 4;

// Chart types, by the id saved as "notation" in chart files (see docs/file-format.md).
// name: shown to the user.
// defaultSettings: settings of a new chart, and of a loaded chart for the settings its file doesn't have.
//     ratio: cell height / cell width.
// cellContent(w, h): SVG drawn in each cell, over its background rect and its 4 border lines.
// displayCell(chart, x, y): updates the classes of cell (x, y), and of its neighbours if needed, from the chart data.
// settingsMenu: optional HTML of the settings shown in the Notation menu.
// refreshSettings(chart): optional, called before each display: checks the settings against the chart, and shows them in the menu.
// lineCells(chart, x0, y0, x1, y1, value): optional, cells of a line drawn from (x0, y0) to (x1, y1) whose cells get value;
//     y may be a row of the repeated copy (rows to 2 * rows - 1). Without it, a straight line of cells is drawn.
// contentSettings: optional, settings that undo and redo restore with the cells.
// moveContent(chart, dx, dy): optional, called after the content is moved by one cell.
// A chart whose settings.repeat is true is shown a second time below itself (see chart.createHtml).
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
    },

    'diagonal': {
        name: 'Diagonal',
        defaultSettings: {
            ratio: 2,
            // 0: the top-left cell starts as \, 1: it starts as /
            start: 0,
            // the cycle separators are moved down by this number of rows, 0 to 3
            cycleOffset: 0,
            // true: the chart is shown a second time below itself
            repeat: false
        },

        settingsMenu: '<p><input type="button" value="Swap starting diagonals"'
            + ' onclick="let chart = document.getElementById(\'chart\'); chart.saveState(); chart.changeSetting(\'start\', 1 - chart.settings.start);"></p>'
            + '<p>Cycle offset'
            + ' <input type="button" value="-" title="Move the cycle separators up" onclick="chartTypes[\'diagonal\'].changeCycleOffset(-1);">'
            + ' <span id="cycle_offset"></span>'
            + ' <input type="button" value="+" title="Move the cycle separators down" onclick="chartTypes[\'diagonal\'].changeCycleOffset(1);"></p>'
            + '<p><input type="checkbox" id="repeat" onchange="chartTypes[\'diagonal\'].changeRepeat(this.checked);">'
            + ' <label for="repeat">Repeat</label></p>',

        // settings that are part of the drawing: undo and redo restore them with the cells
        contentSettings: ['start'],

        // a move by one cell lands each cell on the other square of the checkerboard:
        // swapping the starting diagonals keeps the direction and colour of the moved cells
        moveContent: function (chart, dx, dy) {
            chart.settings.start = 1 - chart.settings.start;
        },

        refreshSettings: function (chart) {
            let settings = chart.settings;
            if (![0, 1, 2, 3].includes(settings.cycleOffset)) {
                settings.cycleOffset = 0;
            }
            settings.repeat = settings.repeat === true;
            document.getElementById('cycle_offset').textContent = settings.cycleOffset;
            document.getElementById('repeat').checked = settings.repeat;
        },

        changeCycleOffset: function (delta) {
            let chart = document.getElementById('chart');
            chart.changeSetting('cycleOffset', (chart.settings.cycleOffset + delta + DIAGONAL_CYCLE_ROWS) % DIAGONAL_CYCLE_ROWS);
            this.refreshSettings(chart);
        },

        changeRepeat: function (repeat) {
            let chart = document.getElementById('chart');
            chart.settings.repeat = repeat;
            chart.display();
        },

        // both diagonals are drawn, the CSS shows the one matching the cell's direction
        cellContent: function (w, h) {
            let p = DIAGONAL_PADDING;
            return '<line class="backslash" x1="' + p + '" y1="' + p + '" x2="' + (w - p) + '" y2="' + (h - p) + '"/>'
                + '<line class="slash" x1="' + p + '" y1="' + (h - p) + '" x2="' + (w - p) + '" y2="' + p + '"/>';
        },

        // starting directions alternate like a checkerboard; a toggled cell has the other direction
        isBackslash: function (chart, x, y) {
            let startsAsBackslash = (x + y + chart.settings.start) % 2 === 0;
            return startsAsBackslash !== (chart.data.cells[x][y] === 1);
        },

        // A line of strokes joined end to end. A stroke joins its left, right, top or bottom neighbour's
        // when their directions differ, and its diagonal neighbour's when both go that diagonal's way.
        // Each step goes to the neighbour, towards the end, whose stroke joins the current one once both have
        // the line's value, and of those the closest to the line as dragged; it breaks only when no step can join.
        lineCells: function (chart, x0, y0, x1, y1, value) {
            let rows = chart.data.rows;
            let backslash = function (x, y) {
                return ((x + y % rows + chart.settings.start) % 2 === 0) !== (value === 1);
            };
            let joins = function (x, y, nx, ny) {
                if (x === nx || y === ny) {
                    return backslash(x, y) !== backslash(nx, ny);
                }
                let way = (nx - x) === (ny - y);
                return backslash(x, y) === way && backslash(nx, ny) === way;
            };
            let length = Math.hypot(x1 - x0, y1 - y0);
            let cells = [[x0, y0]];
            let x = x0, y = y0;
            while (x !== x1 || y !== y1) {
                let sx = Math.sign(x1 - x), sy = Math.sign(y1 - y);
                let steps = [];
                if (sx !== 0 && sy !== 0) {
                    steps.push([x + sx, y + sy]);
                }
                if (sx !== 0) {
                    steps.push([x + sx, y]);
                }
                if (sy !== 0) {
                    steps.push([x, y + sy]);
                }
                let best = null, bestScore = 0;
                steps.forEach(function (step) {
                    let distance = Math.abs((x1 - x0) * (step[1] - y0) - (y1 - y0) * (step[0] - x0)) / length;
                    let score = (joins(x, y, step[0], step[1]) ? 0 : 1000) + distance;
                    if (best === null || score < bestScore) {
                        best = step;
                        bestScore = score;
                    }
                });
                x = best[0];
                y = best[1];
                cells.push(best);
            }
            return cells;
        },

        // a darker border is shown between two neighbours of different directions (so in the same state),
        // as the right border of the left cell or the bottom border of the top cell
        displayCell: function (chart, x, y) {
            let data = chart.data;
            let cell = chart.getCell(x, y);
            let backslash = this.isBackslash(chart, x, y);
            cell.classList.toggle('toggled', data.cells[x][y] === 1);
            cell.classList.toggle('backslash', backslash);
            cell.classList.toggle('slash', !backslash);
            cell.classList.toggle('cycle_end', (y + 1 - chart.settings.cycleOffset) % DIAGONAL_CYCLE_ROWS === 0);
            if (x > 0) {
                chart.getCell(x - 1, y).classList.toggle('border_right', this.isBackslash(chart, x - 1, y) !== backslash);
            }
            if (x < data.cols - 1) {
                cell.classList.toggle('border_right', this.isBackslash(chart, x + 1, y) !== backslash);
            }
            if (y > 0) {
                chart.getCell(x, y - 1).classList.toggle('border_bottom', this.isBackslash(chart, x, y - 1) !== backslash);
            }
            if (y < data.rows - 1) {
                cell.classList.toggle('border_bottom', this.isBackslash(chart, x, y + 1) !== backslash);
            }
        }
    }
};

// type used when nothing else is said: at startup, and for chart files without a notation
const defaultChartType = 'double-face';
