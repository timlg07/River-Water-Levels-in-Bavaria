// Date Selector with GitHub-style Calendar
class DateSelector {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.tooltip = null;
        this.selectedDate = new Date('2020-01-01'); // Use a year with available data
        this.animationInterval = null;
        this.isAnimating = false;
        this.measuringPoints = [
            "Danube - Passau",
            "Danube - Regensburg", 
            "Danube - Kelheim",
            "Isar - Munich",
            "Main - Würzburg",
            "Inn - Rosenheim",
            "Lech - Augsburg",
            "Naab - Schwandorf"
        ];
        
        this.availableSensors = [];
        this.selectedSensor = null;
        this.waterLevels = {};
        this.rawWaterData = {};
        this.dailyAveragesData = {};
        this.warningLevelsData = {};
        this.init();
    }
    
    init() {
        this.createHTML();
        this.createGraphContainer();
        this.loadWarningLevels();
        this.loadDailyAverages();
        this.loadWaterDataForYear(this.selectedDate.getFullYear());
        this.createTooltip();
        this.bindEvents();
    }
    
    createHTML() {
        this.container.innerHTML = `
            <div class="date-selector-container">
                <div class="controls-row">
                    <div class="control-group">
                        <label for="date-input">Date:</label>
                        <input type="date" id="date-input" value="${this.formatDate(this.selectedDate)}" />
                    </div>
                    <div class="control-group">
                        <button type="button" id="animate-btn" class="animate-button">
                            <span class="animate-text">▶ Animate</span>
                        </button>
                    </div>
                    <div class="control-group">
                        <label for="measuring-points">Measuring Points:</label>
                        <div class="sensor-selection">
                            <input type="text" id="sensor-search" placeholder="Search sensors..." />
                            <select id="measuring-points" size="5">
                                <option value="">Loading sensors...</option>
                            </select>
                        </div>
                    </div>
                </div>
                
                <div class="calendar-container">
                    <div class="calendar-title" id="calendar-title">Water Level History (${this.selectedDate.getFullYear()})</div>
                    <div class="data-indicator" id="data-indicator">Loading sensors...</div>
                    <div class="calendar-wrapper">
                        <div class="weekday-labels">
                            <div>Mon</div>
                            <div></div>
                            <div>Wed</div>
                            <div></div>
                            <div>Fri</div>
                            <div></div>
                            <div>Sun</div>
                        </div>
                        <div>
                            <div class="month-labels" id="month-labels"></div>
                            <div class="calendar-grid" id="calendar-grid"></div>
                        </div>
                    </div>
                    
                    <div class="legend" id="calendar-legend">
                        <span>Water Levels:</span>
                        <div class="legend-item">
                            <div class="legend-color level-normal"></div>
                            <span>Normal</span>
                        </div>
                        <div class="legend-item">
                            <div class="legend-color level-no-data"></div>
                            <span>No Data</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }
    
    createGraphContainer() {
        const graphContainer = document.getElementById('water-level-graph');
        if (graphContainer) {
            graphContainer.innerHTML = `
                <div class="water-level-graph-container">
                    <div class="graph-header">
                        <h2 class="graph-title" id="graph-title">Water Level Trends</h2>
                        <p class="graph-subtitle" id="graph-subtitle">Select a measuring station to view annual water level data</p>
                    </div>
                    <div class="graph-content" id="graph-content">
                        <div class="graph-loading" id="graph-loading">Loading water level data...</div>
                        <div class="water-level-graph" id="water-level-graph-svg" style="display: none;"></div>
                        <div class="graph-stats" id="graph-stats" style="display: none;">
                            <div class="stat-item">
                                <span class="stat-value" id="stat-min">--</span>
                                <span class="stat-label">Minimum (cm)</span>
                            </div>
                            <div class="stat-item">
                                <span class="stat-value" id="stat-avg">--</span>
                                <span class="stat-label">Average (cm)</span>
                            </div>
                            <div class="stat-item">
                                <span class="stat-value" id="stat-max">--</span>
                                <span class="stat-label">Maximum (cm)</span>
                            </div>
                            <div class="stat-item">
                                <span class="stat-value" id="stat-measurements">--</span>
                                <span class="stat-label">Measurements</span>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }    }
    
    async loadWarningLevels() {
        console.log('Loading warning levels data...');
        try {
            const response = await fetch('./data/warning_levels_per_station.json');
            if (response.ok) {
                this.warningLevelsData = await response.json();
                console.log('Warning levels loaded successfully:', Object.keys(this.warningLevelsData.sensors || {}).length, 'sensors');
            } else {
                console.error('Failed to load warning levels data:', response.status);
                this.warningLevelsData = {};
            }
        } catch (error) {
            console.error('Error loading warning levels:', error);
            this.warningLevelsData = {};
        }
    }
    
    getWarningLevel(waterLevelValue, sensorId) {
        // Return 'no-data' for invalid values
        if (!waterLevelValue || isNaN(waterLevelValue)) {
            return 'no-data';
        }
        
        // Get warning levels for this sensor
        const sensorWarningLevels = this.warningLevelsData?.sensors?.[sensorId]?.warningLevels;
        
        if (!sensorWarningLevels) {
            // If no warning levels available, use default logic or return normal
            console.log(`No warning levels found for sensor ${sensorId}, defaulting to normal`);
            return 'normal';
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
        
        // If below all warning levels, it's normal
        return 'normal';
    }
    
    updateLegend() {
        const legend = document.getElementById('calendar-legend');
        if (!legend) return;
        
        // Clear existing legend items except the title
        const legendTitle = legend.querySelector('span');
        legend.innerHTML = '';
        legend.appendChild(legendTitle);
        
        // Always add Normal level
        const normalItem = document.createElement('div');
        normalItem.className = 'legend-item';
        normalItem.innerHTML = `
            <div class="legend-color level-normal"></div>
            <span>Normal</span>
        `;
        legend.appendChild(normalItem);
        
        // Add warning levels based on selected sensor
        if (this.selectedSensor && this.warningLevelsData?.sensors?.[this.selectedSensor]?.warningLevels) {
            const warningLevels = this.warningLevelsData.sensors[this.selectedSensor].warningLevels;
            
            // Create array of available warning levels, sorted by level number
            const availableLevels = [];
            for (let i = 1; i <= 4; i++) {
                if (warningLevels[`meldestufe${i}`] !== undefined) {
                    availableLevels.push({
                        level: i,
                        className: `warning${i}`,
                        label: `Meldestufe ${i}`,
                        threshold: warningLevels[`meldestufe${i}`]
                    });
                }
            }
            
            // Add legend items for each available warning level
            availableLevels.forEach(levelInfo => {
                const item = document.createElement('div');
                item.className = 'legend-item';
                item.innerHTML = `
                    <div class="legend-color level-${levelInfo.className}"></div>
                    <span>${levelInfo.label} (≥${levelInfo.threshold}cm)</span>
                `;
                legend.appendChild(item);
            });
        }
        
        // Always add No Data level
        const noDataItem = document.createElement('div');
        noDataItem.className = 'legend-item';
        noDataItem.innerHTML = `
            <div class="legend-color level-no-data"></div>
            <span>No Data</span>
        `;
        legend.appendChild(noDataItem);
    }
    
    async loadDailyAverages() {
        console.log('Loading daily averages data...');
        try {
            const response = await fetch('./data/daily_averages_per_station.json');
            if (response.ok) {
                this.dailyAveragesData = await response.json();
                const stationCount = this.dailyAveragesData.stations ? Object.keys(this.dailyAveragesData.stations).length : 0;
                console.log('Daily averages loaded successfully:', stationCount, 'stations');
                console.log('Sample stations:', this.dailyAveragesData.stations ? Object.keys(this.dailyAveragesData.stations).slice(0, 3) : 'none');
            } else {
                console.warn('Could not load daily averages data');
                this.dailyAveragesData = {};
            }
        } catch (error) {
            console.error('Error loading daily averages:', error);
            this.dailyAveragesData = {};
        }
    }
    
    async loadWaterDataForYear(year) {
        console.log(`Loading water data for year: ${year}`);
        const dataIndicator = document.getElementById('data-indicator');
        this.availableSensors = [];
        this.rawWaterData = {};
        this.waterLevels = {};
        
        if (dataIndicator) {
            dataIndicator.textContent = 'Loading sensors...';
            dataIndicator.className = 'data-indicator loading';
        }
        
        try {
            const fileName = `water_levels_${year}.json`;
            const filePath = `./data/aggregated-water-data/${fileName}`;
            console.log(`Attempting to fetch: ${filePath}`);
            
            const response = await fetch(filePath);
            console.log(`Fetch response status: ${response.status}`);
            
            if (response.ok) {
                const data = await response.json();
                console.log(`Successfully loaded data for ${year}`, data);
                this.rawWaterData[year] = data;
                this.extractSensorInformation(year);
                this.populateSensorDropdown();
                
                if (dataIndicator) {
                    const sensorCount = this.availableSensors.length;
                    const totalSensors = data.totalSensors || sensorCount;
                    if (totalSensors > sensorCount) {
                        dataIndicator.textContent = `Found ${sensorCount} sensors with data out of ${totalSensors} total sensors for year ${year}`;
                    } else {
                        dataIndicator.textContent = `Found ${sensorCount} sensor${sensorCount !== 1 ? 's' : ''} for year ${year}`;
                    }
                    dataIndicator.className = 'data-indicator success';
                }
            } else {
                console.warn(`Failed to load water data for year ${year}, status: ${response.status}`);
                this.generateSampleData(year);
                
                if (dataIndicator) {
                    dataIndicator.textContent = `No data file found for year ${year} - using sample data`;
                    dataIndicator.className = 'data-indicator warning';
                }
            }
        } catch (error) {
            console.error(`Error loading water data for year ${year}:`, error);
            this.generateSampleData(year);
            
            if (dataIndicator) {
                dataIndicator.textContent = `Error loading data for year ${year} - using sample data`;
                dataIndicator.className = 'data-indicator error';
            }
        }
        
        this.createCalendar();
        
        // Update the graph for the new year's data
        if (this.selectedSensor) {
            this.createWaterLevelGraph();
        }
    }
    
    extractSensorInformation(year) {
        const yearData = this.rawWaterData[year];
        this.availableSensors = [];
        
        if (!yearData || typeof yearData !== 'object') {
            console.log('No year data found');
            return;
        }
        
        // Check if data has the new structure with "sensors" property
        const sensorsData = yearData.sensors || yearData;
        
        // Extract sensor information from each station
        Object.keys(sensorsData).forEach(stationId => {
            const stationData = sensorsData[stationId];
            
            if (stationData && stationData.metadata) {
                // New structure: metadata is nested
                const metadata = stationData.metadata;
                if (metadata.messstellenName) {
                    const sensorInfo = {
                        id: stationId,
                        name: metadata.messstellenName,
                        river: metadata.gewaesser || 'Unknown River',
                        displayName: `${metadata.messstellenName} (${metadata.gewaesser || 'Unknown'})`,
                        coordinates: {
                            ostwert: metadata.ostwert,
                            nordwert: metadata.nordwert,
                            koordinatenSystem: metadata.koordinatenSystem
                        }
                    };
                    this.availableSensors.push(sensorInfo);
                }
            } else if (stationData && stationData.messstellenName) {
                // Old structure: metadata is at the top level
                const sensorInfo = {
                    id: stationId,
                    name: stationData.messstellenName,
                    river: stationData.gewaesser || 'Unknown River',
                    displayName: `${stationData.messstellenName} (${stationData.gewaesser || 'Unknown'})`,
                    coordinates: {
                        ostwert: stationData.ostwert,
                        nordwert: stationData.nordwert,
                        koordinatenSystem: stationData.koordinatenSystem
                    }
                };
                this.availableSensors.push(sensorInfo);
            }
        });
        
        // Sort sensors by name for better UX
        this.availableSensors.sort((a, b) => a.name.localeCompare(b.name));
        
        // Select the first sensor by default if none selected
        if (this.availableSensors.length > 0 && !this.selectedSensor) {
            this.selectedSensor = this.availableSensors[0].id;
        }
        
        console.log(`Extracted ${this.availableSensors.length} sensors:`, this.availableSensors);
    }
    
    populateSensorDropdown() {
        const select = document.getElementById('measuring-points');
        const searchInput = document.getElementById('sensor-search');
        
        if (!select) return;
        
        // Clear existing options
        select.innerHTML = '';
        
        if (this.availableSensors.length === 0) {
            select.innerHTML = '<option value="">No sensors available</option>';
            return;
        }
        
        // Add all sensors to dropdown
        this.availableSensors.forEach(sensor => {
            const option = document.createElement('option');
            option.value = sensor.id;
            option.textContent = sensor.displayName;
            option.title = sensor.displayName; // Tooltip for long names
            
            if (sensor.id === this.selectedSensor) {
                option.selected = true;
            }
            
            select.appendChild(option);
        });
        
        // Process data for the selected sensor
        this.processWaterDataForSensor(this.selectedSensor);
        
        // Update legend based on selected sensor's warning levels
        this.updateLegend();
        
        // Refresh map stations when sensors are loaded
        if (window.refreshWaterLevelStations) {
            window.refreshWaterLevelStations();
        }
    }
    
    filterSensors(searchTerm) {
        const select = document.getElementById('measuring-points');
        if (!select) return;
        
        const filteredSensors = this.availableSensors.filter(sensor => 
            sensor.displayName.toLowerCase().includes(searchTerm.toLowerCase())
        );
        
        select.innerHTML = '';
        
        if (filteredSensors.length === 0) {
            select.innerHTML = '<option value="">No matching sensors</option>';
            return;
        }
        
        filteredSensors.forEach(sensor => {
            const option = document.createElement('option');
            option.value = sensor.id;
            option.textContent = sensor.displayName;
            option.title = sensor.displayName;
            
            if (sensor.id === this.selectedSensor) {
                option.selected = true;
            }
            
            select.appendChild(option);
        });
    }
    
    processWaterDataForSensor(sensorId) {
        if (!sensorId) return;
        
        const year = this.selectedDate.getFullYear();
        const yearData = this.rawWaterData[year];
        this.waterLevels = {};
        
        // Find sensor info for logging
        const sensorInfo = this.availableSensors.find(s => s.id === sensorId);
        const sensorName = sensorInfo ? sensorInfo.displayName : sensorId;
        
        console.log(`Processing data for sensor: ${sensorName} (ID: ${sensorId})`);
        
        if (!yearData || typeof yearData !== 'object') {
            console.log(`No year data available for ${year}, generating sample data`);
            this.generateSampleData(year);
            return;
        }
        
        // Check if data has the new structure with "sensors" property
        const sensorsData = yearData.sensors || yearData;
        const stationData = sensorsData[sensorId];
        
        if (!stationData) {
            console.log(`No station data found for sensor ${sensorName}`);
            this.generateSampleData(year);
            return;
        }
        
        console.log(`Station data structure for ${sensorName}:`, {
            hasMetadata: !!stationData.metadata,
            hasMeasurements: !!stationData.measurements,
            measurementCount: stationData.measurements ? stationData.measurements.length : 0,
            measurementType: stationData.measurements ? typeof stationData.measurements : 'undefined'
        });
        
        if (stationData && stationData.measurements && Array.isArray(stationData.measurements)) {
            let validMeasurements = 0;
            let invalidMeasurements = 0;
            let sampleMeasurement = null;
            let waterLevelStats = {
                min: Infinity,
                max: -Infinity,
                values: []
            };
            
            stationData.measurements.forEach((measurement, index) => {
                if (measurement.datum && measurement.mittelwert) {
                    if (index === 0) sampleMeasurement = measurement; // Save first measurement as sample
                    
                    const dateKey = measurement.datum;
                    const waterLevel = parseFloat(measurement.mittelwert);
                    
                    // Track water level statistics
                    waterLevelStats.values.push(waterLevel);
                    waterLevelStats.min = Math.min(waterLevelStats.min, waterLevel);
                    waterLevelStats.max = Math.max(waterLevelStats.max, waterLevel);
                    
                    // Determine warning level based on sensor-specific thresholds
                    let level = this.getWarningLevel(waterLevel, sensorId);
                    let value = Math.round(waterLevel);
                    
                    this.waterLevels[dateKey] = { level, value };
                    validMeasurements++;
                } else {
                    invalidMeasurements++;
                }
            });
            
            // Calculate additional statistics
            const avgWaterLevel = waterLevelStats.values.length > 0 ? 
                waterLevelStats.values.reduce((a, b) => a + b, 0) / waterLevelStats.values.length : 0;
            
            console.log(`Measurement processing for ${sensorName}:`, {
                totalMeasurements: stationData.measurements.length,
                validMeasurements,
                invalidMeasurements,
                processedDataPoints: Object.keys(this.waterLevels).length,
                waterLevelStats: {
                    min: waterLevelStats.min,
                    max: waterLevelStats.max,
                    average: Math.round(avgWaterLevel * 100) / 100,
                    range: waterLevelStats.max - waterLevelStats.min
                },
                sampleMeasurement
            });
        } else {
            console.log(`Invalid measurements data for ${sensorName}:`, {
                hasMeasurements: !!stationData.measurements,
                isArray: Array.isArray(stationData.measurements),
                measurementType: typeof stationData.measurements
            });
        }
        
        // If no data was processed, generate sample data
        if (Object.keys(this.waterLevels).length === 0) {
            console.log(`No valid measurements found for sensor ${sensorName}, generating sample data`);
            this.generateSampleData(year);
        }
        
        console.log(`Final result for ${sensorName}:`, Object.keys(this.waterLevels).length, 'data points processed');
        
        // Update the graph after processing sensor data
        this.createWaterLevelGraph();
    }
    
    processWaterData(year) {
        // This method is now replaced by processWaterDataForSensor
        // Keep it for backward compatibility but redirect to sensor-specific processing
        if (this.selectedSensor) {
            this.processWaterDataForSensor(this.selectedSensor);
        } else {
            this.generateSampleData(year);
        }
    }
    
    generateSampleData(year = null) {
        const targetYear = year || this.selectedDate.getFullYear();
        
        // Generate data for the entire year
        for (let month = 0; month < 12; month++) {
            const daysInMonth = new Date(targetYear, month + 1, 0).getDate();
            for (let day = 1; day <= daysInMonth; day++) {
                const date = new Date(targetYear, month, day);
                const dateKey = this.formatDate(date);
                
                // Skip if we already have real data for this date
                if (this.waterLevels[dateKey]) continue;
                
                // Generate random water level data
                const rand = Math.random();
                let level, value;
                
                if (rand < 0.05) { // 5% high level
                    value = Math.round(350 + Math.random() * 100); // 350-450 cm
                } else if (rand < 0.15) { // 10% medium-high level
                    value = Math.round(280 + Math.random() * 70); // 280-350 cm
                } else if (rand < 0.30) { // 15% medium level
                    value = Math.round(220 + Math.random() * 60); // 220-280 cm
                } else if (rand < 0.95) { // 65% normal level
                    value = Math.round(100 + Math.random() * 120); // 100-220 cm
                } else { // 5% no data
                    level = 'no-data';
                    value = null;
                }
                
                // Determine warning level based on value and sensor thresholds
                if (level !== 'no-data') {
                    level = this.getWarningLevel(value, this.selectedSensor);
                }
                
                this.waterLevels[dateKey] = { level, value };
            }
        }
        
        // Update the graph after generating sample data
        this.createWaterLevelGraph();
    }
    
    createCalendar() {
        const grid = document.getElementById('calendar-grid');
        const monthLabels = document.getElementById('month-labels');
        const calendarTitle = document.getElementById('calendar-title');
        const year = this.selectedDate.getFullYear();
        
        // Update title
        calendarTitle.textContent = `Water Level History (${year})`;
        
        // Clear existing content
        grid.innerHTML = '';
        monthLabels.innerHTML = '';
        
        // Create month labels for the year
        let lastMonth = '';
        for (let i = 0; i < 53; i++) {
            // Calculate which week of the year this is
            const firstDayOfYear = new Date(year, 0, 1);
            const firstMonday = new Date(firstDayOfYear);
            const dayOfWeek = firstDayOfYear.getDay();
            const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
            firstMonday.setDate(firstDayOfYear.getDate() - daysToMonday);
            
            const weekDate = new Date(firstMonday);
            weekDate.setDate(firstMonday.getDate() + i * 7);
            
            if (weekDate.getFullYear() === year) {
                const month = weekDate.toLocaleDateString('en', { month: 'short' });
                
                if (month !== lastMonth && i > 0) {
                    const label = document.createElement('div');
                    label.className = 'month-label';
                    label.textContent = month;
                    label.style.gridColumn = `${i + 1}`;
                    label.style.gridRow = '1';
                    monthLabels.appendChild(label);
                    lastMonth = month;
                } else if (i === 0) {
                    const label = document.createElement('div');
                    label.className = 'month-label';
                    label.textContent = month;
                    label.style.gridColumn = `${i + 1}`;
                    label.style.gridRow = '1';
                    monthLabels.appendChild(label);
                    lastMonth = month;
                }
            }
        }
        
        // Create calendar grid (53 weeks x 7 days)
        const firstDayOfYear = new Date(year, 0, 1);
        const firstMonday = new Date(firstDayOfYear);
        const dayOfWeek = firstDayOfYear.getDay();
        const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
        firstMonday.setDate(firstDayOfYear.getDate() - daysToMonday);
        
        for (let week = 0; week < 53; week++) {
            for (let day = 0; day < 7; day++) {
                const date = new Date(firstMonday);
                date.setDate(firstMonday.getDate() + week * 7 + day);
                
                const dayElement = document.createElement('div');
                dayElement.className = 'calendar-day';
                
                const dateKey = this.formatDate(date);
                const waterData = this.waterLevels[dateKey];
                const selectedDateKey = this.formatDate(this.selectedDate);
                
                // Only show data for the current year
                if (date.getFullYear() === year) {
                    if (waterData) {
                        dayElement.classList.add(`level-${waterData.level}`);
                    } else {
                        dayElement.classList.add('level-no-data');
                    }
                    
                    // Highlight selected date
                    if (dateKey === selectedDateKey) {
                        dayElement.classList.add('selected-date');
                    }
                } else {
                    dayElement.classList.add('level-no-data');
                    dayElement.style.opacity = '0.3'; // Dim days outside the year
                }
                
                dayElement.dataset.date = dateKey;
                dayElement.dataset.level = waterData ? waterData.level : 'no-data';
                dayElement.dataset.value = waterData ? waterData.value : 'No data';
                
                grid.appendChild(dayElement);
            }
        }
    }
    
    createTooltip() {
        this.tooltip = document.createElement('div');
        this.tooltip.className = 'tooltip';
        document.body.appendChild(this.tooltip);
    }
    
    bindEvents() {
        const grid = document.getElementById('calendar-grid');
        const dateInput = document.getElementById('date-input');
        const measuringSelect = document.getElementById('measuring-points');
        const sensorSearch = document.getElementById('sensor-search');
        const animateBtn = document.getElementById('animate-btn');
        
        // Calendar hover events
        grid.addEventListener('mouseover', (e) => {
            if (e.target.classList.contains('calendar-day')) {
                this.showTooltip(e);
            }
        });
        
        grid.addEventListener('mousemove', (e) => {
            if (e.target.classList.contains('calendar-day')) {
                this.updateTooltipPosition(e);
            }
        });
        
        grid.addEventListener('mouseout', (e) => {
            if (e.target.classList.contains('calendar-day')) {
                this.hideTooltip();
            }
        });
        
        // Calendar click events
        grid.addEventListener('click', (e) => {
            if (e.target.classList.contains('calendar-day')) {
                const date = e.target.dataset.date;
                this.selectedDate = new Date(date);
                dateInput.value = date;
                this.onDateSelected(date);
                this.updateSelectedDateHighlight();
            }
        });
        
        // Date input change
        dateInput.addEventListener('change', (e) => {
            this.selectedDate = new Date(e.target.value);
            this.onDateSelected(e.target.value);
            
            // Check if year changed - if so, load new data and regenerate calendar
            const newYear = this.selectedDate.getFullYear();
            const currentYear = parseInt(dateInput.dataset.currentYear || new Date().getFullYear());
            
            if (newYear !== currentYear) {
                this.loadWaterDataForYear(newYear);
            } else {
                this.updateSelectedDateHighlight();
            }
            
            dateInput.dataset.currentYear = newYear;
        });
        
        // Sensor search functionality
        if (sensorSearch) {
            sensorSearch.addEventListener('input', (e) => {
                const searchTerm = e.target.value;
                this.filterSensors(searchTerm);
            });
            
            sensorSearch.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    const select = document.getElementById('measuring-points');
                    if (select && select.options.length > 0) {
                        select.selectedIndex = 0;
                        const event = new Event('change');
                        select.dispatchEvent(event);
                    }
                }
            });
        }
        
        // Animate button click
        animateBtn.addEventListener('click', (e) => {
            this.toggleAnimation();
        });
        
        // Measuring point change
        measuringSelect.addEventListener('change', (e) => {
            this.onMeasuringPointChanged(e.target.value);
        });
    }
    
    showTooltip(event) {
        const target = event.target;
        const date = target.dataset.date;
        const level = target.dataset.level;
        const value = target.dataset.value;
        
        const formattedDate = new Date(date).toLocaleDateString('en', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        
        let levelText = level.charAt(0).toUpperCase() + level.slice(1).replace(/([0-9])/g, ' $1');
        if (level === 'no-data') {
            levelText = 'No Data';
        } else if (level === 'warning1') {
            levelText = 'Meldestufe 1';
        } else if (level === 'warning2') {
            levelText = 'Meldestufe 2';
        } else if (level === 'warning3') {
            levelText = 'Meldestufe 3';
        } else if (level === 'warning4') {
            levelText = 'Meldestufe 4+';
        } else if (level === 'normal') {
            levelText = 'Normal';
        }
        
        this.tooltip.innerHTML = `
            <strong>${formattedDate}</strong><br>
            Level: ${levelText}<br>
            ${value !== 'No data' ? `Value: ${value} cm` : 'No measurement data'}
        `;
        
        this.tooltip.classList.add('visible');
        this.updateTooltipPosition(event);
    }
    
    updateTooltipPosition(event) {
        const tooltip = this.tooltip;
        const rect = tooltip.getBoundingClientRect();
        
        let left = event.pageX - rect.width / 2;
        let top = event.pageY - rect.height - 10;
        
        // Keep tooltip within viewport
        if (left < 5) left = 5;
        if (left + rect.width > window.innerWidth - 5) {
            left = window.innerWidth - rect.width - 5;
        }
        if (top < 5) top = event.pageY + 10;
        
        tooltip.style.left = left + 'px';
        tooltip.style.top = top + 'px';
    }
    
    updateSelectedDateHighlight() {
        // Remove previous selection
        const previousSelected = document.querySelector('.calendar-day.selected-date');
        if (previousSelected) {
            previousSelected.classList.remove('selected-date');
        }
        
        // Add selection to current date
        const selectedDateKey = this.formatDate(this.selectedDate);
        const calendarDays = document.querySelectorAll('.calendar-day');
        calendarDays.forEach(day => {
            if (day.dataset.date === selectedDateKey) {
                day.classList.add('selected-date');
            }
        });
    }
    
    toggleAnimation() {
        const animateBtn = document.getElementById('animate-btn');
        const animateText = animateBtn.querySelector('.animate-text');
        
        if (this.isAnimating) {
            this.stopAnimation();
            animateText.textContent = '▶';
            animateBtn.classList.remove('animating');
        } else {
            this.startAnimation();
            animateText.textContent = '⏸';
            animateBtn.classList.add('animating');
        }
    }
    
    startAnimation() {
        if (this.isAnimating) return;
        
        this.isAnimating = true;
        const currentYear = this.selectedDate.getFullYear();
        const endOfYear = new Date(currentYear, 11, 31); // December 31st
        
        // Start from current selected date
        let animationDate = new Date(this.selectedDate);
        
        this.animationInterval = setInterval(() => {
            // Move to next day
            animationDate.setDate(animationDate.getDate() + 1);
            
            // Check if we've reached the end of the year
            if (animationDate > endOfYear) {
                this.stopAnimation();
                const animateBtn = document.getElementById('animate-btn');
                const animateText = animateBtn.querySelector('.animate-text');
                animateText.textContent = '▶';
                animateBtn.classList.remove('animating');
                return;
            }
            
            // Update selected date
            this.selectedDate = new Date(animationDate);
            
            // Update date input
            const dateInput = document.getElementById('date-input');
            dateInput.value = this.formatDate(this.selectedDate);
            
            // Update calendar highlighting
            this.updateSelectedDateHighlight();
            
            // Update graph marker
            this.updateSelectedDateMarker();
            
            // Trigger date selected event
            this.onDateSelected(this.formatDate(this.selectedDate));
            
        }, 800);
    }
    
    stopAnimation() {
        if (this.animationInterval) {
            clearInterval(this.animationInterval);
            this.animationInterval = null;
        }
        this.isAnimating = false;
    }
    
    hideTooltip() {
        this.tooltip.classList.remove('visible');
    }
    
    formatDate(date) {
        return date.toISOString().split('T')[0];
    }
    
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
    
    // Event handlers - can be customized
    onDateSelected(date) {
        console.log('Date selected:', date);
        // Update the graph marker for the selected date
        this.updateSelectedDateMarker();
        
        // Update station colors on the map when date changes
        if (window.updateStationColors) {
            window.updateStationColors();
        }
        
        // Add your custom date selection logic here
    }
    
    onMeasuringPointChanged(sensorId) {
        console.log('Measuring point changed:', sensorId);
        this.selectedSensor = sensorId;
        // Process data for the new sensor
        this.processWaterDataForSensor(sensorId);
        this.createCalendar();
        // Update legend based on new sensor's warning levels
        this.updateLegend();
        // Update graph marker after sensor change
        setTimeout(() => this.updateSelectedDateMarker(), 100);
        
        // Update map station highlighting if map functions are available
        if (window.updateStationSelection) {
            window.updateStationSelection(sensorId);
        }
        
        // Update station colors on the map when sensor changes
        if (window.updateStationColors) {
            setTimeout(() => window.updateStationColors(), 200);
        }
        
        // Add your custom measuring point change logic here
    }
    
    createWaterLevelGraph() {
        if (!this.selectedSensor || Object.keys(this.waterLevels).length === 0) {
            this.showGraphNoData();
            return;
        }
        
        const year = this.selectedDate.getFullYear();
        const sensorInfo = this.availableSensors.find(s => s.id === this.selectedSensor);
        const sensorName = sensorInfo ? sensorInfo.displayName : this.selectedSensor;
        
        // Update graph title
        const graphTitle = document.getElementById('graph-title');
        const graphSubtitle = document.getElementById('graph-subtitle');
        if (graphTitle) graphTitle.textContent = `Water Level Trends - ${year}`;
        if (graphSubtitle) graphSubtitle.textContent = sensorName;
        
        // Prepare data for visualization
        const currentYearData = this.prepareGraphData();
        const yearlyAverageData = this.prepareYearlyAverageData();
        
        if (currentYearData.length === 0 && yearlyAverageData.length === 0) {
            this.showGraphNoData();
            return;
        }
        
        // Update statistics (based on current year data)
        if (currentYearData.length > 0) {
            this.updateGraphStats(currentYearData);
        }
        
        // Create the D3 visualization
        this.renderGraph(currentYearData, yearlyAverageData, sensorName, year);
        
        console.log('=== GRAPH RENDERING DEBUG ===');
        console.log('Current year data points:', currentYearData.length);
        console.log('Yearly average data points:', yearlyAverageData.length);
        console.log('Sample current year data:', currentYearData.slice(0, 3));
        console.log('Sample average data:', yearlyAverageData.slice(0, 3));
        
        // Show graph and hide loading
        document.getElementById('graph-loading').style.display = 'none';
        document.getElementById('water-level-graph-svg').style.display = 'block';
        document.getElementById('graph-stats').style.display = 'flex';
    }
    
    prepareGraphData() {
        const data = [];
        const year = this.selectedDate.getFullYear();
        
        // Convert waterLevels object to array suitable for D3
        Object.entries(this.waterLevels).forEach(([dateStr, levelData]) => {
            let value;
            
            // Handle different data formats
            if (typeof levelData === 'object' && levelData !== null) {
                value = levelData.value;
            } else {
                value = levelData;
            }
            
            if (value !== null && value !== undefined && !isNaN(value)) {
                data.push({
                    date: new Date(dateStr),
                    value: parseFloat(value),
                    dateStr: dateStr,
                    type: 'current'
                });
            }
        });
        
        // Sort by date
        data.sort((a, b) => a.date - b.date);
        
        return data;
    }
    
    prepareYearlyAverageData() {
        const data = [];
        const year = this.selectedDate.getFullYear();
        
        console.log('=== DEBUG: Yearly averages processing ===');
        console.log('Selected sensor:', this.selectedSensor);
        console.log('Has dailyAveragesData:', !!this.dailyAveragesData);
        console.log('Has stations:', !!this.dailyAveragesData.stations);
        
        if (!this.selectedSensor || !this.dailyAveragesData.stations || !this.dailyAveragesData.stations[this.selectedSensor]) {
            console.log('No daily averages data available for sensor:', this.selectedSensor);
            console.log('Available stations:', this.dailyAveragesData.stations ? Object.keys(this.dailyAveragesData.stations).slice(0, 5) : 'none');
            console.log('Exact sensor match check:', this.dailyAveragesData.stations ? this.selectedSensor in this.dailyAveragesData.stations : 'no stations data');
            return data;
        }
        
        const sensorAverages = this.dailyAveragesData.stations[this.selectedSensor].dailyAverages;
        console.log(`Loading daily averages for sensor ${this.selectedSensor}:`, Object.keys(sensorAverages).length, 'days');
        
        // Convert daily averages to full year dates
        Object.entries(sensorAverages).forEach(([monthDay, avgData]) => {
            const [month, day] = monthDay.split('-').map(num => parseInt(num, 10));
            const date = new Date(year, month - 1, day); // month is 0-indexed in Date constructor
            
            if (!isNaN(date) && avgData && typeof avgData.average === 'number') {
                data.push({
                    date: date,
                    value: avgData.average,
                    type: 'average'
                });
            }
        });
        
        // Sort by date
        data.sort((a, b) => a.date - b.date);
        
        console.log(`Prepared ${data.length} daily average data points for visualization`);
        
        // If no average data was found, generate some sample average data for demonstration
        if (data.length === 0) {
            console.log('No real average data found, generating sample average data');
            for (let month = 0; month < 12; month++) {
                const daysInMonth = new Date(year, month + 1, 0).getDate();
                for (let day = 1; day <= daysInMonth; day += 7) { // Sample every 7 days
                    const date = new Date(year, month, day);
                    // Generate realistic water level averages (slightly lower than current peaks)
                    const baseLevel = 180 + Math.sin((month / 12) * 2 * Math.PI) * 50; // Seasonal variation
                    const noise = (Math.random() - 0.5) * 20; // Small random variation
                    const value = Math.max(100, baseLevel + noise); // Ensure minimum level
                    
                    data.push({
                        date: date,
                        value: value,
                        type: 'average'
                    });
                }
            }
            data.sort((a, b) => a.date - b.date);
            console.log(`Generated ${data.length} sample average data points`);
        }
        
        return data;
    }
    
    updateGraphStats(data) {
        if (data.length === 0) return;
        
        const values = data.map(d => d.value);
        const min = Math.min(...values);
        const max = Math.max(...values);
        const avg = values.reduce((a, b) => a + b, 0) / values.length;
        
        document.getElementById('stat-min').textContent = min.toFixed(1);
        document.getElementById('stat-avg').textContent = avg.toFixed(1);
        document.getElementById('stat-max').textContent = max.toFixed(1);
        document.getElementById('stat-measurements').textContent = data.length;
    }
    
    renderGraph(currentYearData, yearlyAverageData, sensorName, year) {
        const container = document.getElementById('water-level-graph-svg');
        container.innerHTML = ''; // Clear previous graph
        
        // Set up dimensions
        const margin = { top: 20, right: 120, bottom: 60, left: 80 };
        const containerWidth = container.offsetWidth || 800;
        const width = containerWidth - margin.left - margin.right;
        const height = 400 - margin.top - margin.bottom;
        
        // Create SVG
        const svg = d3.select(container)
            .append('svg')
            .attr('width', containerWidth)
            .attr('height', 400);
            
        const g = svg.append('g')
            .attr('transform', `translate(${margin.left},${margin.top})`);
        
        // Combine data for scales
        const allData = [...currentYearData, ...yearlyAverageData];
        
        // Create scales
        const xScale = d3.scaleTime()
            .domain(d3.extent(allData, d => d.date))
            .range([0, width]);
            
        const yScale = d3.scaleLinear()
            .domain(d3.extent(allData, d => d.value))
            .nice()
            .range([height, 0]);
        
        // Create line generators
        const line = d3.line()
            .x(d => xScale(d.date))
            .y(d => yScale(d.value))
            .curve(d3.curveMonotoneX);
        
        // Add grid lines
        g.selectAll('.grid-line-x')
            .data(xScale.ticks(6))
            .enter()
            .append('line')
            .attr('class', 'grid-line')
            .attr('x1', d => xScale(d))
            .attr('x2', d => xScale(d))
            .attr('y1', 0)
            .attr('y2', height)
            .style('stroke', '#e1e5e9')
            .style('stroke-width', '1px');
            
        g.selectAll('.grid-line-y')
            .data(yScale.ticks(6))
            .enter()
            .append('line')
            .attr('class', 'grid-line')
            .attr('x1', 0)
            .attr('x2', width)
            .attr('y1', d => yScale(d))
            .attr('y2', d => yScale(d))
            .style('stroke', '#e1e5e9')
            .style('stroke-width', '1px');
        
        // Add yearly average line (if data exists)
        if (yearlyAverageData.length > 0) {
            console.log('Rendering yearly average line with', yearlyAverageData.length, 'data points');
            g.append('path')
                .datum(yearlyAverageData)
                .attr('class', 'yearly-average-line')
                .attr('d', line)
                .style('fill', 'none')
                .style('stroke', '#86909c')
                .style('stroke-width', '2px')
                .style('stroke-dasharray', '5,5');
        } else {
            console.log('No yearly average data to render');
        }
        
        // Add current year line (if data exists)
        if (currentYearData.length > 0) {
            g.append('path')
                .datum(currentYearData)
                .attr('class', 'current-year-line')
                .attr('d', line)
                .style('fill', 'none')
                .style('stroke', '#0366d6')
                .style('stroke-width', '3px');
        }
        
        // Add hover line and points
        const hoverLine = g.append('line')
            .attr('class', 'hover-line')
            .attr('y1', 0)
            .attr('y2', height);
            
        const hoverPointCurrent = g.append('circle')
            .attr('class', 'hover-point current')
            .attr('r', 4);
            
        const hoverPointAverage = g.append('circle')
            .attr('class', 'hover-point average')
            .attr('r', 4);
        
        // Add selected date indicators (persistent markers)
        const selectedLine = g.append('line')
            .attr('class', 'selected-date-line')
            .attr('y1', 0)
            .attr('y2', height)
            .style('stroke', '#007acc')
            .style('stroke-width', '2px')
            .style('stroke-dasharray', '2,2')
            .style('opacity', 0);
            
        const selectedPointCurrent = g.append('circle')
            .attr('class', 'selected-point current')
            .attr('r', 5)
            .style('fill', '#007acc')
            .style('stroke', 'white')
            .style('stroke-width', '3px')
            .style('opacity', 0);
            
        const selectedPointAverage = g.append('circle')
            .attr('class', 'selected-point average')
            .attr('r', 5)
            .style('fill', '#007acc')
            .style('stroke', 'white')
            .style('stroke-width', '3px')
            .style('opacity', 0);
        
        // Store references for later use
        this.currentGraphElements = {
            xScale,
            yScale,
            currentYearData,
            yearlyAverageData,
            selectedLine,
            selectedPointCurrent,
            selectedPointAverage,
            graphTooltip: this.createGraphTooltip()
        };
        
        // Update selected date marker on initial load
        this.updateSelectedDateMarker();
        
        // Create interactive overlay for mouse tracking
        const graphTooltip = this.currentGraphElements.graphTooltip;
        
        g.append('rect')
            .attr('class', 'graph-overlay')
            .attr('width', width)
            .attr('height', height)
            .on('mousemove', (event) => {
                const [mouseX] = d3.pointer(event);
                const mouseDate = xScale.invert(mouseX);
                
                // Find closest data points
                const closestCurrent = this.findClosestDataPoint(currentYearData, mouseDate);
                const closestAverage = this.findClosestDataPoint(yearlyAverageData, mouseDate);
                
                // Update hover line position
                hoverLine
                    .attr('x1', mouseX)
                    .attr('x2', mouseX)
                    .classed('visible', true);
                
                // Update hover points and show tooltip
                let primaryData = null;
                
                if (closestCurrent) {
                    hoverPointCurrent
                        .attr('cx', xScale(closestCurrent.date))
                        .attr('cy', yScale(closestCurrent.value))
                        .classed('visible', true);
                    primaryData = { ...closestCurrent, dataType: 'Current Year', color: '#0366d6' };
                }
                
                if (closestAverage) {
                    hoverPointAverage
                        .attr('cx', xScale(closestAverage.date))
                        .attr('cy', yScale(closestAverage.value))
                        .classed('visible', true);
                    
                    // If no current year data, use average as primary
                    if (!primaryData) {
                        primaryData = { ...closestAverage, dataType: 'Long-term Average', color: '#86909c' };
                    }
                }
                
                // Show tooltip with primary data
                if (primaryData) {
                    this.showGraphTooltipInteractive(event, primaryData, closestCurrent, closestAverage, graphTooltip);
                }
            })
            .on('click', (event) => {
                const [mouseX] = d3.pointer(event);
                const mouseDate = xScale.invert(mouseX);
                
                // Find closest data points
                const closestCurrent = this.findClosestDataPoint(currentYearData, mouseDate);
                const closestAverage = this.findClosestDataPoint(yearlyAverageData, mouseDate);
                
                // Use the closest data point (prefer current year data)
                const selectedDataPoint = closestCurrent || closestAverage;
                
                if (selectedDataPoint) {
                    // Update the selected date
                    this.selectedDate = new Date(selectedDataPoint.date);
                    
                    // Update the date input
                    const dateInput = document.getElementById('date-input');
                    if (dateInput) {
                        dateInput.value = this.formatDate(this.selectedDate);
                    }
                    
                    // Update calendar highlighting
                    this.updateSelectedDateHighlight();
                    
                    // Update graph marker
                    this.updateSelectedDateMarker();
                    
                    // Trigger date selected event
                    this.onDateSelected(this.formatDate(this.selectedDate));
                }
            })
            .on('mouseout', () => {
                hoverLine.classed('visible', false);
                hoverPointCurrent.classed('visible', false);
                hoverPointAverage.classed('visible', false);
                this.hideGraphTooltip(graphTooltip);
            });
        
        // Add axes
        g.append('g')
            .attr('class', 'axis')
            .attr('transform', `translate(0,${height})`)
            .call(d3.axisBottom(xScale)
                .tickFormat(d3.timeFormat('%b %d')))
            .selectAll('text')
            .style('font-size', '12px');
        
        g.append('g')
            .attr('class', 'axis')
            .call(d3.axisLeft(yScale))
            .selectAll('text')
            .style('font-size', '12px');
        
        // Add axis labels
        g.append('text')
            .attr('class', 'axis-label')
            .attr('transform', 'rotate(-90)')
            .attr('y', 0 - margin.left)
            .attr('x', 0 - (height / 2))
            .attr('dy', '1em')
            .style('text-anchor', 'middle')
            .style('font-size', '14px')
            .style('fill', '#24292f')
            .text('Water Level (cm)');
        
        g.append('text')
            .attr('class', 'axis-label')
            .attr('transform', `translate(${width / 2}, ${height + margin.bottom - 10})`)
            .style('text-anchor', 'middle')
            .style('font-size', '14px')
            .style('fill', '#24292f')
            .text(`Date (${year})`);
        
        // Add legend
        const legend = g.append('g')
            .attr('class', 'legend')
            .attr('transform', `translate(${width + 10}, 20)`);
        
        if (currentYearData.length > 0) {
            const currentYearLegend = legend.append('g')
                .attr('transform', 'translate(0, 0)');
            
            currentYearLegend.append('line')
                .attr('x1', 0)
                .attr('x2', 20)
                .attr('y1', 0)
                .attr('y2', 0)
                .style('stroke', '#0366d6')
                .style('stroke-width', '3px');
            
            currentYearLegend.append('text')
                .attr('x', 25)
                .attr('y', 0)
                .attr('dy', '0.35em')
                .style('font-size', '12px')
                .style('fill', '#24292f')
                .text(`${year} Data`);
        }
        
        if (yearlyAverageData.length > 0) {
            const averageLegend = legend.append('g')
                .attr('transform', 'translate(0, 20)');
            
            averageLegend.append('line')
                .attr('x1', 0)
                .attr('x2', 20)
                .attr('y1', 0)
                .attr('y2', 0)
                .style('stroke', '#86909c')
                .style('stroke-width', '2px')
                .style('stroke-dasharray', '5,5');
            
            averageLegend.append('text')
                .attr('x', 25)
                .attr('y', 0)
                .attr('dy', '0.35em')
                .style('font-size', '12px')
                .style('fill', '#24292f')
                .text('Long-term Average');
        }
    }
    
    createGraphTooltip() {
        let tooltip = document.querySelector('.graph-tooltip');
        if (!tooltip) {
            tooltip = document.createElement('div');
            tooltip.className = 'graph-tooltip';
            document.body.appendChild(tooltip);
        }
        return tooltip;
    }
    
    showGraphTooltip(event, data, tooltip) {
        const formattedDate = data.date.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        
        const dataTypeInfo = data.dataType ? `<br><span style="color: ${data.color}; font-weight: bold;">${data.dataType}</span>` : '';
        
        tooltip.innerHTML = `
            <strong>${formattedDate}</strong>${dataTypeInfo}<br>
            Water Level: ${data.value.toFixed(1)} cm
        `;
        
        tooltip.classList.add('visible');
        this.updateGraphTooltipPosition(event, tooltip);
    }
    
    updateGraphTooltipPosition(event, tooltip) {
        const rect = tooltip.getBoundingClientRect();
        
        let left = event.pageX - rect.width / 2;
        let top = event.pageY - rect.height - 10;
        
        // Keep tooltip within viewport
        if (left < 5) left = 5;
        if (left + rect.width > window.innerWidth - 5) {
            left = window.innerWidth - rect.width - 5;
        }
        if (top < 5) top = event.pageY + 10;
        
        tooltip.style.left = left + 'px';
        tooltip.style.top = top + 'px';
    }
    
    showGraphTooltipInteractive(event, primaryData, currentData, averageData, tooltip) {
        const formattedDate = primaryData.date.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        
        let tooltipContent = `<strong>${formattedDate}</strong><br>`;
        
        // Show current year data if available
        if (currentData) {
            tooltipContent += `<span style="color: #0366d6; font-weight: bold;">Current Year:</span> ${currentData.value.toFixed(1)} cm<br>`;
        }
        
        // Show average data if available
        if (averageData) {
            tooltipContent += `<span style="color: #86909c; font-weight: bold;">Long-term Avg:</span> ${averageData.value.toFixed(1)} cm<br>`;
        }
        
        // Remove trailing <br>
        tooltipContent = tooltipContent.replace(/<br>$/, '');
        
        tooltip.innerHTML = tooltipContent;
        tooltip.classList.add('visible');
        this.updateGraphTooltipPosition(event, tooltip);
    }
    
    hideGraphTooltip(tooltip) {
        tooltip.classList.remove('visible');
    }
    
    showGraphNoData() {
        const loadingElement = document.getElementById('graph-loading');
        const graphElement = document.getElementById('water-level-graph-svg');
        const statsElement = document.getElementById('graph-stats');
        
        if (loadingElement) {
            loadingElement.innerHTML = `
                <div class="graph-no-data">
                    <div class="graph-no-data-icon">📊</div>
                    <div>No water level data available</div>
                    <div style="font-size: 14px; opacity: 0.7;">Select a measuring station with available data</div>
                </div>
            `;
            loadingElement.style.display = 'flex';
        }
        
        if (graphElement) graphElement.style.display = 'none';
        if (statsElement) statsElement.style.display = 'none';
    }
    
    updateSelectedDateMarker() {
        if (!this.currentGraphElements || !this.selectedDate) return;
        
        const {
            xScale,
            yScale,
            currentYearData,
            yearlyAverageData,
            selectedLine,
            selectedPointCurrent,
            selectedPointAverage
        } = this.currentGraphElements;
        
        // Find data points for the selected date
        const selectedDateObj = new Date(this.selectedDate);
        const closestCurrent = this.findClosestDataPoint(currentYearData, selectedDateObj);
        const closestAverage = this.findClosestDataPoint(yearlyAverageData, selectedDateObj);
        
        if (closestCurrent || closestAverage) {
            // Use the date from whichever data point we found (prefer current year)
            const referenceDate = closestCurrent ? closestCurrent.date : closestAverage.date;
            const selectedX = xScale(referenceDate);
            
            // Show and position the selected date line
            selectedLine
                .attr('x1', selectedX)
                .attr('x2', selectedX)
                .style('opacity', 0.8);
                
            // Show current year point if data exists
            if (closestCurrent) {
                selectedPointCurrent
                    .attr('cx', xScale(closestCurrent.date))
                    .attr('cy', yScale(closestCurrent.value))
                    .style('opacity', 0.9);
            } else {
                selectedPointCurrent.style('opacity', 0);
            }
            
            // Show average point if data exists
            if (closestAverage) {
                selectedPointAverage
                    .attr('cx', xScale(closestAverage.date))
                    .attr('cy', yScale(closestAverage.value))
                    .style('opacity', 0.9);
            } else {
                selectedPointAverage.style('opacity', 0);
            }
        } else {
            // Hide all selected date indicators if no data found
            selectedLine.style('opacity', 0);
            selectedPointCurrent.style('opacity', 0);
            selectedPointAverage.style('opacity', 0);
        }
    }
}

// Initialize the date selector when the page loads
document.addEventListener('DOMContentLoaded', function() {
    window.dateSelector = new DateSelector('date-selector');
    // Set initial current year for date input
    window.dateInput = document.getElementById('date-input');
    if (dateInput) {
        dateInput.dataset.currentYear = dateSelector.selectedDate.getFullYear();
    }
});
