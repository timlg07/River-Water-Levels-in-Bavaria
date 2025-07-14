#!/usr/bin/env node

/**
 * Streaming River Filtering Script for Bavaria Map
 * 
 * This script uses streaming to process very large GeoJSON files without
 * loading everything into memory at once. It filters rivers from a large 
 * GeoJSON file to only include those that intersect with Bavaria's boundaries.
 * 
 * Usage: node filter_rivers_streaming.js
 * 
 * Input files:
 * - bavaria.geo.json (Bavaria boundaries)
 * - more_rivers.geo.json (All rivers data - can be very large)
 * 
 * Output file:
 * - more_rivers_bavaria.geo.json (Filtered rivers)
 */

const fs = require('fs');
const { Transform, pipeline } = require('stream');
const { promisify } = require('util');

const pipelineAsync = promisify(pipeline);

// Simple streaming JSON parser that extracts features one by one
class StreamingGeoJSONParser extends Transform {
    constructor(options = {}) {
        super({ readableObjectMode: true });
        this.buffer = '';
        this.depth = 0;
        this.inFeatures = false;
        this.featureDepth = 0;
        this.currentFeature = '';
        this.featuresProcessed = 0;
        this.bracketStack = [];
    }

    _transform(chunk, encoding, callback) {
        this.buffer += chunk.toString();
        
        try {
            this.processBuffer();
            callback();
        } catch (error) {
            callback(error);
        }
    }

    processBuffer() {
        let i = 0;
        
        while (i < this.buffer.length) {
            const char = this.buffer[i];
            
            // Look for the features array start
            if (!this.inFeatures) {
                if (this.buffer.slice(i).startsWith('"features"')) {
                    // Skip to find the opening bracket
                    while (i < this.buffer.length && this.buffer[i] !== '[') {
                        i++;
                    }
                    if (i < this.buffer.length) {
                        this.inFeatures = true;
                        i++; // Skip the opening bracket
                    }
                    continue;
                }
                i++;
                continue;
            }

            // We're in the features array
            if (char === '{') {
                if (this.featureDepth === 0) {
                    this.currentFeature = '';
                }
                this.currentFeature += char;
                this.featureDepth++;
            } else if (char === '}') {
                this.currentFeature += char;
                this.featureDepth--;
                
                if (this.featureDepth === 0) {
                    // Complete feature found
                    try {
                        const feature = JSON.parse(this.currentFeature);
                        this.push(feature);
                        this.featuresProcessed++;
                        
                        if (this.featuresProcessed % 1000 === 0) {
                            console.log(`   📖 Parsed ${this.featuresProcessed} features...`);
                        }
                    } catch (parseError) {
                        console.warn(`   ⚠️  Skipping invalid feature at position ${this.featuresProcessed + 1}`);
                    }
                    this.currentFeature = '';
                }
            } else if (this.featureDepth > 0) {
                this.currentFeature += char;
            } else if (char === ']') {
                // End of features array
                this.inFeatures = false;
                break;
            }
            
            i++;
        }
        
        // Keep unprocessed part of buffer
        this.buffer = this.buffer.slice(i);
    }

    _flush(callback) {
        console.log(`✅ Parsing complete. Processed ${this.featuresProcessed} features total.`);
        callback();
    }
}

// Transform stream to filter rivers that intersect Bavaria
class RiverFilter extends Transform {
    constructor(bavariaFeatures) {
        super({ objectMode: true });
        this.bavariaFeatures = bavariaFeatures;
        this.processed = 0;
        this.filtered = 0;
    }

    _transform(riverFeature, encoding, callback) {
        this.processed++;
        
        if (this.processed % 1000 === 0) {
            console.log(`   🔍 Filtering river ${this.processed}... (${this.filtered} match Bavaria)`);
        }
        
        if (this.isRiverInBavaria(riverFeature)) {
            this.filtered++;
            this.push(riverFeature);
        }
        
        callback();
    }

    _flush(callback) {
        console.log(`✅ Filtering complete. ${this.filtered} rivers match Bavaria from ${this.processed} total.`);
        callback();
    }

