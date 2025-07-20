/**
 * Animation Controller
 * Handles date animation functionality
 */
class AnimationController {
    constructor(config = {}) {
        this.config = {
            interval: 800, // milliseconds between steps
            buttonId: 'animate-btn',
            buttonTextId: 'animate-text',
            playText: '▶ Animate',
            pauseText: '⏸ Stop',
            ...config
        };
        this.isAnimating = false;
        this.animationInterval = null;
        this.currentDate = new Date();
        this.onDateChangeCallback = null;
        this.onAnimationStateChangeCallback = null;
    }

    /**
     * Initialize animation controller
     */
    init() {
        this.bindEvents();
    }

    /**
     * Bind click events to animation button
     */
    bindEvents() {
        const animateBtn = document.getElementById(this.config.buttonId);
        if (animateBtn) {
            animateBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.toggle();
                animateBtn.classList.toggle('animating');
            });
        }
    }

    /**
     * Toggle animation on/off
     */
    toggle() {
        if (this.isAnimating) {
            this.stop();
        } else {
            this.start();
        }
    }

    /**
     * Start the animation
     */
    start() {
        if (this.isAnimating) return;
        
        this.isAnimating = true;
        const currentYear = this.currentDate.getFullYear();
        const endOfYear = new Date(currentYear, 11, 31); // December 31st
        
        // Start from current selected date
        let animationDate = new Date(this.currentDate);
        
        this.animationInterval = setInterval(() => {
            // Move to next day
            animationDate.setDate(animationDate.getDate() + 1);
            
            // Check if we've reached the end of the year
            if (animationDate > endOfYear) {
                animationDate = new Date(currentYear, 0, 1); // Reset to beginning of year
            }
            
            // Update the current date
            this.currentDate = new Date(animationDate);
            
            // Notify listeners
            if (this.onDateChangeCallback) {
                this.onDateChangeCallback(this.currentDate);
            }
        }, this.config.interval);

        this.updateButtonState();
        
        if (this.onAnimationStateChangeCallback) {
            this.onAnimationStateChangeCallback(true);
        }
    }

    /**
     * Stop the animation
     */
    stop() {
        if (this.animationInterval) {
            clearInterval(this.animationInterval);
            this.animationInterval = null;
        }
        this.isAnimating = false;
        this.updateButtonState();
        
        if (this.onAnimationStateChangeCallback) {
            this.onAnimationStateChangeCallback(false);
        }
    }

    /**
     * Update button text based on animation state
     */
    updateButtonState() {
        const animateBtn = document.getElementById(this.config.buttonId);
        const animateText = animateBtn?.querySelector('.animate-text');
        
        if (animateText) {
            animateText.textContent = this.isAnimating ? 
                this.config.pauseText : 
                this.config.playText;
        }
    }

    /**
     * Set the current date for animation
     */
    setCurrentDate(date) {
        this.currentDate = new Date(date);
    }

    /**
     * Set callback for date changes during animation
     */
    setOnDateChangeCallback(callback) {
        this.onDateChangeCallback = callback;
    }

    /**
     * Set callback for animation state changes
     */
    setOnAnimationStateChangeCallback(callback) {
        this.onAnimationStateChangeCallback = callback;
    }

    /**
     * Get current animation state
     */
    getIsAnimating() {
        return this.isAnimating;
    }

    /**
     * Get current date
     */
    getCurrentDate() {
        return this.currentDate;
    }

    /**
     * Set animation speed
     */
    setSpeed(intervalMs) {
        this.config.interval = intervalMs;
        
        // If currently animating, restart with new speed
        if (this.isAnimating) {
            this.stop();
            this.start();
        }
    }

    /**
     * Set date range for animation
     */
    setDateRange(startDate, endDate) {
        this.startDate = new Date(startDate);
        this.endDate = new Date(endDate);
    }

    /**
     * Reset animation to start date
     */
    reset() {
        if (this.startDate) {
            this.currentDate = new Date(this.startDate);
        }
        if (this.onDateChangeCallback) {
            this.onDateChangeCallback(this.currentDate);
        }
    }

    /**
     * Clean up resources
     */
    destroy() {
        this.stop();
        this.onDateChangeCallback = null;
        this.onAnimationStateChangeCallback = null;
    }
}
