#!/usr/bin/env node

/**
 * Named Rivers Filter Script
 * 
 * This script filters a GeoJSON file to only include rivers that have a nameText property.
 * This removes drainage features and other unnamed water features that don't represent
 * actual named rivers.
 * 
 * Usage: node preprocess_river_data.js
 * 
 * Input file:
 * - eu_hydro.geo.json (or any GeoJSON file with river features)
 * 
 * Output file:
 * - eu_hydro_named.geo.json (filtered rivers with names only)
 */

const fs = require('fs');
const path = require('path');

// Configuration
const INPUT_FILE = './eu_hydro.geo.json';
let OUTPUT_FILE = './eu_hydro.preprocessed.geo.json';

// default parameters for geometry simplification
let SIMPLIFY = true; // Enable geometry simplification
let MIN_POINTS = 4; // Minimum points to keep in simplified geometry
let POINTS_PER_10K = 5; // Points per 10,000 units of Shape_Length

// Enable grouping of features by name and type
let ENABLE_GROUPING = true; 

function filterNamedRivers() {
    console.log('🌊 Named Rivers Filter Starting...\n');
    console.log(`📝 Grouping/combination: ${ENABLE_GROUPING ? 'ENABLED' : 'DISABLED'}`);
    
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
        
        console.log('🔍 Filtering rivers with nameText property...');
        
        // Helper function to simplify geometry coordinates based on target point count
        function simplifyCoordinateCountByStepSize(coordinates, step) {
            if (!Array.isArray(coordinates) || coordinates.length <= 2) {
                return coordinates; // Don't simplify if already small or target is larger
            }
            
            const simplified = [];
            // Always keep the first point
            simplified.push(coordinates[0]);
            
            // Keep points at calculated intervals
            for (let i = step; i < coordinates.length - 1; i += step) {
                simplified.push(coordinates[i]);
            }
            
            // Always keep the last point
            if (coordinates.length > 1) {
                simplified.push(coordinates[coordinates.length - 1]);
            }
            
            return simplified;
        }
        
        // Helper function to calculate target point count based on Shape_Length
        function calculateTargetPointCount(shapeLength) {
            if (!shapeLength || isNaN(shapeLength)) {
                return 10; // Default fallback
            }

            const targetPoints = Math.max(MIN_POINTS, Math.round((shapeLength / 1e4) * POINTS_PER_10K));
            return targetPoints;
        }
        
        // Helper function to simplify geometry based on type and Shape_Length
        function simplifyGeometry(geometry, shapeLength) {
            if (!SIMPLIFY || !geometry || !geometry.coordinates) return geometry;

            const targetPointCount = calculateTargetPointCount(shapeLength);
            const originalPointCount = getPointCount(geometry);
            
            if (originalPointCount <= targetPointCount) return geometry;

            const simplified = { ...geometry };
            
            if (geometry.type === 'LineString') {
                const step = Math.max(1, Math.floor((originalPointCount - 2) / (targetPointCount - 2)));
                simplified.coordinates = simplifyCoordinateCountByStepSize(geometry.coordinates, step);
            } else if (geometry.type === 'MultiLineString' || geometry.type === 'Polygon') {
                const step = Math.max(1, Math.floor((originalPointCount - 2) / (targetPointCount - 2)));
                simplified.coordinates = geometry.coordinates.map(lineString => 
                    simplifyCoordinateCountByStepSize(lineString, step)
                );
            } else if (geometry.type === 'MultiPolygon') {
                const step = Math.max(1, Math.floor((originalPointCount - 2) / (targetPointCount - 2)));
                simplified.coordinates = geometry.coordinates.map(polygon =>
                    polygon.map(ring => simplifyCoordinateCountByStepSize(ring, step))
                );
            }
            
            return simplified;
        }
        
        // Helper function to extract and simplify names (moved from HTML)
        function extractMainName(properties) {
            // Extract name from various possible properties
            let riverName = properties.name || properties.NAME || properties.waterway || 
                           properties.nameText || properties.NAM || "Unknown River";
            
            // Convert to lowercase and capitalize first letter
            riverName = riverName.toLowerCase().replace(/^\w/, c => c.toUpperCase());
            
            // Apply the same simplification logic as in the HTML
            const name = riverName.replace(/ von .*|\(.*|;.*| bis .*/, "").trim();
            return name;
        }
        
        // Helper function to determine feature type
        function getFeatureType(properties) {
            // If it has nameText, it's a river; if it has NAM and LAKID, it's a lake
            return properties.nameText ? "River" : "Lake";
        }
        
        // Helper function to combine geometries of the same type
        function combineGeometries(geometries) {
            if (geometries.length === 1) {
                return geometries[0];
            }
            
            // Separate by geometry type
            const lineStrings = [];
            
            geometries.forEach(geom => {
                if (geom.type === 'LineString') {
                    lineStrings.push(geom.coordinates);
                } else if (geom.type === 'MultiLineString') {
                    lineStrings.push(...geom.coordinates);
                }
            });
            
            // Combine into MultiLineString if we have multiple line segments
            if (lineStrings.length === 1) {
                return { type: 'LineString', coordinates: lineStrings[0] };
            } else if (lineStrings.length > 1) {
                return { type: 'MultiLineString', coordinates: lineStrings };
            }
            
            // Fallback to first geometry
            return geometries[0];
        }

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
        }
        
        // Filter out rivers without nameText (removes drainage, etc.)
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
            // Extract simplified name and feature type
            const name = extractMainName(feature.properties);
            const featureType = getFeatureType(feature.properties);
            const shapeLength = feature.properties.Shape_Length || 0;

            const originalPointNumber = getPointCount(feature.geometry);
            const targetPointCount = calculateTargetPointCount(shapeLength);

            const simplifiedGeometry = simplifyGeometry(feature.geometry, shapeLength);

            // Create simplified feature with geometry optimization
            const simplifiedFeature = {
                type: feature.type,
                geometry: simplifiedGeometry,
                properties: {
                    name, 
                    featureType, 
                    Shape_Length: shapeLength,
                    originalPointNumber,
                    targetPointCount,
                    simplifiedPointNumber: getPointCount(simplifiedGeometry),
                    strahler: feature.properties.STRAHLER,
                }
            };
            
            return simplifiedFeature;
        });
        
        let finalFeatures;
        
        if (ENABLE_GROUPING) {
            // Group features by name, type, and strahler if given then combine them
            console.log('🔄 Grouping and combining features by name...');
            
            const featureGroups = new Map();
            
            filteredFeatures.forEach(feature => {
                const key = `${feature.properties.name}_${feature.properties.featureType}_${feature.properties.strahler || ''}`;
                
                if (!featureGroups.has(key)) {
                    featureGroups.set(key, {
                        name: feature.properties.name,
                        featureType: feature.properties.featureType,
                        geometries: [],
                        totalLength: 0,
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
                group.segmentCount += 1;
                group.originalPointNumber += feature.properties.originalPointNumber || 0;
                group.targetPointCount += feature.properties.targetPointCount || 0;
                group.simplifiedPointNumber += feature.properties.simplifiedPointNumber || 0;
            });
            
            // Convert groups back to combined features
            finalFeatures = Array.from(featureGroups.values()).map(group => {
                return {
                    type: "Feature",
                    geometry: combineGeometries(group.geometries),
                    properties: {
                        name: group.name,
                        featureType: group.featureType,
                        Shape_Length: group.totalLength,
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
            // Use filtered features as-is without grouping
            finalFeatures = filteredFeatures;
            console.log('   📄 Keeping features separate (no grouping applied)');
        }
        
        console.log(`🔧 Applied dynamic geometry simplification${ENABLE_GROUPING ? ' and name combination' : ''}`);
        
        // Calculate simplification statistics using final features
        let totalOriginalPoints = 0;
        let totalSimplifiedPoints = 0;
        geoJsonData.features.forEach(feature => {
            if (feature.geometry && feature.geometry.coordinates) {
                if (feature.geometry.type === 'LineString') {
                    totalOriginalPoints += feature.geometry.coordinates.length;
                } else if (feature.geometry.type === 'MultiLineString') {
                    totalOriginalPoints += feature.geometry.coordinates.reduce((sum, line) => sum + line.length, 0);
                }
            }
        });
        
        finalFeatures.forEach(feature => {
            if (feature.geometry && feature.geometry.coordinates) {
                if (feature.geometry.type === 'LineString') {
                    totalSimplifiedPoints += feature.geometry.coordinates.length;
                } else if (feature.geometry.type === 'MultiLineString') {
                    totalSimplifiedPoints += feature.geometry.coordinates.reduce((sum, line) => sum + line.length, 0);
                }
            }
        });
        
        const pointReduction = totalOriginalPoints > 0 ? 
            ((totalOriginalPoints - totalSimplifiedPoints) / totalOriginalPoints * 100).toFixed(1) : 0;
        
        console.log(`   📊 Coordinate points: ${totalOriginalPoints} → ${totalSimplifiedPoints} (${pointReduction}% reduction)`);
        
        const filteredCount = finalFeatures.length;
        const removedCount = originalCount - filteredCount;
        const reductionPercent = ((removedCount / originalCount) * 100).toFixed(1);
        
        console.log(`✅ Filtering complete:`);
        console.log(`   Original features: ${originalCount}`);
        console.log(`   Named rivers: ${filteredCount}`);
        console.log(`   Removed features: ${removedCount}`);
        console.log(`   Reduction: ${reductionPercent}%`);
        
        // Create output data structure
        const outputData = {
            type: geoJsonData.type,
            features: finalFeatures
        };
        
        // Preserve any additional properties from the original GeoJSON
        Object.keys(geoJsonData).forEach(key => {
            if (key !== 'type' && key !== 'features') {
                outputData[key] = geoJsonData[key];
            }
        });
        
        // Add metadata about the filtering
        outputData.metadata = {
            filtered_at: new Date().toISOString(),
            original_file: INPUT_FILE,
            original_feature_count: originalCount,
            filtered_feature_count: filteredCount,
            filter_criteria: ENABLE_GROUPING ? 
                'Features with nameText/NAM property, grouped by simplified name' :
                'Features with nameText/NAM property only',
            geometry_simplified: true,
            simplification_method: 'Dynamic: 10 points per 1000 Shape_Length units (min 3, max 50)',
            coordinate_reduction_percent: pointReduction,
            features_combined: ENABLE_GROUPING,
            combination_method: ENABLE_GROUPING ? 'Group by name and featureType' : 'none',
            properties_cleaned: true,
            processing_script: 'preprocess_river_data.js'
        };
        
        console.log('\n💾 Writing filtered data (one line per river)...');
        
        // Convert each feature to a single line with validation
        const featureLines = [];
        let invalidFeatures = 0;
        
        for (let i = 0; i < finalFeatures.length; i++) {
            try {
                const featureJson = JSON.stringify(finalFeatures[i]);
                // Validate by parsing it back
                JSON.parse(featureJson);
                featureLines.push(featureJson);
            } catch (error) {
                console.warn(`   ⚠️  Skipping invalid feature ${i + 1}: ${error.message}`);
                invalidFeatures++;
            }
        }
        
        if (invalidFeatures > 0) {
            console.log(`   ⚠️  Skipped ${invalidFeatures} invalid features`);
        }
        
        const featuresJson = featureLines.join(',\n');
        
        // Build the complete GeoJSON structure
        let jsonParts = [];
        jsonParts.push(`"type":"${outputData.type}"`);
        
        // Add other properties from original GeoJSON (excluding type, features, metadata)
        Object.keys(geoJsonData).forEach(key => {
            if (key !== 'type' && key !== 'features') {
                try {
                    jsonParts.push(`"${key}":${JSON.stringify(geoJsonData[key])}`);
                } catch (error) {
                    console.warn(`   ⚠️  Skipping property '${key}': ${error.message}`);
                }
            }
        });
        
        // Add features array
        jsonParts.push(`"features":[\n${featuresJson}\n]`);
        
        // Add metadata
        if (outputData.metadata) {
            jsonParts.push(`"metadata":${JSON.stringify(outputData.metadata)}`);
        }
        
        const finalJson = `{${jsonParts.join(',')}}`;
        
        // Validate the complete JSON before writing
        try {
            JSON.parse(finalJson);
            console.log('   ✅ JSON validation passed');
        } catch (error) {
            console.error('   ❌ JSON validation failed:', error.message);
            console.log('   💡 Writing as minimal JSON without metadata...');
            
            // Fallback: create minimal valid JSON
            const minimalJson = JSON.stringify({
                type: outputData.type,
                features: finalFeatures.filter(f => {
                    try {
                        JSON.stringify(f);
                        return true;
                    } catch {
                        return false;
                    }
                })
            });
            
            fs.writeFileSync(OUTPUT_FILE, minimalJson, 'utf8');
            return;
        }
        
        fs.writeFileSync(OUTPUT_FILE, finalJson, 'utf8');
        
        // Show file size information
        const originalStats = fs.statSync(INPUT_FILE);
        const filteredStats = fs.statSync(OUTPUT_FILE);
        
        const originalSizeMB = (originalStats.size / 1024 / 1024).toFixed(2);
        const filteredSizeMB = (filteredStats.size / 1024 / 1024).toFixed(2);
        const sizeReductionPercent = (((originalStats.size - filteredStats.size) / originalStats.size) * 100).toFixed(1);
        
        console.log('\n📊 Results:');
        console.log(`   Input file: ${originalSizeMB} MB`);
        console.log(`   Output file: ${filteredSizeMB} MB`);
        console.log(`   Size reduction: ${sizeReductionPercent}%`);
        console.log(`   Output file: ${OUTPUT_FILE}`);
        
        console.log('\n🎉 Success! Use the filtered file in your map application.');
        console.log(`💡 Update your HTML to load: "${OUTPUT_FILE}"`);
        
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
    console.log('   node preprocess_river_data.js');
    console.log('\n📝 This script will:');
    console.log('   1. Read the input GeoJSON file');
    console.log('   2. Filter out features without nameText property');
    console.log('   3. Write the filtered results to a new file');
    console.log('   4. Show statistics about the filtering process');
}

// Main execution
function main() {
    console.log('🗺️  Named Rivers Filter for Bavaria Map\n');

    // Parse command line arguments
    const args = process.argv.slice(2);
    ENABLE_GROUPING = args.includes('--group') || args.includes('-g');
    if (args.includes('--no-simplify') || args.includes('-ns')) {
        SIMPLIFY = false;
        console.log('🔧 Geometry simplification DISABLED');
    }
    if (args.includes('--low-resolution') || args.includes('-lr')) {
        MIN_POINTS = 2; // Minimum points for low resolution
        POINTS_PER_10K = .5; // Points per 10,000 units of Shape_Length for low resolution
        console.log(`🔧 Low resolution simplification enabled: ${MIN_POINTS} points minimum, ${POINTS_PER_10K} points per 10k units`);
    }
    if (args.includes('--high-resolution') || args.includes('-hr')) {
        MIN_POINTS = 6; // Minimum points for high resolution
        POINTS_PER_10K = 15; // Points per 10,000 units of Shape_Length for high resolution
        console.log(`🔧 High resolution simplification enabled: ${MIN_POINTS} points minimum, ${POINTS_PER_10K} points per 10k units`);
    }
    
    // Check for help flag
    if (process.argv.includes('--help') || process.argv.includes('-h')) {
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

module.exports = { filterNamedRivers };
