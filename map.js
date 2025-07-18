// Map dimensions
const bounds = document.querySelector(".map-container").getBoundingClientRect();
const width = bounds.width || 900;
const height = bounds.height || 600;

// Create SVG
const svg = d3.select("#map")
    .attr("width", width)
    .attr("height", height);

// Create main group for map content that will be transformed
const mapGroup = svg.append("g")
    .attr("id", "mapGroup");

// Create tooltip
const tooltip = d3.select("#map-tooltip");

// Initialize station sizes for dynamic scaling
window.currentStationSizes = {
    base: 3,
    hover: 3.25,
    selected: 6,
    strokeWidth: 1,
    hoverStrokeWidth: 1
};

let stationData = [];
let currentMeasurementsByStationId = new Map();
let stationsByWaterBody = new Map();
let riverColoringEnabled = false; // Controls river coloring and dataset grouping

// Projection for Germany/Bavaria
const projection = d3.geoMercator()
    .center([11.5, 49]) // Approximate center of Bavaria
    .scale(6000)
    .translate([width / 2, height / 2]);

const path = d3.geoPath().projection(projection);

// Map zoom and pan behavior
const zoom = d3.zoom()
    .scaleExtent([0.75, 9]) // Allow zooming from 75% to 900%
    .on("zoom", zoomed);

function zoomed(event) {
    const { transform } = event;
    // Apply transform to the map group
    mapGroup.attr("transform", transform.toString());
    
    // Update station sizes based on zoom level
    updateStationSizes(transform.k);
}

svg.call(zoom);


function showError(message) {
    d3.select("#loading").remove();
    d3.select(".map-container").insert("div", "svg")
        .attr("class", "error")
        .text(message);
}

// Current level of detail
let currentLOD = 'high';
let currentRiversData = null;

