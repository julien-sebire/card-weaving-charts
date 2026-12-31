// width of a cell in pixels, borders included, for all chart types
const CELL_WIDTH = 14;
// step of the +/- buttons changing the cell ratio (cell height / cell width), also its minimum
const RATIO_STEP = 0.5;

// Diagonal: gap of the diagonal strokes from the cell corners, in pixels
// (their thickness is in css/styles.css: --diagonal-stroke-width, --diagonal-toggled-stroke-width)
const DIAGONAL_PADDING = 3;
// Diagonal: number of rows in a cycle; a separator is shown after each cycle
const DIAGONAL_CYCLE_ROWS = 2;

// Threaded-in: number of holes of a card, the rows of the threading chart
const THREADED_IN_HOLES = 4;
// Threaded-in: gap between the cells and the threading chart, in pixels
const THREADED_IN_GAP = 6;
// Threaded-in: width of the hole numbers on the right of the threading chart, in pixels
const THREADED_IN_LABEL_WIDTH = 14;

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
// views: optional, false for a chart type shown only in the Weaving view.
// newCard(): optional, data of a new card, kept for each card in chart.data.cards (saved as "cards").
// grids(chart): optional, grids to draw on that the chart type adds, by the prefix of their cells' ids,
//     or null for 'cell' when the chart's cells cannot be drawn on (see chart.grids).
// createHtml(chart, cols, rows), chartSize(chart): optional, the chart's SVG and its [width, height], in place of
//     the common grid of cells; the SVG has a rect#design_area where the cards and rows are, for the +/x buttons.
// redraw(chart): optional, called after the cells are displayed again, for what else the chart type shows.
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
            // true: the chart is shown a second time below itself
            repeat: false
        },

        settingsMenu: '<p><input type="button" value="Swap starting diagonals"'
            + ' onclick="let chart = document.getElementById(\'chart\'); chart.saveState(); chart.changeSetting(\'start\', 1 - chart.settings.start);"></p>'
            + '<p><input type="checkbox" id="repeat" onchange="document.getElementById(\'chart\').changeRepeat(this.checked);">'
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
            // a setting of earlier versions, no longer used nor saved
            delete settings.cycleOffset;
            settings.repeat = settings.repeat === true;
            document.getElementById('repeat').checked = settings.repeat;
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
            cell.classList.toggle('cycle_end', (y + 1) % DIAGONAL_CYCLE_ROWS === 0);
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
    },

    'threaded-in': {
        name: 'Threaded-in',
        views: false,
        defaultSettings: {
            ratio: 1.5,
            // true: the chart is shown a second time above itself
            repeat: false
        },

        // colour the threading chart is painted with, from chart to chart
        paintColour: '#1a3fa8',

        settingsMenu: '<p><label for="paint_colour">Colour</label>'
            + ' <input type="color" id="paint_colour" title="Colour of the threading chart cells: left click paints it, right click picks it from a cell"'
            + ' oninput="chartTypes[\'threaded-in\'].paintColour = this.value;"></p>'
            + '<p><input type="checkbox" id="repeat" onchange="document.getElementById(\'chart\').changeRepeat(this.checked);">'
            + ' <label for="repeat">Repeat</label></p>',

        refreshSettings: function (chart) {
            chart.settings.repeat = chart.settings.repeat === true;
            document.getElementById('repeat').checked = chart.settings.repeat;
            document.getElementById('paint_colour').value = this.paintColour;
        },

        // slant: 'S' (\) or 'Z' (/); holes: colours of holes 1 to 4
        newCard: function () {
            return {slant: 'S', holes: ['#ffffff', '#ffffff', '#ffffff', '#ffffff']};
        },

        // The threading chart: cell (x, y) is hole 4 - y of card x (holes are numbered bottom to top).
        // The cells above it are not drawn on: their colours come from the threading.
        grids: function (chart) {
            let type = this;
            let hole = function (y) {
                return THREADED_IN_HOLES - 1 - y;
            };
            return {
                cell: null,
                thread: {
                    valueFor: function (button) {
                        return type.paintColour;
                    },
                    valueIn: function (state, x, y) {
                        return state.cards[x].holes[hole(y)];
                    },
                    setValue: function (x, y, value) {
                        let holes = chart.data.cards[x].holes;
                        if (holes[hole(y)] !== value) {
                            holes[hole(y)] = value;
                            type.displayCard(chart, x);
                        }
                    },
                    touchButton: function (x, y) {
                        return 0;
                    },
                    pick: function (x, y) {
                        type.paintColour = chart.data.cards[x].holes[hole(y)];
                        document.getElementById('paint_colour').value = type.paintColour;
                    }
                }
            };
        },

        // Each cell is a parallelogram as high as a cell (CELL_WIDTH * ratio), slanted by that height across its
        // width: \ for an S card, / for a Z card. Cells are stacked down each card; the repeated copy is above them.
        // Below them: the threading chart, one square cell per hole, then the slant of each card.
        createHtml: function (chart, cols, rows) {
            let w = CELL_WIDTH, h = chart.cellHeight();
            let repeat = chart.settings.repeat === true;
            let cards = chart.data.cards;
            let shapes = {
                S: '0,0 ' + w + ',' + h + ' ' + w + ',' + (2 * h) + ' 0,' + h,
                Z: '0,' + h + ' ' + w + ',0 ' + w + ',' + h + ' 0,' + (2 * h)
            };
            // first: row of the chart at the top of these rows, counting the repeated copy's
            let rowsHtml = function (idPrefix, first) {
                let s = '';
                for (let r = 0; r < rows; r++) {
                    s += '<g class="row">';
                    for (let c = 0; c < cols; c++) {
                        s += '<g id="' + idPrefix + '[' + c + ',' + r + ']" class="cell"'
                            + ' transform="translate(' + (c * w) + ',' + ((first + r) * h) + ')">'
                            + '<polygon points="' + shapes[cards[c].slant] + '"/></g>';
                    }
                    s += '</g>';
                }
                return s;
            };
            let first = repeat ? rows : 0;
            let s = '';
            if (repeat) {
                s += '<g class="repeat">' + rowsHtml('copy', 0) + '</g>'
                    + '<line class="repeat_start" x1="0" y1="' + (rows * h + h / 2) + '" x2="' + (cols * w) + '" y2="' + (rows * h + h / 2) + '"/>';
            }
            s += '<g id="design">' + rowsHtml('cell', first) + '</g>'
                // each row, from the middle of its cells' left side to the middle of the next row's
                + '<rect id="design_area" y="' + (first * h + h / 2) + '" width="' + (cols * w) + '" height="' + (rows * h) + '" fill="none" pointer-events="none"/>';

            let top = this.threadingTop(chart);
            s += '<g class="threading">';
            for (let y = 0; y < THREADED_IN_HOLES; y++) {
                for (let c = 0; c < cols; c++) {
                    s += '<rect id="thread[' + c + ',' + y + ']" class="cell" x="' + (c * w) + '" y="' + (top + y * w) + '" width="' + w + '" height="' + w + '"/>';
                }
                s += '<text class="hole_number" x="' + (cols * w + THREADED_IN_LABEL_WIDTH / 2) + '" y="' + (top + y * w + w / 2) + '">'
                    + (THREADED_IN_HOLES - y) + '</text>';
            }
            let slantTop = top + THREADED_IN_HOLES * w;
            for (let c = 0; c < cols; c++) {
                s += '<g id="slant[' + c + ']" class="slant control" data-card="' + c + '"><title>Card ' + (c + 1) + ': click to switch between S (\\) and Z (/)</title>'
                    + '<rect x="' + (c * w) + '" y="' + slantTop + '" width="' + w + '" height="' + w + '"/>'
                    + '<text x="' + (c * w + w / 2) + '" y="' + (slantTop + w / 2) + '">' + cards[c].slant + '</text></g>';
            }
            s += '</g>';
            // centre line, between the two middle cards
            if (cols % 2 === 0) {
                s += '<line class="middle_line" x1="' + (cols * w / 2) + '" y1="0" x2="' + (cols * w / 2) + '" y2="' + slantTop + '"/>';
            }
            return s;
        },

        // top of the threading chart: below the rows (and their copy), whose parallelograms go down by one more cell height
        threadingTop: function (chart) {
            let rows = chart.data.rows * (chart.settings.repeat === true ? 2 : 1);
            return (rows + 1) * chart.cellHeight() + THREADED_IN_GAP;
        },

        chartSize: function (chart) {
            return [chart.data.cols * CELL_WIDTH + THREADED_IN_LABEL_WIDTH,
                this.threadingTop(chart) + (THREADED_IN_HOLES + 1) * CELL_WIDTH];
        },

        // Rows take the colours of the holes in turn, from hole 1 for the row just above the threading chart, upwards;
        // they go on in the repeated copy above.
        displayCell: function (chart, x, y) {
            let rows = chart.data.rows;
            let holes = chart.data.cards[x].holes;
            let fromBottom = rows - 1 - y;
            chart.getCell(x, y).style.fill = holes[fromBottom % THREADED_IN_HOLES];
            let copy = chart.getCopyCell(x, y);
            if (copy !== null) {
                copy.style.fill = holes[(rows + fromBottom) % THREADED_IN_HOLES];
            }
        },

        redraw: function (chart) {
            let type = this;
            chart.data.cards.forEach(function (card, x) {
                type.displayThreading(chart, x);
            });
            chart.querySelectorAll('.slant').forEach(function (slant) {
                slant.onmousedown = function (event) {
                    if (event.button === 0) {
                        type.switchSlant(chart, parseInt(slant.dataset.card));
                    }
                };
            });
        },

        displayThreading: function (chart, x) {
            let holes = chart.data.cards[x].holes;
            for (let y = 0; y < THREADED_IN_HOLES; y++) {
                document.getElementById('thread[' + x + ',' + y + ']').style.fill = holes[THREADED_IN_HOLES - 1 - y];
            }
        },

        // the threading of card x and its cells
        displayCard: function (chart, x) {
            this.displayThreading(chart, x);
            for (let y = 0; y < chart.data.rows; y++) {
                chart.displayCell(x, y);
            }
        },

        switchSlant: function (chart, x) {
            chart.saveState();
            let card = chart.data.cards[x];
            card.slant = card.slant === 'S' ? 'Z' : 'S';
            chart.display();
        }
    }
};

// type used when nothing else is said: at startup, and for chart files without a notation
const defaultChartType = 'double-face';
