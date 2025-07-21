/**
 * Calendar Component
 * Handles calendar rendering and date interactions
 */
class Calendar {
    constructor(config = {}) {
        this.config = {
            gridId: 'calendar-grid',
            monthLabelsId: 'month-labels',
            titleId: 'calendar-title',
            ...config
        };
        this.selectedDate = new Date();
        this.waterLevels = {};
        this.onDateClickCallback = null;
    }

    /**
     * Create the calendar grid for a specific year
     */
    createCalendar(year, waterLevels = {}, selectedDate = null) {
        const grid = document.getElementById(this.config.gridId);
        const monthLabels = document.getElementById(this.config.monthLabelsId);
        const calendarTitle = document.getElementById(this.config.titleId);
        
        if (!grid || !monthLabels || !calendarTitle) {
            console.error('Calendar: Required DOM elements not found');
            return;
        }

        this.waterLevels = waterLevels;
        this.selectedDate = selectedDate || this.selectedDate;
        
        // Update title
        calendarTitle.textContent = `Water Level History (${year})`;
        
        // Clear existing content
        grid.innerHTML = '';
        monthLabels.innerHTML = '';
        
        // Create month labels for the year
        this.createMonthLabels(year, monthLabels);
        
        // Create calendar grid (53 weeks x 7 days)
        this.createCalendarGrid(year, grid);
    }

    /**
     * Create month labels at the top of the calendar
     */
    createMonthLabels(year, monthLabelsContainer) {
        let lastMonth = '';
        for (let i = 0; i < 12; i++) {
            const monthStart = new Date(year, i, 1);
            const monthName = monthStart.toLocaleDateString('en', { month: 'short' });
            const monthLabel = document.createElement('div');
            monthLabel.className = 'month-label';

            monthLabel.textContent = monthName;
            monthLabelsContainer.appendChild(monthLabel);
            for (let j = 0; j < 3; j++) {
                const weekLabel = document.createElement('div');
                weekLabel.className = 'month-label';
                monthLabelsContainer.appendChild(weekLabel);
            }

        }
        // for (let i = 0; i < 53; i++) {
        //     const weekStart = new Date(year, 0, 1 + i * 7);
        //     const monthName = weekStart.toLocaleDateString('en', { month: 'short' });
            
        //     const monthLabel = document.createElement('div');
        //     monthLabel.className = 'month-label';
            
        //     if (monthName !== lastMonth) {
        //         monthLabel.textContent = monthName;
        //         lastMonth = monthName;
        //     }
            
        //     monthLabelsContainer.appendChild(monthLabel);
        // }
    }

    /**
     * Create the calendar grid with water level data
     */
    createCalendarGrid(year, gridContainer) {
        const firstDayOfYear = new Date(year, 0, 1);
        const firstMonday = new Date(firstDayOfYear);
        const dayOfWeek = firstDayOfYear.getDay();
        const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
        firstMonday.setDate(firstDayOfYear.getDate() - daysToMonday);
        
        for (let week = 0; week < 53; week++) {
            for (let day = 0; day < 7; day++) {
                const currentDate = new Date(firstMonday);
                currentDate.setDate(firstMonday.getDate() + week * 7 + day);
                
                const dayElement = this.createDayElement(currentDate, year);
                gridContainer.appendChild(dayElement);
            }
        }
    }