// Function to add rivers from GeoJSON
async function addRiversFromGeoJSON(lod = currentLOD) {
    try {
        console.log(`Loading rivers data (${lod} resolution)...`);
        
        // Update LOD info
        updateLODInfo('Loading...');
        
        let filteredRiversData;
        
        // Choose dataset based on coloring state
        // If coloring is enabled, use ungrouped data for better station matching
        // If coloring is disabled, use grouped data for cleaner visualization
        const groupingSuffix = riverColoringEnabled ? '_ungrouped' : '_grouped';
        const fileName = `data/hydro-data/eu_hydro_${lod}${groupingSuffix}.geo.json`;
        
        try {
            const response = await fetch('./' + fileName);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            filteredRiversData = await response.json();
            currentRiversData = filteredRiversData;
            currentLOD = lod;
        } catch (error) {
            throw new Error(`Failed to load ${fileName}: ${error.message}`);
        }

        console.log(`Found ${filteredRiversData.features.length} pre-filtered named rivers from ${fileName}`);
        
        // Remove existing rivers and lakes
        mapGroup.selectAll(".river").remove();
        mapGroup.selectAll(".lake").remove();
        
        // Separate features by type
        const rivers = [];
        const lakes = [];
        
        filteredRiversData.features.forEach(feature => {
            if (feature.properties.featureType === "Lake") {
                lakes.push(feature);
            } else {
                rivers.push(feature);
            }
        });
        
        console.log(`Separated: ${rivers.length} rivers, ${lakes.length} lakes`);
        
        // Render rivers as paths (lines)
        mapGroup.selectAll(".river")
            .data(rivers)
            .enter()
            .append("path")
            .attr("class", "river")
            .attr("d", path)
            .attr("stroke-width", d => {
                const strahler = d.properties.strahler || 0;
                return Math.max(0.5, strahler * 0.3);
            })
            .on("mouseover", function(event, d) {
                tooltip.transition()
                    .duration(200)
                    .style("opacity", .9);
                    
                const name = d.properties.name || "Unknown";
                const featureType = d.properties.featureType || "unknown";
                const coordinateAmount = d.geometry.coordinates ? 
                    (Array.isArray(d.geometry.coordinates[0]) ? d.geometry.coordinates.length : 1) : 0;
                const riverLength = (d.properties.Shape_Length || -1) / 1000; // Convert to kilometers
                const segmentCount = d.properties.segmentCount || 1;
                const closestStation = this.dataset.closestStation ? 
                    stationData.find(station => station.id === this.dataset.closestStation).displayName : null;
                
                let tooltipText = `
                        <p><strong>${name}</strong>
                        <br><em>(${featureType})</em>
                        ${closestStation ? `<br>Closest Station: ${closestStation}` : ''}`;

                if (riverColoringEnabled && this.dataset.warningLevel) {
                    let warningText = 'Normal';
                    switch(this.dataset.warningLevel) {
                        case 'warning1': warningText = 'Meldestufe 1'; break;
                        case 'warning2': warningText = 'Meldestufe 2'; break;
                        case 'warning3': warningText = 'Meldestufe 3'; break;
                        case 'warning4': warningText = 'Meldestufe 4'; break;
                        case 'no-data': warningText = 'No Data'; break;
                        case 'normal': warningText = 'Normal'; break;
                    }
                    tooltipText += `<br>Warning Level: ${warningText}`;
                } 
                if (!riverColoringEnabled || window.debug) {
                    tooltipText += `<br>Length: ${riverLength.toFixed(0)} km`;
                }
                tooltipText += `</p>`;

                if (window.debug) {
                    tooltipText += `
                        <p><br>Coordinates: ${coordinateAmount}
                        ${segmentCount > 1 ? `<br>Combined from ${segmentCount} segments` : ''}
                        <br>Original Points: ${d.properties.originalPointNumber || 0}
                        <br>Target Points: ${d.properties.targetPointCount || 0}
                        <br>Simplified Points: ${d.properties.simplifiedPointNumber || 0}
                        <br><strong>Strahler: ${d.properties.strahler || 0}</strong></p>`;
                }

                tooltip.html(tooltipText)
                    .style("left", (event.pageX + 10) + "px")
                    .style("top", (event.pageY - 28) + "px");
            })
            .on("mouseout", function(d) {
                tooltip.transition()
                    .duration(500)
                    .style("opacity", 0);
            });
        
        // Render lakes as svg polygon elements
        mapGroup.selectAll(".lake")
            .data(lakes)
            .enter()
            .append("polygon")
            .attr("class", "lake")
            .attr("points", d => {
                // Convert GeoJSON polygon coordinates to SVG polygon points
                if (d.geometry.type === "Polygon") {
                    // Take the exterior ring (first array of coordinates)
                    const coords = d.geometry.coordinates[0];
                    return coords.map(coord => {
                        const projected = projection(coord);
                        return `${projected[0]},${projected[1]}`;
                    }).join(" ");
                } else if (d.geometry.type === "MultiPolygon") {
                    // For MultiPolygon, take the first polygon's exterior ring
                    const coords = d.geometry.coordinates[0][0];
                    return coords.map(coord => {
                        const projected = projection(coord);
                        return `${projected[0]},${projected[1]}`;
                    }).join(" ");
                }
                return "";
            })
            .attr("stroke-width", .75)
            .on("mouseover", function(event, d) {
                tooltip.transition()
                    .duration(200)
                    .style("opacity", .9);
                    
                const name = d.properties.name || "Unknown";
                const featureType = d.properties.featureType || "unknown";
                const coordinateAmount = d.geometry.coordinates ? 
                    (Array.isArray(d.geometry.coordinates[0]) ? d.geometry.coordinates.length : 1) : 0;
                const lakeArea = (d.properties.AREA_GEO || -1) / 1e6; // Convert to square kilometers
                const segmentCount = d.properties.segmentCount || 1;
                const closestStation = this.dataset.closestStation ? 
                    stationData.find(station => station.id === this.dataset.closestStation).displayName : null;

                let tooltipText = `
                        <p>
                        <strong>${name}</strong>
                        <br><em>(${featureType})</em>
                        <br>Lake Area: ${lakeArea.toFixed(2)} km²
                        ${closestStation ? `<br>Closest Station: ${closestStation}` : ''}
                        </p>`;

                if (riverColoringEnabled && this.dataset.warningLevel) {
                    let warningText = 'Normal';
                    switch(this.dataset.warningLevel) {
                        case 'warning1': warningText = 'Meldestufe 1'; break;
                        case 'warning2': warningText = 'Meldestufe 2'; break;
                        case 'warning3': warningText = 'Meldestufe 3'; break;
                        case 'warning4': warningText = 'Meldestufe 4'; break;
                        case 'no-data': warningText = 'No Data'; break;
                        case 'normal': warningText = 'Normal'; break;
                    }
                    tooltipText += `<br>Warning Level: ${warningText}`;
                }

                if (window.debug) {
                    tooltipText += `
                        <p>
                        <br>Coordinates: ${coordinateAmount}
                        ${segmentCount > 1 ? `<br>Combined from ${segmentCount} segments` : ''}
                        <br>Original Points: ${d.properties.originalPointNumber || 0}
                        <br>Target Points: ${d.properties.targetPointCount || 0}
                        <br>Simplified Points: ${d.properties.simplifiedPointNumber || 0}
                        </p>`;
                }

                tooltip.html(tooltipText)
                    .style("left", (event.pageX + 10) + "px")
                    .style("top", (event.pageY - 28) + "px");
            })
            .on("mouseout", function(d) {
                tooltip.transition()
                    .duration(500)
                    .style("opacity", 0);
            });
        
        // Update LOD info with metadata
        if (filteredRiversData.metadata) {
            const meta = filteredRiversData.metadata;
            updateLODInfo(`${meta.filtered_feature_count} features, ${meta.total_points} points`);
        } else {
            updateLODInfo(`${filteredRiversData.features.length} features loaded`);
        }
        
    } catch (error) {
        console.error("Error loading filtered hydro data:", error);
        console.log("Run 'node preprocess_hydro_data.js' to generate the named hydro data file first.");
        updateLODInfo('Error loading data');
    }
}

