/**
 * Refactored DateSelector Class
 * Main orchestrator that coordinates between all components
 */
class DateSelector {
    constructor(containerId) {
        this.containerId = containerId;
        this.container = document.getElementById(containerId);
        
        if (!this.container) {
            throw new Error(`DateSelector: Container element '${containerId}' not found`);
        }

        // Initialize state
        this.selectedDate = new Date(DateSelectorConfig.DEFAULTS.SELECTED_DATE);
        this.selectedSensor = null;
        this.waterLevels = {};
        
        // Initialize components
        this.dataService = new WaterDataService();
        this.calendar = new Calendar();
        this.tooltip = new Tooltip();
        this.animationController = new AnimationController();
        this.uiComponents = new UIComponents();
        this.waterLevelGraph = null; // Will be initialized when WaterLevelGraph is available
        
        this.init();
    }
    /**
     * Initialize all components and load data
     */
    async init() {
        try {
            // Create UI structure
            this.uiComponents.createHTML(this.containerId, this.selectedDate);
            
            // Initialize WaterLevelGraph if available
            if (typeof WaterLevelGraph !== 'undefined') {
                this.waterLevelGraph = new WaterLevelGraph();
            }
            
            // Setup component callbacks
            this.setupComponentCallbacks();
            
            // Bind events
            this.bindEvents();
            
            // Setup tooltip for calendar
            this.setupTooltip();
            
            // Load all data
            await this.loadAllData();
            
        } catch (error) {
            console.error('Error initializing DateSelector:', error);
        }
    }

    /**
     * Setup callbacks between components
     */
    setupComponentCallbacks() {
        // Calendar date selection callback
        this.calendar.setOnDateClickCallback((dateString) => {
            this.onDateSelected(dateString);
        });

        // Animation controller callbacks
        this.animationController.setCurrentDate(this.selectedDate);
        this.animationController.setOnDateChangeCallback((date) => {
            this.selectedDate = date;
            this.uiComponents.setDateInputValue(date);
            this.calendar.setSelectedDate(date);
            this.updateWaterLevelGraph();
            this.onDateSelected(this.dataService.formatDate(date));
        });

        // UI Components sensor change callback
        this.uiComponents.setOnSensorChangeCallback((sensorId) => {
            this.onMeasuringPointChanged(sensorId);
        });
    }

    /**
     * Setup tooltip functionality
     */
    setupTooltip() {
        this.tooltip.bindToContainer(
            '#calendar-grid',
            '.calendar-day[data-date]',
            (element) => this.calendar.getDayElementData(element)
        );
    }

    /**
     * Bind all event listeners
     */
    bindEvents() {
        // Date input change event
        this.uiComponents.bindDateInputChange((newDate) => {
            const currentYear = this.selectedDate.getFullYear();
            this.selectedDate = newDate;
            
            // If year changed, load new data
            if (newDate.getFullYear() !== currentYear) {
                this.loadWaterDataForYear(newDate.getFullYear());
            } else {
                this.calendar.setSelectedDate(newDate);
            }
            
            this.onDateSelected(this.dataService.formatDate(newDate));
        }, this.selectedDate);

        // Year navigation buttons
        this.uiComponents.bindYearNavigation((newDate) => {
            const currentYear = this.selectedDate.getFullYear();
            this.selectedDate = newDate;
            
            // Load new data for the new year
            this.loadWaterDataForYear(newDate.getFullYear());
            
            // Update date input to reflect the new date
            this.uiComponents.setDateInputValue(newDate);
            
            this.onDateSelected(this.dataService.formatDate(newDate));
        }, () => this.selectedDate);

        // Initialize animation controller
        this.animationController.init();
    }

    /**
     * Load all required data
     */
    async loadAllData() {
        this.uiComponents.showLoading('Loading data...');
        
        try {
            // Load warning levels and daily averages in parallel
            await Promise.all([
                this.dataService.loadWarningLevels(),
                this.dataService.loadDailyAverages()
            ]);
            
            // Load water data for current year
            await this.loadWaterDataForYear(this.selectedDate.getFullYear());
            this.uiComponents.initializeDropdown();
        
            
        } catch (error) {
            console.error('Error loading data:', error);
            this.uiComponents.showError('Error loading data');
        }
    }

    /**
     * Load water data for a specific year
     */
    async loadWaterDataForYear(year) {
        this.uiComponents.showLoading(`Loading water data for ${year}...`);
        
        const success = await this.dataService.loadWaterDataForYear(year);
        
        if (success) {
            const sensors = this.dataService.getAvailableSensors();
            
            // Select first sensor if none selected or current sensor not available
            if (!this.selectedSensor || !sensors.find(s => s.id === this.selectedSensor)) {
                this.selectedSensor = sensors.length > 0 ? sensors[0].id : null;
            }
            
            // Update UI with sensors
            this.uiComponents.populateSensorDropdown(sensors, this.selectedSensor);
            
            // Process data for selected sensor
            if (this.selectedSensor) {
                this.processCurrentSensorData();
            }
            
            // Update calendar title
            this.uiComponents.updateCalendarTitle(year);
            
            // Refresh map integration now that sensors are loaded
            window.dispatchEvent(new CustomEvent('waterDataLoaded'));
            
        } else {
            this.uiComponents.showError(`No data available for ${year}`);
        }
    }

