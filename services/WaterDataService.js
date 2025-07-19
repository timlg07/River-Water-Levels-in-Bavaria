/**
 * Water Data Service
 * Handles all data loading, processing, and caching for water level data
 */
class WaterDataService {
    constructor() {
        this.warningLevelsData = {};
        this.dailyAveragesData = {};
        this.rawWaterData = {};
        this.waterLevels = {};
        this.availableSensors = [];
    }

    /**
     * Load warning levels data from JSON file
     */
    async loadWarningLevels() {
        console.log('Loading warning levels data...');
        try {
            const response = await fetch('./data/warning_levels_per_station.json');
            if (response.ok) {
                this.warningLevelsData = await response.json();
                console.log('Warning levels loaded successfully:', Object.keys(this.warningLevelsData.sensors || {}).length, 'sensors');
            } else {
                console.error('Failed to load warning levels:', response.status);
                this.warningLevelsData = { sensors: {} };
            }
        } catch (error) {
            console.error('Error loading warning levels:', error);
            this.warningLevelsData = { sensors: {} };
        }
    }

    /**
     * Load daily averages data from JSON file
     */
    async loadDailyAverages() {
        console.log('Loading daily averages data...');
        try {
            const response = await fetch('./data/daily_averages_per_station.json');
            if (response.ok) {
                this.dailyAveragesData = await response.json();
                console.log('Daily averages loaded successfully:', Object.keys(this.dailyAveragesData.stations || {}).length, 'stations');
            } else {
                console.error('Failed to load daily averages:', response.status);
                this.dailyAveragesData = { stations: {} };
            }
        } catch (error) {
            console.error('Error loading daily averages:', error);
            this.dailyAveragesData = { stations: {} };
        }
    }

    /**
     * Load water data for a specific year
     */
    async loadWaterDataForYear(year) {
        console.log(`Loading water data for year: ${year}`);
        
        try {
            const filePath = `./data/aggregated-water-data/water_levels_${year}.json`;
            const response = await fetch(filePath);
            
            if (response.ok) {
                this.rawWaterData[year] = await response.json();
                console.log(`Water data for ${year} loaded successfully`);
                
                this.extractSensorInformation(year);
                return true;
            } else {
                console.error(`Failed to load water data for ${year}:`, response.status);
                return false;
            }
        } catch (error) {
            console.error(`Error loading water data for ${year}:`, error);
            return false;
        }
    }

    /**
     * Extract sensor information from loaded data
     */
    extractSensorInformation(year) {
        const yearData = this.rawWaterData[year];
        this.availableSensors = [];
        
        if (!yearData || typeof yearData !== 'object') {
            console.log(`No valid data structure for year ${year}`);
            return;
        }
        
        // Check if data has the new structure with "sensors" property
        const sensorsData = yearData.sensors || yearData;
        
        // Extract sensor information from each station
        Object.keys(sensorsData).forEach(stationId => {
            const stationData = sensorsData[stationId];
            if (stationData && stationData.metadata) {
                const stationName = stationData.metadata.messstellenName || stationId;
                const waterBody = stationData.metadata.gewaesser || 'Unknown';
                this.availableSensors.push({
                    id: stationId,
                    name: stationName,
                    displayName: `${stationName} (${waterBody})`,
                    waterBody: waterBody,
                    location: stationData.metadata.location,
                    coordinates: {
                        ostwert: stationData.metadata.ostwert,
                        nordwert: stationData.metadata.nordwert
                    }
                });
            }
        });
        
        // Sort sensors by name for better UX
        this.availableSensors.sort((a, b) => a.name.localeCompare(b.name));
        
        console.log(`Extracted ${this.availableSensors.length} sensors:`, this.availableSensors);
    }