// Function to update level of detail info
function updateLODInfo(text) {
    const lodInfo = document.getElementById('lodInfo');
    if (lodInfo) {
        lodInfo.textContent = text;
    }
}

// Function to change level of detail
async function changeLevelOfDetail() {
    const select = document.getElementById('lodSelect');
    const newLOD = select.value;
    
    if (newLOD !== currentLOD) {
        console.log(`Changing level of detail from ${currentLOD} to ${newLOD}`);
        
        // Show loading state
        updateLODInfo('Switching...');
        
        try {
            // Reload rivers with new LOD
            await addRiversFromGeoJSON(newLOD);
            // render stations again (have to be on top)
            await addWaterLevelStations();
            // water body colors
            initWaterBodyStationRelationships();
            updateWaterBodyColors();
        } catch (error) {
            console.error('Error changing LOD:', error);
            updateLODInfo('Error');
            // Revert selection
            select.value = currentLOD;
        }
    }
}

// Function to draw the map
function drawMap(features) {
    d3.select("#loading").remove();
    
    // Draw states/regions in the map group
    mapGroup.selectAll(".state")
        .data(features)
        .enter()
        .append("path")
        .attr("class", "state")
        .attr("d", path);
}
async function addCitiesFromGeoJSON() {
    try {
        // pre filtered data from https://raw.githubusercontent.com/drei01/geojson-world-cities/master/cities.geojson
        const response = await fetch('./data/cities_bavaria.geo.json');
        const bavariaCities = await response.json();

        console.log(`Found ${bavariaCities.features.length} cities in Bavaria`);

        // Add city polygons to the map group
        mapGroup.selectAll(".city")
            .data(bavariaCities.features)
            .enter()
            .append("path")
            .attr("class", "city")
            .attr("d", path)
            .on("mouseover", function(event, d) {
                tooltip.transition()
                    .duration(200)
                    .style("opacity", .9);
                
                const cityName = d.properties.NAME || d.properties.name || "Unknown";
                
                tooltip.html(`<strong>${cityName}</strong>`)
                    .style("left", (event.pageX + 10) + "px")
                    .style("top", (event.pageY - 28) + "px");
            })
            .on("mouseout", function(d) {
                tooltip.transition()
                    .duration(500)
                    .style("opacity", 0);
            })
            .on("click", function(event, d) {
                // Interactive feature: zoom to city on click
                const bounds = path.bounds(d);
                const dx = bounds[1][0] - bounds[0][0];
                const dy = bounds[1][1] - bounds[0][1];
                const x = (bounds[0][0] + bounds[1][0]) / 2;
                const y = (bounds[0][1] + bounds[1][1]) / 2;
                const scale = Math.min(8, 0.9 / Math.max(dx / width, dy / height));
                const translate = [width / 2 - scale * x, height / 2 - scale * y];

                svg.transition()
                    .duration(750)
                    .call(zoom.transform, d3.zoomIdentity.translate(translate[0], translate[1]).scale(scale));
            });
        
        console.log("Cities added to map");
        
    } catch (error) {
        console.error("Error loading cities data:", error);
        showError("Failed to load cities data. Please check that cities_bavaria.geo.json exists.");
    }
}

