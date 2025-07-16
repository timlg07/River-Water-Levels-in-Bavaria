const fs = require('fs');
const path = require('path');

/**
 * Daily average water level generator
 * Processes yearly aggregated data to create daily averages per measuring station across all years
 */

// Configuration
const INPUT_DIR = '../data/aggregated-water-data';
const OUTPUT_FILE = '../data/daily_averages_per_station.json';
const MIN_YEAR = 1954;

/**
 * Parse date string to get month-day format
 * @param {string} dateStr - Date string in format YYYY-MM-DD
 * @returns {string} - Month-day in format MM-DD
 */
function getMonthDay(dateStr) {
    const parts = dateStr.split('-');
    return `${parts[1]}-${parts[2]}`;
}

/**
 * Check if a year is a leap year
 * @param {number} year - Year to check
 * @returns {boolean} - True if leap year
 */
function isLeapYear(year) {
    return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
}

/**
 * Generate all possible days in a year (excluding Feb 29 for consistency)
 * @returns {Array} - Array of day strings in MM-DD format
 */
function generateAllDays() {
    const days = [];
    const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; // Excluding leap day
    
    for (let month = 1; month <= 12; month++) {
        const monthStr = month.toString().padStart(2, '0');
        for (let day = 1; day <= daysInMonth[month - 1]; day++) {
            const dayStr = day.toString().padStart(2, '0');
            days.push(`${monthStr}-${dayStr}`);
        }
    }
    
    return days;
}

/**
 * Main processing function
 */
function generateDailyAverages() {
    console.log('Starting daily averages generation...');
    console.log(`Processing data from ${MIN_YEAR} onwards`);
    
    // Get all yearly data files
    const files = fs.readdirSync(INPUT_DIR)
        .filter(file => file.match(/^water_levels_\d{4}\.json$/))
        .filter(file => {
            const year = parseInt(file.match(/(\d{4})/)[1]);
            return year >= MIN_YEAR;
        })
        .sort();
    
    console.log(`Found ${files.length} yearly data files to process`);
    
    // Data structure: { sensorId: { metadata, dailyData: { "MM-DD": [values] } } }
    const stationData = {};
    
    // Process each yearly file
    files.forEach((filename, index) => {
        console.log(`Processing ${index + 1}/${files.length}: ${filename}`);
        
        try {
            const filePath = path.join(INPUT_DIR, filename);
            const yearData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
            
            // Process each sensor in this year
            Object.keys(yearData.sensors || {}).forEach(sensorId => {
                const sensorInfo = yearData.sensors[sensorId];
                
                // Initialize station data if not exists
                if (!stationData[sensorId]) {
                    stationData[sensorId] = {
                        metadata: sensorInfo.metadata,
                        dailyData: {}
                    };
                }
                
                // Process measurements for this sensor
                sensorInfo.measurements.forEach(measurement => {
                    const monthDay = getMonthDay(measurement.datum);
                    
                    // Skip February 29th to keep data consistent across years
                    if (monthDay === '02-29') {
                        return;
                    }
                    
                    // Parse the water level value
                    const waterLevel = parseFloat(measurement.mittelwert);
                    
                    // Only include valid numeric values
                    if (!isNaN(waterLevel)) {
                        if (!stationData[sensorId].dailyData[monthDay]) {
                            stationData[sensorId].dailyData[monthDay] = [];
                        }
                        stationData[sensorId].dailyData[monthDay].push(waterLevel);
                    }
                });
            });
        } catch (error) {
            console.error(`Error processing ${filename}:`, error.message);
        }
    });
    
    console.log(`Processed data for ${Object.keys(stationData).length} measuring stations`);
    
    // Calculate daily averages for each station
    const allDays = generateAllDays();
    const outputData = {
        metadata: {
            generatedAt: new Date().toISOString(),
            description: "Daily average water levels per measuring station across all available years",
            yearsRange: `${MIN_YEAR}-2024`,
            totalStations: Object.keys(stationData).length,
            daysPerYear: allDays.length,
            note: "February 29th excluded for consistency across leap and non-leap years"
        },
        stations: {}
    };
    
    Object.keys(stationData).forEach(sensorId => {
        const station = stationData[sensorId];
        
        // Calculate averages for each day
        const dailyAverages = {};
        let totalDaysWithData = 0;
        let totalMeasurements = 0;
        
        allDays.forEach(day => {
            const values = station.dailyData[day] || [];
            if (values.length > 0) {
                const average = values.reduce((sum, val) => sum + val, 0) / values.length;
                dailyAverages[day] = {
                    average: Math.round(average * 100) / 100, // Round to 2 decimal places
                    measurementCount: values.length,
                    yearsWithData: values.length // Assuming max 1 measurement per year per day
                };
                totalDaysWithData++;
                totalMeasurements += values.length;
            } else {
                dailyAverages[day] = {
                    average: null,
                    measurementCount: 0,
                    yearsWithData: 0
                };
            }
        });
        
        outputData.stations[sensorId] = {
            metadata: {
                messstellenName: station.metadata.messstellenName || 'Unknown',
                messstellenNr: station.metadata.messstellenNr || sensorId,
                gewaesser: station.metadata.gewaesser || 'Unknown',
                ostwert: station.metadata.ostwert || '',
                nordwert: station.metadata.nordwert || '',
                koordinatenSystem: station.metadata.koordinatenSystem || '',
                pegelnullpunktshoehe: station.metadata.pegelnullpunktshoehe || ''
            },
            statistics: {
                totalDaysWithData: totalDaysWithData,
                totalMeasurements: totalMeasurements,
                dataCompleteness: Math.round((totalDaysWithData / allDays.length) * 10000) / 100 // Percentage with 2 decimals
            },
            dailyAverages: dailyAverages
        };
    });
    
    // Write output file
    console.log('Writing output file...');
    fs.writeFileSync(OUTPUT_FILE, JSON.stringify(outputData), 'utf-8');
    
    console.log('\n🎉 Daily averages generation completed successfully!');
    console.log(`Output file created: ${OUTPUT_FILE}`);
    console.log(`Total measuring stations: ${outputData.metadata.totalStations}`);
    console.log(`Days per year: ${outputData.metadata.daysPerYear}`);
    
    // Print some statistics
    const stations = Object.values(outputData.stations);
    const avgCompleteness = stations.reduce((sum, station) => sum + station.statistics.dataCompleteness, 0) / stations.length;
    console.log(`Average data completeness: ${Math.round(avgCompleteness * 100) / 100}%`);
    
    const stationsWithGoodData = stations.filter(station => station.statistics.dataCompleteness > 50).length;
    console.log(`Stations with >50% data completeness: ${stationsWithGoodData}/${stations.length}`);
}

// Run the processing
try {
    generateDailyAverages();
} catch (error) {
    console.error('❌ Error during processing:', error);
    process.exit(1);
}
