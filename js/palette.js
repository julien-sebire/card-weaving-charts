// The palette: the colours of the threads, for the chart types with palette: true (see js/types.js).
// They are part of the chart (chart.data.palette, saved in the chart file); its cells hold colour numbers, indexes
// in the palette, so changing a colour of the palette changes the cells of that colour.
// Shown in #palette, a floating widget: a column of swatches, numbered from 1 for the user.
// Left click on a swatch: its colour is the one to draw with. Right click (long press on touch screens): change it.
// The + swatch adds a colour and opens the colour picker for it.
// A new chart keeps the colours of the chart it replaces.

// colours of the first chart; the first one is that of a new card's holes
const PALETTE_COLOURS = ['#ffffff', '#000000', '#d32f2f', '#fbc02d', '#388e3c', '#1976d2', '#f57c00', '#7b1fa2'];

const palette = {
    // number of the colour to draw with, outlined
    selected: 5,
    // colours of the last chart with a palette, for the next one
    kept: PALETTE_COLOURS,
    // state of the chart before the colour picker was opened, put in its history at the first change
    before: null,

    init: function () {
        let palette = this;
        document.getElementById('palette_picker').addEventListener('input', function () {
            palette.change(this.value);
        });
    },

    // colours of the current chart
    colours: function () {
        return document.getElementById('chart').data.palette;
    },

    display: function () {
        let palette = this;
        let colours = this.colours();
        if (colours === undefined) {
            return;
        }
        this.kept = colours;
        // after an undo, the selected colour may be gone
        this.selected = Math.min(this.selected, colours.length - 1);
        let swatches = document.getElementById('palette_swatches');
        swatches.innerHTML = '';
        colours.forEach(function (colour, i) {
            let swatch = palette.createSwatch('Colour ' + (i + 1) + '\nLeft click: draw with this colour\nRight click: change it');
            swatch.style.backgroundColor = colour;
            swatch.classList.toggle('selected', i === palette.selected);
            swatch.onclick = function () {
                palette.select(i);
            };
            swatch.oncontextmenu = function (event) {
                event.preventDefault();
                palette.edit(i);
            };
            swatches.appendChild(swatch);
        });
        let add = this.createSwatch('Add a colour');
        add.classList.add('add');
        add.textContent = '+';
        add.onclick = function () {
            palette.add();
        };
        add.oncontextmenu = function (event) {
            event.preventDefault();
        };
        swatches.appendChild(add);
    },

    createSwatch: function (title) {
        let swatch = document.createElement('button');
        swatch.type = 'button';
        swatch.className = 'swatch';
        swatch.title = title;
        return swatch;
    },

    select: function (i) {
        this.selected = i;
        this.display();
    },

    // selects colour i and opens the colour picker beside its swatch to change it
    edit: function (i) {
        this.select(i);
        this.before = document.getElementById('chart').currentState();
        let picker = document.getElementById('palette_picker');
        let swatch = document.querySelectorAll('#palette_swatches .swatch')[i];
        picker.style.top = swatch.offsetTop + 'px';
        picker.value = this.colours()[i];
        try {
            picker.showPicker();
        } catch (error) {
            // browsers without showPicker
            picker.click();
        }
    },

    // a new colour, the same as the selected one until changed
    add: function () {
        let chart = document.getElementById('chart');
        chart.saveState();
        this.colours().push(this.colours()[this.selected]);
        this.edit(this.colours().length - 1);
    },

    // from the colour picker: the selected colour changes, and the cells of that colour with it;
    // all the changes from one opening of the picker are undone at once
    change: function (colour) {
        let chart = document.getElementById('chart');
        if (this.before !== null) {
            chart.commitState(this.before);
            this.before = null;
        }
        this.colours()[this.selected] = colour;
        chart.redraw();
        this.display();
    }
};
