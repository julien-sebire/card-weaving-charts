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
// Threaded-in: width of the hole numbers on the left of the threading chart, in pixels
const THREADED_IN_LABEL_WIDTH = 14;
// Threaded-in: gap between the cells and the turns of the rows on their right, in pixels
const THREADED_IN_TURN_GAP = 4;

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
// turns: optional, true for a chart type whose rows have a turning direction, kept in chart.data.turns.
// palette: optional, true for a chart type drawn with the colours of a palette, kept in chart.data.palette (see js/palette.js).
// newCard(c, cols, cards): optional, data of card c of a new chart of cols cards, kept for each card in chart.data.cards
// (saved as "cards"); with cards, those of the chart, for a card inserted at c.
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
        palette: true,
        turns: true,
        defaultSettings: {
            ratio: 1.5,
            // true: the chart is shown a second time above itself
            repeat: false
        },

        settingsMenu: '<p><input type="checkbox" id="repeat" onchange="document.getElementById(\'chart\').changeRepeat(this.checked);">'
            + ' <label for="repeat">Repeat</label></p>',

        refreshSettings: function (chart) {
            chart.settings.repeat = chart.settings.repeat === true;
            document.getElementById('repeat').checked = chart.settings.repeat;
        },

        // slant: 'S' (\) or 'Z' (/); holes: colours of holes 1 to 4, as their indexes in the palette
        // A new chart has S cards on its left half, Z cards on its right half; an inserted card is slanted as the card
        // on its right, or on its left at the right end.
        newCard: function (c, cols, cards) {
            let next = cards ? cards[c] || cards[c - 1] : undefined;
            return {slant: next ? next.slant : c < cols / 2 ? 'S' : 'Z', holes: [0, 0, 0, 0]};
        },

        // colour of the palette with index i (white if there is none)
        colour: function (chart, i) {
            return chart.data.palette[i] || '#ffffff';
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
                        return palette.selected;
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
                        palette.select(chart.data.cards[x].holes[hole(y)]);
                    }
                }
            };
        },

        // The slant of a cell: that of its card (S: \, Z: /) in a forward row, the other one in a backward row.
        // i: row counted from the top, the rows of the repeated copy first
        slant: function (chart, c, i) {
            return (chart.data.cards[c].slant === 'S') === (chart.data.turns[i % chart.data.rows] === 'F') ? '\\' : '/';
        },

        // Each cell is as high as two rows: it is between two lines across its card, each one going down by a row
        // height across the card (CELL_WIDTH * ratio), the next one a row height lower. Between two cells of the
        // same slant, the line has that slant: the cells are parallelograms. Where the turning direction changes,
        // the line has the slant of the row above, woven next: the cell below, the last before the turn, is a
        // triangle (one side twice as long, the other one of no length). In the Weaving view, a dashed line goes across
        // the chart there, between the F and B of the two rows.
        // The repeated copy is above the cells. Below them: the threading chart, one square cell per hole, then the
        // slant of each card. On the right of the cells: the turning direction of each row.
        createHtml: function (chart, cols, rows) {
            let type = this;
            let w = CELL_WIDTH, h = chart.cellHeight();
            let repeat = chart.settings.repeat === true;
            let cards = chart.data.cards;
            let turns = chart.data.turns;
            let count = rows * (repeat ? 2 : 1);
            chart.rowHoles = this.rowHoles(chart);
            // line i of card c, above row i: [y on the left, y on the right]
            let line = function (c, i) {
                let above = i > 0 ? type.slant(chart, c, i - 1) : null;
                let below = i < count ? type.slant(chart, c, i) : null;
                let slant = above === null ? below : above;
                return slant === '\\' ? [i * h, i * h + h] : [i * h + h, i * h];
            };
            // first: row at the top of these rows, counting the repeated copy's
            let rowsHtml = function (idPrefix, first) {
                let s = '';
                for (let r = 0; r < rows; r++) {
                    let i = first + r;
                    s += '<g class="row">';
                    for (let c = 0; c < cols; c++) {
                        let top = line(c, i), bottom = line(c, i + 1), y = i * h;
                        s += '<g id="' + idPrefix + '[' + c + ',' + r + ']" class="cell"'
                            + ' transform="translate(' + (c * w) + ',' + y + ')">'
                            + '<polygon points="0,' + (top[0] - y) + ' ' + w + ',' + (top[1] - y) + ' '
                            + w + ',' + (bottom[1] - y) + ' 0,' + (bottom[0] - y) + '"/></g>';
                    }
                    s += '</g>';
                }
                return s;
            };
            let first = repeat ? rows : 0;
            // the hole numbers on the left
            let s = '<g transform="translate(' + THREADED_IN_LABEL_WIDTH + ',0)">';
            if (repeat) {
                s += '<g class="repeat">' + rowsHtml('copy', 0) + '</g>'
                    + '<line class="repeat_start" x1="0" y1="' + (rows * h + h / 2) + '" x2="' + (cols * w) + '" y2="' + (rows * h + h / 2) + '"/>';
            }
            s += '<g id="design">' + rowsHtml('cell', first) + '</g>';
            // where the turning direction changes, between the turning directions of the two rows
            for (let i = 1; i < count; i++) {
                if (turns[(i - 1) % rows] !== turns[i % rows]) {
                    let y = i * h + h / 2;
                    s += '<line class="turn_change" x1="0" y1="' + y + '" x2="' + (cols * w) + '" y2="' + y + '"/>';
                }
            }
            // each row, from the middle of its cells' left side to the middle of the next row's
            s += '<rect id="design_area" y="' + (first * h + h / 2) + '" width="' + (cols * w) + '" height="' + (rows * h) + '" fill="none" pointer-events="none"/>';

            // the turning direction of each row, on the right, in front of the middle of its cells
            let turnLeft = cols * w + THREADED_IN_TURN_GAP;
            s += '<g class="turns">';
            for (let r = 0; r < rows; r++) {
                let y = (first + r) * h + h / 2;
                let forward = turns[r] === 'F';
                s += '<g id="turn[' + r + ']" class="turn control ' + (forward ? 'forward' : 'backward') + '" data-row="' + r + '">'
                    + '<title>' + (forward ? 'Forward' : 'Backward') + ' turn: click to turn ' + (forward ? 'backward' : 'forward') + '</title>'
                    + '<rect x="' + turnLeft + '" y="' + y + '" width="' + w + '" height="' + h + '"/>'
                    + '<text x="' + (turnLeft + w / 2) + '" y="' + (y + h / 2) + '">' + turns[r] + '</text></g>';
            }
            s += '</g>';

            let top = this.threadingTop(chart);
            s += '<g class="threading">';
            for (let y = 0; y < THREADED_IN_HOLES; y++) {
                for (let c = 0; c < cols; c++) {
                    // its title (tooltip) is written with its colour, see displayThreading
                    s += '<rect id="thread[' + c + ',' + y + ']" class="cell" x="' + (c * w) + '" y="' + (top + y * w) + '" width="' + w + '" height="' + w + '">'
                        + '<title></title></rect>';
                }
                s += '<text class="hole_number" x="' + (-THREADED_IN_LABEL_WIDTH / 2) + '" y="' + (top + y * w + w / 2) + '">'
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
            return s + '</g>';
        },

        // top of the threading chart: below the rows (and their copy), whose parallelograms go down by one more cell height
        threadingTop: function (chart) {
            let rows = chart.data.rows * (chart.settings.repeat === true ? 2 : 1);
            return (rows + 1) * chart.cellHeight() + THREADED_IN_GAP;
        },

        chartSize: function (chart) {
            return [THREADED_IN_LABEL_WIDTH + chart.data.cols * CELL_WIDTH + THREADED_IN_TURN_GAP + CELL_WIDTH,
                this.threadingTop(chart) + (THREADED_IN_HOLES + 1) * CELL_WIDTH];
        },

        // Hole shown by each row, as an index in the cards' holes, for the rows and for those of their repeated copy:
        // {cells: [...], copy: [...]}, by row from the top. From the bottom row, the cards turn by a quarter for each row.
        // A forward row shows the hole at the cards' position, then they turn to the next one;
        // a backward row turns back to the previous position, and shows that hole. So 4 forward rows then 4 backward
        // rows show holes 1 2 3 4 4 3 2 1. The copy goes on from the position the rows end at.
        rowHoles: function (chart) {
            let rows = chart.data.rows, turns = chart.data.turns;
            let position = 0;
            let holes = function () {
                let list = [];
                for (let r = rows - 1; r >= 0; r--) {
                    if (turns[r] === 'F') {
                        list[r] = position;
                        position++;
                    } else {
                        position--;
                        list[r] = position;
                    }
                    list[r] = (list[r] % THREADED_IN_HOLES + THREADED_IN_HOLES) % THREADED_IN_HOLES;
                }
                return list;
            };
            let cells = holes();
            return {cells: cells, copy: holes()};
        },

        // the colour of the hole each row shows (see rowHoles)
        displayCell: function (chart, x, y) {
            let holes = chart.data.cards[x].holes;
            chart.getCell(x, y).style.fill = this.colour(chart, holes[chart.rowHoles.cells[y]]);
            let copy = chart.getCopyCell(x, y);
            if (copy !== null) {
                copy.style.fill = this.colour(chart, holes[chart.rowHoles.copy[y]]);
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
            chart.querySelectorAll('.turn').forEach(function (turn) {
                turn.onmousedown = function (event) {
                    if (event.button === 0) {
                        type.switchTurn(chart, parseInt(turn.dataset.row));
                    }
                };
            });
        },

        displayThreading: function (chart, x) {
            let holes = chart.data.cards[x].holes;
            for (let y = 0; y < THREADED_IN_HOLES; y++) {
                let n = THREADED_IN_HOLES - y;
                let cell = document.getElementById('thread[' + x + ',' + y + ']');
                cell.style.fill = this.colour(chart, holes[n - 1]);
                cell.firstChild.textContent = 'Card ' + (x + 1) + ', hole ' + n + ': colour ' + (holes[n - 1] + 1)
                    + '\nLeft click: paint with the selected colour of the palette\nRight click: select this colour in the palette';
            }
        },

        // the threading of card x and its cells
        displayCard: function (chart, x) {
            this.displayThreading(chart, x);
            for (let y = 0; y < chart.data.rows; y++) {
                chart.displayCell(x, y);
            }
        },

        // Row colours come from the holes in turn (see rowHoles): when the rows move up or down, their turns with them,
        // the colours of every card's holes turn so that the rows keep their colours. The row that goes round, to the
        // bottom or to the top, now turns the cards first or last: by its turn, the others' holes are a quarter off.
        moveContent: function (chart, dx, dy) {
            let turns = chart.data.turns;
            // up: the top row is now the bottom one, woven first; down: the bottom row is now the top one
            let shift = dy < 0 ? (turns[turns.length - 1] === 'F' ? 1 : -1) : dy > 0 ? (turns[0] === 'F' ? -1 : 1) : 0;
            chart.data.cards.forEach(function (card) {
                if (shift > 0) {
                    // hole 2 gets the colour of hole 1, hole 1 that of hole 4
                    card.holes.unshift(card.holes.pop());
                }
                if (shift < 0) {
                    card.holes.push(card.holes.shift());
                }
            });
        },

        switchTurn: function (chart, r) {
            chart.saveState();
            chart.data.turns[r] = chart.data.turns[r] === 'F' ? 'B' : 'F';
            chart.display();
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
