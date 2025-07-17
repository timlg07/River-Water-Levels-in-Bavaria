/**
 * Tooltip Component
 * Handles tooltip creation, positioning, and display
 */
class Tooltip {
    constructor(config = {}) {
        this.config = {
            className: 'tooltip',
            offset: 10,
            ...config
        };
        this.tooltip = null;
        this.isVisible = false;
        this.init();
    }

    /**
     * Initialize the tooltip element
     */
    init() {
        this.createTooltip();
    }

    /**
     * Create the tooltip DOM element
     */
    createTooltip() {
        this.tooltip = document.createElement('div');
        this.tooltip.className = this.config.className;
        document.body.appendChild(this.tooltip);
    }

    /**
     * Show tooltip with content at event position
     */
    show(content, event) {
        if (!this.tooltip) {
            this.createTooltip();
        }

        this.tooltip.innerHTML = content;
        this.tooltip.classList.add('visible');
        this.isVisible = true;
        this.updatePosition(event);
    }

    /**
     * Show tooltip for calendar day data
     */
    showForCalendarDay(dayData, event) {
        const content = `
            <strong>${dayData.formattedDate}</strong><br>
            Level: ${dayData.levelText}<br>
            ${dayData.value !== 'No data' ? `Value: ${dayData.value} cm` : 'No measurement data'}
        `;
        this.show(content, event);
    }

    /**
     * Update tooltip position based on mouse event
     */
    updatePosition(event) {
        if (!this.tooltip || !this.isVisible) return;

        const rect = this.tooltip.getBoundingClientRect();
        
        let left = event.pageX - rect.width / 2;
        let top = event.pageY - rect.height - this.config.offset;
        
        // Keep tooltip within viewport
        if (left < 5) {
            left = 5;
        }
        if (left + rect.width > window.innerWidth - 5) {
            left = window.innerWidth - rect.width - 5;
        }
        if (top < 5) {
            top = event.pageY + this.config.offset;
        }
        
        this.tooltip.style.left = left + 'px';
        this.tooltip.style.top = top + 'px';
    }

    /**
     * Hide the tooltip
     */
    hide() {
        if (this.tooltip) {
            this.tooltip.classList.remove('visible');
            this.isVisible = false;
        }
    }

    /**
     * Set custom content
     */
    setContent(content) {
        if (this.tooltip) {
            this.tooltip.innerHTML = content;
        }
    }

    /**
     * Check if tooltip is currently visible
     */
    getIsVisible() {
        return this.isVisible;
    }

    /**
     * Destroy the tooltip element
     */
    destroy() {
        if (this.tooltip && this.tooltip.parentNode) {
            this.tooltip.parentNode.removeChild(this.tooltip);
            this.tooltip = null;
            this.isVisible = false;
        }
    }

    /**
     * Add tooltip functionality to a container element
     */
    bindToContainer(containerSelector, itemSelector, getDataCallback) {
        const container = document.querySelector(containerSelector);
        if (!container) {
            console.error(`Tooltip: Container ${containerSelector} not found`);
            return;
        }

        // Mouseover event
        container.addEventListener('mouseover', (e) => {
            if (e.target.matches(itemSelector)) {
                const data = getDataCallback(e.target);
                if (data) {
                    this.showForCalendarDay(data, e);
                }
            }
        });

        // Mousemove event
        container.addEventListener('mousemove', (e) => {
            if (e.target.matches(itemSelector) && this.isVisible) {
                this.updatePosition(e);
            }
        });

        // Mouseout event
        container.addEventListener('mouseout', (e) => {
            if (e.target.matches(itemSelector)) {
                this.hide();
            }
        });
    }
}