function initStationData() {
    stationData = (window.dateSelector?.availableSensors || [])
        .filter(sensor => 
            sensor.coordinates && 
            sensor.coordinates.ostwert && 
            sensor.coordinates.nordwert
        )
        .map(sensor => {
            const ostwert = parseFloat(sensor.coordinates.ostwert);
            const nordwert = parseFloat(sensor.coordinates.nordwert);
            if (isNaN(ostwert) || isNaN(nordwert)) return null;
            const [lon, lat] = utmToWgs84(ostwert, nordwert);
            if (lon === null || lat === null) return null;
            const projected = projection([lon, lat]);
            if (!projected || isNaN(projected[0]) || isNaN(projected[1])) return null;
            return { ...sensor, x: projected[0], y: projected[1], lat, lon };
        })
        .filter(station => station !== null);
    
    // populate maps
    stationData.forEach(station => {
        if (!stationsByWaterBody.has(station.waterBody)) {
            stationsByWaterBody.set(station.waterBody, []);
        }
        stationsByWaterBody.get(station.waterBody).push(station);
    });
}

function initWaterBodyStationRelationships() {
    mapGroup.selectAll(".lake, .river")
        .attr("data-closest-station", d => {
            return getClosestStationForWaterBody(d.properties.name, d.geometry)?.id || '';
        });
}

// Function to add water level stations to the map
async function addWaterLevelStations() {
    try {
        console.log('Adding water level stations to map...');
        
        // Wait for dateSelector to be available and have sensors loaded
        if (!window.dateSelector || !window.dateSelector.availableSensors || window.dateSelector.availableSensors.length === 0 || currentMeasurementsByStationId.size === 0) {
            console.log('Waiting for sensor data to be loaded...');
            setTimeout(addWaterLevelStations, 1000);
            return;
        }
        
        if (stationData.length === 0) {
            // needed only the first time, as station data does not change
            initStationData();
        }
        
        // Remove existing stations
        mapGroup.selectAll(".station").remove();
        
        // Add stations as circles with warning level colors
        // Stations are colored based on their current warning level:
        // - Blue: Normal water level
        // - Yellow: Meldestufe 1 (Warning Level 1)
        // - Orange: Meldestufe 2 (Warning Level 2) 
        // - Deep Orange: Meldestufe 3 (Warning Level 3)
        // - Red: Meldestufe 4+ (Warning Level 4+)
        // - Gray: No data available
        // - White: On hover (temporary)
        // - Orange: When selected (temporary)
        
        // Add stations as circles
        mapGroup.selectAll(".station")
            .data(stationData)
            .enter()
            .append("circle")
            .attr("class", "station")
            .attr("cx", d => d.x)
            .attr("cy", d => d.y)
            .attr("r", window.currentStationSizes.base)
            .attr("data-warning-level", d => getCurrentStationWarningLevel(d.id))
            .style("fill", d => getWarningLevelColor(getCurrentStationWarningLevel(d.id)))
            .style("stroke", "#fff")
            .style("stroke-width", window.currentStationSizes.strokeWidth)
            .style("cursor", "pointer")
            .attr("data-selected", false)
            .on("mouseover", function(event, d) {
                // Highlight the station with white color on hover
                const sizes = window.currentStationSizes;
                d3.select(this)
                    .style("fill", "#000")
                    .attr("r", function() {
                        return this.dataset.selected === 'true' ? sizes.selected : sizes.hover;
                    })
                    .style("stroke-width", sizes.hoverStrokeWidth);

                tooltip.transition()
                    .duration(200)
                    .style("opacity", .9);

                let waterlevel = currentMeasurementsByStationId.get(d.id);
                if (waterlevel) {
                    waterlevel = Number(waterlevel.value); //cm
                    waterlevel = (waterlevel / 100).toFixed(2) + ' m';
                } else {
                    waterlevel = 'No Data';
                }

                // Get warning level for tooltip
                let warningText = 'Unknown';
                switch(this.dataset.warningLevel) {
                    case 'normal': warningText = 'Normal'; break;
                    case 'warning1': warningText = 'Meldestufe 1'; break;
                    case 'warning2': warningText = 'Meldestufe 2'; break;
                    case 'warning3': warningText = 'Meldestufe 3'; break;
                    case 'warning4': warningText = 'Meldestufe 4'; break;
                    case 'no-data': warningText = 'No Data'; break;
                }
                    
                tooltip.html(`
                        <p>
                        <strong>${d.name}</strong><br>
                        <em>${d.waterBody}</em>
                        </p><p>
                        Water Level: ${waterlevel}<br>
                        Warning Level: ${warningText}
                        </p><p>
                        Coordinates: ${d.lat.toFixed(4)}°N, ${d.lon.toFixed(4)}°E<br>
                        Station ID: ${d.id}<br>
                        <em>Click to select this station</em>
                        </p>
                        `)
                    .style("left", (event.pageX + 10) + "px")
                    .style("top", (event.pageY - 28) + "px");
            })
            .on("mouseout", function(d) {
                // Reset station appearance to original warning level color
                const sizes = window.currentStationSizes;
                const warningLevel = this.dataset.warningLevel;
                d3.select(this)
                    .style("fill", this.dataset.selected === 'true' ? '#000' : getWarningLevelColor(warningLevel))
                    .attr("r", function() {
                        return this.dataset.selected === 'true' ? sizes.selected : sizes.base;
                    })
                    .style("stroke-width", sizes.strokeWidth);
                    
                tooltip.transition()
                    .duration(500)
                    .style("opacity", 0);
            })
            .on("click", function(event, d) {
                // Select this station in the date selector
                if (window.dateSelector) {
                    const sensorSelect = document.getElementById('measuring-points');
                    if (sensorSelect) {
                        sensorSelect.value = d.id;
                        // Trigger change event
                        const changeEvent = new Event('change');
                        sensorSelect.dispatchEvent(changeEvent);
                    }
                }

                // Update station selection
                updateStationSelection(d.id);
            });
        
        console.log("Water level stations added to map successfully");
        
        // Initialize station sizes based on current zoom level
        const currentTransform = d3.zoomTransform(svg.node()) || d3.zoomIdentity;
        updateStationSizes(currentTransform.k);
        
        // Update station count display
        updateStationCount(stationData.length);
        
    } catch (error) {
        console.error("Error adding water level stations:", error);
    }
}

