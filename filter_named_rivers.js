#!/usr/bin/env node

/**
 * Named Rivers Filter Script
 * 
 * This script filters a GeoJSON file to only include rivers that have a nameText property.
 * This removes drainage features and other unnamed water features that don't represent
 * actual named rivers.
 * 
 * Usage: node filter_named_rivers.js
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
const OUTPUT_FILE = './eu_hydro_named.geo.json';

function filterNamedRivers() {
    console.log('🌊 Named Rivers Filter Starting...\n');
    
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
        });
        
        const filteredCount = filteredFeatures.length;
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
            features: filteredFeatures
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
            filter_criteria: 'Features with nameText property only',
            processing_script: 'filter_named_rivers.js'
        };
        
        console.log('\n💾 Writing filtered data (one line per river)...');
        
        // Convert each feature to a single line with validation
        const featureLines = [];
        let invalidFeatures = 0;
        
        for (let i = 0; i < filteredFeatures.length; i++) {
            try {
                const featureJson = JSON.stringify(filteredFeatures[i]);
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
                features: filteredFeatures.filter(f => {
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
    console.log('   node filter_named_rivers.js');
    console.log('\n📝 This script will:');
    console.log('   1. Read the input GeoJSON file');
    console.log('   2. Filter out features without nameText property');
    console.log('   3. Write the filtered results to a new file');
    console.log('   4. Show statistics about the filtering process');
}

// Main execution
function main() {
    console.log('🗺️  Named Rivers Filter for Bavaria Map\n');
    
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
