#!/usr/bin/env node

/**
 * Named Rivers Filter Script with Multiple Resolution Outputs
 * 
 * This script filters a GeoJSON file to only include rivers that have a nameText property
 * and generates 4 different resolution versions for optimal performance.
 * 
 * Usage: node preprocess_river_data.js
 * 
 * Input file:
 * - eu_hydro.geo.json (or any GeoJSON file with river features)
 * 
 * Output files:
 * - eu_hydro_low.geo.json (low resolution)
 * - eu_hydro_medium.geo.json (medium resolution - default)
 * - eu_hydro_high.geo.json (high resolution)
 * - eu_hydro_ultra.geo.json (ultra resolution - no simplification)
 */

const fs = require('fs');

// Configuration
const DATA_DIR = '../data/hydro-data';
const INPUT_FILE = `${DATA_DIR}/eu_hydro.geo.json`;

// Resolution configurations
const RESOLUTIONS = {
    low: {
        suffix: 'low',
        minPoints: 2,
        pointsPer10k: 2,
        simplify: true,
        minLakeArea: 1e7,
        minLakePoints: 8,
        description: 'Low resolution (fastest loading)'
    },
    medium: {
        suffix: 'medium', 
        minPoints: 4,
        pointsPer10k: 5,
        simplify: true,
        minLakeArea: 1e6,
        minLakePoints: 12,
        description: 'Medium resolution (balanced)'
    },
    high: {
        suffix: 'high',
        minPoints: 6,
        pointsPer10k: 15,
        simplify: true,
        minLakeArea: 1e5,
        minLakePoints: 14,
        description: 'High resolution (detailed)'
    },
    ultra: {
        suffix: 'ultra',
        minPoints: 8,
        pointsPer10k: 20,
        simplify: false,
        minLakeArea: 0,
        minLakePoints: 20,
        description: 'Ultra resolution (maximum detail, no simplification)'
    }
};

// Enable grouping of features by name and type (can be overridden by command line)
let ENABLE_GROUPING = true;

// Helper function to simplify geometry coordinates based on step size
function simplifyCoordinateCountByStepSize(coordinates, step) {
    if (!Array.isArray(coordinates) || coordinates.length <= 2) {
        return coordinates;
    }
    
    const simplified = [];
    simplified.push(coordinates[0]);
    
    for (let i = step; i < coordinates.length - 1; i += step) {
        simplified.push(coordinates[i]);
    }
    
    if (coordinates.length > 1) {
        simplified.push(coordinates[coordinates.length - 1]);
    }
    
    return simplified;
}

function toNormalCase(name) {
    if (!name || typeof name !== 'string') return "Unknown River";
    return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
}

