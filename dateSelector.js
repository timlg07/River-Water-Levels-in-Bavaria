// Date Selector with GitHub-style Calendar
class DateSelector {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.tooltip = null;
        this.selectedDate = new Date('2024-01-01'); // Use a year with available data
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
        this.waterLevelGraph = new WaterLevelGraph();
        this.createHTML();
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
    
    getWarningLevel(waterLevelValue, sensorId) {
        // Return 'no-data' for invalid values
        if (!waterLevelValue || isNaN(waterLevelValue)) {
            return 'no-data';
        }
        
        // Get warning levels for this sensor
        const sensorWarningLevels = this.warningLevelsData?.sensors?.[sensorId]?.warningLevels;
        
        if (!sensorWarningLevels) {
            return 'normal'; // Default if no warning levels defined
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
            const levels = [
                { key: 'meldestufe1', className: 'warning1', label: 'Warning Level 1' },
                { key: 'meldestufe2', className: 'warning2', label: 'Warning Level 2' },
                { key: 'meldestufe3', className: 'warning3', label: 'Warning Level 3' },
                { key: 'meldestufe4', className: 'warning4', label: 'Warning Level 4' }
            ];
            
            levels.forEach(level => {
                if (warningLevels[level.key]) {
                    const levelItem = document.createElement('div');
                    levelItem.className = 'legend-item';
                    levelItem.innerHTML = `
                        <div class="legend-color level-${level.className}"></div>
                        <span>${level.label}</span>
                    `;
                    legend.appendChild(levelItem);
                }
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
                console.log('Daily averages loaded successfully:', Object.keys(this.dailyAveragesData.stations || {}).length, 'stations');
                
                // Update the graph if sensor is already selected and data is processed
                if (this.selectedSensor && Object.keys(this.waterLevels).length > 0) {
                    this.updateWaterLevelGraph();
                }
            } else {
                console.error('Failed to load daily averages:', response.status);
                this.dailyAveragesData = { stations: {} };
            }
        } catch (error) {
            console.error('Error loading daily averages:', error);
            this.dailyAveragesData = { stations: {} };
        }
    }
    
    async loadWaterDataForYear(year) {
        console.log(`Loading water data for year: ${year}`);
        const dataIndicator = document.getElementById('data-indicator');
        this.availableSensors = [];
        this.rawWaterData = {};
        this.waterLevels = {};
        
        if (dataIndicator) {
            dataIndicator.textContent = 'Loading water data...';
        }
        
        try {
            const filePath = `./data/aggregated-water-data/water_levels_${year}.json`;
            const response = await fetch(filePath);
            
            if (response.ok) {
                this.rawWaterData[year] = await response.json();
                console.log(`Water data for ${year} loaded successfully`);
                
                this.extractSensorInformation(year);
                this.populateSensorDropdown();
                
                if (dataIndicator) {
                    dataIndicator.textContent = `${this.availableSensors.length} sensors available`;
                }
            } else {
                console.error(`Failed to load water data for ${year}:`, response.status);
                if (dataIndicator) {
                    dataIndicator.textContent = `No data available for ${year}`;
                }
            }
        } catch (error) {
            console.error(`Error loading water data for ${year}:`, error);
            if (dataIndicator) {
                dataIndicator.textContent = `Error loading data for ${year}`;
            }
        }
        
        this.createCalendar();
        
        // Update the graph for the new year's data
        if (this.selectedSensor) {
            this.updateWaterLevelGraph();
        }
    }
    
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
            const option = document.createElement('option');
            option.value = '';
            option.textContent = 'No sensors available';
            select.appendChild(option);
            return;
        }
        
