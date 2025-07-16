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
    base: 3.5,
    hover: 4,
    selected: 3,
    strokeWidth: 0.5,
    hoverStrokeWidth: 0.75
};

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
async function addRiversFromGeoJSON(bavariaFeatures, lod = currentLOD) {
    try {
        console.log(`Loading rivers data (${lod} resolution)...`);
        
        // Update LOD info
        updateLODInfo('Loading...');
        
        let filteredRiversData;
        
        // Load the rivers file for the selected LOD
        const fileName = `data/hydro-data/eu_hydro_${lod}.geo.json`;
        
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
                
                const debugInfo = `
                        <br>Coordinates: ${coordinateAmount}
                        ${segmentCount > 1 ? `<br>Combined from ${segmentCount} segments` : ''}
                        <br>Original Points: ${d.properties.originalPointNumber || 0}
                        <br>Target Points: ${d.properties.targetPointCount || 0}
                        <br>Simplified Points: ${d.properties.simplifiedPointNumber || 0}
                        <br><strong>Strahler: ${d.properties.strahler || 0}</strong>
                        `;

                tooltip.html(`
                        <strong>${name}</strong>
                        <br><em>${featureType}</em>
                        <br>Length: ${riverLength.toFixed(0)} km
                        ${window.debug ? debugInfo : ''}
                        `)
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

                const debugInfo = `
                        <br>Coordinates: ${coordinateAmount}
                        ${segmentCount > 1 ? `<br>Combined from ${segmentCount} segments` : ''}
                        <br>Original Points: ${d.properties.originalPointNumber || 0}
                        <br>Target Points: ${d.properties.targetPointCount || 0}
                        <br>Simplified Points: ${d.properties.simplifiedPointNumber || 0}
                        `;

                tooltip.html(`
                        <strong>${name}</strong>
                        <br><em>${featureType}</em>
                        <br>Lake Area: ${lakeArea.toFixed(2)} km²
                        ${window.debug ? debugInfo : ''}
                        `)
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
            await addRiversFromGeoJSON(null, newLOD);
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
async function addCitiesFromGeoJSON(bavariaFeatures) {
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

// Function to add water level stations to the map
async function addWaterLevelStations() {
    try {
        console.log('Adding water level stations to map...');
        
        // Wait for dateSelector to be available and have sensors loaded
        if (!window.dateSelector || !window.dateSelector.availableSensors || window.dateSelector.availableSensors.length === 0) {
            console.log('Waiting for sensor data to be loaded...');
            setTimeout(addWaterLevelStations, 1000);
            return;
        }
        
        const sensors = window.dateSelector.availableSensors;
        console.log(`Found ${sensors.length} sensors with coordinate data`);
        
        // Filter sensors that have coordinate data
        const sensorsWithCoords = sensors.filter(sensor => 
            sensor.coordinates && 
            sensor.coordinates.ostwert && 
            sensor.coordinates.nordwert
        );
        
        console.log(`${sensorsWithCoords.length} sensors have coordinate data`);
        
        // Convert UTM coordinates to WGS84 and project to map coordinates
        const stationData = sensorsWithCoords.map(sensor => {
            const ostwert = parseFloat(sensor.coordinates.ostwert);
            const nordwert = parseFloat(sensor.coordinates.nordwert);
            
            if (isNaN(ostwert) || isNaN(nordwert)) {
                console.warn(`Invalid coordinates for sensor ${sensor.name}:`, sensor.coordinates);
                return null;
            }
            
            // Convert UTM to WGS84
            const [lon, lat] = utmToWgs84(ostwert, nordwert);
            
            if (lon === null || lat === null) {
                console.warn(`Failed to convert UTM coordinates for sensor ${sensor.name}:`, ostwert, nordwert);
                return null;
            }
            
            // Project to map coordinates
            const projected = projection([lon, lat]);
            
            if (!projected || isNaN(projected[0]) || isNaN(projected[1])) {
                console.warn(`Failed to project coordinates for sensor ${sensor.name}:`, lon, lat);
                return null;
            }
            
            // Debug: Log first few projections
            if (sensorsWithCoords.indexOf(sensor) < 3) {
                console.log(`Map projection for ${sensor.name}:`, {
                    wgs84: { lon: lon.toFixed(6), lat: lat.toFixed(6) },
                    projected: { x: projected[0].toFixed(2), y: projected[1].toFixed(2) }
                });
            }
            
            return {
                ...sensor,
                x: projected[0],
                y: projected[1],
                lon: lon,
                lat: lat
            };
        }).filter(station => station !== null);
        
        console.log(`Successfully projected ${stationData.length} stations`);
        
        // Remove existing stations
        mapGroup.selectAll(".station").remove();
        mapGroup.selectAll(".station-label").remove();
        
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
            .style("fill", d => {
                const warningLevel = getCurrentStationWarningLevel(d.id);
                return getWarningLevelColor(warningLevel);
            })
            .style("stroke", "#fff")
            .style("stroke-width", window.currentStationSizes.strokeWidth)
            .style("cursor", "pointer")
            .attr("data-warning-level", d => getCurrentStationWarningLevel(d.id))
            .on("mouseover", function(event, d) {
                // Highlight the station with white color on hover
                const sizes = window.currentStationSizes || { hover: 3, hoverStrokeWidth: 0.75 };
                d3.select(this)
                    .style("fill", "#000")
                    .attr("r", sizes.hover)
                    .style("stroke-width", sizes.hoverStrokeWidth);
                
                tooltip.transition()
                    .duration(200)
                    .style("opacity", .9);
                
                // Get warning level for tooltip
                const warningLevel = getCurrentStationWarningLevel(d.id);
                let warningText = 'Unknown';
                switch(warningLevel) {
                    case 'normal': warningText = 'Normal'; break;
                    case 'warning1': warningText = 'Meldestufe 1'; break;
                    case 'warning2': warningText = 'Meldestufe 2'; break;
                    case 'warning3': warningText = 'Meldestufe 3'; break;
                    case 'warning4': warningText = 'Meldestufe 4+'; break;
                    case 'no-data': warningText = 'No Data'; break;
                }
                    
                tooltip.html(`
                        <strong>${d.name}</strong>
                        <br><em>${d.river}</em>
                        <br>Station ID: ${d.id}
                        <br>Warning Level: ${warningText}
                        <br>Coordinates: ${d.lat.toFixed(4)}°N, ${d.lon.toFixed(4)}°E
                        <br><em>Click to select this station</em>
                        `)
                    .style("left", (event.pageX + 10) + "px")
                    .style("top", (event.pageY - 28) + "px");
            })
            .on("mouseout", function(d) {
                // Reset station appearance to original warning level color
                const sizes = window.currentStationSizes || { base: 2, strokeWidth: 0.5 };
                const warningLevel = this.dataset.warningLevel || getCurrentStationWarningLevel(d.id);
                d3.select(this)
                    .style("fill", getWarningLevelColor(warningLevel))
                    .attr("r", sizes.base)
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
                
                // Zoom to station
                const scale = 4;
                const translate = [width / 2 - scale * d.x, height / 2 - scale * d.y];

                svg.transition()
                    .duration(750)
                    .call(zoom.transform, d3.zoomIdentity.translate(translate[0], translate[1]).scale(scale));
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
    
    const sizes = window.currentStationSizes || { 
        base: 2, 
        selected: 3, 
        strokeWidth: 0.5, 
        hoverStrokeWidth: 0.75 
    };
    
    // Reset all stations to normal appearance with their warning level colors
    mapGroup.selectAll(".station")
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
            .style("fill", "#fff")
            .attr("r", sizes.selected)
            .style("stroke-width", sizes.hoverStrokeWidth);

        // Zoom to the selected station
        const stationData = selectedStation.datum();
        if (stationData && stationData.x !== undefined && stationData.y !== undefined) {
            const scale = 4; // Zoom level for focusing on station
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
        // Add rivers first so they appear under cities
        await addRiversFromGeoJSON(bavaria);
        await addCitiesFromGeoJSON(bavaria);
        // Add water level stations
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
    const baseSize = 2;
    const hoverSize = 3;
    const selectedSize = 3;
    
    // Scale factor - as zoom increases, size decreases
    // Using a smoother curve for better visual experience
    const scaleFactor = Math.max(0.2, Math.min(2, 1 / Math.pow(zoomScale, 0.6)));
    const adjustedBaseSize = Math.max(1, baseSize * scaleFactor);
    const adjustedHoverSize = Math.max(1.5, hoverSize * scaleFactor);
    const adjustedSelectedSize = Math.max(1.5, selectedSize * scaleFactor);
    
    // Update all station circles with smooth transitions, preserving their warning level colors
    mapGroup.selectAll(".station")
        .transition()
        .duration(200)
        .attr("r", adjustedBaseSize)
        .style("stroke-width", Math.max(0.2, 0.5 * scaleFactor))
        .style("fill", function(d) {
            // Preserve warning level colors unless station is selected
            const currentFill = d3.select(this).style("fill");
            if (currentFill === "rgb(0, 0, 0)") {
                return "#000";
            } else {
                // Normal station - use warning level color
                const warningLevel = getCurrentStationWarningLevel(d.id);
                return getWarningLevelColor(warningLevel);
            }
        });
    
    // Update any currently selected stations to maintain their highlighting
    const selectedStations = mapGroup.selectAll(".station")
        .filter(function() { 
            return d3.select(this).style("fill") === "rgb(255, 107, 53)"; // #FF6B35 in RGB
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
    if (!window.dateSelector) return 'no-data';
    
    // Get current date or selected date
    const currentDate = window.dateSelector.selectedDate || new Date();
    const year = currentDate.getFullYear();
    
    // Format date key as used in dateSelector (YYYY-MM-DD)
    const dateKey = currentDate.toISOString().split('T')[0];
    
    // Check if this station is currently selected and has water level data
    if (window.dateSelector.selectedSensor === stationId && window.dateSelector.waterLevels) {
        const waterLevelData = window.dateSelector.waterLevels[dateKey];
        if (waterLevelData && waterLevelData.level) {
            return waterLevelData.level;
        }
    }
    
    // If no specific data available, try to get warning level from raw data
    const rawData = window.dateSelector.rawWaterData[year];
    if (rawData && rawData.sensors && rawData.sensors[stationId]) {
        const stationData = rawData.sensors[stationId];
        if (stationData.measurements && Array.isArray(stationData.measurements)) {
            // Find measurement for current date
            const measurement = stationData.measurements.find(m => {
                if (m.datum) {
                    const measurementDate = new Date(m.datum).toISOString().split('T')[0];
                    return measurementDate === dateKey;
                }
                return false;
            });
            
            if (measurement && measurement.mittelwert && !isNaN(measurement.mittelwert)) {
                return window.dateSelector.getWarningLevel(measurement.mittelwert, stationId);
            }
        }
    }
    
    return 'no-data';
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
