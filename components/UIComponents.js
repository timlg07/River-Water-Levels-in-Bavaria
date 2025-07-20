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
            <div class="controls-row graph-container w-100">
                <div class="control-group">
                    <label for="measuring-points">Measuring Points:</label>
                    <div class="sensor-selection">
                        <div class="dropdown-container">
                            <div class="dropdown-selected" id="dropdown-selected">
                                <span id="selected-text">Select a measuring point...</span>
                                <span class="dropdown-arrow">▼</span>
                            </div>
                            <div class="dropdown-content" id="dropdown-content">
                                <input type="text" id="sensor-search" placeholder="Search sensors..." />
                                <div class="dropdown-options" id="dropdown-options">
                                    <div class="dropdown-option" data-value="">Loading sensors...</div>
                                </div>
                            </div>
                        </div>
                        <select id="measuring-points" style="display: none;">
                            <option value="">Loading sensors...</option>
                        </select>
                    </div>
                </div>
                <div class="control-group">
                    <label for="date-input">Date:</label>
                    <div class="date-input-container">
                        <button type="button" id="prev-year-btn" class="year-nav-button" title="Previous Year">◀</button>
                        <input type="date" id="date-input" value="${formattedDate}" 
                               min="${DateSelectorConfig.VALIDATION.MIN_YEAR}-01-01" 
                               max="${DateSelectorConfig.VALIDATION.MAX_YEAR}-12-31" />
                        <button type="button" id="next-year-btn" class="year-nav-button" title="Next Year">▶</button>
                    </div>
                </div>
                <div class="control-group control-group-no-label">
                    <button type="button" id="animate-btn" class="animate-button">
                        <span class="animate-text">▶ Animate</span>
                    </button>
                </div>
            </div>
            
            <div class="calendar-container graph-container w-100">
                <div class="graph-header">
                    <div class="graph-title" id="calendar-title">Water Level History (${year})</div>
                </div>
                <div class="graph-content">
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
                    
                    <div class="graph-stats legend" id="calendar-legend">
                        <span>Warning Levels:</span>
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
        const dropdownOptions = document.getElementById('dropdown-options');
        const selectedText = document.getElementById('selected-text');
        
        if (!select || !dropdownOptions) return;
        
        this.availableSensors = sensors;
        this.selectedSensor = selectedSensorId;
        
        // Clear existing options
        select.innerHTML = '';
        dropdownOptions.innerHTML = '';
        
        if (sensors.length === 0) {
            // Update hidden select for compatibility
            const option = document.createElement('option');
            option.value = '';
            option.textContent = 'No sensors available';
            select.appendChild(option);
            
            // Update custom dropdown
            const dropdownOption = document.createElement('div');
            dropdownOption.className = 'dropdown-option no-results';
            dropdownOption.textContent = 'No sensors available';
            dropdownOptions.appendChild(dropdownOption);
            
            selectedText.textContent = 'No sensors available';
            return;
        }
        
        // Add all sensors to both dropdowns
        sensors.forEach(sensor => {
            // Hidden select for compatibility
            const option = document.createElement('option');
            option.value = sensor.id;
            option.textContent = sensor.displayName;
            if (sensor.id === selectedSensorId) {
                option.selected = true;
            }
            select.appendChild(option);
            
            // Custom dropdown option
            const dropdownOption = document.createElement('div');
            dropdownOption.className = 'dropdown-option';
            dropdownOption.dataset.value = sensor.id;
            dropdownOption.textContent = sensor.displayName;
            if (sensor.id === selectedSensorId) {
                dropdownOption.classList.add('selected');
                selectedText.textContent = sensor.displayName;
            }
            dropdownOptions.appendChild(dropdownOption);
        });
        
        // Set default text if no sensor is selected
        if (!selectedSensorId) {
            selectedText.textContent = 'Select a measuring point...';
        }
    }

    /**
     * Initialize dropdown functionality
     */
    initializeDropdown() {
        const dropdownSelected = document.getElementById('dropdown-selected');
        const dropdownContent = document.getElementById('dropdown-content');
        const searchInput = document.getElementById(this.config.sensorSearchId);
        const dropdownOptions = document.getElementById('dropdown-options');

        if (!dropdownSelected || !dropdownContent) return;
        
        // Toggle dropdown on click
        dropdownSelected.addEventListener('click', (e) => {
            e.stopPropagation();
            console.log('Dropdown selected clicked, toggling dropdown...');
            const isOpen = dropdownContent.classList.contains('open');
            this.closeAllDropdowns();
            
            if (!isOpen) {
                dropdownContent.classList.add('open');
                dropdownSelected.classList.add('open');
                if (searchInput) {
                    searchInput.focus();
                    searchInput.value = '';
                    this.filterDropdownSensors('');
                }
            }
        });
        
        // Close dropdown when clicking outside
        document.addEventListener('click', () => {
            this.closeAllDropdowns();
        });
        
        // Prevent dropdown from closing when clicking inside
        dropdownContent.addEventListener('click', (e) => {
            e.stopPropagation();
        });
        
        // Handle search functionality
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.filterDropdownSensors(e.target.value);
            });
            
            // Prevent search input from triggering dropdown close
            searchInput.addEventListener('click', (e) => {
                e.stopPropagation();
            });
        }
        
        // Handle option selection
        dropdownOptions.addEventListener('click', (e) => {
            if (e.target.classList.contains('dropdown-option') && !e.target.classList.contains('no-results')) {
                const value = e.target.dataset.value;
                const text = e.target.textContent;
                this.selectDropdownOption(value, text);
            }
        });
    }

    /**
     * Filter dropdown sensors based on search term
     */
    filterDropdownSensors(searchTerm) {
        const dropdownOptions = document.getElementById('dropdown-options');
        if (!dropdownOptions) return;
        
        const filteredSensors = this.availableSensors.filter(sensor => 
            sensor.displayName.toLowerCase().includes(searchTerm.toLowerCase())
        );
        
        dropdownOptions.innerHTML = '';
        
        if (filteredSensors.length === 0) {
            const dropdownOption = document.createElement('div');
            dropdownOption.className = 'dropdown-option no-results';
            dropdownOption.textContent = 'No matching sensors';
            dropdownOptions.appendChild(dropdownOption);
            return;
        }
        
        filteredSensors.forEach(sensor => {
            const dropdownOption = document.createElement('div');
            dropdownOption.className = 'dropdown-option';
            dropdownOption.dataset.value = sensor.id;
            dropdownOption.textContent = sensor.displayName;
            if (sensor.id === this.selectedSensor) {
                dropdownOption.classList.add('selected');
            }
            dropdownOptions.appendChild(dropdownOption);
        });
    }

    /**
     * Select a dropdown option
     */
    selectDropdownOption(value, text) {
        const selectedText = document.getElementById('selected-text');
        const select = document.getElementById(this.config.sensorSelectId);
        const dropdownOptions = document.getElementById('dropdown-options');
        
        // Update display text
        if (selectedText) {
            selectedText.textContent = text;
        }
        
        // Update hidden select for compatibility
        if (select) {
            select.value = value;
        }
        
        // Update selected option styling
        if (dropdownOptions) {
            dropdownOptions.querySelectorAll('.dropdown-option').forEach(option => {
                option.classList.remove('selected');
            });
            const selectedOption = dropdownOptions.querySelector(`[data-value="${value}"]`);
            if (selectedOption) {
                selectedOption.classList.add('selected');
            }
        }
        
        // Close dropdown
        this.closeAllDropdowns();
        
        // Update internal state and trigger callback
        this.selectedSensor = value;
        if (value && this.onSensorChangeCallback) {
            this.onSensorChangeCallback(value);
        }
    }

    /**
     * Close all dropdowns
     */
    closeAllDropdowns() {
        const dropdownContent = document.getElementById('dropdown-content');
        const dropdownSelected = document.getElementById('dropdown-selected');
        
        if (dropdownContent) {
            dropdownContent.classList.remove('open');
        }
        if (dropdownSelected) {
            dropdownSelected.classList.remove('open');
        }
    }

    /**
     * Filter sensors based on search term (legacy method for compatibility)
     */
    filterSensors(searchTerm) {
        this.filterDropdownSensors(searchTerm);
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
        
        // Check if warning levels are available
        if (!selectedSensorId || !warningLevelsData?.sensors?.[selectedSensorId]?.warningLevels) {
            // Show "No warning levels defined" when no data is available
            const noDataItem = document.createElement('div');
            noDataItem.className = 'legend-item no-warning-levels';
            noDataItem.innerHTML = `
                <span style="color: #6c757d; font-style: italic; font-size: 12px;">No warning levels defined</span>
            `;
            legend.appendChild(noDataItem);
            return;
        }
        
        const warningLevels = warningLevelsData.sensors[selectedSensorId].warningLevels;
        const levels = [
            { key: 'meldestufe1', className: 'warning1', label: 'Warning Level 1' },
            { key: 'meldestufe2', className: 'warning2', label: 'Warning Level 2' },
            { key: 'meldestufe3', className: 'warning3', label: 'Warning Level 3' },
            { key: 'meldestufe4', className: 'warning4', label: 'Warning Level 4' }
        ];
        
        // Check if any warning levels are actually defined (not null/undefined)
        const hasAnyWarningLevels = levels.some(level => 
            warningLevels[level.key] !== null && 
            warningLevels[level.key] !== undefined && 
            !isNaN(warningLevels[level.key])
        );
        
        if (!hasAnyWarningLevels) {
            // Show "No warning levels defined" when all warning levels are null/undefined
            const noDataItem = document.createElement('div');
            noDataItem.className = 'legend-item no-warning-levels';
            noDataItem.innerHTML = `
                <span style="color: #6c757d; font-style: italic; font-size: 12px;">No warning levels defined</span>
            `;
            legend.appendChild(noDataItem);
            return;
        }
        
        // Add warning levels based on selected sensor
        levels.forEach(level => {
            if (warningLevels[level.key] !== null && warningLevels[level.key] !== undefined && !isNaN(warningLevels[level.key])) {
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

    /**
     * Update the data indicator text (now optional since indicator may not exist)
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
        const selectedText = document.getElementById('selected-text');
        const dropdownOptions = document.getElementById('dropdown-options');
        
        if (select) {
            select.value = sensorId;
            this.selectedSensor = sensorId;
        }
        
        // Update custom dropdown display
        if (selectedText && sensorId) {
            const sensor = this.availableSensors.find(s => s.id === sensorId);
            if (sensor) {
                selectedText.textContent = sensor.displayName;
            }
        } else if (selectedText) {
            selectedText.textContent = 'Select a measuring point...';
        }
        
        // Update selected option styling
        if (dropdownOptions) {
            dropdownOptions.querySelectorAll('.dropdown-option').forEach(option => {
                option.classList.remove('selected');
            });
            if (sensorId) {
                const selectedOption = dropdownOptions.querySelector(`[data-value="${sensorId}"]`);
                if (selectedOption) {
                    selectedOption.classList.add('selected');
                }
            }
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
    bindDateInputChange(callback, currentDate) {
        const dateInput = document.getElementById('date-input');
        if (dateInput) {
            const handleDateSubmit = (e) => {
                const dateValue = e.target.value;
                if (dateValue) {
                    // Parse date components to avoid timezone issues
                    const [year, month, day] = dateValue.split('-').map(num => parseInt(num, 10));
                    
                    // Validate year range
                    if (year < DateSelectorConfig.VALIDATION.MIN_YEAR || year > DateSelectorConfig.VALIDATION.MAX_YEAR) {
                        // Reset to previous valid date
                        e.target.value = this.formatDate(currentDate);
                        
                        // Show user feedback
                        this.showError(`Date must be between ${DateSelectorConfig.VALIDATION.MIN_YEAR} and ${DateSelectorConfig.VALIDATION.MAX_YEAR}`);
                        setTimeout(() => {
                            this.showLoading(''); // Clear error message
                        }, 3000);
                        return;
                    }
                    
                    const newDate = new Date(year, month - 1, day); // month is 0-based
                    
                    if (!isNaN(newDate)) {
                        callback(newDate);
                        const prevYearBtn = document.getElementById('prev-year-btn');
                        const nextYearBtn = document.getElementById('next-year-btn');
                        this.updateButtonStates(prevYearBtn, nextYearBtn, newDate);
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
     * Bind year navigation buttons
     */
    bindYearNavigation(callback, getCurrentDate) {
        const prevYearBtn = document.getElementById('prev-year-btn');
        const nextYearBtn = document.getElementById('next-year-btn');

        if (prevYearBtn && nextYearBtn) {
            prevYearBtn.addEventListener('click', () => {
                const currentDate = getCurrentDate();
                const currentYear = currentDate.getFullYear();
                
                if (currentYear > DateSelectorConfig.VALIDATION.MIN_YEAR) {
                    const newDate = new Date(currentDate);
                    newDate.setFullYear(currentYear - 1);
                    callback(newDate);
                    this.updateButtonStates(prevYearBtn, nextYearBtn, newDate);
                }
            });
            
            nextYearBtn.addEventListener('click', () => {
                const currentDate = getCurrentDate();
                const currentYear = currentDate.getFullYear();
                
                if (currentYear < DateSelectorConfig.VALIDATION.MAX_YEAR) {
                    const newDate = new Date(currentDate);
                    newDate.setFullYear(currentYear + 1);
                    callback(newDate);
                    this.updateButtonStates(prevYearBtn, nextYearBtn, newDate);
                }
            });
            
            // Initial button state update
            this.updateButtonStates(prevYearBtn, nextYearBtn, getCurrentDate());
        }
    }

    updateButtonStates(prevYearBtn, nextYearBtn, currentDate) {
        const currentYear = currentDate.getFullYear();
        prevYearBtn.disabled = currentYear <= DateSelectorConfig.VALIDATION.MIN_YEAR;
        nextYearBtn.disabled = currentYear >= DateSelectorConfig.VALIDATION.MAX_YEAR;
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