        // Add all sensors to dropdown
        this.availableSensors.forEach(sensor => {
            const option = document.createElement('option');
            option.value = sensor.id;
            option.textContent = sensor.displayName;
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
            const option = document.createElement('option');
            option.value = '';
            option.textContent = 'No matching sensors';
            select.appendChild(option);
            return;
        }
        
        filteredSensors.forEach(sensor => {
            const option = document.createElement('option');
            option.value = sensor.id;
            option.textContent = sensor.displayName;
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
            console.log(`No data available for year ${year}`);
            this.generateSampleData(year);
            return;
        }
        
        // Check if data has the new structure with "sensors" property
        const sensorsData = yearData.sensors || yearData;
        const stationData = sensorsData[sensorId];
        
        if (!stationData) {
            console.log(`No data found for sensor ${sensorId} in year ${year}`);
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
            stationData.measurements.forEach(measurement => {
                const dateKey = measurement.datum;  // German: "datum" = date
                const waterLevel = measurement.mittelwert;  // German: "mittelwert" = average value
                
                if (dateKey && waterLevel !== null && waterLevel !== undefined && !isNaN(waterLevel)) {
                    this.waterLevels[dateKey] = {
                        value: parseFloat(waterLevel),
                        level: this.getWarningLevel(parseFloat(waterLevel), sensorId)
                    };
                }
            });
            
            console.log(`Processed ${Object.keys(this.waterLevels).length} measurements for ${sensorName}`);
        } else {
            console.log(`No valid measurements array found for ${sensorName}`);
            this.generateSampleData(year);
        }
        
        // If no data was processed, generate sample data
        if (Object.keys(this.waterLevels).length === 0) {
            console.log(`No valid data processed for ${sensorName}, generating sample data`);
            this.generateSampleData(year);
        }
        
        console.log(`Final result for ${sensorName}:`, Object.keys(this.waterLevels).length, 'data points processed');
        
        // Update the graph after processing sensor data
        this.updateWaterLevelGraph();
    }
    
    processWaterData(year) {
        // This method is now replaced by processWaterDataForSensor
        // Keep it for backward compatibility but redirect to sensor-specific processing
        if (this.selectedSensor) {
            this.processWaterDataForSensor(this.selectedSensor);
        } else {
            console.log('No sensor selected for data processing');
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
                
                // Generate realistic water level data
                const baseLevel = 180 + Math.sin((month / 12) * 2 * Math.PI) * 60; // Seasonal variation
                const dailyVariation = Math.sin((day / 30) * 2 * Math.PI) * 20; // Daily variation
                const randomNoise = (Math.random() - 0.5) * 30; // Random fluctuation
                const value = Math.max(100, baseLevel + dailyVariation + randomNoise); // Ensure minimum level
                
                this.waterLevels[dateKey] = {
                    value: value,
                    level: this.getWarningLevel(value, this.selectedSensor)
                };
            }
        }
        
        // Update the graph after generating sample data
        this.updateWaterLevelGraph();
    }
    
    updateWaterLevelGraph() {
        this.waterLevelGraph.createWaterLevelGraph(
            this.waterLevels,
            this.selectedSensor,
            this.availableSensors,
            this.selectedDate,
            this.dailyAveragesData,
            (dateString) => this.onDateSelected(dateString),
            () => this.updateSelectedDateHighlight()
        );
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
            const weekStart = new Date(year, 0, 1 + i * 7);
            const monthName = weekStart.toLocaleDateString('en', { month: 'short' });
            
            const monthLabel = document.createElement('div');
            monthLabel.className = 'month-label';
            
            if (monthName !== lastMonth) {
                monthLabel.textContent = monthName;
                lastMonth = monthName;
            }
            
            monthLabels.appendChild(monthLabel);
        }
        
        // Create calendar grid (53 weeks x 7 days)
        const firstDayOfYear = new Date(year, 0, 1);
        const firstMonday = new Date(firstDayOfYear);
        const dayOfWeek = firstDayOfYear.getDay();
        const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
        firstMonday.setDate(firstDayOfYear.getDate() - daysToMonday);
        