    /**
     * Process water data for a specific sensor
     */
    processWaterDataForSensor(sensorId, year) {
        if (!sensorId) return {};
        
        const yearData = this.rawWaterData[year];
        const processedData = {};
        
        // Find sensor info for logging
        const sensorInfo = this.availableSensors.find(s => s.id === sensorId);
        const sensorName = sensorInfo ? sensorInfo.displayName : sensorId;
        
        console.log(`Processing data for sensor: ${sensorName} (ID: ${sensorId})`);
        
        if (!yearData || typeof yearData !== 'object') {
            console.log(`No data available for year ${year}`);
            return this.generateSampleData(year);
        }
        
        // Check if data has the new structure with "sensors" property
        const sensorsData = yearData.sensors || yearData;
        const stationData = sensorsData[sensorId];
        
        if (!stationData) {
            console.log(`No data found for sensor ${sensorId} in year ${year}`);
            return this.generateSampleData(year);
        }
        
        console.log(`Station data structure for ${sensorName}:`, {
            hasMetadata: !!stationData.metadata,
            hasMeasurements: !!stationData.measurements,
            measurementCount: stationData.measurements ? stationData.measurements.length : 0,
            measurementType: stationData.measurements ? typeof stationData.measurements : 'undefined'
        });
        
        if (stationData && stationData.measurements && Array.isArray(stationData.measurements)) {
            stationData.measurements.forEach(measurement => {
                const dateKey = measurement.datum;  // German: "datum" = date
                const waterLevel = measurement.mittelwert;  // German: "mittelwert" = average value
                
                if (dateKey && waterLevel !== null && waterLevel !== undefined && !isNaN(waterLevel)) {
                    processedData[dateKey] = {
                        value: parseFloat(waterLevel),
                        level: null // Will be set after calculating yearly average
                    };
                }
            });
            
            console.log(`Processed ${Object.keys(processedData).length} measurements for ${sensorName}`);
            
            // Calculate yearly average and update levels
            const yearlyAverage = this.calculateYearlyAverage(processedData);
            console.log(`Yearly average for ${sensorName}:`, yearlyAverage);
            
            // Update levels with yearly average consideration
            Object.keys(processedData).forEach(dateKey => {
                const data = processedData[dateKey];
                data.level = this.getWarningLevel(data.value, sensorId, yearlyAverage);
                data.yearlyAverage = yearlyAverage; // Store for reference
            });
            
        } else {
            console.log(`No valid measurements array found for ${sensorName}`);
            return this.generateSampleData(year);
        }
        
        // If no data was processed, generate sample data
        if (Object.keys(processedData).length === 0) {
            console.log(`No valid data processed for ${sensorName}, generating sample data`);
            return this.generateSampleData(year);
        }
        
        console.log(`Final result for ${sensorName}:`, Object.keys(processedData).length, 'data points processed');
        return processedData;
    }

    /**
     * Generate sample data for testing/fallback
     */
    generateSampleData(year) {
        const sampleData = {};
        const baseYearlyAverage = 180; // Base average for sample data
        
        // Generate data for the entire year
        for (let month = 0; month < 12; month++) {
            const daysInMonth = new Date(year, month + 1, 0).getDate();
            for (let day = 1; day <= daysInMonth; day++) {
                const date = new Date(year, month, day);
                const dateKey = this.formatDate(date);
                
                // Generate realistic water level data
                const baseLevel = 180 + Math.sin((month / 12) * 2 * Math.PI) * 60; // Seasonal variation
                const dailyVariation = Math.sin((day / 30) * 2 * Math.PI) * 20; // Daily variation
                const randomNoise = (Math.random() - 0.5) * 30; // Random fluctuation
                const value = Math.max(100, baseLevel + dailyVariation + randomNoise); // Ensure minimum level
                
                sampleData[dateKey] = {
                    value: value,
                    level: this.getWarningLevel(value, null, baseYearlyAverage), // Use yearly average for sample data
                    yearlyAverage: baseYearlyAverage
                };
            }
        }
        
        return sampleData;
    }

    /**
     * Calculate yearly average for a sensor's water level data
     */
    calculateYearlyAverage(processedData) {
        const values = Object.values(processedData)
            .filter(data => data && data.value && !isNaN(data.value))
            .map(data => data.value);
        
        if (values.length === 0) return null;
        
        const sum = values.reduce((acc, val) => acc + val, 0);
        return sum / values.length;
    }

