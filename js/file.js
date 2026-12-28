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
        let reader = new FileReader();
        reader.onload = function(event) {
            jsonToChart(event.target.result, file.name.replace('.cwc', ''));
        }
        reader.readAsText(file);
    };
    fileInput.click();
}

function chartToJson() {
    let chart = document.getElementById('chart');
    let data = chart.data;
    return {
        "version": FORMAT_VERSION,
        "notation": chart.type,
        "settings": chart.settings,
        "size": {
            "cols": data.cols,
            "rows": data.rows
        },
        "cells": data.cells
    }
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
    document.getElementById('chart').data.cells = values.cells;
    document.getElementById('chart').redraw();
    document.getElementById('chart').markSaved();
}
