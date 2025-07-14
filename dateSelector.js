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
        this.init();
    }
    
    init() {
        this.createHTML();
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
                    
                    <div class="legend">
                        <span>Water Levels:</span>
                        <div class="legend-item">
                            <div class="legend-color level-normal"></div>
                            <span>Normal</span>
                        </div>
                        <div class="legend-item">
                            <div class="legend-color level-warning1"></div>
                            <span>Reporting Level 1</span>
                        </div>
                        <div class="legend-item">
                            <div class="legend-color level-warning2"></div>
                            <span>Reporting Level 2</span>
                        </div>
                        <div class="legend-item">
                            <div class="legend-color level-critical"></div>
                            <span>Reporting Level 3</span>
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
            const filePath = `./aggregated-water-data/${fileName}`;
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
                        displayName: `${metadata.messstellenName} (${metadata.gewaesser || 'Unknown'})`
                    };
                    this.availableSensors.push(sensorInfo);
                }
            } else if (stationData && stationData.messstellenName) {
                // Old structure: metadata is at the top level
                const sensorInfo = {
                    id: stationId,
                    name: stationData.messstellenName,
                    river: stationData.gewaesser || 'Unknown River',
                    displayName: `${stationData.messstellenName} (${stationData.gewaesser || 'Unknown'})`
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
                    
                    // For now, set everything to normal to see all data points
                    let level = 'normal';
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
                
                if (rand < 0.05) { // 5% critical
                    level = 'critical';
                    value = Math.round(350 + Math.random() * 100); // 350-450 cm
                } else if (rand < 0.15) { // 10% warning level 2
                    level = 'warning2';
                    value = Math.round(280 + Math.random() * 70); // 280-350 cm
                } else if (rand < 0.30) { // 15% warning level 1
                    level = 'warning1';
                    value = Math.round(220 + Math.random() * 60); // 220-280 cm
                } else if (rand < 0.95) { // 65% normal
                    level = 'normal';
                    value = Math.round(100 + Math.random() * 120); // 100-220 cm
                } else { // 5% no data
                    level = 'no-data';
                    value = null;
                }
                
                this.waterLevels[dateKey] = { level, value };
            }
        }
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
            levelText = 'Warning Level 1';
        } else if (level === 'warning2') {
            levelText = 'Warning Level 2';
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
    
    // Event handlers - can be customized
    onDateSelected(date) {
        console.log('Date selected:', date);
        // Add your custom date selection logic here
    }
    
    onMeasuringPointChanged(sensorId) {
        console.log('Measuring point changed:', sensorId);
        this.selectedSensor = sensorId;
        // Process data for the new sensor
        this.processWaterDataForSensor(sensorId);
        this.createCalendar();
        // Add your custom measuring point change logic here
    }
}

// Initialize the date selector when the page loads
document.addEventListener('DOMContentLoaded', function() {
    const dateSelector = new DateSelector('date-selector');
    // Set initial current year for date input
    const dateInput = document.getElementById('date-input');
    if (dateInput) {
        dateInput.dataset.currentYear = dateSelector.selectedDate.getFullYear();
    }
});
