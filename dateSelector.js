// Date Selector with GitHub-style Calendar
class DateSelector {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.tooltip = null;
        this.selectedDate = new Date();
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
        
        this.waterLevels = this.generateSampleData();
        this.init();
    }
    
    init() {
        this.createHTML();
        this.createCalendar();
        this.createTooltip();
        this.bindEvents();
    }
    
    createHTML() {
        this.container.innerHTML = `
            <div class="date-selector-container">
                <div class="controls-row">
                    <div class="control-group">
                        <label for="date-input">Date:</label>
                        <input type="date" id="date-input" value="${this.formatDate(new Date())}" />
                    </div>
                    <div class="control-group">
                        <button type="button" id="animate-btn" class="animate-button">
                            <span class="animate-text">▶ Animate</span>
                        </button>
                    </div>
                    <div class="control-group">
                        <label for="measuring-points">Measuring Points:</label>
                        <select id="measuring-points">
                            ${this.measuringPoints.map(point => 
                                `<option value="${point}">${point}</option>`
                            ).join('')}
                        </select>
                    </div>
                </div>
                
                <div class="calendar-container">
                    <div class="calendar-title" id="calendar-title">Water Level History (${this.selectedDate.getFullYear()})</div>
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
    
    generateSampleData() {
        const data = {};
        const currentYear = this.selectedDate.getFullYear();
        
        // Generate data for the entire year
        for (let month = 0; month < 12; month++) {
            const daysInMonth = new Date(currentYear, month + 1, 0).getDate();
            for (let day = 1; day <= daysInMonth; day++) {
                const date = new Date(currentYear, month, day);
                const dateKey = this.formatDate(date);
                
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
                
                data[dateKey] = { level, value };
            }
        }
        
        return data;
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
            
            // Check if year changed - if so, regenerate data and calendar
            const newYear = this.selectedDate.getFullYear();
            const currentYear = new Date(dateInput.dataset.currentYear || new Date().getFullYear()).getFullYear();
            
            if (newYear !== currentYear) {
                this.waterLevels = this.generateSampleData();
                this.createCalendar();
            } else {
                this.updateSelectedDateHighlight();
            }
            
            dateInput.dataset.currentYear = newYear;
        });
        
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
    
    onMeasuringPointChanged(point) {
        console.log('Measuring point changed:', point);
        // Regenerate data for new measuring point
        this.waterLevels = this.generateSampleData();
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
        dateInput.dataset.currentYear = new Date().getFullYear();
    }
});