// Function to update station count display
function updateStationCount(count) {
    const stationCountElement = document.querySelector('.station-count');
    if (stationCountElement) {
        stationCountElement.textContent = `${count} water level monitoring stations`;
    }
}

// Function to update station highlighting based on selected sensor
function updateStationSelection(selectedSensorId) {
    if (!selectedSensorId) return;
    
    const sizes = window.currentStationSizes;
    
    // Reset all stations to normal appearance with their warning level colors
    mapGroup.selectAll(".station")
        .attr("data-selected", false)
        .style("fill", function(d) {
            const warningLevel = getCurrentStationWarningLevel(d.id);
            return getWarningLevelColor(warningLevel);
        })
        .attr("r", sizes.base)
        .style("stroke-width", sizes.strokeWidth);
    
    // Find and highlight the selected station
    const selectedStation = mapGroup.selectAll(".station")
        .filter(d => d.id === selectedSensorId);
    
    if (!selectedStation.empty()) {
        selectedStation
            .attr("data-selected", true)
            .style("fill", "#000")
            .attr("r", sizes.selected)
            .style("stroke-width", sizes.hoverStrokeWidth);

        // Zoom to the selected station
        const stationData = selectedStation.datum();
        if (stationData && stationData.x !== undefined && stationData.y !== undefined) {
            const scale = 7; // Zoom level for focusing on station
            const translate = [width / 2 - scale * stationData.x, height / 2 - scale * stationData.y];

            svg.transition()
                .duration(750)
                .call(zoom.transform, d3.zoomIdentity.translate(translate[0], translate[1]).scale(scale));
        }
    }
}

// Function to refresh stations when sensor data is updated
function refreshWaterLevelStations() {
    console.log('Refreshing water level stations...');
    addWaterLevelStations();
}

async function loadMap() {
    // filtered data from https://raw.githubusercontent.com/isellsoap/deutschlandGeoJSON/main/2_bundeslaender/1_sehr_hoch.geo.json
    const response = await fetch('./data/bavaria.geo.json');
    const bavaria = await response.json();
    
    if (bavaria.length > 0) {
        console.log(bavaria);
        return bavaria;
    }
    return false;
}

