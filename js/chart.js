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

// number of steps ctrl-z can undo
const UNDO_LIMIT = 100;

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
    chart.drawing = false;
    // states before each change of the cells or of the size, the last one first to be undone
    chart.history = [];
    // states undone, the last one first to be redone; a new change empties it
    chart.future = [];
    chart.data = {
        cells: [],
        cols: parseInt(document.getElementById('cols').value),
        rows: parseInt(document.getElementById('rows').value),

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
                    // a cell of the repeated copy draws on its cell of the chart
                    [this.getCell(c, r), this.getCopyCell(c, r)].forEach(function (cell) {
                        if (cell === null) {
                            return;
                        }
                        cell.onmousedown = function () {
                            // a whole drag is undone at once
                            chart.saveState();
                            chart.toggleCell(c, r);
                            chart.drawing = true;
                        }
                        cell.onmouseenter = function () {
                            if (chart.drawing) {
                                chart.toggleCell(c, r);
                            }
                        }
                        cell.onmouseup = function () {
                            chart.drawing = false;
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
        this.history.push(this.currentState());
        if (this.history.length > UNDO_LIMIT) {
            this.history.shift();
        }
        this.future = [];
    }

    chart.undo = function () {
        let state = this.history.pop();
        if (state === undefined) {
            return;
        }
        this.future.push(this.currentState());
        this.restoreState(state);
    }

    chart.redo = function () {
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
        let cols = parseInt(document.getElementById('cols').value);
        let rows = parseInt(document.getElementById('rows').value);
        if (cols !== this.data.cols || rows !== this.data.rows) {
            this.saveState();
        }
        this.data.resize(cols, rows);
        this.display();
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

    document.body.appendChild(chart);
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