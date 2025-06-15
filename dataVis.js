/*
* Data Visualization - Framework
* Copyright (C) University of Passau
*   Faculty of Computer Science and Mathematics
*   Chair of Cognitive sensor systems
* Maintenance:
*   2025, Alexander Gall <alexander.gall@uni-passau.de>
*
* All rights reserved.
*/

// scatterplot axes
let xAxis, yAxis, xAxisLabel, yAxisLabel;
// radar chart axes
let radarAxes, radarAxesAngle;

let dimensions = ["dimension 1", "dimension 2", "dimension 3", "dimension 4", "dimension 5", "dimension 6"];
//*HINT: the first dimension is often a label; you can simply remove the first dimension with
// dimensions.splice(0, 1);

// the visual channels we can use for the scatterplot
let channels = ["scatterX", "scatterY", "size"];

// size of the plots
let margin, width, height, radius;
// svg containers
let scatter, radar, dataTable;

// Add additional variables
let data;
let selectedItemColorMap = new Map();

function init() {
    // define size of plots
    margin = {top: 20, right: 20, bottom: 20, left: 50};
    width = 600;
    height = 500;
    radius = width / 2;

    // Start at default tab
    document.getElementById("defaultOpen").click();

	// data table
	dataTable = d3.select('#dataTable');
 
    // scatterplot SVG container and axes
    scatter = d3.select("#sp").append("svg")
        .attr("width", width)
        .attr("height", height)
        .append("g");

    // radar chart SVG container and axes
    radar = d3.select("#radar").append("svg")
        .attr("width", width)
        .attr("height", height)
        .append("g")
        .attr("transform", "translate(" + (width / 2) + "," + (height / 2) + ")");

    // read and parse input file
    let fileInput = document.getElementById("upload"), readFile = function () {

        // clear existing visualizations
        clear();

        let reader = new FileReader();
        reader.onloadend = function () {
            const data = parseCSVData(reader.result);

            initVis(data);
            CreateDataTable(data);
            // TODO: possible place to call the dashboard file for Part 2
            initDashboard(data);
        };
        reader.readAsBinaryString(fileInput.files[0]);
    };
    fileInput.addEventListener('change', readFile);
}

function parseCSVData(csv) {
    data = [];
    d3.csvParse(csv, function (d) {
        data.push(d);
    });
    return data;
}

function initVis(_data){
    // pars
    // e dimensions (i.e., attributes) from input file
    dimensions = Object.keys(_data[0]);
    const valueDimensions = dimensions.slice(1);

    // y scalings for scatterplot
    // TODO: set y domain for each dimension
    let y = d3.scaleLinear()
        .range([height - margin.bottom - margin.top, margin.top]);

    // x scalings for scatter plot
    // TODO: set x domain for each dimension
    let x = d3.scaleLinear()
        .range([margin.left, width - margin.left - margin.right]);

    // radius scalings for radar chart
    // TODO: set radius domain for each dimension
    let r = d3.scaleLinear()
        .range([0, radius]);

    // scatterplot axes
    yAxis = scatter.append("g")
        .attr("class", "axis")
        .attr("transform", "translate(" + margin.left + ")")
        .call(d3.axisLeft(y));

    yAxisLabel = yAxis.append("text")
        .style("text-anchor", "middle")
        .attr("y", margin.top / 2)
        .text("x");

    xAxis = scatter.append("g")
        .attr("class", "axis")
        .attr("transform", "translate(0, " + (height - margin.bottom - margin.top) + ")")
        .call(d3.axisBottom(x));

    xAxisLabel = xAxis.append("text")
        .style("text-anchor", "middle")
        .attr("x", width - margin.right)
        .text("y");

    // radar chart axes
    radarAxesAngle = Math.PI * 2 / valueDimensions.length;
    let axisRadius = d3.scaleLinear()
        .range([0, radius]);
    let maxAxisRadius = 0.75,
        textRadius = 0.8;
    gridRadius = 0.1;

    // radar axes
    radarAxes = radar.selectAll(".axis")
        .data(valueDimensions)
        .enter()
        .append("g")
        .attr("class", "axis");

    radarAxes.append("line")
        .attr("x1", 0)
        .attr("y1", 0)
        .attr("x2", function(d, i){ return radarX(axisRadius(maxAxisRadius), i); })
        .attr("y2", function(d, i){ return radarY(axisRadius(maxAxisRadius), i); })
        .attr("class", "line")
        .style("stroke", "black");

    // TODO: render grid lines in gray
    scatter.append("line")
        .attr("x1", 0)
        .attr("y1", 0)
        .attr("x2", function(d, i){ return radarX(axisRadius(gridRadius), i); })
        .attr("y2", function(d, i){ return radarY(axisRadius(gridRadius), i); })
        .attr("class", "grid")
        .style("stroke", "lightgray");

    // TODO: render correct axes labels
    radar.selectAll(".axisLabel")
        .data(valueDimensions)
        .enter()
        .append("text")
        .attr("text-anchor", "middle")
        .attr("dy", "0.35em")
        .attr("x", function(d, i){ return radarX(axisRadius(textRadius), i); })
        .attr("y", function(d, i){ return radarY(axisRadius(textRadius), i); })
        .text(function(d) { return d; })
        .attr("class", "axisLabel");

    // init menu for the visual channels
    channels.forEach(function(c){
        initMenu(c, valueDimensions);
    });

    // refresh all select menus
    channels.forEach(function(c){
        refreshMenu(c);
    });

    renderScatterplot();
    renderRadarChart();
}