    // Check if a point is inside a polygon using ray casting algorithm
    pointInPolygon(point, polygon) {
        const [x, y] = point;
        let inside = false;
        
        for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const [xi, yi] = polygon[i];
            const [xj, yj] = polygon[j];
            
            if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) {
                inside = !inside;
            }
        }
        
        return inside;
    }

    // Calculate distance between two coordinates in degrees (approximate)
    // For rough distance calculations in Bavaria region (~49°N), 1 degree ≈ 111km
    // So 20km ≈ 0.18 degrees
    distanceBetweenPoints(coord1, coord2) {
        const [x1, y1] = coord1;
        const [x2, y2] = coord2;
        return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
    }

    // Find minimum distance from a point to a polygon edge
    distanceToPolygon(point, polygon) {
        const [x, y] = point;
        let minDistance = Infinity;
        
        for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const [x1, y1] = polygon[j];
            const [x2, y2] = polygon[i];
            
            // Calculate distance from point to line segment
            const A = x - x1;
            const B = y - y1;
            const C = x2 - x1;
            const D = y2 - y1;
            
            const dot = A * C + B * D;
            const lenSq = C * C + D * D;
            
            let param = -1;
            if (lenSq !== 0) {
                param = dot / lenSq;
            }
            
            let xx, yy;
            if (param < 0) {
                xx = x1;
                yy = y1;
            } else if (param > 1) {
                xx = x2;
                yy = y2;
            } else {
                xx = x1 + param * C;
                yy = y1 + param * D;
            }
            
            const dx = x - xx;
            const dy = y - yy;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            minDistance = Math.min(minDistance, distance);
        }
        
        return minDistance;
    }

    // Check if a point is inside or close to a polygon (within ~20km)
    pointInOrCloseToPolygon(point, polygon) {
        // First check if point is inside
        if (this.pointInPolygon(point, polygon)) {
            return true;
        }
        
        // Then check if point is close to the border
        // 20km ≈ 0.18 degrees at Bavaria's latitude (~49°N)
        const maxDistanceDegrees = 0.18;
        const distance = this.distanceToPolygon(point, polygon);
        
        return distance <= maxDistanceDegrees;
    }

    // Check if a coordinate is within any of Bavaria's polygons or close to them
    isPointInOrCloseToBavaria(coord) {
        for (const feature of this.bavariaFeatures) {
            if (feature.geometry.type === 'Polygon') {
                if (this.pointInOrCloseToPolygon(coord, feature.geometry.coordinates[0])) {
                    return true;
                }
            } else if (feature.geometry.type === 'MultiPolygon') {
                for (const polygon of feature.geometry.coordinates) {
                    if (this.pointInOrCloseToPolygon(coord, polygon[0])) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    // Check if a coordinate is within any of Bavaria's polygons
    isPointInBavaria(coord) {
        for (const feature of this.bavariaFeatures) {
            if (feature.geometry.type === 'Polygon') {
                if (this.pointInPolygon(coord, feature.geometry.coordinates[0])) {
                    return true;
                }
            } else if (feature.geometry.type === 'MultiPolygon') {
                for (const polygon of feature.geometry.coordinates) {
                    if (this.pointInPolygon(coord, polygon[0])) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    // Check if a river intersects with Bavaria or is close to it
    isRiverInBavaria(riverFeature) {
        if (!riverFeature?.geometry?.coordinates) {
            return false;
        }

        try {
            if (riverFeature.geometry.type === "LineString") {
                return riverFeature.geometry.coordinates.some(coord => {
                    if (Array.isArray(coord) && coord.length >= 2) {
                        return this.isPointInOrCloseToBavaria(coord);
                    }
                    return false;
                });
            } else if (riverFeature.geometry.type === "MultiLineString") {
                return riverFeature.geometry.coordinates.some(lineString => {
                    if (Array.isArray(lineString)) {
                        return lineString.some(coord => {
                            if (Array.isArray(coord) && coord.length >= 2) {
                                return this.isPointInOrCloseToBavaria(coord);
                            }
                            return false;
                        });
                    }
                    return false;
                });
            }
        } catch (error) {
            console.warn(`Error checking river ${riverFeature.properties?.name || 'unknown'}:`, error.message);
        }
        
        return false;
    }
}

// Transform stream to write GeoJSON output
class GeoJSONWriter extends Transform {
    constructor(outputPath) {
        super({ objectMode: true });
        this.outputStream = fs.createWriteStream(outputPath);
        this.isFirst = true;
        this.featureCount = 0;
        
        // Write GeoJSON header
        this.outputStream.write('{\n  "type": "FeatureCollection",\n  "features": [\n');
    }

    _transform(feature, encoding, callback) {
        try {
            if (!this.isFirst) {
                this.outputStream.write(',\n');
            }
            this.isFirst = false;
            
            // Write feature with proper indentation
            const featureJson = JSON.stringify(feature, null, 4);
            const indentedFeature = featureJson.split('\n').map(line => 
                line ? '    ' + line : line
            ).join('\n');
            
            this.outputStream.write(indentedFeature);
            this.featureCount++;
            
            if (this.featureCount % 100 === 0) {
                console.log(`   💾 Written ${this.featureCount} features...`);
            }
            
            callback();
        } catch (error) {
            callback(error);
        }
    }

    _flush(callback) {
        // Write GeoJSON footer and close
        this.outputStream.write('\n  ]\n}');
        this.outputStream.end();
        
        this.outputStream.on('finish', () => {
            console.log(`✅ Successfully wrote ${this.featureCount} features to output file.`);
            callback();
        });
        
        this.outputStream.on('error', callback);
    }
}

async function loadBavariaData() {
    return new Promise((resolve, reject) => {
        console.log('📍 Loading Bavaria boundaries...');
        
        fs.readFile('./bavaria.geo.json', 'utf8', (err, data) => {
            if (err) {
                reject(err);
                return;
            }
            
            try {
                const bavaria = JSON.parse(data);
                console.log(`✅ Loaded Bavaria with ${bavaria.length} feature(s)`);
                resolve(bavaria);
            } catch (parseError) {
                reject(new Error('Invalid Bavaria GeoJSON format'));
            }
        });
    });
}

async function filterRiversStream() {
    try {
        console.log('🗺️  Starting streaming river filtering...');
        
        // Load Bavaria boundaries (small file, can be loaded normally)
        const bavariaFeatures = await loadBavariaData();
        
        // Set up the streaming pipeline
        console.log('🌊 Setting up streaming pipeline for large rivers file...');
        
        const inputPath = './more_rivers.geo.json';
        const outputPath = './more_rivers_bavaria.geo.json';
        
        // Create the pipeline
        const readStream = fs.createReadStream(inputPath);
        const parser = new StreamingGeoJSONParser();
        const filter = new RiverFilter(bavariaFeatures);
        const writer = new GeoJSONWriter(outputPath);
        
        console.log('🚀 Starting streaming process...');
        const startTime = Date.now();
        
        // Run the pipeline
        await pipelineAsync(
            readStream,
            parser,
            filter,
            writer
        );
        
        const endTime = Date.now();
        const processingTime = ((endTime - startTime) / 1000).toFixed(1);
        
        console.log(`\n⏱️  Processing completed in ${processingTime} seconds`);
        
        // Show file size information
        try {
            const originalStats = fs.statSync(inputPath);
            const filteredStats = fs.statSync(outputPath);
            
            const originalSizeMB = (originalStats.size / 1024 / 1024).toFixed(2);
            const filteredSizeMB = (filteredStats.size / 1024 / 1024).toFixed(2);
            const reductionPercent = (((originalStats.size - filteredStats.size) / originalStats.size) * 100).toFixed(1);
            
            console.log('\n📊 Results:');
            console.log(`   Original file: ${originalSizeMB} MB`);
            console.log(`   Filtered file: ${filteredSizeMB} MB`);
            console.log(`   Size reduction: ${reductionPercent}%`);
            console.log(`   Rivers in Bavaria: ${filter.filtered}`);
            console.log(`   Processing rate: ${(filter.processed / (processingTime || 1)).toFixed(0)} features/second`);
            
            console.log(`\n🎉 Success! Use "more_rivers_bavaria.geo.json" in your map application.`);
        } catch (statsError) {
            console.log('\n✅ Streaming completed successfully!');
        }
        
    } catch (error) {
        console.error('❌ Streaming error:', error.message);
        
        if (error.code === 'ENOENT') {
            console.log('\n💡 Make sure these files exist:');
            console.log('   - bavaria.geo.json');
            console.log('   - more_rivers.geo.json');
        }
        
        throw error;
    }
}

// Check if required files exist
function checkRequiredFiles() {
    const requiredFiles = ['bavaria.geo.json', 'more_rivers.geo.json'];
    
    for (const file of requiredFiles) {
        if (!fs.existsSync(file)) {
            console.error(`❌ Required file not found: ${file}`);
            console.log('\n💡 Make sure these files exist in the current directory:');
            requiredFiles.forEach(f => console.log(`   - ${f}`));
            process.exit(1);
        }
    }
}

// Main execution
async function main() {
    console.log('🚀 Bavaria Rivers Streaming Filter\n');
    
    checkRequiredFiles();
    
    try {
        await filterRiversStream();
    } catch (error) {
        console.error('💥 Processing failed:', error.message);
        process.exit(1);
    }
}

// Run the script
if (require.main === module) {
    main();
}

module.exports = { StreamingGeoJSONParser, RiverFilter, GeoJSONWriter };
