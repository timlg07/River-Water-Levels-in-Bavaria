/**
 * DateSelector Configuration
 * Contains all configuration constants and default values
 */
const DateSelectorConfig = {
    // Default measuring points (for fallback)
    DEFAULT_MEASURING_POINTS: [
        "Danube - Passau",
        "Danube - Regensburg", 
        "Danube - Kelheim",
        "Isar - Munich",
        "Main - Würzburg",
        "Inn - Rosenheim",
        "Lech - Augsburg",
        "Naab - Schwandorf"
    ],

    // API Endpoints
    API_ENDPOINTS: {
        WARNING_LEVELS: './data/warning_levels_per_station.json',
        DAILY_AVERAGES: './data/daily_averages_per_station.json',
        WATER_LEVELS: './data/aggregated-water-data/water_levels_{year}.json'
    },

    // DOM Element IDs
    DOM_IDS: {
        CONTAINER: 'date-selector',
        DATE_INPUT: 'date-input',
        ANIMATE_BTN: 'animate-btn',
        ANIMATE_TEXT: 'animate-text',
        MEASURING_POINTS: 'measuring-points',
        SENSOR_SEARCH: 'sensor-search',
        CALENDAR_GRID: 'calendar-grid',
        CALENDAR_TITLE: 'calendar-title',
        CALENDAR_LEGEND: 'calendar-legend',
        MONTH_LABELS: 'month-labels',
        DATA_INDICATOR: 'data-indicator',
        WATER_LEVEL_GRAPH: 'water-level-graph'
    },

    // CSS Classes
    CSS_CLASSES: {
        TOOLTIP: 'tooltip',
        CALENDAR_DAY: 'calendar-day',
        SELECTED_DATE: 'selected-date',
        OUTSIDE_YEAR: 'outside-year',
        LEGEND_ITEM: 'legend-item',
        LEGEND_COLOR: 'legend-color',
        ANIMATE_BUTTON: 'animate-button',
        LEVEL_PREFIX: 'level-',
        LEVEL_NORMAL: 'level-normal',
        LEVEL_NO_DATA: 'level-no-data',
        LEVEL_WARNING1: 'level-warning1',
        LEVEL_WARNING2: 'level-warning2',
        LEVEL_WARNING3: 'level-warning3',
        LEVEL_WARNING4: 'level-warning4'
    },

    // Animation Settings
    ANIMATION: {
        DEFAULT_INTERVAL: 800, // milliseconds
        PLAY_TEXT: '▶ Animate',
        PAUSE_TEXT: '⏸ Stop'
    },

    // Tooltip Settings
    TOOLTIP: {
        OFFSET: 10,
        FADE_DURATION: 200
    },

    // Calendar Settings
    CALENDAR: {
        WEEKS_PER_YEAR: 53,
        DAYS_PER_WEEK: 7,
        MONTH_NAMES: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                     'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
        WEEKDAY_LABELS: ['Mon', '', 'Wed', '', 'Fri', '', 'Sun']
    },

    // Warning Levels Configuration
    WARNING_LEVELS: {
        KEYS: ['meldestufe1', 'meldestufe2', 'meldestufe3', 'meldestufe4'],
        LABELS: ['Warning Level 1', 'Warning Level 2', 'Warning Level 3', 'Warning Level 4'],
        CLASS_NAMES: ['warning1', 'warning2', 'warning3', 'warning4'],
        LEVEL_MAPPING: [
            { key: 'meldestufe4', className: 'warning4', label: 'Warning Level 4' },
            { key: 'meldestufe3', className: 'warning3', label: 'Warning Level 3' },
            { key: 'meldestufe2', className: 'warning2', label: 'Warning Level 2' },
            { key: 'meldestufe1', className: 'warning1', label: 'Warning Level 1' }
        ]
    },

    // Data Processing Settings
    DATA_PROCESSING: {
        DEFAULT_YEAR: 2024,
        MIN_WATER_LEVEL: 100,
        MAX_WATER_LEVEL: 1000,
        SAMPLE_DATA_BASE_LEVEL: 180,
        SAMPLE_DATA_SEASONAL_VARIATION: 60,
        SAMPLE_DATA_DAILY_VARIATION: 20,
        SAMPLE_DATA_RANDOM_NOISE: 30
    },

    // Error Messages
    ERROR_MESSAGES: {
        CONTAINER_NOT_FOUND: 'DateSelector container element not found',
        FAILED_TO_LOAD_WARNING_LEVELS: 'Failed to load warning levels data',
        FAILED_TO_LOAD_DAILY_AVERAGES: 'Failed to load daily averages data',
        FAILED_TO_LOAD_WATER_DATA: 'Failed to load water data for year',
        NO_SENSORS_AVAILABLE: 'No sensors available',
        NO_MATCHING_SENSORS: 'No matching sensors found',
        INVALID_DATE: 'Invalid date provided',
        NO_DATA_FOR_SENSOR: 'No data found for selected sensor'
    },

    // Success Messages
    SUCCESS_MESSAGES: {
        WARNING_LEVELS_LOADED: 'Warning levels loaded successfully',
        DAILY_AVERAGES_LOADED: 'Daily averages loaded successfully',
        WATER_DATA_LOADED: 'Water data loaded successfully',
        SENSORS_EXTRACTED: 'Sensor information extracted successfully'
    },

    // Loading Messages
    LOADING_MESSAGES: {
        LOADING_SENSORS: 'Loading sensors...',
        LOADING_WATER_DATA: 'Loading water data...',
        LOADING_WARNING_LEVELS: 'Loading warning levels...',
        LOADING_DAILY_AVERAGES: 'Loading daily averages...',
        PROCESSING_DATA: 'Processing data...'
    },

    // Default Values
    DEFAULTS: {
        SELECTED_DATE: new Date(2024, 0, 1), // January 1, 2024 - using year, month (0-based), day
        CONTAINER_ID: 'date-selector',
        GRAPH_CONTAINER_ID: 'water-level-graph'
    },

    // Validation Rules
    VALIDATION: {
        MIN_YEAR: 1900,
        MAX_YEAR: 2100,
        DATE_FORMAT_REGEX: /^\d{4}-\d{2}-\d{2}$/,
        SENSOR_ID_REGEX: /^\d+$/
    },

    // Performance Settings
    PERFORMANCE: {
        DEBOUNCE_DELAY: 300, // milliseconds for search input debouncing
        MAX_SENSORS_IN_DROPDOWN: 1000,
        CACHE_DURATION: 5 * 60 * 1000 // 5 minutes in milliseconds
    },

    // Integration Settings
    INTEGRATION: {
        MAP_FUNCTIONS: {
            REFRESH_STATIONS: 'refreshWaterLevelStations',
            UPDATE_STATION_COLORS: 'updateStationColors',
            UPDATE_STATION_SELECTION: 'updateStationSelection'
        },
        WINDOW_VARIABLES: {
            DATE_SELECTOR: 'dateSelector',
            DATE_INPUT: 'dateInput'
        }
    }
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DateSelectorConfig;
}