    /**
     * Process water data for currently selected sensor
     */
    processCurrentSensorData() {
        if (!this.selectedSensor) return;
        
        const year = this.selectedDate.getFullYear();
        this.waterLevels = this.dataService.processWaterDataForSensor(this.selectedSensor, year);
        
        // Update calendar with new data
        this.calendar.createCalendar(year, this.waterLevels, this.selectedDate);
        
        // Update legend
        this.uiComponents.updateLegend(
            this.dataService.getWarningLevelsData(), 
            this.selectedSensor
        );
        
        // Update graph
        this.updateWaterLevelGraph();
        
        // Update two-week graph
        if (window.twoWeekWaterLevelGraph) {
            window.twoWeekWaterLevelGraph.initWithDateSelector();
        }
    }

    /**
     * Update water level graph
     */
    updateWaterLevelGraph() {
        if (this.waterLevelGraph) {
            this.waterLevelGraph.createWaterLevelGraph(
                this.waterLevels,
                this.selectedSensor,
                this.dataService.getAvailableSensors(),
                this.selectedDate,
                this.dataService.getDailyAveragesData(),
                (dateString) => this.onDateSelected(dateString),
                () => this.calendar.updateSelectedDateHighlight(),
                this.dataService.getWarningLevelsData()
            );
        }
    }
    /**
     * Handle date selection events
     */
    onDateSelected(dateString) {
        
        // Parse date components to avoid timezone issues
        const [year, month, day] = dateString.split('-').map(num => parseInt(num, 10));
        this.selectedDate = new Date(year, month - 1, day); // month is 0-based
        
        // Update UI components
        this.uiComponents.setDateInputValue(this.selectedDate);
        this.calendar.setSelectedDate(this.selectedDate);
        
        // Update animation controller
        this.animationController.setCurrentDate(this.selectedDate);
        
        // Update graph marker
        if (this.waterLevelGraph && this.waterLevelGraph.updateSelectedDateMarker) {
            this.waterLevelGraph.updateSelectedDateMarker(this.selectedDate);
        }
        
        // Update map integration
        window.dispatchEvent(new CustomEvent('dateSelected', {
            detail: {selectedDate: this.selectedDate}
        }));
        
        // Update two-week graph
        if (window.twoWeekWaterLevelGraph) {
            window.twoWeekWaterLevelGraph.initWithDateSelector();
        }
    }

    /**
     * Handle measuring point (sensor) selection changes
     */
    onMeasuringPointChanged(sensorId) {
        this.selectedSensor = sensorId;
        this.uiComponents.setSelectedSensor(sensorId);
        
        // Process data for new sensor
        this.processCurrentSensorData();
        
        // Update graph marker after sensor change
        setTimeout(() => {
            if (this.waterLevelGraph && this.waterLevelGraph.updateSelectedDateMarker) {
                this.waterLevelGraph.updateSelectedDateMarker(this.selectedDate);
            }
        }, 100);
        
        // Update map integration
        window.dispatchEvent(new CustomEvent('sensorChanged', {
            detail: {selectedSensorId: this.selectedSensor}
        }));
        
        // Update two-week graph
        if (window.twoWeekWaterLevelGraph) {
            window.twoWeekWaterLevelGraph.initWithDateSelector();
        }
    }

    /**
     * Get current state for external access
     */
    getCurrentState() {
        return {
            selectedDate: this.selectedDate,
            selectedSensor: this.selectedSensor,
            availableSensors: this.dataService.getAvailableSensors(),
            waterLevels: this.waterLevels,
            isAnimating: this.animationController.getIsAnimating()
        };
    }

    // Backward compatibility properties for map integration
    get availableSensors() {
        return this.dataService.getAvailableSensors();
    }

    get rawWaterData() {
        return this.dataService.getRawWaterData();
    }

    get warningLevelsData() {
        return this.dataService.getWarningLevelsData();
    }

    get dailyAveragesData() {
        return this.dataService.getDailyAveragesData();
    }

    // Backward compatibility method for warning level calculation
    getWarningLevel(waterLevelValue, sensorId, yearlyAverage = null) {
        return this.dataService.getWarningLevel(waterLevelValue, sensorId, yearlyAverage);
    }

    /**
     * Set selected date programmatically
     */
    setSelectedDate(date) {
        const newDate = new Date(date);
        const year = newDate.getFullYear();
        
        // Validate year range
        if (year < DateSelectorConfig.VALIDATION.MIN_YEAR || year > DateSelectorConfig.VALIDATION.MAX_YEAR) {
            console.warn(`Date year ${year} is outside valid range (${DateSelectorConfig.VALIDATION.MIN_YEAR}-${DateSelectorConfig.VALIDATION.MAX_YEAR}). Date not changed.`);
            return;
        }
        
        this.selectedDate = newDate;
        this.uiComponents.setDateInputValue(this.selectedDate);
        this.calendar.setSelectedDate(this.selectedDate);
        this.animationController.setCurrentDate(this.selectedDate);
        this.updateWaterLevelGraph();
    }

    /**
     * Set selected sensor programmatically
     */
    setSelectedSensor(sensorId) {
        this.onMeasuringPointChanged(sensorId);
    }

    /**
     * Start/stop animation
     */
    toggleAnimation() {
        this.animationController.toggle();
    }

    /**
     * Destroy and cleanup
     */
    destroy() {
        this.animationController.destroy();
        this.tooltip.destroy();
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    try {
        window.dateSelector = new DateSelector(DateSelectorConfig.DEFAULTS.CONTAINER_ID);
        
        // Set initial current year for date input (backward compatibility)
        const dateInput = document.getElementById(DateSelectorConfig.DOM_IDS.DATE_INPUT);
        if (dateInput) {
            dateInput.dataset.currentYear = window.dateSelector.selectedDate.getFullYear();
        }
        
    } catch (error) {
        console.error('Failed to initialize DateSelector:', error);
    }
});