// Main loading function
async function initMap() {
    const bavaria = await loadMap();
    if (bavaria) {
        drawMap(bavaria);
        await addCitiesFromGeoJSON();
        await addRiversFromGeoJSON();
        await addWaterLevelStations();
    } else {
        showError("Failed to load Bavaria map data. Please check your internet connection or try again later.");
    }
}

// Interactive control functions

function resetView() {
    svg.transition()
        .duration(750)
        .call(zoom.transform, d3.zoomIdentity);
}

function zoomIn() {
    svg.transition()
        .duration(300)
        .call(zoom.scaleBy, 1.5);
}

function zoomOut() {
    svg.transition()
        .duration(300)
        .call(zoom.scaleBy, 1 / 1.5);
}

// Make functions globally available
window.resetView = resetView;
window.zoomIn = zoomIn;
window.zoomOut = zoomOut;
window.changeLevelOfDetail = changeLevelOfDetail;
window.updateStationSelection = updateStationSelection;
window.refreshWaterLevelStations = refreshWaterLevelStations;
window.toggleRiverColoring = toggleRiverColoring;

// Initialize LOD info on page load
document.addEventListener('DOMContentLoaded', function() {
    updateLODInfo('Loading map...');
});

// Initialize the map
initMap();

// Function to update station sizes based on zoom level
function updateStationSizes(zoomScale) {
    // Calculate size inversely proportional to zoom level
    // Base size is 2, but it scales down as we zoom in
    const baseSize = 3;
    const hoverSize = 3.25;
    const selectedSize = 6;
    
    // Scale factor - as zoom increases, size decreases
    // Using a smoother curve for better visual experience
    const scaleFactor = Math.max(0.05, Math.min(4, 1 / Math.pow(zoomScale, 0.5)));
    const adjustedBaseSize = Math.max(.5, baseSize * scaleFactor);
    const adjustedHoverSize = Math.max(.55, hoverSize * scaleFactor);
    const adjustedSelectedSize = Math.max(.8, selectedSize * scaleFactor);
    
    // Update all station circles with smooth transitions, preserving their warning level colors
    mapGroup.selectAll(".station")
        .transition()
        .duration(200)
        .attr("r", adjustedBaseSize)
        .style("stroke-width", Math.max(0.2, 0.5 * scaleFactor));
    
    // Update any currently selected stations to maintain their highlighting
    const selectedStations = mapGroup.selectAll(".station")
        .filter(function() { 
            return this.dataset.selected === 'true';
        });
    
    if (!selectedStations.empty()) {
        selectedStations
            .transition()
            .duration(200)
            .attr("r", adjustedSelectedSize)
            .style("stroke-width", Math.max(0.3, 0.75 * scaleFactor));
    }
    
    // Store the current sizes for hover/selection events
    window.currentStationSizes = {
        base: adjustedBaseSize,
        hover: adjustedHoverSize,
        selected: adjustedSelectedSize,
        strokeWidth: Math.max(0.2, 0.5 * scaleFactor),
        hoverStrokeWidth: Math.max(0.3, 0.75 * scaleFactor)
    };
    
    // Debug logging for development
    if (window.debug) {
        console.log(`Zoom: ${zoomScale.toFixed(2)}, Scale Factor: ${scaleFactor.toFixed(2)}, Base Size: ${adjustedBaseSize.toFixed(2)}`);
    }
}

// Function to get color based on warning level
function getWarningLevelColor(warningLevel) {
    switch (warningLevel) {
        case 'warning1':
            return '#FFC107'; // Yellow for Meldestufe 1 (rgba(255, 193, 7))
        case 'warning2':
            return '#FF9800'; // Orange for Meldestufe 2 (rgba(255, 152, 0))
        case 'warning3':
            return '#FF5722'; // Deep Orange for Meldestufe 3 (rgba(255, 87, 34))
        case 'warning4':
            return '#F44336'; // Red for Meldestufe 4+ (rgba(244, 67, 54))
        case 'no-data':
        case 'normal':
        default:
            return '#2196F3'; // Blue for normal (rgba(33, 150, 243))
    }
}

