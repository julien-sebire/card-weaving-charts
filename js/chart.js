function newChart(filename, type, settings) {
    document.getElementById('filename').value = filename;
    let chart = document.getElementById('chart');
    if (chart !== null) {
        chart.remove();
    }
    createChart(type, settings);
}

// true when the current chart may be replaced: nothing drawn, no unsaved change, or the user accepts to lose them
function confirmDiscard() {
    let chart = document.getElementById('chart');
    if (chart === null || !chart.hasDrawnCells() || !chart.isUnsaved()) {
        return true;
    }
    return confirm('The current chart has unsaved changes, they will be lost. Continue anyway?');
}

// New chart, from the Files menu: asks before discarding unsaved changes, keeps the ratio when the type stays the same
function newChartFromMenu() {
    let chart = document.getElementById('chart');
    let type = document.getElementById('chart_type').value;
    if (!confirmDiscard()) {
        return;
    }
    let settings = chart !== null && chart.type === type ? {ratio: chart.settings.ratio} : undefined;
    newChart('', type, settings);
}

const SVG_NS = 'http://www.w3.org/2000/svg';

// cells of a straight line from (x0, y0) to (x1, y1), each one touching the previous one by a side or a corner
function bresenham(x0, y0, x1, y1) {
    let cells = [];
    let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    let sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    while (true) {
        cells.push([x0, y0]);
        if (x0 === x1 && y0 === y1) {
            return cells;
        }
        let e2 = 2 * err;
        if (e2 >= dy) {
            err += dy;
            x0 += sx;
        }
        if (e2 <= dx) {
            err += dx;
            y0 += sy;
        }
    }
}

// number of steps ctrl-z can undo
const UNDO_LIMIT = 100;

// size of a new chart when the Sizes menu holds no valid one
const DEFAULT_SIZE = 8;

// rows of turns in each direction, in turn, for a new chart
const TURNS_BLOCK = 4;

// turns of a new chart of rows rows (see chart.data.turns): from the bottom row, TURNS_BLOCK forward, then
// TURNS_BLOCK backward, and so on
function defaultTurns(rows) {
    let turns = [];
    for (let r = 0; r < rows; r++) {
        let fromBottom = rows - 1 - r;
        turns[r] = Math.floor(fromBottom / TURNS_BLOCK) % 2 === 0 ? 'F' : 'B';
    }
    return turns;
}

// number in a field of the Sizes menu, 0 if it is not a whole number
function readDimension(id) {
    let value = document.getElementById(id).value.trim();
    let n = Number(value);
    return /^\d+$/.test(value) && Number.isSafeInteger(n) ? n : 0;
}

