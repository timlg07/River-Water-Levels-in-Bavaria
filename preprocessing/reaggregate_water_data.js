const fs = require('fs');
const path = require('path');

/**
 * Water level data reaggregator
 * Processes CSV files from ./fluesse-wasserstand/ folder and groups data by year
 */

// Configuration
const INPUT_DIR = '../fluesse-wasserstand';
const OUTPUT_DIR = '../data/aggregated-water-data';
const FILE_PATTERN = /^(\d+)_beginn_bis_(\d{2}\.\d{2}\.\d{4})_tmw_0\.csv$/;
const MIN_YEAR = 1954; // Only process data from this year onwards (configurable)

// Ensure output directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

/**
 * Parse a CSV file and extract sensor metadata and water level data
 * @param {string} filePath - Path to the CSV file
 * @returns {Object} - Parsed data with metadata and measurements
 */
function parseCSVFile(filePath) {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');
    
    const data = {
        metadata: {},
        measurements: []
    };
    
    let dataStartIndex = -1;
    
    // Parse metadata from header
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        
        if (line.includes('Messstellen-Name:')) {
            data.metadata.messstellenName = line.split(';')[1]?.replace(/"/g, '').trim() || '';
        } else if (line.includes('Messstellen-Nr.:')) {
            data.metadata.messstellenNr = line.split(';')[1]?.replace(/"/g, '').trim() || '';
        } else if (line.includes('Gewässer:')) {
            data.metadata.gewaesser = line.split(';')[1]?.replace(/"/g, '').trim() || '';
        } else if (line.includes('Ostwert:')) {
            const parts = line.split(';');
            data.metadata.ostwert = parts[1]?.replace(/"/g, '').trim() || '';
            data.metadata.nordwert = parts[3]?.replace(/"/g, '').trim() || '';
            data.metadata.koordinatenSystem = parts[4]?.replace(/"/g, '').trim() || '';
        } else if (line.includes('Pegelnullpunktshöhe:')) {
            data.metadata.pegelnullpunktshoehe = line.split(';')[1]?.replace(/"/g, '').trim() || '';
        } else if (line.includes('Datum;Mittelwert;Maximum;Minimum;Prüfstatus')) {
            dataStartIndex = i + 1;
            break;
        }
    }
    
    // Parse measurement data
    if (dataStartIndex > -1) {
        for (let i = dataStartIndex; i < lines.length; i++) {
            const line = lines[i].trim();
            if (line && line.includes(';')) {
                const parts = line.split(';');
                if (parts.length >= 5 && parts[0].match(/\d{4}-\d{2}-\d{2}/)) {
                    data.measurements.push({
                        datum: parts[0],
                        mittelwert: parts[1]?.replace(',', '.') || '',
                        maximum: parts[2]?.replace(',', '.') || '',
                        minimum: parts[3]?.replace(',', '.') || '',
                        pruefstatus: parts[4] || ''
                    });
                }
            }
        }
    }
    
    return data;
}

/**
 * Extract year from a date string
 * @param {string} dateStr - Date string in format YYYY-MM-DD
 * @returns {string} - Year as string
 */
function extractYear(dateStr) {
    return dateStr.split('-')[0];
}

/**
 * Main processing function
 */
function processWaterLevelData() {
    console.log('Starting water level data reaggregation...');
    console.log(`Minimum year filter: ${MIN_YEAR} (data before this year will be excluded)`);
    
    // Read all files from input directory
    const files = fs.readdirSync(INPUT_DIR);
    const matchingFiles = files.filter(file => FILE_PATTERN.test(file));
    
    console.log(`Found ${matchingFiles.length} matching CSV files to process`);
    
    // Data structure: { year: { sensorId: { metadata, measurements } } }
    const yearlyData = {};
    
    // Process each file
    matchingFiles.forEach((filename, index) => {
        console.log(`Processing file ${index + 1}/${matchingFiles.length}: ${filename}`);
        
        const filePath = path.join(INPUT_DIR, filename);
        const fileData = parseCSVFile(filePath);
        
        // Extract sensor ID from filename
        const match = filename.match(FILE_PATTERN);
        const sensorId = match[1];
        
        // Group measurements by year
        const measurementsByYear = {};
        fileData.measurements.forEach(measurement => {
            const year = extractYear(measurement.datum);
            if (!measurementsByYear[year]) {
                measurementsByYear[year] = [];
            }
            measurementsByYear[year].push(measurement);
        });
        
        // Add to yearly data structure
        Object.keys(measurementsByYear).forEach(year => {
            if (!yearlyData[year]) {
                yearlyData[year] = {};
            }
            
            if (!yearlyData[year][sensorId]) {
                yearlyData[year][sensorId] = {
                    metadata: fileData.metadata,
                    measurements: []
                };
            }
            
            // Add measurements for this year
            yearlyData[year][sensorId].measurements.push(...measurementsByYear[year]);
        });
    });
    
    // Generate output files for each year (only for years >= MIN_YEAR)
    Object.keys(yearlyData)
        .filter(year => parseInt(year) >= MIN_YEAR)
        .forEach(year => {
        console.log(`Generating output file for year ${year}...`);
        
        const outputData = {
            year: year,
            generatedAt: new Date().toISOString(),
            totalSensors: Object.keys(yearlyData[year]).length,
            sensors: yearlyData[year]
        };
        
        // Calculate total measurements for this year
        let totalMeasurements = 0;
        Object.values(yearlyData[year]).forEach(sensor => {
            totalMeasurements += sensor.measurements.length;
        });
        outputData.totalMeasurements = totalMeasurements;
        
        // Sort measurements within each sensor by date
        Object.values(outputData.sensors).forEach(sensor => {
            sensor.measurements.sort((a, b) => a.datum.localeCompare(b.datum));
        });
        
        const outputFilename = `water_levels_${year}.json`;
        const outputPath = path.join(OUTPUT_DIR, outputFilename);
        
        // Create compact JSON without indentation to minimize file size
        fs.writeFileSync(outputPath, JSON.stringify(outputData), 'utf-8');
        console.log(`✅ Created ${outputFilename} with ${outputData.totalSensors} sensors and ${outputData.totalMeasurements} measurements`);
    });
    
    console.log('\n🎉 Data reaggregation completed successfully!');
    console.log(`Output files created in: ${OUTPUT_DIR}/`);
    const processedYears = Object.keys(yearlyData).filter(year => parseInt(year) >= MIN_YEAR).sort();
    console.log(`Years processed (${MIN_YEAR} onwards): ${processedYears.join(', ')}`);
    console.log(`Filtered out ${Object.keys(yearlyData).length - processedYears.length} years before ${MIN_YEAR}`);
}

// Run the processing
try {
    processWaterLevelData();
} catch (error) {
    console.error('❌ Error during processing:', error);
    process.exit(1);
}
