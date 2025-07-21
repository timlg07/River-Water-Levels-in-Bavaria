/**
 * DateSelector Configuration
 * Contains all configuration constants and default values
 */
const DateSelectorConfig = {
    DEFAULTS: {
        SELECTED_DATE: new Date(2024, 0, 1),
        CONTAINER_ID: 'date-selector',
    },

    // Validation Rules
    VALIDATION: {
        MIN_YEAR: 1954,
        MAX_YEAR: 2024,
    },
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DateSelectorConfig;
}