// settings: optional, as saved in chart files; missing ones take the chart type's defaults
function createChart(type, settings) {
    let chart = document.createElementNS(SVG_NS, 'svg');
    chart.id = 'chart';
    chart.type = type;
    chart.dataset.type = type;
    document.getElementById('current_type').textContent = chartTypes[type].name;
    chart.settings = Object.assign({}, chartTypes[type].defaultSettings, settings);
    if (!(chart.settings.ratio >= RATIO_STEP)) {
        chart.settings.ratio = chartTypes[type].defaultSettings.ratio;
    }
    document.getElementById('ratio').textContent = chart.settings.ratio;
    document.getElementById('notation_settings').innerHTML = chartTypes[type].settingsMenu || '<p>No settings</p>';
    // a chart type with views: false has only one, the Weaving view
    document.getElementById('palette').hidden = chartTypes[type].palette !== true;
    let views = chartTypes[type].views !== false;
    document.getElementById('view_choice').hidden = !views;
    if (views && document.getElementById('view_drawing').checked) {
        chart.classList.add('drawing');
    }
    // the drag in progress with the mouse, null when there is none (see startDrawing)
    chart.drawing = null;
    chart.oncontextmenu = function (event) {
        event.preventDefault();
    };
    // states before each change of the cells or of the size, the last one first to be undone
    chart.history = [];
    // states undone, the last one first to be redone; a new change empties it
    chart.future = [];
    chart.data = {
        cells: [],
        // one entry per card, for the chart types with a newCard function (see js/types.js), undefined for the others
        cards: undefined,
        // colours, for the chart types with palette: true (see js/palette.js), undefined for the others
        palette: undefined,
        // turning direction of each row, 'F' (forward) or 'B' (backward), from the top row like the cells,
        // for the chart types with turns: true, undefined for the others
        turns: undefined,
        // the size in the Sizes menu, or the default one if it is unfinished
        cols: readDimension('cols') || DEFAULT_SIZE,
        rows: readDimension('rows') || DEFAULT_SIZE,

        init: function () {
            this.cells = [];
            for (let c = 0; c < this.cols; c++) {
                this.cells[c] = [];
                for (let r = 0; r < this.rows; r++) {
                    this.cells[c][r] = 0;
                }
            }
            if (chartTypes[type].palette === true) {
                this.palette = palette.kept.slice();
            }
            if (chartTypes[type].newCard) {
                this.cards = [];
                for (let c = 0; c < this.cols; c++) {
                    this.cards[c] = chartTypes[type].newCard(c, this.cols);
                }
            }
            if (chartTypes[type].turns === true) {
                this.turns = defaultTurns(this.rows);
            }
        },

        resize: function (newCols, newRows) {
            if (newCols === this.cols && newRows === this.rows) {
                return
            }

            // resize cols
            if (newCols > this.cols) {
                this.addCols(this.cols, newCols - this.cols);
            }
            if (newCols < this.cols) {
                this.removeCols(newCols, this.cols - newCols);
            }
            this.cols = newCols;

            // resize rows
            if (newRows > this.rows) {
                this.addRows(this.rows, newRows - this.rows);
            }
            if (newRows < this.rows) {
                this.removeRows(newRows, this.rows - newRows);
            }
            this.rows = newRows;
        },

        addCols: function (start, number) {
            for (let c = 0; c < number; c++) {
                let col = [];
                for (let r = 0; r < this.rows; r++) {
                    col[r] = 0;
                }
                this.cells.splice(start, 0, col)
                if (this.cards) {
                    this.cards.splice(start, 0, chartTypes[type].newCard(start, this.cols + 1, this.cards));
                }
            }
            this.cols++;
        },

        removeCols: function (start, number) {
            this.cells.splice(start, number);
            if (this.cards) {
                this.cards.splice(start, number);
            }
            this.cols--;
        },

        addRows: function (start, number) {
            for (let c = 0; c < this.cols; c++) {
                for (let r = 0; r < number; r++) {
                    this.cells[c].splice(start, 0, 0)
                }
            }
            // a new row turns as the row below it (woven just before it), or as the one above at the bottom
            if (this.turns) {
                let turn = this.turns[start] || this.turns[start - 1] || 'F';
                for (let r = 0; r < number; r++) {
                    this.turns.splice(start, 0, turn);
                }
            }
            this.rows++;
        },

        removeRows: function (start, number) {
            for (let c = 0; c < this.cols; c++) {
                this.cells[c].splice(start, number);
            }
            if (this.turns) {
                this.turns.splice(start, number);
            }
            this.rows--;
        },

        toggleCell: function (x, y) {
            this.cells[x][y] = 1 - this.cells[x][y];
        }
    };

    // Grids to draw on, by the prefix of their cells' ids: the chart's cells ('cell'), and those a chart type adds.
    // A grid:
    //   valueFor(button): value the cells get when drawn with a mouse button, 0 (left) or 2 (right)
    //   valueIn(state, x, y): value of cell (x, y) in a state (see currentState)
    //   setValue(x, y, value): sets the value of cell (x, y) and shows it
    //   touchButton(x, y): button a finger touching cell (x, y) acts as
    //   toggle(x, y): optional, toggles cell (x, y) (alt-drag); without it, alt-drag paints
    //   lineCells(x0, y0, x1, y1, value): optional, cells of a line; without it, a straight line of cells
    //   pick(x, y): optional, right button: picks the value of cell (x, y) in place of drawing
    // The rows of the repeated copy count after those of the chart (y from rows to 2 * rows - 1).
    chart.grids = Object.assign({
        cell: {
            valueFor: function (button) {
                return button === 0 ? 1 : 0;
            },
            valueIn: function (state, x, y) {
                return state.cells[x][y % state.rows];
            },
            setValue: function (x, y, value) {
                chart.setCellValue(x, y, value);
            },
            touchButton: function (x, y) {
                return chart.data.cells[x][y % chart.data.rows] === 1 ? 2 : 0;
            },
            toggle: function (x, y) {
                chart.toggleCell(x, y % chart.data.rows);
            },
            lineCells: function (x0, y0, x1, y1, value) {
                return chart.lineCells(x0, y0, x1, y1, value);
            }
        }
    }, chartTypes[type].grids ? chartTypes[type].grids(chart) : {});

    chart.display = function () {
        if (chartTypes[this.type].refreshSettings) {
            chartTypes[this.type].refreshSettings(this);
        }
        this.innerHTML = this.createHtml(this.data.cols, this.data.rows);
        let size = chartTypes[this.type].chartSize
            ? chartTypes[this.type].chartSize(this)
            : [this.data.cols * CELL_WIDTH, this.data.rows * this.cellHeight() * (this.settings.repeat === true ? 2 : 1)];
        this.setAttribute('width', size[0]);
        this.setAttribute('height', size[1]);
        document.getElementById('cols').value = this.data.cols;
        document.getElementById('rows').value = this.data.rows;
        this.displayStatus();
        if (this.data.palette !== undefined) {
            palette.display();
        }
        // the cells of each grid that can be drawn on
        this.querySelectorAll('.cell').forEach(function (cell) {
            let p = chart.cellAt(cell);
            if (p === null) {
                return;
            }
            cell.onmousedown = function (event) {
                chart.startDrawing(p[0], p[1], event, p[2]);
            }
            cell.onmouseenter = function () {
                chart.drawTo(p[0], p[1], p[2]);
            }
        });
        this.redraw();
    }


    chart.currentState = function () {
        let settings = {};
        (chartTypes[this.type].contentSettings || []).forEach(function (name) {
            settings[name] = chart.settings[name];
        });
        return {
            cols: this.data.cols,
            rows: this.data.rows,
            cells: this.data.cells.map(function (col) {
                return col.slice();
            }),
            cards: this.data.cards === undefined ? undefined : JSON.parse(JSON.stringify(this.data.cards)),
            palette: this.data.palette === undefined ? undefined : this.data.palette.slice(),
            turns: this.data.turns === undefined ? undefined : this.data.turns.slice(),
            settings: settings
        };
    }

    chart.restoreState = function (state) {
        this.data.cols = state.cols;
        this.data.rows = state.rows;
        this.data.cells = state.cells;
        this.data.cards = state.cards;
        this.data.palette = state.palette;
        this.data.turns = state.turns;
        Object.assign(this.settings, state.settings);
        this.display();
    }

    chart.saveState = function () {
        this.commitState(this.currentState());
    }

    // state: as before the change being made
    chart.commitState = function (state) {
        this.history.push(state);
        if (this.history.length > UNDO_LIMIT) {
            this.history.shift();
        }
        this.future = [];
    }

    chart.undo = function () {
        // a drag in progress is first finished, so it is what gets undone
        this.endDrawing();
        let state = this.history.pop();
        if (state === undefined) {
            return;
        }
        this.future.push(this.currentState());
        this.restoreState(state);
    }

    chart.redo = function () {
        this.endDrawing();
        let state = this.future.pop();
        if (state === undefined) {
            return;
        }
        this.history.push(this.currentState());
        this.restoreState(state);
    }

    // remembers the chart as it is in its file (or as it was created), to tell unsaved changes
    chart.markSaved = function () {
        this.savedJson = JSON.stringify(chartToJson());
    }

    chart.isUnsaved = function () {
        return JSON.stringify(chartToJson()) !== this.savedJson;
    }

    // cells on, or cards changed from those of a new chart
    chart.hasDrawnCells = function () {
        let type = chartTypes[this.type], cols = this.data.cols;
        return this.data.cells.some(function (col) {
            return col.includes(1);
        }) || (this.data.cards || []).some(function (card, c) {
            return JSON.stringify(card) !== JSON.stringify(type.newCard(c, cols));
        }) || this.data.turns !== undefined && this.data.turns.join('') !== defaultTurns(this.data.rows).join('');
    }

    chart.displayStatus = function () {
        document.getElementById('status_name').textContent = document.getElementById('filename').value || 'No name';
        document.getElementById('status_type').textContent = chartTypes[this.type].name;
        let cols = this.data.cols, rows = this.data.rows;
        document.getElementById('status_size').textContent =
            cols + (cols === 1 ? ' card' : ' cards') + ' \u00d7 ' + rows + (rows === 1 ? ' row' : ' rows');
    }

    chart.cellHeight = function () {
        return CELL_WIDTH * this.settings.ratio;
    }

    // delta: number of ratio steps to add (negative to remove)
    chart.changeRatio = function (delta) {
        let ratio = this.settings.ratio + delta * RATIO_STEP;
        if (ratio < RATIO_STEP) {
            return;
        }
        this.settings.ratio = ratio;
        document.getElementById('ratio').textContent = ratio;
        this.display();
    }

    chart.changeSetting = function (name, value) {
        this.settings[name] = value;
        this.redraw();
    }

    // repeat: true to show the chart a second time (for the chart types with a repeat setting)
    chart.changeRepeat = function (repeat) {
        this.settings.repeat = repeat;
        this.display();
    }

    chart.changeView = function (view) {
        if (view === 'drawing') {
            this.classList.add('drawing');
        } else {
            this.classList.remove('drawing');
        }
    }

    chart.createHtml = function (cols, rows) {
        if (chartTypes[this.type].createHtml) {
            return chartTypes[this.type].createHtml(this, cols, rows);
        }
        let w = CELL_WIDTH, h = this.cellHeight();
        // background, then one line per border side, each drawn inside the cell, then what the chart type adds
        let cellContent = '<rect width="' + w + '" height="' + h + '"/>'
            + '<line class="top" x1="0" y1="0.5" x2="' + w + '" y2="0.5"/>'
            + '<line class="right" x1="' + (w - 0.5) + '" y1="0" x2="' + (w - 0.5) + '" y2="' + h + '"/>'
            + '<line class="bottom" x1="0" y1="' + (h - 0.5) + '" x2="' + w + '" y2="' + (h - 0.5) + '"/>'
            + '<line class="left" x1="0.5" y1="0" x2="0.5" y2="' + h + '"/>'
            + chartTypes[this.type].cellContent(w, h);

        // idPrefix: 'cell' for the chart, 'copy' for its repeated copy
        let rowsHtml = function (idPrefix) {
            let s = '';
            for (let r = 0; r < rows; r++) {
                s += '<g class="row">';
                for (let c = 0; c < cols; c++) {
                    s += '<g id="' + idPrefix + '[' + c + ',' + r + ']" class="cell';
                    // middle mark
                    if (c === cols / 2 - 1) {
                        s += ' middle_right';
                    }
                    if (c === cols / 2) {
                        s += ' middle_left';
                    }
                    s += '" transform="translate(' + (c * w) + ',' + (r * h) + ')">' + cellContent + '</g>';
                }
                s += '</g>';
            }
            return s;
        };

        let s = '<g id="design">' + rowsHtml('cell') + '</g>'
            // where the rows are, for the +/x buttons
            + '<rect id="design_area" width="' + (cols * w) + '" height="' + (rows * h) + '" fill="none" pointer-events="none"/>';
        // repetition: the chart shown a second time below itself, and a line where the copy starts
        if (this.settings.repeat === true) {
            s += '<g class="repeat" transform="translate(0,' + (rows * h) + ')">' + rowsHtml('copy') + '</g>'
                + '<line class="repeat_start" x1="0" y1="' + (rows * h) + '" x2="' + (cols * w) + '" y2="' + (rows * h) + '"/>';
        }

        return s;
    }

    chart.redraw = function () {
        for (let r = 0; r < this.data.rows; r++) {
            for (let c = 0; c < this.data.cols; c++) {
                this.displayCell(c, r);
            }
        }
        if (chartTypes[this.type].redraw) {
            chartTypes[this.type].redraw(this);
        }
    }

    chart.resize = function () {
        let cols = readDimension('cols');
        let rows = readDimension('rows');
        if (cols < 1 || rows < 1) {
            alert("Please enter a positive whole number for both cards and rows.");
            return;
        }
        if (cols !== this.data.cols || rows !== this.data.rows) {
            this.saveState();
        }
        this.data.resize(cols, rows);
        this.display();
    }

    // Drawing with the mouse, from a mousedown on a cell to the mouseup anywhere.
    // Left button: cells on; right button: cells off.
    // Modes, by the key held at the mousedown:
    //   none: paint the cells the mouse goes over
    //   alt: toggle each cell the mouse goes over
    //   ctrl: rectangle from the first cell to the current one
    //   shift: line from the first cell to the current one
    // Rectangles and lines are shown on the chart as they are dragged, and kept at the mouseup.
    // Rows of the repeated copy count after those of the chart (y from rows to 2 * rows - 1).
    // grid: the one drawn on (see chart.grids), the chart's cells if none is given.
    chart.startDrawing = function (x, y, event, grid) {
        if (event.button !== 0 && event.button !== 2) {
            return;
        }
        grid = grid || this.grids.cell;
        // no text selection, nor the browser's own use of the modifier keys
        event.preventDefault();
        this.endDrawing();
        if (event.button === 2 && grid.pick) {
            grid.pick(x, y);
            return;
        }
        this.drawing = {
            mode: event.altKey && grid.toggle ? 'toggle' : event.ctrlKey || event.metaKey ? 'rectangle' : event.shiftKey ? 'line' : 'paint',
            grid: grid,
            button: event.button,
            value: grid.valueFor(event.button),
            start: [x, y],
            last: [x, y],
            // the whole drag is undone at once, back to this state
            before: this.currentState(),
            // cells of the rectangle or line shown, put back to their value before when it changes
            shown: []
        };
        if (this.drawing.mode === 'toggle') {
            grid.toggle(x, y);
        } else {
            this.drawTo(x, y, grid);
        }
    }

    // grid: the one of cell (x, y); the drag goes on only over the grid it started on
    chart.drawTo = function (x, y, grid) {
        let d = this.drawing;
        if (d === null || grid !== undefined && grid !== d.grid) {
            return;
        }
        let g = d.grid;
        switch (d.mode) {
            case 'toggle':
                g.toggle(x, y);
                break;
            case 'paint':
                // from the last cell, so a fast move leaves no gap
                bresenham(d.last[0], d.last[1], x, y).forEach(function (p) {
                    g.setValue(p[0], p[1], d.value);
                });
                break;
            default:
                d.shown.forEach(function (p) {
                    g.setValue(p[0], p[1], g.valueIn(d.before, p[0], p[1]));
                });
                d.shown = d.mode === 'rectangle'
                    ? this.rectangleCells(d.start[0], d.start[1], x, y)
                    : g.lineCells ? g.lineCells(d.start[0], d.start[1], x, y, d.value) : bresenham(d.start[0], d.start[1], x, y);
                d.shown.forEach(function (p) {
                    g.setValue(p[0], p[1], d.value);
                });
        }
        d.last = [x, y];
    }

    chart.endDrawing = function () {
        let d = this.drawing;
        if (d === null) {
            return;
        }
        this.drawing = null;
        if (JSON.stringify(this.currentState()) !== JSON.stringify(d.before)) {
            this.commitState(d.before);
        }
        // a right button released off the chart would open the browser's menu
        this.rightButtonReleased = d.button === 2;
    }

    // escape: the drag in progress is dropped, the cells get back as they were before it
    chart.cancelDrawing = function () {
        let d = this.drawing;
        if (d === null) {
            return;
        }
        this.drawing = null;
        this.data.cells = d.before.cells;
        this.data.cards = d.before.cards;
        this.redraw();
    }

    // Touch: a finger draws like the mouse without keys. It turns cells on, or off when it starts on a cell that is on.
    // A touch that closes a menu does not draw. Two fingers zoom (see touch-action in css/styles.css).
    chart.addEventListener('pointerdown', function (event) {
        if (event.pointerType === 'mouse') {
            return;
        }
        // also prevents the mouse events that would follow
        event.preventDefault();
        let open = document.querySelector('header li.open');
        if (open !== null) {
            open.classList.remove('open');
            return;
        }
        let noDefault = function () {
        };
        // a control of the chart, as a card's slant in Threaded-in, works with a tap as with a click
        let control = event.target.closest('.control');
        if (control !== null) {
            control.onmousedown({button: 0, preventDefault: noDefault});
            return;
        }
        let p = chart.cellAt(event.target);
        if (p === null) {
            return;
        }
        chart.touchId = event.pointerId;
        chart.startDrawing(p[0], p[1], {
            button: p[2].touchButton(p[0], p[1]),
            preventDefault: noDefault
        }, p[2]);
    });
    // the touched cell stays the event target: the cell under the finger is looked for
    chart.addEventListener('pointermove', function (event) {
        if (event.pointerId !== chart.touchId || chart.drawing === null) {
            return;
        }
        let p = chart.cellAt(document.elementFromPoint(event.clientX, event.clientY));
        if (p !== null && (p[0] !== chart.drawing.last[0] || p[1] !== chart.drawing.last[1])) {
            chart.drawTo(p[0], p[1], p[2]);
        }
    });
    chart.addEventListener('pointerup', function (event) {
        if (event.pointerId === chart.touchId) {
            chart.touchId = null;
            chart.endDrawing();
        }
    });
    // the browser took the touch over, to zoom for instance
    chart.addEventListener('pointercancel', function (event) {
        if (event.pointerId === chart.touchId) {
            chart.touchId = null;
            chart.cancelDrawing();
        }
    });

    // [x, y, grid] of a cell element or of an element in it, null if none or if its grid cannot be drawn on;
    // the cells of the repeated copy are those of the chart, y counting their rows after the chart's
    chart.cellAt = function (element) {
        let cell = element === null ? null : element.closest('.cell');
        let match = cell === null ? null : /^(\w+)\[(\d+),(\d+)\]$/.exec(cell.id);
        if (match === null) {
            return null;
        }
        let copy = match[1] === 'copy';
        let grid = this.grids[copy ? 'cell' : match[1]];
        if (!grid) {
            return null;
        }
        return [parseInt(match[2]), parseInt(match[3]) + (copy ? this.data.rows : 0), grid];
    }

    // y may be a row of the repeated copy
    chart.setCellValue = function (x, y, value) {
        y = y % this.data.rows;
        if (this.data.cells[x][y] !== value) {
            this.data.cells[x][y] = value;
            this.displayCell(x, y);
        }
    }

    chart.rectangleCells = function (x0, y0, x1, y1) {
        let cells = [];
        for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
            for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) {
                cells.push([x, y]);
            }
        }
        return cells;
    }

    // value: the one the line's cells get; a chart type may use it to choose the cells
    chart.lineCells = function (x0, y0, x1, y1, value) {
        if (chartTypes[this.type].lineCells) {
            return chartTypes[this.type].lineCells(this, x0, y0, x1, y1, value);
        }
        return bresenham(x0, y0, x1, y1);
    }

    // moves the whole drawing by one cell, what goes out on one side comes back on the other
    // dx: -1 left, 1 right; dy: -1 up, 1 down
    chart.moveContent = function (dx, dy) {
        this.saveState();
        let cells = this.data.cells;
        // the cards move with their cells
        [cells, this.data.cards || []].forEach(function (list) {
            if (dx > 0) {
                list.unshift(list.pop());
            }
            if (dx < 0) {
                list.push(list.shift());
            }
        });
        // the rows' turns move with their cells
        cells.concat(this.data.turns ? [this.data.turns] : []).forEach(function (col) {
            if (dy > 0) {
                col.unshift(col.pop());
            }
            if (dy < 0) {
                col.push(col.shift());
            }
        });
        if (chartTypes[this.type].moveContent) {
            chartTypes[this.type].moveContent(this, dx, dy);
        }
        // the shapes of the cells may depend on the turns
        if (this.data.turns !== undefined) {
            this.display();
        } else {
            this.redraw();
        }
    }

    // a chart keeps at least one card and one row
    chart.addOrRemoveCol = function (x, delta) {
        if (this.data.cols + delta < 1) {
            return;
        }
        this.saveState();
        if (delta > 0) {
            this.data.addCols(x, delta);
        } else {
            this.data.removeCols(x, -delta);
        }
        this.display();
    }

    chart.addOrRemoveRow = function (y, delta) {
        if (this.data.rows + delta < 1) {
            return;
        }
        this.saveState();
        if (delta > 0) {
            this.data.addRows(y, delta);
        } else {
            this.data.removeRows(y, -delta);
        }
        this.display();
    }

    chart.toggleCell = function (x, y) {
        this.data.toggleCell(x, y);
        this.displayCell(x, y);
    }

    chart.displayCell = function (x, y) {
        chartTypes[this.type].displayCell(this, x, y);
        // the repeated copy, if any, follows the cell and the neighbours the chart type may have changed
        [[x, y], [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].forEach(function (p) {
            let copy = chart.getCopyCell(p[0], p[1]);
            if (copy !== null) {
                copy.setAttribute('class', chart.getCell(p[0], p[1]).getAttribute('class'));
            }
        });
    }

    // cell of the repeated copy, null if there is none
    chart.getCopyCell = function (x, y) {
        return document.getElementById('copy[' + x + ',' + y + ']');
    }

    chart.getCell = function (x, y) {
        if (x < 0 || x >= this.data.cols || y < 0 || y >= this.data.rows) {
            return this;
        }
        return document.getElementById('cell[' + x + ',' + y + ']');
    }

    document.getElementById('chart_area').appendChild(chart);
    chart.data.init();
    chart.display();
    chart.markSaved();
}

