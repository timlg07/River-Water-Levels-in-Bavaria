/**
 * UI Components Manager
 * Handles UI element creation, sensor dropdown, and legend management
 */
class UIComponents {
    constructor(config = {}) {
        this.config = {
            sensorSelectId: 'measuring-points',
            sensorSearchId: 'sensor-search',
            legendId: 'calendar-legend',
            dataIndicatorId: 'data-indicator',
            ...config
        };
        this.availableSensors = [];
        this.selectedSensor = null;
        this.warningLevelsData = {};
        this.onSensorChangeCallback = null;
    }

    /**
     * Create the main HTML structure for the date selector
     */
    createHTML(containerId, selectedDate) {
        const container = document.getElementById(containerId);
        if (!container) {
            console.error('UIComponents: Container not found');
            return;
        }

        const formattedDate = this.formatDate(selectedDate);
        const year = selectedDate.getFullYear();

        container.innerHTML = `
            <div class="date-selector-container">
                <div class="controls-row">
                    <div class="control-group">
                        <label for="date-input">Date:</label>
                        <input type="date" id="date-input" value="${formattedDate}" />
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
                    <div class="calendar-title" id="calendar-title">Water Level History (${year})</div>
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

    /**
     * Populate the sensor dropdown with available sensors
     */
    populateSensorDropdown(sensors, selectedSensorId = null) {
        const select = document.getElementById(this.config.sensorSelectId);
        const searchInput = document.getElementById(this.config.sensorSearchId);
        
        if (!select) return;
        
        this.availableSensors = sensors;
        this.selectedSensor = selectedSensorId;
        
        // Clear existing options
        select.innerHTML = '';
        
        if (sensors.length === 0) {
            const option = document.createElement('option');
            option.value = '';
            option.textContent = 'No sensors available';
            select.appendChild(option);
            this.updateDataIndicator('No sensors available');
            return;
        }
        
        // Add all sensors to dropdown
        sensors.forEach(sensor => {
            const option = document.createElement('option');
            option.value = sensor.id;
            option.textContent = sensor.displayName;
            if (sensor.id === selectedSensorId) {
                option.selected = true;
            }
            select.appendChild(option);
        });

        // Bind sensor search functionality
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.filterSensors(e.target.value);
            });
        }

        // Bind sensor change event
        select.addEventListener('change', (e) => {
            if (e.target.value && this.onSensorChangeCallback) {
                this.onSensorChangeCallback(e.target.value);
            }
        });

        this.updateDataIndicator(`${sensors.length} sensors available`);
    }

    /**
     * Filter sensors based on search term
     */
    filterSensors(searchTerm) {
        const select = document.getElementById(this.config.sensorSelectId);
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

    /**
     * Update the legend based on selected sensor's warning levels
     */
    updateLegend(warningLevelsData, selectedSensorId) {
        const legend = document.getElementById(this.config.legendId);
        if (!legend) return;
        
        this.warningLevelsData = warningLevelsData;
        this.selectedSensor = selectedSensorId;
        
        // Clear existing legend items except the title
        const legendTitle = legend.querySelector('span');
        legend.innerHTML = '';
        legend.appendChild(legendTitle);
        
        // Add Normal level with gradient explanation
        const normalItem = document.createElement('div');
        normalItem.className = 'legend-item';
        normalItem.innerHTML = `
            <div class="legend-color level-normal"></div>
            <span>Normal (shades indicate deviation from yearly average)</span>
        `;
        legend.appendChild(normalItem);
        
        // Add warning levels based on selected sensor
        if (selectedSensorId && warningLevelsData?.sensors?.[selectedSensorId]?.warningLevels) {
            const warningLevels = warningLevelsData.sensors[selectedSensorId].warningLevels;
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

    /**
     * Update the data indicator text
     */
    updateDataIndicator(text) {
        const indicator = document.getElementById(this.config.dataIndicatorId);
        if (indicator) {
            indicator.textContent = text;
        }
    }

    /**
     * Update the calendar title with year
     */
    updateCalendarTitle(year) {
        const title = document.getElementById('calendar-title');
        if (title) {
            title.textContent = `Water Level History (${year})`;
        }
    }

    /**
     * Set callback for sensor selection changes
     */
    setOnSensorChangeCallback(callback) {
        this.onSensorChangeCallback = callback;
    }

    /**
     * Get the currently selected sensor ID
     */
    getSelectedSensor() {
        const select = document.getElementById(this.config.sensorSelectId);
        return select ? select.value : null;
    }

    /**
     * Set the selected sensor programmatically
     */
    setSelectedSensor(sensorId) {
        const select = document.getElementById(this.config.sensorSelectId);
        if (select) {
            select.value = sensorId;
            this.selectedSensor = sensorId;
        }
    }

    /**
     * Get date input value
     */
    getDateInputValue() {
        const dateInput = document.getElementById('date-input');
        return dateInput ? dateInput.value : null;
    }

    /**
     * Set date input value
     */
    setDateInputValue(date) {
        const dateInput = document.getElementById('date-input');
        if (dateInput) {
            dateInput.value = this.formatDate(date);
        }
    }

    /**
     * Bind date input change event
     */
    bindDateInputChange(callback) {
        const dateInput = document.getElementById('date-input');
        if (dateInput) {
            const handleDateSubmit = (e) => {
                const dateValue = e.target.value;
                if (dateValue) {
                    // Parse date components to avoid timezone issues
                    const [year, month, day] = dateValue.split('-').map(num => parseInt(num, 10));
                    const newDate = new Date(year, month - 1, day); // month is 0-based
                    
                    if (!isNaN(newDate)) {
                        callback(newDate);
                    }
                }
            };

            // Submit on focus loss (blur)
            dateInput.addEventListener('blur', handleDateSubmit);
            
            // Submit on Enter key press
            dateInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    handleDateSubmit(e);
                }
            });
        }
    }

    /**
     * Show loading state
     */
    showLoading(message = 'Loading...') {
        this.updateDataIndicator(message);
    }

    /**
     * Show error state
     */
    showError(message = 'Error loading data') {
        this.updateDataIndicator(message);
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
     * Get all available sensors
     */
    getAvailableSensors() {
        return this.availableSensors;
    }
}