// Function to get current water level and warning level for a station
function getCurrentStationWarningLevel(stationId) {
    const measurement = currentMeasurementsByStationId.get(stationId);
    if (!measurement || !measurement.value) {
        return 'no-data'; // No measurement available
    }
    const value = Number(measurement.value);
    return window.dateSelector.getWarningLevel(value, stationId);
}

// Function to update station colors based on current warning levels
function updateStationColors() {
    mapGroup.selectAll(".station")
        .style("fill", function(d) {
            // Don't change color if station is currently being hovered or selected
            const currentFill = d3.select(this).style("fill");
            if (currentFill === "rgb(0, 0, 0)") {
                return currentFill;
            }
            
            // Update to current warning level color
            const warningLevel = getCurrentStationWarningLevel(d.id);
            return getWarningLevelColor(warningLevel);
        })
        .attr("data-warning-level", d => getCurrentStationWarningLevel(d.id));
    
    if (window.debug) {
        console.log('Station colors updated based on current warning levels');
    }
}

// Make the function globally available for external calls
window.updateStationColors = updateStationColors;


window.addEventListener('waterDataLoaded', function() {
    console.log('Water data loaded, updating current measurements and adding stations...');
    updateCurrentMeasurements();
    updateWaterBodyColors();
});

window.addEventListener('dateSelected', function(e) {
    updateCurrentMeasurements();
    updateStationColors();
    updateWaterBodyColors();
});

window.addEventListener('sensorChanged', function(e) {
    console.log(`Sensor changed to: `, e);
    updateStationSelection(e.detail.selectedSensorId);
    updateWaterBodyColors();
});

// Function to populate currentMeasurementsByStationId map with current date measurements
function updateCurrentMeasurements() {
    currentMeasurementsByStationId.clear();
    
    if (!window.dateSelector) {
        console.warn('DateSelector not available, cannot update current measurements');
        return;
    }
    
    const currentDate = new Date(Date.UTC(
        window.dateSelector.selectedDate.getFullYear(),
        window.dateSelector.selectedDate.getMonth(), 
        window.dateSelector.selectedDate.getDate()
    ));
    const year = currentDate.getFullYear();
    
    // Get raw water data for the current year
    const rawData = window.dateSelector.rawWaterData[year];
    if (!rawData || !rawData.sensors) {
        console.warn(`No raw water data available for year ${year}`);
        return;
    }
    
    let measurementsFound = 0;
    let measurementsTotal = 0;
    
    // Iterate through all sensors and find measurements for current date
    Object.keys(rawData.sensors).forEach(stationId => {
        const stationData = rawData.sensors[stationId];
        
        if (!stationData.measurements || !Array.isArray(stationData.measurements)) {
            return;
        }
        
        measurementsTotal++;
        
        // Find measurement for current date
        const measurement = stationData.measurements.find(m => {
            const measurementDate = new Date(m.datum);
            return measurementDate.valueOf() === currentDate.valueOf();
        });
        
        if (measurement) {
            // Store the measurement data
            const measurementData = {
                stationId: stationId,
                date: measurement.datum,
                value: measurement.mittelwert,
                rawMeasurement: measurement,
                warningLevel: window.dateSelector.getWarningLevel ? 
                    window.dateSelector.getWarningLevel(measurement.mittelwert, stationId) : 'no-data',
                timestamp: new Date(measurement.datum)
            };
            
            currentMeasurementsByStationId.set(stationId, measurementData);
            measurementsFound++;
        }
    });
}

// Function to calculate distance between two points (in projected coordinates)
function calculateDistance(point1, point2) {
    return Math.sqrt(
        Math.pow(point2.x - point1.x, 2) + 
        Math.pow(point2.y - point1.y, 2)
    );
}

// Function to get the center point of a water body geometry
function getWaterBodyCenter(geometry) {
    let centerX = 0;
    let centerY = 0;
    let pointCount = 0;
    
    if (geometry.type === "LineString") {
        const coords = geometry.coordinates;
        coords.forEach(coord => {
            const projected = projection(coord);
            if (projected) {
                centerX += projected[0];
                centerY += projected[1];
                pointCount++;
            }
        });
    } else if (geometry.type === "MultiLineString") {
        const coords = geometry.coordinates[0]; // First line string
        coords.forEach(coord => {
            const projected = projection(coord);
            if (projected) {
                centerX += projected[0];
                centerY += projected[1];
                pointCount++;
            }
        });
    } else if (geometry.type === "Polygon") {
        const coords = geometry.coordinates[0]; // Exterior ring
        coords.forEach(coord => {
            const projected = projection(coord);
            if (projected) {
                centerX += projected[0];
                centerY += projected[1];
                pointCount++;
            }
        });
    } else if (geometry.type === "MultiPolygon") {
        const coords = geometry.coordinates[0][0]; // First polygon's exterior ring
        coords.forEach(coord => {
            const projected = projection(coord);
            if (projected) {
                centerX += projected[0];
                centerY += projected[1];
                pointCount++;
            }
        });
    }
    
    if (pointCount === 0) return null;
    
    return {
        x: centerX / pointCount,
        y: centerY / pointCount
    };
}