// clear visualizations before loading a new file
function clear(){
    scatter.selectAll("*").remove();
    radar.selectAll("*").remove();
    dataTable.selectAll("*").remove();
    selectedItemColorMap = new Map();
}

//Create Table
function CreateDataTable(_data) {
    // Clear existing table content
    dataTable.selectAll("*").remove(); 
    let table = dataTable.append("table")
        .attr("class", "dataTableClass");

    let thead = table.append("thead").attr("class", "tableHeaderClass");
    let tbody = table.append("tbody").attr("class", "tableBodyClass");
    let headerRow = thead.append("tr");

    // add headers, row & columns
    dimensions.forEach(function(dimension) {
        headerRow.append("th").text(dimension);
    });

    _data.forEach(function(row) {
        let tableRow = tbody.append("tr");
        dimensions.forEach(function(dimension) {
            tableRow.append("td").text(row[dimension]);
        });
    });
}
function renderScatterplot() {
    // Get domain names from menu and label x- and y-axis
    let xDomain = readMenu("scatterX");
    let yDomain = readMenu("scatterY");
    let sizeDomain = readMenu("size");

    xAxisLabel.text(xDomain);
    yAxisLabel.text(yDomain);

    // Calculate dynamic domains based on the data
    let xExtent = d3.extent(data, d => parseFloat(d[xDomain]));
    let yExtent = d3.extent(data, d => parseFloat(d[yDomain]));
    let sizeExtent = d3.extent(data, d => parseFloat(d[sizeDomain]));

    // Update scales with dynamic domains
    let scatterX = d3.scaleLinear()
                     .domain(xExtent)
                     .range([margin.left, width - margin.right - margin.left]);
    let scatterY = d3.scaleLinear()
                     .domain(yExtent)
                     .range([height - margin.bottom - margin.top, margin.top]);

    // Re-render axes
    xAxis.call(d3.axisBottom(scatterX));
    yAxis.call(d3.axisLeft(scatterY));

    const colorScale = d3.scaleOrdinal(d3.schemeDark2);
    const normalOpacity = 0.1;
    const selectedOpacity = 0.75;
    const hoverOpacity = 0.5;
    const selectedHoverOpacity = 1;

    // Render scatterplot points
    const scatterplot = scatter.selectAll("circle")
        .data(data)
        .join("circle")

    scatterplot
        .style("fill", function(d) {
            if (selectedItemColorMap.has(d)) {
                return selectedItemColorMap.get(d);
            }
            return "#000";
        })
        .style("fill-opacity", function(d) {
            if (selectedItemColorMap.has(d)) {
                return selectedOpacity;
            } else {
                return normalOpacity;
            }
        })
        .style("stroke", "transparent")
        .transition()
        .attr("cx", d => scatterX(parseFloat(d[xDomain])))
        .attr("cy", d => scatterY(parseFloat(d[yDomain])))
        .attr("r", d => {
            let sizeValue = parseFloat(d[sizeDomain]);
            if (isNaN(sizeValue)) {
                console.warn(`Size value for ${sizeDomain} is not a number: ${d[sizeDomain]}`);
                sizeValue = 5; // Standardwert, falls NaN
            } else {
                // Skaliere Wert auf Bereich 5-15 relativ zur Domain
                sizeValue = 5 + 10 * ((sizeValue - sizeExtent[0]) / (sizeExtent[1] - sizeExtent[0]));
            }
            return Math.max(5, sizeValue); // Mindestradius 5
        })
        .style("cursor", "pointer");
    scatterplot
        .on("click", function(event, d) {
            if (selectedItemColorMap.has(d)) {
                d3.select(this).style("fill", "#000").style("stroke", "transparent").style("fill-opacity", normalOpacity);
                selectedItemColorMap.delete(d);
                d3.select("#tooltip").style("border-color", "");
                renderRadarChart();
            }
            else if (selectedItemColorMap.size < 8) {
                let color = getNextAvailableColor(selectedItemColorMap, colorScale, data, d);

                d3.select(this)
                    .style("fill", color)
                    .style("fill-opacity", selectedOpacity)
                    .style("stroke", color);
                d3.select("#tooltip").style("border-color", color);
                selectedItemColorMap.set(d, color);
                renderRadarChart();
            } else {
                addInfoMessage("You can only select up to 8 items for the radar chart.");
            }
        })
        .on("mouseover", function(event, d) {
            d3.select(this).style("fill-opacity", function() {
                return selectedItemColorMap.has(d) ? selectedHoverOpacity : hoverOpacity;
            });
            const tooltip = d3.select("#tooltip");
            tooltip.style("display", "block")
                .html(dimensions.map(dim => `<strong>${dim}:</strong> ${d[dim]}`).join("<br>"))
                .style("left", (event.pageX + 5) + "px")
                .style("top", (event.pageY + 5) + "px");
            if (selectedItemColorMap.has(d)) {
                tooltip.style("border-color", selectedItemColorMap.get(d));
            }
        })
        .on("mouseout", function(event, d) {
            d3.select(this).style("fill-opacity", function() {
                return selectedItemColorMap.has(d) ? selectedOpacity : normalOpacity;
            });
            const tooltip = d3.select("#tooltip");
            tooltip.style("display", "none").style("border-color", "");
        });
}

