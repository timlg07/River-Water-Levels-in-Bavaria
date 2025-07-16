// Map dimensions
const width = 800;
const height = 600;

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

// ===========================================
// ZOOM AND PAN FUNCTIONALITY
// ===========================================

const zoom = d3.zoom()
    .scaleExtent([0.5, 8]) // Allow zooming from 50% to 800%
    .on("zoom", zoomed);

function zoomed(event) {
    const { transform } = event;
    // Apply transform to the map group
    mapGroup.attr("transform", transform.toString());
}

// Apply zoom behavior to SVG
svg.call(zoom);

// Function to show error message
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
        
        // Render lakes as actual polygon elements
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
                const lakeArea = (d.properties.AREA_GEO || -1) / 1000000; // Convert to square kilometers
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
        console.error("Error loading filtered rivers data:", error);
        console.log("Run 'node preprocess_river_data.js' to generate named rivers file first.");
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
    } else {
        showError("Failed to load Bavaria map data. Please check your internet connection or try again later.");
    }
}

// ===========================================
// INTERACTIVE CONTROL FUNCTIONS
// ===========================================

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