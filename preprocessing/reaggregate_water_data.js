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
 * Helper function to calculate quartiles from a sorted array of numbers.
 * @param {number[]} arr - A sorted array of numbers.
 * @param {number} q - The quantile to calculate (e.g., 0.25 for Q1, 0.5 for median).
 * @returns {number} The calculated quantile value.
 */
function quantile(arr, q) {
    const pos = (arr.length - 1) * q;
    const base = Math.floor(pos);
    const rest = pos - base;
    if (arr[base + 1] !== undefined) {
        return arr[base] + rest * (arr[base + 1] - arr[base]);
    } else {
        return arr[base];
    }
}
/**
 * Helper function to calculate quartiles from a sorted array of numbers.
 * // Had to create this as well, because mapping the object array to values would exceed the JS heap size limit 💀
 * @param {Object[]} arr - A sorted array of date/value objects.
 * @param {number} q - The quantile to calculate (e.g., 0.25 for Q1, 0.5 for median).
 * @returns {number} The calculated quantile value.
 */
function quantileObj(arr, q) {
    const pos = (arr.length - 1) * q;
    const base = Math.floor(pos);
    const rest = pos - base;
    if (arr[base + 1] !== undefined) {
        return arr[base].value + rest * (arr[base + 1].value - arr[base].value);
    } else {
        return arr[base].value;
    }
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
    
    // Data structure for yearly aggregation: { year: { sensorId: { metadata, measurements } } }
    const yearlyData = {};
    // Data structure for boxplot aggregation: { sensorId: { month: [values] } }
    const monthlyDataByStation = {};
    // Data structure for overall statistics: { sensorId: [all values] }
    const overallDataByStation = {};
    
    // Process each file
    matchingFiles.forEach((filename, index) => {
        console.log(`Processing file ${index + 1}/${matchingFiles.length}: ${filename}`);
        
        const filePath = path.join(INPUT_DIR, filename);
        const fileData = parseCSVFile(filePath);
        
        // Extract sensor ID from filename
        const match = filename.match(FILE_PATTERN);
        const sensorId = match[1];
        
        // Add metadata for boxplot stats if not present
        if (!monthlyDataByStation[sensorId]) {
            monthlyDataByStation[sensorId] = {
                metadata: fileData.metadata,
                monthlyValues: Array.from({ length: 12 }, () => []) // 12 months, 0-indexed
            };
        }
        
        // Add metadata for overall stats if not present
        if (!overallDataByStation[sensorId]) {
            overallDataByStation[sensorId] = {
                metadata: fileData.metadata,
                allValues: []
            };
        }
        
        // Group measurements by year
        const measurementsByYear = {};
        fileData.measurements.forEach(measurement => {
            const year = parseInt(extractYear(measurement.datum), 10);
            const month = new Date(measurement.datum).getUTCMonth(); // 0-11
            
            // Add to yearly data structure
            if (year >= MIN_YEAR) {
                if (!measurementsByYear[year]) {
                    measurementsByYear[year] = [];
                }
                measurementsByYear[year].push(measurement);
            }

            // Add to monthly data structure for boxplots (all years)
            const value = parseFloat(measurement.mittelwert);
            if (!isNaN(value)) {
                monthlyDataByStation[sensorId].monthlyValues[month].push(value);
                // Also add to overall data structure
                overallDataByStation[sensorId].allValues.push({
                    value: value,
                    date: measurement.datum
                });
            }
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

    // Calculate and save boxplot statistics
    console.log('\nCalculating boxplot statistics for all stations...');
    const boxplotStats = {
        generatedAt: new Date().toISOString(),
        stations: {}
    };

    Object.keys(monthlyDataByStation).forEach(sensorId => {
        const stationData = monthlyDataByStation[sensorId];
        const overallData = overallDataByStation[sensorId];
        
        boxplotStats.stations[sensorId] = {
            metadata: stationData.metadata,
            monthlyStats: [],
            overallStats: null
        };

        // Calculate monthly statistics
        stationData.monthlyValues.forEach((values, monthIndex) => {
            if (values.length > 0) {
                values.sort((a, b) => a - b); // Sort numerically
                
                const stats = {
                    month: monthIndex + 1, // 1-12
                    count: values.length,
                    min: values[0],
                    q1: quantile(values, 0.25),
                    median: quantile(values, 0.5),
                    q3: quantile(values, 0.75),
                    max: values[values.length - 1]
                };
                boxplotStats.stations[sensorId].monthlyStats.push(stats);
            }
        });

        // Calculate overall statistics for entire timeframe
        if (overallData.allValues.length > 0) {
            // Sort by value for quartile calculations (do not clone original array, or heap limit will be exceeded)
            const sortedValueObjects = overallData.allValues.sort((a, b) => a.value - b.value);
            const sum = sortedValueObjects.reduce((acc, obj) => acc + obj.value, 0);
            
            // Find min and max with their dates
            const minObj = sortedValueObjects[0];
            const maxObj = sortedValueObjects[sortedValueObjects.length - 1];
            
            boxplotStats.stations[sensorId].overallStats = {
                count: sortedValueObjects.length,
                min: minObj.value,
                minDate: minObj.date,
                max: maxObj.value,
                maxDate: maxObj.date,
                MW: sum / sortedValueObjects.length, // Mittelwert / Arithmetisches Mittel (mean)
                q1: quantileObj(sortedValueObjects, 0.25),
                median: quantileObj(sortedValueObjects, 0.5),
                q3: quantileObj(sortedValueObjects, 0.75)
            };
        }
    });

    const boxplotOutputPath = path.join(OUTPUT_DIR, 'water_level_boxplot_stats.json');
    fs.writeFileSync(boxplotOutputPath, JSON.stringify(boxplotStats), 'utf-8');
    console.log(`✅ Created water_level_boxplot_stats.json with statistics for ${Object.keys(boxplotStats.stations).length} stations.`);
    
    console.log('\n🎉 Data reaggregation completed successfully!');
    console.log(`Output files created in: ${OUTPUT_DIR}/`);
    const processedYears = Object.keys(yearlyData).filter(year => parseInt(year) >= MIN_YEAR).sort();
    console.log(`Years processed (${MIN_YEAR} onwards): ${processedYears.join(', ')}`);
    console.log(`Filtered out ${Object.keys(yearlyData).length - processedYears.length} years before ${MIN_YEAR}`);
}


processWaterLevelData();