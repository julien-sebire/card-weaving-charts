// version of the chart file format; it has its own numbering, separate from the CWC version
const FORMAT_VERSION = 0.1;

function saveChart() {
    let a = document.createElement('a');
    let bb = new Blob([JSON.stringify(chartToJson())],{type:'application/x-json'});
    a.href = window.URL.createObjectURL(bb);
    a.download = document.getElementById('filename').value + '.cwc';
    a.click();
    document.getElementById('chart').markSaved();
}

function loadChart() {
    if (!confirmDiscard()) {
        return;
    }
    let fileInput = document.createElement("input");
    fileInput.type = 'file';
    fileInput.onchange = function (event) {
        let file = event.target.files[0];
        if (!file) {
            return;
        }
        readChartFile(file);
    };
    fileInput.click();
}

function readChartFile(file) {
    let reader = new FileReader();
    reader.onload = function(event) {
        jsonToChart(event.target.result, file.name.replace('.cwc', ''));
    }
    reader.readAsText(file);
}

// open a chart by dropping its .cwc file anywhere in the window
function initFileDrop() {
    let isFileDrag = function (event) {
        return event.dataTransfer !== null && Array.from(event.dataTransfer.types).includes('Files');
    };
    // dragenter and dragleave also fire for each element crossed: count them to know when the drag leaves the window
    let depth = 0;
    document.addEventListener('dragenter', function (event) {
        if (isFileDrag(event)) {
            depth++;
            document.body.classList.add('file_drag');
        }
    });
    document.addEventListener('dragleave', function (event) {
        if (isFileDrag(event) && --depth <= 0) {
            depth = 0;
            document.body.classList.remove('file_drag');
        }
    });
    document.addEventListener('dragover', function (event) {
        if (isFileDrag(event)) {
            event.preventDefault();
            event.dataTransfer.dropEffect = 'copy';
        }
    });
    document.addEventListener('drop', function (event) {
        if (!isFileDrag(event)) {
            return;
        }
        // the browser would otherwise open the file in place of CWC
        event.preventDefault();
        depth = 0;
        document.body.classList.remove('file_drag');
        let file = event.dataTransfer.files[0];
        if (!file) {
            return;
        }
        if (!file.name.toLowerCase().endsWith('.cwc')) {
            alert("Only chart files (.cwc) can be opened in CWC.");
            return;
        }
        if (confirmDiscard()) {
            readChartFile(file);
        }
    });
}

function chartToJson() {
    let chart = document.getElementById('chart');
    let data = chart.data;
    let json = {
        "version": FORMAT_VERSION,
        "notation": chart.type,
        "settings": chart.settings,
        "size": {
            "cols": data.cols,
            "rows": data.rows
        },
        "cells": data.cells
    };
    if (data.cards !== undefined) {
        json.cards = data.cards;
    }
    return json;
}

function jsonToChart(contents, filename) {
    let values = JSON.parse(contents);
    if (values.version > FORMAT_VERSION) {
        alert("The chart cannot be loaded with this version of CWC: it uses file format " + values.version + ", and this version of CWC reads up to file format " + FORMAT_VERSION + ". Consider updating to latest version.");
        return;
    }
    // files without a notation are Double-Face charts
    let type = values.notation === undefined ? defaultChartType : values.notation;
    if (!chartTypes.hasOwnProperty(type)) {
        alert("The chart you're trying to load contains notation for ''" + type + "'' which is not supported by this version of CWC. Consider updating to latest version for full support.");
        return;
    }

    document.getElementById('cols').value = values.size.cols;
    document.getElementById('rows').value = values.size.rows;
    newChart(filename, type, values.settings);
    let chart = document.getElementById('chart');
    chart.data.cells = values.cells;
    // cards as in the file, what they miss as in a new chart
    if (chart.data.cards !== undefined && Array.isArray(values.cards)) {
        chart.data.cards = chart.data.cards.map(function (card, c) {
            return Object.assign(card, values.cards[c]);
        });
    }
    chart.display();
    chart.markSaved();
}