        for (let week = 0; week < 53; week++) {
            for (let day = 0; day < 7; day++) {
                const currentDate = new Date(firstMonday);
                currentDate.setDate(firstMonday.getDate() + week * 7 + day);
                
                const dayElement = document.createElement('div');
                dayElement.className = 'calendar-day';
                
                if (currentDate.getFullYear() === year) {
                    const dateKey = this.formatDate(currentDate);
                    const waterData = this.waterLevels[dateKey];
                    
                    if (waterData && waterData.level) {
                        dayElement.classList.add(`level-${waterData.level}`);
                        dayElement.dataset.level = waterData.level;
                        dayElement.dataset.value = waterData.value.toFixed(1);
                    } else {
                        dayElement.classList.add('level-no-data');
                        dayElement.dataset.level = 'no-data';
                        dayElement.dataset.value = 'No data';
                    }
                    
                    dayElement.dataset.date = dateKey;
                    
                    // Highlight selected date
                    if (dateKey === this.formatDate(this.selectedDate)) {
                        dayElement.classList.add('selected-date');
                    }
                } else {
                    dayElement.classList.add('outside-year');
                }
                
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
            if (e.target.classList.contains('calendar-day') && e.target.dataset.date) {
                this.showTooltip(e);
            }
        });
        
        grid.addEventListener('mousemove', (e) => {
            if (e.target.classList.contains('calendar-day') && e.target.dataset.date) {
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
            if (e.target.classList.contains('calendar-day') && e.target.dataset.date) {
                const clickedDate = new Date(e.target.dataset.date + 'T00:00:00');
                this.selectedDate = clickedDate;
                dateInput.value = this.formatDate(this.selectedDate);
                this.updateSelectedDateHighlight();
                this.onDateSelected(this.formatDate(this.selectedDate));
            }
        });
        
        // Date input change
        dateInput.addEventListener('change', (e) => {
            const newDate = new Date(e.target.value + 'T00:00:00');
            if (!isNaN(newDate)) {
                const currentYear = this.selectedDate.getFullYear();
                this.selectedDate = newDate;
                
                // If year changed, load new data
                if (newDate.getFullYear() !== currentYear) {
                    this.loadWaterDataForYear(newDate.getFullYear());
                } else {
                    this.updateSelectedDateHighlight();
                }
                
                this.onDateSelected(this.formatDate(this.selectedDate));
            }
        });
        
        // Sensor search functionality
        if (sensorSearch) {
            sensorSearch.addEventListener('input', (e) => {
                this.filterSensors(e.target.value);
            });
        }
        
        // Animate button click
        animateBtn.addEventListener('click', (e) => {
            e.preventDefault();
            this.toggleAnimation();
        });
        
        // Measuring point change
        measuringSelect.addEventListener('change', (e) => {
            if (e.target.value) {
                this.onMeasuringPointChanged(e.target.value);
            }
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
            animateText.textContent = '▶ Animate';
        } else {
            this.startAnimation();
            animateText.textContent = '⏸ Stop';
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
                animationDate = new Date(currentYear, 0, 1); // Reset to beginning of year
            }
            
            // Update the selected date
            this.selectedDate = new Date(animationDate);
            
            // Update UI
            const dateInput = document.getElementById('date-input');
            if (dateInput) {
                dateInput.value = this.formatDate(this.selectedDate);
            }
            
            this.updateSelectedDateHighlight();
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
        
        // Update the selected date with the new date from the graph
        this.selectedDate = new Date(date + 'T00:00:00');
        
        // Update the graph marker for the selected date
        if (this.waterLevelGraph) {
            this.waterLevelGraph.updateSelectedDateMarker(this.selectedDate);
        }
        
        // Update calendar highlighting
        this.updateSelectedDateHighlight();
        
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
        setTimeout(() => {
            if (this.waterLevelGraph) {
                this.waterLevelGraph.updateSelectedDateMarker(this.selectedDate);
            }
        }, 100);
        
        // Update map station highlighting if map functions are available
        if (window.updateStationSelection) {
            window.updateStationSelection(sensorId);
        }
        
        // Update station colors on the map when sensor changes
        if (window.updateStationColors) {
            window.updateStationColors();
        }
        
        // Add your custom measuring point change logic here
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