const maxDistance = 60; // Maximum distance to consider for closest station
// Function to get the warning level from the closest station for a water body
function getClosestStationForWaterBody(waterBodyName, waterBodyGeometry) {
    const stations = stationsByWaterBody.get(waterBodyName);
    if (!stations || stations.length === 0) {
        return null; // No stations associated with this water body
    }
    
    // Filter stations that have current measurement data
    const stationsWithData = stations.filter(station => {
        const measurement = currentMeasurementsByStationId.get(station.id);
        const warningLevels = dateSelector.dataService.warningLevelsData?.sensors?.[station.id]?.warningLevels ?? {};
        return measurement && measurement.value && Object.entries(warningLevels).length > 0;
    });
    
    if (stationsWithData.length === 0) {
        return null; // No stations have valid measurements
    }
    
    // For multiple stations with data, find the closest one to the water body center
    const waterBodyCenter = getWaterBodyCenter(waterBodyGeometry);
    if (!waterBodyCenter) return null;
    
    let closestStation = stationsWithData[0];
    let closestDistance = calculateDistance(waterBodyCenter, closestStation);
    
    for (let i = 1; i < stationsWithData.length; i++) {
        const station = stationsWithData[i];
        const distance = calculateDistance(waterBodyCenter, station);
        
        if (distance < closestDistance) {
            closestDistance = distance;
            closestStation = station;
        }
    }
    
    if (window.debug) {
        console.log(`Water body ${waterBodyName} using closest station: ${closestStation.name} (distance: ${closestDistance.toFixed(2)})`);
    }
    
    if (closestDistance > maxDistance) {
        console.warn(`Closest station ${closestStation.name} is too far from water body ${waterBodyName} (${closestDistance.toFixed(2)} > ${maxDistance})`);
        return null; // Closest station is too far away
    }
    
    return closestStation;
}

// Function to update water body colors based on closest station warning levels
function updateWaterBodyColors() {
    if (!riverColoringEnabled) {
        // Reset to default colors when coloring is disabled
        mapGroup.selectAll(".lake").style("fill", null).attr("data-warning-level", null);
        mapGroup.selectAll(".river").style("stroke", null).attr("data-warning-level", null);
        return;
    }
    
    // Update lakes
    mapGroup.selectAll(".lake")
        .attr("data-warning-level", function(d) {
            if (!this.dataset.closestStation) return 'no-data';
            return getCurrentStationWarningLevel(this.dataset.closestStation);
        })
        .style("fill", function(d) {
            return getWarningLevelColor(this.dataset.warningLevel);
        });
    
    // Update rivers
    mapGroup.selectAll(".river")
        .attr("data-warning-level", function(d) {
            if (!this.dataset.closestStation) return 'no-data';
            return getCurrentStationWarningLevel(this.dataset.closestStation);
        })
        .style("stroke", function(d) {
            return getWarningLevelColor(this.dataset.warningLevel);
        });
}

// Function to toggle river coloring on/off
async function toggleRiverColoring() {
    riverColoringEnabled = !riverColoringEnabled;
    
    if (window.debug) {
        console.log(`River coloring ${riverColoringEnabled ? 'enabled' : 'disabled'}`);
    }
    
    // Update button text
    const toggleButton = document.getElementById('riverColoringToggle');
    if (toggleButton) {
        toggleButton.textContent = riverColoringEnabled ? 'Disable River Coloring' : 'Enable River Coloring';
    }

    if (riverColoringEnabled) {
        initWaterBodyStationRelationships();
    }
    
    updateWaterBodyColors();
}

// Make the function globally available for external calls
window.toggleRiverColoring = toggleRiverColoring;