    /**
     * Create a single day element
     */
    createDayElement(currentDate, year) {
        const dayElement = document.createElement('div');
        dayElement.className = 'calendar-day';
        
        if (currentDate.getFullYear() === year) {
            const dateKey = this.formatDate(currentDate);
            const waterData = this.waterLevels[dateKey];
            
            if (waterData && waterData.level) {
                const level = waterData.level;
                
                // Handle both string and object level types
                if (typeof level === 'object' && level.isNormal) {
                    // Continuous normal level with deviation
                    dayElement.classList.add('level-normal');
                    dayElement.dataset.level = 'normal';
                    dayElement.dataset.deviation = level.deviation.toFixed(1);
                    
                    // Apply continuous color based on deviation
                    const color = this.calculateNormalColor(level.deviation);
                    dayElement.style.backgroundColor = color;
                } else {
                    // Standard warning levels or simple normal
                    const levelClass = typeof level === 'string' ? level : level.className;
                    dayElement.classList.add(`level-${levelClass}`);
                    dayElement.dataset.level = levelClass;
                }
                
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

            // Add click event listener
            dayElement.addEventListener('click', (e) => this.handleDayClick(e));
        } else {
            dayElement.classList.add('outside-year');
        }
        
        return dayElement;
    }

    /**
     * Handle click on a calendar day
     */
    handleDayClick(event) {
        if (event.target.classList.contains('calendar-day') && event.target.dataset.date) {
            const dateString = event.target.dataset.date;
            
            // Parse date components to avoid timezone issues
            const [year, month, day] = dateString.split('-').map(num => parseInt(num, 10));
            const clickedDate = new Date(year, month - 1, day); // month is 0-based
            
            this.selectedDate = clickedDate;
            this.updateSelectedDateHighlight();
            
            if (this.onDateClickCallback) {
                this.onDateClickCallback(this.formatDate(clickedDate));
            }
        }
    }

    /**
     * Update the visual highlight for the selected date
     */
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

    /**
     * Set the selected date and update highlight
     */
    setSelectedDate(date) {
        // Ensure we create a clean date without time components to avoid timezone issues
        if (typeof date === 'string') {
            const [year, month, day] = date.split('-').map(num => parseInt(num, 10));
            this.selectedDate = new Date(year, month - 1, day);
        } else {
            // If it's already a Date object, create a new clean date
            this.selectedDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        }
        this.updateSelectedDateHighlight();
    }

    /**
     * Set callback for date click events
     */
    setOnDateClickCallback(callback) {
        this.onDateClickCallback = callback;
    }

    /**
     * Update water levels data and refresh calendar
     */
    updateWaterLevels(waterLevels) {
        this.waterLevels = waterLevels;
        
        // Update existing day elements with new data
        const calendarDays = document.querySelectorAll('.calendar-day[data-date]');
        calendarDays.forEach(dayElement => {
            const dateKey = dayElement.dataset.date;
            const waterData = waterLevels[dateKey];
            
            // Clear previous level classes and inline styles
            dayElement.className = dayElement.className
                .replace(/level-\w+(-\w+)*(-\w+)*/g, '')
                .trim();
            dayElement.classList.add('calendar-day');
            dayElement.style.backgroundColor = ''; // Clear inline styles
            
            if (waterData && waterData.level) {
                const level = waterData.level;
                
                // Handle both string and object level types
                if (typeof level === 'object' && level.isNormal) {
                    // Continuous normal level with deviation
                    dayElement.classList.add('level-normal');
                    dayElement.dataset.level = 'normal';
                    dayElement.dataset.deviation = level.deviation.toFixed(1);
                    
                    // Apply continuous color based on deviation
                    const color = this.calculateNormalColor(level.deviation);
                    dayElement.style.backgroundColor = color;
                } else {
                    // Standard warning levels or simple normal
                    const levelClass = typeof level === 'string' ? level : level.className;
                    dayElement.classList.add(`level-${levelClass}`);
                    dayElement.dataset.level = levelClass;
                }
                
                dayElement.dataset.value = waterData.value.toFixed(1);
            } else {
                dayElement.classList.add('level-no-data');
                dayElement.dataset.level = 'no-data';
                dayElement.dataset.value = 'No data';
            }
        });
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
     * Get the current selected date
     */
    getSelectedDate() {
        return this.selectedDate;
    }

    /**
     * Get day element data for tooltip purposes
     */
    getDayElementData(element) {
        if (!element.classList.contains('calendar-day') || !element.dataset.date) {
            return null;
        }

        const date = element.dataset.date;
        const level = element.dataset.level;
        const value = element.dataset.value;

        const formattedDate = (() => {
            // Parse date string to avoid timezone issues
            const [year, month, day] = date.split('-').map(num => parseInt(num, 10));
            const dateObj = new Date(year, month - 1, day);
            return dateObj.toLocaleDateString('en', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        })();

        let levelText = level.charAt(0).toUpperCase() + level.slice(1).replace(/([0-9])/g, ' $1');
        if (level === 'no-data') {
            levelText = 'No Data';
        } else if (level === 'normal') {
            if (element.dataset.deviation) {
                const deviation = parseFloat(element.dataset.deviation);
                const sign = deviation >= 0 ? '+' : '';
                levelText = `Normal (${sign}${deviation.toFixed(1)}% from avg)`;
            } else {
                levelText = 'Normal';
            }
        }

        return {
            date,
            level,
            value,
            formattedDate,
            levelText
        };
    }
}
