version = '0.1.0';

(function(){
	displayVersion();
	displayChartTypes();
	createChart(defaultChartType);
	createChartButton();
	initMenus();
	initKeys();
	initFileDrop();
})();

function displayVersion() {
	document.getElementById('cwc_version').innerHTML = version;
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

// ctrl-z: undo; ctrl-y or ctrl-shift-z: redo
function initKeys() {
	document.addEventListener('keydown', function (event) {
		if (!(event.ctrlKey || event.metaKey)) {
			return;
		}
		let key = event.key.toLowerCase();
		let undo = key === 'z' && !event.shiftKey;
		let redo = key === 'y' || key === 'z' && event.shiftKey;
		if (!undo && !redo) {
			return;
		}
		// text fields keep their own undo and redo
		let target = event.target;
		if (target.tagName === 'INPUT' && target.type === 'text' || target.tagName === 'TEXTAREA') {
			return;
		}
		event.preventDefault();
		let chart = document.getElementById('chart');
		if (chart === null) {
			return;
		}
		if (undo) {
			chart.undo();
		} else {
			chart.redo();
		}
	});
}