function renderRadarChart() {
    // Clear existing radar chart elements
    radar.selectAll(".radarPolygon, .radarPoint").remove();

    d3.select("#legend").selectAll(".legendItem").remove();

    // draw grid lines
    radar.selectAll(".grid")
        .data(d3.range(1, 8)) // Draw 7 grid lines
        .enter()
        .append("polygon")
        .attr("class", "grid")
        .attr("points", function(d) {
            const points = dimensions.slice(1).map((_, i) => {
                const scaledValue = .7 * radius * d / 7;
                return [radarX(scaledValue, i), radarY(scaledValue, i)];
            });
            // Close the polygon by repeating the first point
            points.push(points[0]);
            return points.map(p => p.join(",")).join(" ");
        })
        .style("fill", "none")
        .style("stroke", "lightgray")
        .style("stroke-width", 1);

    if (selectedItemColorMap.size === 0) {
        // If no item is selected, clear the radar chart
        return;
    }

    selectedItemColorMap.forEach(function(color, currentItem, map) {
        // Calculate points for the radar polygon
        const points = dimensions.slice(1).map((dim, i) => {
            const value = parseFloat(currentItem[dim]);
            if (isNaN(value)) {
                console.warn(`Value for dimension ${dim} is not a number: ${currentItem[dim]}`);
                return [radarX(0, i), radarY(0, i)]; // Return a point at the origin if value is NaN
            }
            const extent = d3.extent(data, d => parseFloat(d[dim]));
            const scaledValue = .7 /*avoid plotting over the label*/ * radius *
                (value - extent[0]) / (extent[1] - extent[0]); // scale to [0;1]
            const p = [radarX(scaledValue, i), radarY(scaledValue, i)];
            
            radar.append("circle")
                .attr("class", "radarPoint")
                .attr("cx", p[0])
                .attr("cy", p[1])
                .attr("r", 6)
                .style("fill", color)
                .on("mouseover", function(event) {
                    const tooltip = d3.select("#tooltip");
                    const mousePos = d3.pointer(event);
                    const radarRect = radar.node().getBoundingClientRect();
                    const radarCenter = [radarRect.left + radarRect.width / 2, radarRect.top + radarRect.height / 2];
                    tooltip.style("display", "block")
                        .html(`<strong>${dim}:</strong> ${currentItem[dim]}`)
                        .style("border-color", color)
                        .style("left", (radarCenter[0] + mousePos[0] + 5) + "px")
                        .style("top", (radarCenter[1] + mousePos[1] + 5) + "px");
                })
                .on("mouseout", function() {
                    const tooltip = d3.select("#tooltip");
                    tooltip.style("display", "none").style("border-color", "");
                });

            return p;
        });

        // Close the polygon by repeating the first point
        const closedPoints = [...points, points[0]];
        // Draw the polygon
        radar.append("polygon")
            .attr("class", "radarPolygon")
            .attr("points", closedPoints.map(p => p.join(",")).join(" "))
            .style("stroke", color)
            .style("fill", color)
            .style("fill-opacity", 0.05)
            .style("pointer-events", "none")
            .style("stroke-width", 3);

        // Add legend item for the current item
        const legendItem = d3.select("#legend").append("div").attr("class", "legendItem")
        legendItem.append("span")
            .style("display", "inline-block")
            .style("width", "16px")
            .style("height", "16px")
            .style("border-radius", "50%")
            .style("background-color", color)


        legendItem.append("span")
            .text(currentItem[dimensions[0]]);
        legendItem.append("button")
            .html("&#10006;")
            .attr("title", "Remove from radar chart")
            .attr("class", "close")
            .on("click", function() {
                if (selectedItemColorMap.has(currentItem)) {
                    selectedItemColorMap.delete(currentItem)
                    renderRadarChart();
                    renderScatterplot();
                }
            });
    })
}

