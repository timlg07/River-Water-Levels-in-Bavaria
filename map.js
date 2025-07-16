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
const tooltip = d3.select("#tooltip");

// Projection for Germany/Bavaria
const projection = d3.geoMercator()
    .center([11.5, 49]) // Approximate center of Bavaria
    .scale(6000)
    .translate([width / 2, height / 2]);

const path = d3.geoPath().projection(projection);

// Map zoom and pan behavior
const zoom = d3.zoom()
    .scaleExtent([0.5, 8]) // Allow zooming from 50% to 800%
    .on("zoom", zoomed);

function zoomed(event) {
    const { transform } = event;
    // Apply transform to the map group
    mapGroup.attr("transform", transform.toString());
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

// Initialize LOD info on page load
document.addEventListener('DOMContentLoaded', function() {
    updateLODInfo('Loading map...');
});

// Initialize the map
initMap();

// Function to convert UTM coordinates to WGS84 (longitude, latitude)
function utmToWgs84(easting, northing, zone = 32) {
    // Proper UTM to WGS84 conversion for Zone 32N (Bavaria region)
    // Based on the standard UTM projection formulas
    
    // Basic input validation
    if (!easting || !northing || isNaN(easting) || isNaN(northing)) {
        console.warn('Invalid UTM coordinates:', easting, northing);
        return [null, null];
    }
    
    // WGS84 ellipsoid constants
    const a = 6378137.0;                    // Semi-major axis
    const f = 1/298.257223563;              // Flattening
    const e = Math.sqrt(2*f - f*f);         // First eccentricity
    const e1sq = e*e / (1 - e*e);           // Second eccentricity squared
    
    // UTM constants
    const k0 = 0.9996;                      // Scale factor
    const E0 = 500000;                      // False easting
    const N0 = 0;                           // False northing for northern hemisphere
    
    // Calculate central meridian
    const lonOrigin = (zone - 1) * 6 - 177; // Central meridian in degrees
    const lonOriginRad = lonOrigin * Math.PI / 180;
    
    // Remove false easting and northing
    const x = easting - E0;
    const y = northing - N0;
    
    // Calculate footprint latitude
    const M = y / k0;
    const mu = M / (a * (1 - e*e/4 - 3*e*e*e*e/64 - 5*e*e*e*e*e*e/256));
    
    const e1 = (1 - Math.sqrt(1 - e*e)) / (1 + Math.sqrt(1 - e*e));
    const J1 = (3*e1/2 - 27*e1*e1*e1/32);
    const J2 = (21*e1*e1/16 - 55*e1*e1*e1*e1/32);
    const J3 = (151*e1*e1*e1/96);
    const J4 = (1097*e1*e1*e1*e1/512);
    
    const fp = mu + J1*Math.sin(2*mu) + J2*Math.sin(4*mu) + J3*Math.sin(6*mu) + J4*Math.sin(8*mu);
    
    // Calculate latitude and longitude
    const C1 = e1sq * Math.cos(fp) * Math.cos(fp);
    const T1 = Math.tan(fp) * Math.tan(fp);
    const R1 = a * (1 - e*e) / Math.pow(1 - e*e * Math.sin(fp) * Math.sin(fp), 1.5);
    const N1 = a / Math.sqrt(1 - e*e * Math.sin(fp) * Math.sin(fp));
    const D = x / (N1 * k0);
    
    // Calculate latitude
    const Q1 = N1 * Math.tan(fp) / R1;
    const Q2 = D * D / 2;
    const Q3 = (5 + 3*T1 + 10*C1 - 4*C1*C1 - 9*e1sq) * D*D*D*D / 24;
    const Q4 = (61 + 90*T1 + 298*C1 + 45*T1*T1 - 1.6*e1sq - 37*e1sq*C1) * D*D*D*D*D*D / 720;
    const lat = fp - Q1 * (Q2 - Q3 + Q4);
    
    // Calculate longitude
    const Q5 = D;
    const Q6 = (1 + 2*T1 + C1) * D*D*D / 6;
    const Q7 = (5 - 2*C1 + 28*T1 - 3*C1*C1 + 8*e1sq + 24*T1*T1) * D*D*D*D*D / 120;
    const lon = lonOriginRad + (Q5 - Q6 + Q7) / Math.cos(fp);
    
    // Convert to degrees
    const latDeg = lat * 180 / Math.PI;
    const lonDeg = lon * 180 / Math.PI;
    
    // Validate results are within reasonable bounds for Bavaria
    if (latDeg < 47 || latDeg > 51 || lonDeg < 8 || lonDeg > 14) {
        console.warn('Converted coordinates outside Bavaria bounds:', lonDeg, latDeg, 'from UTM:', easting, northing);
        // Still return the values, they might be correct
    }
    
    return [lonDeg, latDeg];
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
        
        // Add stations as circles
        mapGroup.selectAll(".station")
            .data(stationData)
            .enter()
            .append("circle")
            .attr("class", "station")
            .attr("cx", d => d.x)
            .attr("cy", d => d.y)
            .attr("r", 2)
            .style("fill", "#2196F3")
            .style("stroke", "#fff")
            .style("stroke-width", 0.5)
            .style("cursor", "pointer")
            .on("mouseover", function(event, d) {
                // Highlight the station
                d3.select(this)
                    .style("fill", "#FF6B35")
                    .attr("r", 3)
                    .style("stroke-width", 0.75);
                
                tooltip.transition()
                    .duration(200)
                    .style("opacity", .9);
                    
                tooltip.html(`
                        <strong>${d.name}</strong>
                        <br><em>${d.river}</em>
                        <br>Station ID: ${d.id}
                        <br>Coordinates: ${d.lat.toFixed(4)}°N, ${d.lon.toFixed(4)}°E
                        <br><em>Click to select this station</em>
                        `)
                    .style("left", (event.pageX + 10) + "px")
                    .style("top", (event.pageY - 28) + "px");
            })
            .on("mouseout", function(d) {
                // Reset station appearance
                d3.select(this)
                    .style("fill", "#2196F3")
                    .attr("r", 2)
                    .style("stroke-width", 0.5);
                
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
    
    // Reset all stations to normal appearance
    mapGroup.selectAll(".station")
        .style("fill", "#2196F3")
        .attr("r", 2)
        .style("stroke-width", 0.5);
    
    // Highlight the selected station
    mapGroup.selectAll(".station")
        .filter(d => d.id === selectedSensorId)
        .style("fill", "#FF6B35")
        .attr("r", 3)
        .style("stroke-width", 0.75);
}

// Function to refresh stations when sensor data is updated
function refreshWaterLevelStations() {
    console.log('Refreshing water level stations...');
    addWaterLevelStations();
}