// add/remove cols/rows
function createChartButton() {
    let chart_button = document.createElement('div');
    chart_button.id = 'chart_button';
    chart_button.onmouseover = function () {
        this.on_button = 1;
    }
    chart_button.onmouseout = function () {
        this.on_button = 0;
    }
    chart_button.on_button = 0;
    chart_button.surrounding = function (event) {
        let chart = document.getElementById('chart');
        let button = document.getElementById('chart_button');
        // no buttons while a menu is shown: they would cover it
        if (document.querySelector('header li:hover, header li.open') !== null) {
            button.style.display = "none";
            return;
        }
        // the cards and rows, without the repeated copy nor what else the chart type shows
        let area = document.getElementById('design_area').getBoundingClientRect();
        let box = chart.getBoundingClientRect();
        let body = document.body.getBoundingClientRect();
        // card buttons above the chart, row buttons on its left, positioned from the cards and rows
        let x0 = area.left - body.left;
        let y0 = area.top - body.top;
        let x = event.clientX - area.left;
        let y = event.clientY - area.top;
        let margin = 20;
        let aboveChart = event.clientY - box.top;
        let leftOfCells = event.clientX - area.left;

        // half a cell: + on cell edges, x on cell middles
        let cellWidth = area.width / chart.data.cols / 2;
        let cellHeight = area.height / chart.data.rows / 2;

        if (x > -cellWidth / 2
            && x < area.width + cellWidth / 2
            && aboveChart > -margin
            && aboveChart < 0
        ) {
            let col = Math.round(x / cellWidth);
            if (col % 2 && chart.data.cols === 1) {
                button.style.display = "none";
                return;
            }
            if (col % 2) {
                button.innerHTML = "x";
                button.onclick = function () {
                    chart.addOrRemoveCol((col - 1) / 2, -1);
                };
            } else {
                button.innerHTML = "+";
                button.onclick = function () {
                    chart.addOrRemoveCol(col / 2, 1);
                };
            }
            button.style.left = (x0 + col * cellWidth - 8) + 'px';
            button.style.top = (box.top - body.top + 2 - margin) + 'px';
            button.style.display = "block";
        } else if (leftOfCells > -margin
            && leftOfCells < 0
            && y > -cellHeight / 2
            && y < area.height + cellHeight / 2
        ) {
            let row = Math.round(y / cellHeight);
            if (row % 2 && chart.data.rows === 1) {
                button.style.display = "none";
                return;
            }
            if (row % 2) {
                button.innerHTML = "x";
                button.onclick = function () {
                    chart.addOrRemoveRow((row - 1) / 2, -1);
                };
            } else {
                button.innerHTML = "+";
                button.onclick = function () {
                    chart.addOrRemoveRow(row / 2, 1);
                };
            }
            button.style.left = (x0 + 2 - margin) + 'px';
            button.style.top = (y0 + row * cellHeight - 8) + 'px';
            button.style.display = "block";
        } else if (button.on_button === 0) {
            button.style.display = "none";
        }
    };
    document.body.appendChild(chart_button);
    document.onmousemove = chart_button.surrounding;
}