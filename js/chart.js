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

// A new chart with an unfinished size starts at zero, like the initial chart.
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
        cols: readDimension('cols'),
        rows: readDimension('rows'),

        init: function () {
            this.cells = [];
            for (let c = 0; c < this.cols; c++) {
                this.cells[c] = [];
                for (let r = 0; r < this.rows; r++) {
                    this.cells[c][r] = 0;
                }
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
            }
            this.cols++;
        },

        removeCols: function (start, number) {
            this.cells.splice(start, number);
            this.cols--;
        },

        addRows: function (start, number) {
            for (let c = 0; c < this.cols; c++) {
                for (let r = 0; r < number; r++) {
                    this.cells[c].splice(start, 0, 0)
                }
            }
            this.rows++;
        },

        removeRows: function (start, number) {
            for (let c = 0; c < this.cols; c++) {
                this.cells[c].splice(start, number);
            }
            this.rows--;
        },

        toggleCell: function (x, y) {
            this.cells[x][y] = 1 - this.cells[x][y];
        }
    };

    chart.display = function () {
        if (chartTypes[this.type].refreshSettings) {
            chartTypes[this.type].refreshSettings(this);
        }
        this.innerHTML = this.createHtml(this.data.cols, this.data.rows);
        let message = this.querySelector('.message');
        if (message !== null) {
            let box = message.getBoundingClientRect();
            message.parentNode.setAttribute('width', box.width);
            message.parentNode.setAttribute('height', box.height);
            this.setAttribute('width', box.width);
            this.setAttribute('height', box.height);
        } else {
            this.setAttribute('width', this.data.cols * CELL_WIDTH);
            this.setAttribute('height', this.data.rows * this.cellHeight() * (this.settings.repeat === true ? 2 : 1));
        }
        this.displayStatus();
        if (this.getCell(0, 0) !== null) {
            for (let c = 0; c < this.data.cols; c++) {
                for (let r = 0; r < this.data.rows; r++) {
                    // the rows of the repeated copy count after those of the chart, and draw on the chart's cells
                    [[this.getCell(c, r), r], [this.getCopyCell(c, r), r + this.data.rows]].forEach(function (cellRow) {
                        let cell = cellRow[0], y = cellRow[1];
                        if (cell === null) {
                            return;
                        }
                        cell.onmousedown = function (event) {
                            chart.startDrawing(c, y, event);
                        }
                        cell.onmouseenter = function () {
                            chart.drawTo(c, y);
                        }
                    });
                }
            }
            this.redraw();
        }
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
            settings: settings
        };
    }

    chart.restoreState = function (state) {
        this.data.cols = state.cols;
        this.data.rows = state.rows;
        this.data.cells = state.cells;
        Object.assign(this.settings, state.settings);
        document.getElementById('cols').value = state.cols;
        document.getElementById('rows').value = state.rows;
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

    chart.hasDrawnCells = function () {
        return this.data.cells.some(function (col) {
            return col.includes(1);
        });
    }

    chart.displayStatus = function () {
        document.getElementById('status_name').textContent = document.getElementById('filename').value || 'No name';
        document.getElementById('status_type').textContent = chartTypes[this.type].name;
        let cols = this.data.cols, rows = this.data.rows;
        document.getElementById('status_size').textContent = cols >= 1 && rows >= 1
            ? cols + (cols === 1 ? ' card' : ' cards') + ' \u00d7 ' + rows + (rows === 1 ? ' row' : ' rows')
            : 'No size';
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

    chart.changeView = function (view) {
        if (view === 'drawing') {
            this.classList.add('drawing');
        } else {
            this.classList.remove('drawing');
        }
    }

    chart.createHtml = function (cols, rows) {
        if (isNaN(cols) || cols < 1) {
            return '<foreignObject width="10000" height="1000"><div class="message">Please set the number of cards to at least 1 using the <span class="fa fa-crop menu_name"> Sizes</span> menu.</div></foreignObject>';
        }
        if (isNaN(rows) || rows < 1) {
            return '<foreignObject width="10000" height="1000"><div class="message">Please set the number of rows to at least 1 using the <span class="fa fa-crop menu_name"> Sizes</span> menu.</div></foreignObject>';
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

        let s = '<g id="design">' + rowsHtml('cell') + '</g>';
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
    chart.startDrawing = function (x, y, event) {
        if (event.button !== 0 && event.button !== 2) {
            return;
        }
        // no text selection, nor the browser's own use of the modifier keys
        event.preventDefault();
        this.endDrawing();
        this.drawing = {
            mode: event.altKey ? 'toggle' : event.ctrlKey || event.metaKey ? 'rectangle' : event.shiftKey ? 'line' : 'paint',
            button: event.button,
            value: event.button === 0 ? 1 : 0,
            start: [x, y],
            last: [x, y],
            // the whole drag is undone at once, back to this state
            before: this.currentState(),
            // cells of the rectangle or line shown, put back to their value before when it changes
            shown: []
        };
        if (this.drawing.mode === 'toggle') {
            this.toggleCell(x, y % this.data.rows);
        } else {
            this.drawTo(x, y);
        }
    }

    chart.drawTo = function (x, y) {
        let d = this.drawing;
        if (d === null) {
            return;
        }
        let rows = this.data.rows;
        let chart = this;
        switch (d.mode) {
            case 'toggle':
                this.toggleCell(x, y % rows);
                break;
            case 'paint':
                // from the last cell, so a fast move leaves no gap
                bresenham(d.last[0], d.last[1], x, y).forEach(function (p) {
                    chart.setCellValue(p[0], p[1], d.value);
                });
                break;
            default:
                d.shown.forEach(function (p) {
                    chart.setCellValue(p[0], p[1], d.before.cells[p[0]][p[1] % rows]);
                });
                d.shown = d.mode === 'rectangle'
                    ? this.rectangleCells(d.start[0], d.start[1], x, y)
                    : this.lineCells(d.start[0], d.start[1], x, y, d.value);
                d.shown.forEach(function (p) {
                    chart.setCellValue(p[0], p[1], d.value);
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
        if (JSON.stringify(this.data.cells) !== JSON.stringify(d.before.cells)) {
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
        let p = chart.cellAt(event.target);
        if (p === null) {
            return;
        }
        chart.touchId = event.pointerId;
        let on = chart.data.cells[p[0]][p[1] % chart.data.rows] === 1;
        chart.startDrawing(p[0], p[1], {
            button: on ? 2 : 0,
            preventDefault: function () {
            }
        });
    });
    // the touched cell stays the event target: the cell under the finger is looked for
    chart.addEventListener('pointermove', function (event) {
        if (event.pointerId !== chart.touchId || chart.drawing === null) {
            return;
        }
        let p = chart.cellAt(document.elementFromPoint(event.clientX, event.clientY));
        if (p !== null && (p[0] !== chart.drawing.last[0] || p[1] !== chart.drawing.last[1])) {
            chart.drawTo(p[0], p[1]);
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

    // [x, y] of a cell element or of an element in it, y counting the rows of the repeated copy after the chart's; null if none
    chart.cellAt = function (element) {
        let cell = element === null ? null : element.closest('.cell');
        let match = cell === null ? null : /^(cell|copy)\[(\d+),(\d+)\]$/.exec(cell.id);
        if (match === null) {
            return null;
        }
        return [parseInt(match[2]), parseInt(match[3]) + (match[1] === 'copy' ? this.data.rows : 0)];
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
        if (!(this.data.cols >= 1 && this.data.rows >= 1)) {
            return;
        }
        this.saveState();
        let cells = this.data.cells;
        if (dx > 0) {
            cells.unshift(cells.pop());
        }
        if (dx < 0) {
            cells.push(cells.shift());
        }
        cells.forEach(function (col) {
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
        this.redraw();
    }

    chart.addOrRemoveCol = function (x, delta) {
        this.saveState();
        if (delta > 0) {
            this.data.addCols(x, delta);
        } else {
            this.data.removeCols(x, -delta);
        }
        document.getElementById('cols').value = this.data.cols;
        this.display();
    }

    chart.addOrRemoveRow = function (y, delta) {
        this.saveState();
        if (delta > 0) {
            this.data.addRows(y, delta);
        } else {
            this.data.removeRows(y, -delta);
        }
        document.getElementById('rows').value = this.data.rows;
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
        let x0 = chart.getBoundingClientRect().left - document.body.getBoundingClientRect().left;
        let y0 = chart.getBoundingClientRect().top - document.body.getBoundingClientRect().top;
        let x = event.clientX - document.body.getBoundingClientRect().left - x0;
        let y = event.clientY - document.body.getBoundingClientRect().top - y0;
        let margin = 20;
        let cell00 = chart.getCell(0, 0);

        let cellWidth = cell00.getBoundingClientRect().width / 2;
        let cellHeight = cell00.getBoundingClientRect().height / 2;
        // height of the rows, without their repeated copy
        let design = document.getElementById('design');
        let designHeight = design === null ? chart.getBoundingClientRect().height : design.getBoundingClientRect().height;

        if (x > -cellWidth / 2
            && x < chart.getBoundingClientRect().width
            && y > -margin
            && y < 0
        ) {
            let col = Math.round(x / cellWidth);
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
            x = col * cellWidth - 8;
            if (y < 0) y = 2 - margin;
            if (x > chart.getBoundingClientRect().width) x = chart.getBoundingClientRect().width;
            if (y > chart.getBoundingClientRect().height) y = chart.getBoundingClientRect().height;
            button.style.left = (x + x0) + 'px';
            button.style.top = (y + y0) + 'px';
            button.style.display = "block";
        } else if (x > -margin
            && x < 0
            && y > -cellHeight / 2
            && y < designHeight
        ) {
            let row = Math.round(y / cellHeight);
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
            if (x < 0) x = 2 - margin;
            y = row * cellHeight - 8;
            if (x > chart.getBoundingClientRect().width) x = chart.getBoundingClientRect().width;
            if (y > chart.getBoundingClientRect().height) y = chart.getBoundingClientRect().height;
            button.style.left = (x + x0) + 'px';
            button.style.top = (y + y0) + 'px';
            button.style.display = "block";
        } else if (button.on_button === 0) {
            button.style.display = "none";
        }
    };
    document.body.appendChild(chart_button);
    document.onmousemove = chart_button.surrounding;
}