    /**
     * Determine warning level and normal intensity based on water level value and sensor thresholds
     */
    getWarningLevel(waterLevelValue, sensorId, yearlyAverage = null) {
        // Return 'no-data' for invalid values
        if (!waterLevelValue || isNaN(waterLevelValue)) {
            return 'no-data';
        }
        
        // Get warning levels for this sensor
        const sensorWarningLevels = this.warningLevelsData?.sensors?.[sensorId]?.warningLevels;
        console.log(`Sensor ${sensorId} warning levels:`, sensorWarningLevels, sensorWarningLevels&&Object.keys(sensorWarningLevels));
        
        if (!sensorWarningLevels || Object.keys(sensorWarningLevels).length === 0) {
            // If no warning levels defined, determine normal intensity if yearly average is available
            if (yearlyAverage !== null) {
                return this.getNormalIntensity(waterLevelValue, yearlyAverage);
            }
            return 'no-warning-levels'; // Default if no warning levels defined
        }
        
        // Check against warning levels in descending order (highest first)
        const levels = [
            { key: 'meldestufe4', className: 'warning4' },
            { key: 'meldestufe3', className: 'warning3' },
            { key: 'meldestufe2', className: 'warning2' },
            { key: 'meldestufe1', className: 'warning1' }
        ];
        
        for (const level of levels) {
            if (sensorWarningLevels[level.key] && waterLevelValue >= sensorWarningLevels[level.key]) {
                return level.className;
            }
        }
        
        // If below all warning levels, determine normal intensity based on yearly average
        if (yearlyAverage !== null) {
            return this.getNormalIntensity(waterLevelValue, yearlyAverage);
        }
        return 'normal';
    }

    /**
     * Get normal intensity class based on deviation from yearly average
     */
    getNormalIntensity(waterLevelValue, yearlyAverage) {
        if (!yearlyAverage || !waterLevelValue) return 'normal';
        
        const deviation = waterLevelValue - yearlyAverage;
        const percentageDeviation = (deviation / yearlyAverage) * 100;
        
        // Return normal with deviation data for continuous coloring
        return {
            className: 'normal',
            deviation: percentageDeviation,
            isNormal: true
        };
    }

    /**
     * Calculate continuous blue color based on deviation from yearly average
     */
    calculateNormalColor(deviation) {
        // Clamp deviation to reasonable range (-50% to +50%)
        const clampedDeviation = Math.max(-50, Math.min(50, deviation));
        
        // Use a more neutral blue base color
        const baseR = 30;   
        const baseG = 120;  
        const baseB = 200;  
        const baseAlpha = 0.85;
        
        // Calculate more subtle color variations
        let r, g, b, alpha;
        
        if (clampedDeviation >= 0) {
            // Above average: slightly darker blue (reduce variation)
            const factor = 1 - (clampedDeviation / 50) * 0.2; // Reduced from 0.4 to 0.2
            r = Math.max(20, Math.round(baseR * factor));
            g = Math.max(80, Math.round(baseG * factor)); 
            b = Math.max(160, Math.round(baseB * factor));
            alpha = Math.min(0.95, baseAlpha + (clampedDeviation / 50) * 0.1);
        } else {
            // Below average: slightly lighter blue (more subtle)
            const lightnessFactor = 1 + Math.abs(clampedDeviation / 50) * 0.6; // Reduced from 1.2 to 0.6
            r = Math.min(120, Math.round(baseR * lightnessFactor));
            g = Math.min(160, Math.round(baseG * lightnessFactor));
            b = Math.min(240, Math.round(baseB * lightnessFactor));
            
            // Less aggressive alpha reduction
            alpha = Math.max(0.5, baseAlpha - Math.abs(clampedDeviation / 50) * 0.35); // Reduced from 0.6 to 0.35
        }
        
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    /**
     * Format date to YYYY-MM-DD string without timezone conversion
     */
    formatDate(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    /**
     * Find closest data point to a target date
     */
    findClosestDataPoint(data, targetDate) {
        if (!data || data.length === 0) return null;
        
        let closest = null;
        let closestDistance = Infinity;
        
        data.forEach(point => {
            const distance = Math.abs(point.date - targetDate);
            if (distance < closestDistance) {
                closestDistance = distance;
                closest = point;
            }
        });
        
        return closest;
    }

    // Getters for accessing data
    getWarningLevelsData() {
        return this.warningLevelsData;
    }

    getDailyAveragesData() {
        return this.dailyAveragesData;
    }

    getAvailableSensors() {
        return this.availableSensors;
    }

    getRawWaterData() {
        return this.rawWaterData;
    }
}
