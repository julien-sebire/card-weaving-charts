version = '0.1.0';

(function(){
	displayVersion();
	displayChartTypes();
	createChart(defaultChartType);
	createChartButton();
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