function getNextAvailableColor(selectedItemColorMap, colorScale, data, d) {
    let usedColors = new Set(Array.from(selectedItemColorMap.values()));
    let color;
    for (let i = 0; i < data.length; i++) {
        let candidate = colorScale(i);
        if (!usedColors.has(candidate)) {
            color = candidate;
            break;
        }
    }
    if (!color) color = colorScale(data.indexOf(d));
    return color;
}


function radarX(radius, index){
    return radius * Math.cos(radarAngle(index));
}

function radarY(radius, index){
    return radius * Math.sin(radarAngle(index));
}

function radarAngle(index){
    return radarAxesAngle * index - Math.PI / 2;
}

// init scatterplot select menu
function initMenu(id, entries) {
    $("select#" + id).empty();

    entries.forEach(function (d) {
        $("select#" + id).append("<option>" + d + "</option>");
    });

    $("#" + id).selectmenu({
        select: function () {
            renderScatterplot();
        }
    });
}

// refresh menu after reloading data
function refreshMenu(id){
    $( "#"+id ).selectmenu("refresh");
}

// read current scatterplot parameters
function readMenu(id){
    return $( "#" + id ).val();
}

// switches and displays the tabs
function openPage(pageName,elmnt,color) {
    var i, tabcontent, tablinks;
    tabcontent = document.getElementsByClassName("tabcontent");
    for (i = 0; i < tabcontent.length; i++) {
        tabcontent[i].style.display = "none";
    }
    tablinks = document.getElementsByClassName("tablink");
    for (i = 0; i < tablinks.length; i++) {
        tablinks[i].style.backgroundColor = "";
    }
    document.getElementById(pageName).style.display = "block";
    elmnt.style.backgroundColor = color;
}

function addInfoMessage(message) {
    const infoBox = document.getElementById("infoBox");
    infoBox.innerHTML = message;
    infoBox.style.display = "block";
    if (window.infoMsgTimeout) {
        clearTimeout(window.infoMsgTimeout);
    }
    window.infoMsgTimeout = setTimeout(() => {
        infoBox.style.display = "none";
    }, 3e3);
}