// Helper function to extract and simplify names
function extractMainName(properties) {
    let riverName = properties.name || properties.NAME || properties.waterway || 
                   properties.nameText || properties.NAM || "Unknown River";
    const name = riverName.toLowerCase().replace(/ von .*| vom .*|\(.*|;.*| unterhalb .*| oh\. .*| ab .*| i(m|n) .*| bis .*|^gewässer\:| abschnitt\:.*|\/.*| und (weitere|nebengew.sser).*/, "").trim().replace(/,$/, '');
    return toNormalCase(name);
}

// Helper function to determine feature type
function getFeatureType(properties) {
    return properties.nameText ? "River" : "Lake";
}

// Helper function to check if two coordinates are the same
function coordinatesEqual(coord1, coord2, tolerance = 1e-8) {
    return Math.abs(coord1[0] - coord2[0]) < tolerance && 
           Math.abs(coord1[1] - coord2[1]) < tolerance;
}

// Helper function to merge touching line segments
function mergeConnectedLines(lineStrings) {
    if (lineStrings.length <= 1) return lineStrings;
    
    const originalCount = lineStrings.length;
    const merged = [];
    const used = new Set();
    
    for (let i = 0; i < lineStrings.length; i++) {
        if (used.has(i)) continue;
        
        let currentLine = [...lineStrings[i]];
        used.add(i);
        let foundConnection = true;
        let connectionsFound = 0;
        
        // Keep looking for connections until no more are found
        while (foundConnection) {
            foundConnection = false;
            
            for (let j = 0; j < lineStrings.length; j++) {
                if (used.has(j)) continue;
                
                const otherLine = lineStrings[j];
                const currentStart = currentLine[0];
                const currentEnd = currentLine[currentLine.length - 1];
                const otherStart = otherLine[0];
                const otherEnd = otherLine[otherLine.length - 1];
                
                // Check if lines connect at their endpoints
                if (coordinatesEqual(currentEnd, otherStart)) {
                    // Connect end of current to start of other
                    currentLine = [...currentLine, ...otherLine.slice(1)];
                    used.add(j);
                    foundConnection = true;
                    connectionsFound++;
                    break;
                } else if (coordinatesEqual(currentEnd, otherEnd)) {
                    // Connect end of current to end of other (reverse other)
                    currentLine = [...currentLine, ...otherLine.slice(0, -1).reverse()];
                    used.add(j);
                    foundConnection = true;
                    connectionsFound++;
                    break;
                } else if (coordinatesEqual(currentStart, otherEnd)) {
                    // Connect start of current to end of other
                    currentLine = [...otherLine, ...currentLine.slice(1)];
                    used.add(j);
                    foundConnection = true;
                    connectionsFound++;
                    break;
                } else if (coordinatesEqual(currentStart, otherStart)) {
                    // Connect start of current to start of other (reverse other)
                    currentLine = [...otherLine.slice(1).reverse(), ...currentLine];
                    used.add(j);
                    foundConnection = true;
                    connectionsFound++;
                    break;
                }
            }
        }
        
        merged.push(currentLine);
    }
    
    // Log merging statistics if merging occurred
    if (merged.length < originalCount) {
        // console.log(`     🔗 Merged ${originalCount} line segments into ${merged.length} connected lines`);
    }
    
    return merged;
}

// Helper function to combine geometries of the same type
function combineGeometries(geometries) {
    if (geometries.length === 1) {
        return geometries[0];
    }
    
    const lineStrings = [];
    
    geometries.forEach(geom => {
        if (geom.type === 'LineString') {
            lineStrings.push(geom.coordinates);
        } else if (geom.type === 'MultiLineString') {
            lineStrings.push(...geom.coordinates);
        }
    });
    
    if (lineStrings.length === 0) {
        return geometries[0];
    }
    
    // Merge connected line segments
    const mergedLines = mergeConnectedLines(lineStrings);
    
    if (mergedLines.length === 1) {
        return { type: 'LineString', coordinates: mergedLines[0] };
    } else if (mergedLines.length > 1) {
        return { type: 'MultiLineString', coordinates: mergedLines };
    }
    
    return geometries[0];
}

// Helper function to count points in geometry
function getPointCount(geometry) {
    if (!geometry || !geometry.coordinates) return 0;
    if (geometry.coordinates.length === 0) return 0;
    
    if (geometry.type === 'LineString') {
        return geometry.coordinates.length;
    }
    if (geometry.type === 'MultiLineString') {
        return geometry.coordinates.reduce((count, line) => count + line.length, 0);
    }
    if (geometry.type === 'Polygon') {
        return geometry.coordinates.reduce((count, ring) => count + ring.length, 0);
    }
    if (geometry.type === 'MultiPolygon') {
        return geometry.coordinates.reduce((count, polygon) => 
            count + polygon.reduce((ringCount, ring) => ringCount + ring.length, 0), 0);
    }
    return 0;
}

function processForResolution(geoJsonData, originalCount, resolutionConfig, groupingEnabled) {
    const { suffix, minPoints, pointsPer10k, simplify, description } = resolutionConfig;
    const groupingSuffix = groupingEnabled ? '_grouped' : '_ungrouped';
    const outputFile = `${DATA_DIR}/eu_hydro_${suffix}${groupingSuffix}.geo.json`;
    
    console.log(`\n🔧 Processing ${description} (${groupingEnabled ? 'grouped' : 'ungrouped'})...`);
    console.log(`   Min points: ${minPoints}, Points per 10k: ${pointsPer10k}, Simplify: ${simplify}`);
    console.log(`   Grouping: ${groupingEnabled ? 'ENABLED' : 'DISABLED'}`);
    console.log(`   Output: ${outputFile}`);

    function getPolygonArea(polygon) {
        if (!polygon || !Array.isArray(polygon) || polygon.length === 0) return 0;

        // from https://stackoverflow.com/a/33670691/6336728
        let area = 0;

        for (let i = 0, l = polygon.length; i < l; i++) {
            const addX = polygon[i].x;
            const addY = polygon[i == polygon.length - 1 ? 0 : i + 1].y;
            const subX = polygon[i == polygon.length - 1 ? 0 : i + 1].x;
            const subY = polygon[i].y;

            area += addX * addY / 2;
            area -= subX * subY / 2;
        }

        return Math.abs(area);
    }
    
    // Helper function to calculate target point count based on Shape_Length
    function calculateTargetPointCount(geometryType, shapeSize) {
        if (!shapeSize || isNaN(shapeSize)) {
            return 10;
        }
        let targetPoints;
        if (geometryType === 'Polygon' || geometryType === 'MultiPolygon') {
            targetPoints = Math.max(minPoints, Math.round((shapeSize / 5e6) * pointsPer10k));
        } else {
            targetPoints = Math.max(minPoints, Math.round((shapeSize / 1e4) * pointsPer10k));
        }
        return targetPoints;
    }
    
    // Helper function to simplify geometry based on type and Shape_Length
    function simplifyGeometry(geometry, shapeSize) {
        if (!simplify || !geometry || !geometry.coordinates) return geometry;

        let targetPointCount = calculateTargetPointCount(geometry.type, shapeSize);
        let originalPointCount = getPointCount(geometry);
        
        if (originalPointCount <= targetPointCount) return geometry;

        if (['Polygon', 'MultiPolygon'].includes(geometry.type)) {
            if (shapeSize < resolutionConfig.minLakeArea) {
                return null;
            }

            // Ensure at least X points for polygons
            targetPointCount = Math.max(targetPointCount, resolutionConfig.minLakePoints);

            if (geometry.type === 'MultiPolygon') {
                // make every MultiPolygon to a polygon, keeping the largest polygon
                const largestPolygon = geometry.coordinates.reduce((largest, current) => {
                    const areaLargest = getPolygonArea(largest);
                    const areaCurrent = getPolygonArea(current);
                    return areaLargest > areaCurrent ? largest : current;
                });
                geometry.coordinates = largestPolygon;
                geometry.type = 'Polygon';
            }
            
            // only keep the first ring of the polygon
            geometry.coordinates = [geometry.coordinates[0]]; 
            originalPointCount = getPointCount(geometry);
            if (originalPointCount <= targetPointCount) return geometry;
        }
        
        const simplified = { ...geometry };
        const step = Math.max(1, Math.floor((originalPointCount - 2) / (targetPointCount - 2)));

        if (geometry.type === 'LineString') {
            simplified.coordinates = simplifyCoordinateCountByStepSize(geometry.coordinates, step);
        } else if (geometry.type === 'MultiLineString') {
            simplified.coordinates = geometry.coordinates.map(lineString => 
                simplifyCoordinateCountByStepSize(lineString, step)
            );
        } else if (geometry.type === 'Polygon') {
            // only keep the first ring and simplify it
            simplified.coordinates = [simplifyCoordinateCountByStepSize(geometry.coordinates[0], step)];
        }
        
        return simplified;
    }
    
    // Filter and process features
    const filteredFeatures = geoJsonData.features.filter(riverFeature => {
        return riverFeature && 
               riverFeature.geometry && 
               riverFeature.geometry.type &&
               riverFeature.properties && 
               ( 
               // rivers have the nameText property
               riverFeature.properties.nameText &&
               riverFeature.properties.nameText.trim().length > 0 ||
               // lakes have the NAM and LAKID property
               riverFeature.properties.NAM &&
               riverFeature.properties.NAM.length > 0 &&
               riverFeature.properties.NAM !== "UNK" && // filter out small lakes with no name
               riverFeature.properties.LAKID
               ); 
    }).map(feature => {
        const name = extractMainName(feature.properties);
        const featureType = getFeatureType(feature.properties);
        const shapeSize = feature.properties.AREA_GEO || feature.properties.Shape_Length || 0;

        const originalPointNumber = getPointCount(feature.geometry);
        const targetPointCount = calculateTargetPointCount(shapeSize);
        const simplifiedGeometry = simplifyGeometry(feature.geometry, shapeSize);

        if (!simplifiedGeometry) {
            // remove feature
            return null;
        }

        return {
            type: feature.type,
            geometry: simplifiedGeometry,
            properties: {
                name, 
                featureType, 
                Shape_Length: feature.properties.Shape_Length,
                AREA_GEO: feature.properties.AREA_GEO,
                originalPointNumber,
                targetPointCount,
                simplifiedPointNumber: getPointCount(simplifiedGeometry),
                strahler: feature.properties.STRAHLER,
            }
        };
    }).filter(feature => feature !== null); // Remove any null features
    
    let finalFeatures;
    
    if (groupingEnabled) {
        console.log('   🔄 Grouping and combining features by name...');
        
        const featureGroups = new Map();
        
        filteredFeatures.forEach(feature => {
            const key = `${feature.properties.name}_${feature.properties.featureType}_${feature.properties.strahler || ''}`;
            
            if (!featureGroups.has(key)) {
                featureGroups.set(key, {
                    name: feature.properties.name,
                    featureType: feature.properties.featureType,
                    geometries: [],
                    totalLength: 0,
                    totalArea: 0,
                    segmentCount: 0,
                    originalPointNumber: 0,
                    targetPointCount: 0,
                    simplifiedPointNumber: 0,
                    strahler: feature.properties.strahler,
                });
            }
            
            const group = featureGroups.get(key);
            group.geometries.push(feature.geometry);
            group.totalLength += feature.properties.Shape_Length || 0;
            group.totalArea += feature.properties.AREA_GEO || 0;
            group.segmentCount += 1;
            group.originalPointNumber += feature.properties.originalPointNumber || 0;
            group.targetPointCount += feature.properties.targetPointCount || 0;
            group.simplifiedPointNumber += feature.properties.simplifiedPointNumber || 0;
        });
        
        finalFeatures = Array.from(featureGroups.values()).map(group => {
            return {
                type: "Feature",
                geometry: combineGeometries(group.geometries),
                properties: {
                    name: group.name,
                    featureType: group.featureType,
                    Shape_Length: group.totalLength,
                    AREA_GEO: group.totalArea,
                    segmentCount: group.segmentCount,
                    originalPointNumber: group.originalPointNumber,
                    targetPointCount: group.targetPointCount,
                    simplifiedPointNumber: group.simplifiedPointNumber,
                    strahler: group.strahler,
                }
            };
        });
        
        console.log(`   📦 Combined ${filteredFeatures.length} features into ${finalFeatures.length} unique rivers/lakes`);
    } else {
        finalFeatures = filteredFeatures;
        console.log('   📄 Keeping features separate (no grouping applied)');
    }
    
    // Calculate statistics
    let totalSimplifiedPoints = 0;
    finalFeatures.forEach(feature => {
        if (feature.geometry && feature.geometry.coordinates) {
            if (feature.geometry.type === 'LineString') {
                totalSimplifiedPoints += feature.geometry.coordinates.length;
            } else if (feature.geometry.type === 'MultiLineString') {
                totalSimplifiedPoints += feature.geometry.coordinates.reduce((sum, line) => sum + line.length, 0);
            }
        }
    });
    
    // Create output data structure
    const outputData = {
        type: geoJsonData.type,
        features: finalFeatures
    };
    
    // Add metadata
    outputData.metadata = {
        filtered_at: new Date().toISOString(),
        original_file: INPUT_FILE,
        resolution: suffix,
        original_feature_count: originalCount,
        filtered_feature_count: finalFeatures.length,
        geometry_simplified: simplify,
        simplification_params: { minPoints, pointsPer10k },
        total_points: totalSimplifiedPoints,
        features_combined: groupingEnabled,
        processing_script: 'preprocess_hydro_data.js'
    };
    
    // Write output file with each feature on its own line
    let outputContent = `{"type":"${outputData.type}","features":[\n`;
    
    // Write each feature on its own line
    finalFeatures.forEach((feature, index) => {
        const featureJson = JSON.stringify(feature);
        if (index === finalFeatures.length - 1) {
            outputContent += featureJson + '\n';
        } else {
            outputContent += featureJson + ',\n';
        }
    });
    
    // Add metadata and close
    outputContent += `],"metadata":${JSON.stringify(outputData.metadata)}}`;
    
    fs.writeFileSync(outputFile, outputContent, 'utf8');
    
    // Show file size information
    const filteredStats = fs.statSync(outputFile);
    const filteredSizeMB = (filteredStats.size / 1024 / 1024).toFixed(2);
    
    console.log(`   ✅ Created: ${outputFile} (${filteredSizeMB} MB, ${totalSimplifiedPoints} points)`);
    
    return {
        file: outputFile,
        features: finalFeatures.length,
        points: totalSimplifiedPoints,
        sizeMB: filteredSizeMB
    };
}

function filterNamedRivers() {
    console.log('🌊 Named Rivers Filter Starting...\n');
    console.log('📝 Generating both grouped and ungrouped versions for river coloring toggle functionality');
    
    // Check if input file exists
    if (!fs.existsSync(INPUT_FILE)) {
        console.error(`❌ Input file not found: ${INPUT_FILE}`);
        console.log('\n💡 Make sure the input GeoJSON file exists in the current directory.');
        process.exit(1);
    }
    
    try {
        console.log(`📖 Reading input file: ${INPUT_FILE}`);
        const inputData = fs.readFileSync(INPUT_FILE, 'utf8');
        
        console.log('🔄 Parsing GeoJSON data...');
        const geoJsonData = JSON.parse(inputData);
        
        if (!geoJsonData.features || !Array.isArray(geoJsonData.features)) {
            throw new Error('Invalid GeoJSON format: missing or invalid features array');
        }
        
        const originalCount = geoJsonData.features.length;
        console.log(`📊 Found ${originalCount} total features`);
        
        const originalStats = fs.statSync(INPUT_FILE);
        const originalSizeMB = (originalStats.size / 1024 / 1024).toFixed(2);
        
        console.log('🔍 Processing all resolution levels with both grouping variants...');
        
        const results = [];
        
        // Process each resolution level with both grouping variants
        for (const [key, config] of Object.entries(RESOLUTIONS)) {
            // Generate grouped version
            const groupedResult = processForResolution(geoJsonData, originalCount, config, true);
            results.push(groupedResult);
            
            // Generate ungrouped version
            const ungroupedResult = processForResolution(geoJsonData, originalCount, config, false);
            results.push(ungroupedResult);
        }
        
        console.log('\n📊 Summary:');
        console.log(`   Input file: ${originalSizeMB} MB`);
        results.forEach(result => {
            console.log(`   ${result.file}: ${result.sizeMB} MB (${result.features} features, ${result.points} points)`);
        });
        
        console.log('\n🎉 Success! All resolution files created with both grouped and ungrouped variants.');
        console.log('💡 The river coloring toggle will now work properly with these datasets.');
        
    } catch (error) {
        console.error('❌ Error processing file:', error.message);
        
        if (error instanceof SyntaxError) {
            console.log('\n💡 The input file appears to contain invalid JSON.');
            console.log('   Make sure the file is a valid GeoJSON format.');
        }
        
        process.exit(1);
    }
}

// Show usage information
function showUsage() {
    console.log('\n📚 Usage:');
    console.log('   node preprocess_hydro_data.js [options]');
    console.log('\n🎛️ Options:');
    console.log('   --help, -h         Show this help message');
    console.log('\n📝 This script will:');
    console.log('   1. Read the input GeoJSON file');
    console.log('   2. Filter out features without nameText property');
    console.log('   3. Create 8 files total (4 resolutions × 2 variants each):');
    Object.values(RESOLUTIONS).forEach(config => {
        console.log(`      - ${config.suffix}_grouped: ${config.description} (combined segments)`);
        console.log(`      - ${config.suffix}_ungrouped: ${config.description} (separate segments)`);
    });
    console.log('   4. Show statistics about the filtering process');
    console.log('\n📊 Variants:');
    console.log('   - Grouped: Combines river segments with same name into single features (cleaner visualization)');
    console.log('   - Ungrouped: Keeps each river segment separate (better for station-to-river matching)');
    console.log('\n🎨 River Coloring Toggle:');
    console.log('   - Uses grouped files when coloring is OFF');
    console.log('   - Uses ungrouped files when coloring is ON');
}

// Main execution
function main() {
    console.log('🗺️  Named Rivers Filter for Bavaria Map\n');
    
    // Parse command line arguments
    const args = process.argv.slice(2);
    
    // Check for help flag
    if (args.includes('--help') || args.includes('-h')) {
        showUsage();
        process.exit(0);
    }
    
    try {
        filterNamedRivers();
    } catch (error) {
        console.error('💥 Unexpected error:', error.message);
        process.exit(1);
    }
}

// Run the script
if (require.main === module) {
    main();
}

module.exports = { filterNamedRivers, processForResolution };
