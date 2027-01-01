version = '0.2.1';

(function(){
	displayVersion(version);
	displayChartTypes();
	palette.init();
	createChart(defaultChartType);
	createChartButton();
	initMenus();
	initKeys();
	initFileDrop();
	initMouse();
})();

function displayVersion(v) {
	document.getElementById('cwc_version').innerHTML = v;
}

function displayChartTypes() {
	let select = document.getElementById('chart_type');
	for (let type in chartTypes) {
		select.add(new Option(chartTypes[type].name, type, false, type === defaultChartType));
	}
}

// a menu shows on hover; once clicked or typed in, it stays open until a click outside it
function initMenus() {
	document.querySelectorAll('header > ul > li').forEach(function (menu) {
		menu.addEventListener('mousedown', function () {
			menu.classList.add('open');
		});
		menu.addEventListener('focusin', function () {
			menu.classList.add('open');
		});
		// another menu takes over from the one kept open
		menu.addEventListener('mouseenter', function () {
			document.querySelectorAll('header li.open').forEach(function (open) {
				if (open !== menu) {
					open.classList.remove('open');
				}
			});
		});
	});
	document.addEventListener('mousedown', function (event) {
		let open = document.querySelector('header li.open');
		if (open === null || open.contains(event.target)) {
			return;
		}
		open.classList.remove('open');
		// a click on the chart that closes a menu does not draw
		let chart = document.getElementById('chart');
		if (chart !== null && chart.contains(event.target)) {
			event.stopPropagation();
		}
	}, true);
}

// moves of the content for shift + arrow keys: [dx, dy]
const MOVE_KEYS = {
	ArrowLeft: [-1, 0],
	ArrowRight: [1, 0],
	ArrowUp: [0, -1],
	ArrowDown: [0, 1]
};

// ctrl-s: save; ctrl-o: open; ctrl-z: undo; ctrl-y or ctrl-shift-z: redo; shift + arrows: move the content
function initKeys() {
	document.addEventListener('keydown', function (event) {
		let chart = document.getElementById('chart');
		let target = event.target;
		if (chart === null) {
			return;
		}
		if (event.key === 'Escape') {
			chart.cancelDrawing();
			return;
		}
		if (event.ctrlKey || event.metaKey) {
			let key = event.key.toLowerCase();
			// in place of the browser's own save and open, also from text fields
			if ((key === 's' || key === 'o') && !event.shiftKey && !event.altKey) {
				event.preventDefault();
				if (key === 's') {
					saveChart();
				} else {
					loadChart();
				}
				return;
			}
			let undo = key === 'z' && !event.shiftKey;
			let redo = key === 'y' || key === 'z' && event.shiftKey;
			// text fields keep their own undo and redo
			if (!undo && !redo || target.tagName === 'INPUT' && target.type === 'text' || target.tagName === 'TEXTAREA') {
				return;
			}
			event.preventDefault();
			if (undo) {
				chart.undo();
			} else {
				chart.redo();
			}
		} else if (event.shiftKey && !event.altKey && MOVE_KEYS.hasOwnProperty(event.key) && chart.drawing === null) {
			// fields and lists keep their own use of the arrows (text selection, choice)
			if (target.tagName === 'INPUT' && !['button', 'checkbox'].includes(target.type)
				|| target.tagName === 'SELECT' || target.tagName === 'TEXTAREA') {
				return;
			}
			event.preventDefault();
			chart.moveContent(MOVE_KEYS[event.key][0], MOVE_KEYS[event.key][1]);
		}
	});
}

// a drag on the chart ends wherever the button is released
function initMouse() {
	document.addEventListener('mouseup', function () {
		let chart = document.getElementById('chart');
		if (chart !== null) {
			chart.endDrawing();
		}
	});
	document.addEventListener('contextmenu', function (event) {
		let chart = document.getElementById('chart');
		if (chart !== null && chart.rightButtonReleased) {
			chart.rightButtonReleased = false;
			event.preventDefault();
		}
	});
	document.addEventListener('mousedown', function () {
		let chart = document.getElementById('chart');
		if (chart !== null) {
			chart.rightButtonReleased = false;
		}
	}, true);
}
