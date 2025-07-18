/**
 * Two Week Water Level Graph Component
 * Displays water level data for ±2 weeks around the selected date
 */
class TwoWeekWaterLevelGraph {
    constructor(containerId = 'two-week-water-level-graph') {
        this.containerId = containerId;
        this.currentGraphElements = {};
        this.tooltip = null;
        this.init();
    }
    
    init() {
        this.createGraphContainer();
        this.createGraphTooltip();
        
        // Try to initialize with data if available - add more delay to ensure DOM is ready
        setTimeout(() => {
            this.initWithDateSelector();
        }, 200);
    }
    
    createGraphContainer() {
        let graphContainer = document.getElementById(this.containerId);
        
        // Create container if it doesn't exist
        if (!graphContainer) {
            graphContainer = document.createElement('div');
            graphContainer.id = this.containerId;
            // Insert directly after the calendar container
            const calendarContainer = document.querySelector('.calendar-container');
            if (calendarContainer && calendarContainer.parentNode) {
                calendarContainer.parentNode.insertBefore(graphContainer, calendarContainer.nextSibling);
            } else {
                // Fallback: insert after the main date selector container
                const dateSelector = document.getElementById('date-selector');
                if (dateSelector && dateSelector.parentNode) {
                    dateSelector.parentNode.insertBefore(graphContainer, dateSelector.nextSibling);
                } else {
                    document.body.appendChild(graphContainer);
                }
            }
        }
        
        graphContainer.innerHTML = `
            <div class="two-week-water-level-graph-container">
                <div class="graph-header">
                    <h2 class="graph-title" id="two-week-graph-title">Two Week Water Level Detail</h2>
                    <p class="graph-subtitle" id="two-week-graph-subtitle">±2 weeks around selected date</p>
                </div>
                <div class="graph-content" id="two-week-graph-content">
                    <div class="graph-loading" id="two-week-graph-loading">Loading water level data...</div>
                    <div class="two-week-water-level-graph" id="two-week-water-level-graph-svg" style="display: none;"></div>
                    <div class="graph-stats" id="two-week-graph-stats" style="display: none;">
                        <div class="stat-item">
                            <span class="stat-value" id="two-week-stat-min">--</span>
                            <span class="stat-label">Minimum (cm)</span>
                        </div>
                        <div class="stat-item">
                            <span class="stat-value" id="two-week-stat-avg">--</span>
                            <span class="stat-label">Average (cm)</span>
                        </div>
                        <div class="stat-item">
                            <span class="stat-value" id="two-week-stat-max">--</span>
                            <span class="stat-label">Maximum (cm)</span>
                        </div>
                        <div class="stat-item">
                            <span class="stat-value" id="two-week-stat-measurements">--</span>
                            <span class="stat-label">Measurements</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        
        
        // Verify elements exist after creation
        const elementsToCheck = [
            'two-week-graph-title',
            'two-week-graph-subtitle', 
            'two-week-graph-loading',
            'two-week-water-level-graph-svg',
            'two-week-graph-stats',
            'two-week-stat-min',
            'two-week-stat-avg',
            'two-week-stat-max',
            'two-week-stat-measurements'
        ];
        
        elementsToCheck.forEach(id => {
            const element = document.getElementById(id);
            if (!element) {
                console.error(`TwoWeekGraph: Element ${id} not found after creation`);
            }
        });
    }
    
    /**
     * Create the two week water level graph
     */
    createTwoWeekGraph(waterLevels, selectedSensor, availableSensors, selectedDate, warningLevelsData) {
        if (!selectedSensor || Object.keys(waterLevels || {}).length === 0) {
            this.showGraphNoData();
            return;
        }
        
        const sensorInfo = availableSensors.find(s => s.id === selectedSensor);
        const sensorName = sensorInfo ? sensorInfo.displayName : selectedSensor;
        
        // Update graph title
        const graphTitle = document.getElementById('two-week-graph-title');
        const graphSubtitle = document.getElementById('two-week-graph-subtitle');
        if (graphTitle) graphTitle.textContent = `Two Week Water Level Detail`;
        if (graphSubtitle) graphSubtitle.textContent = `${sensorName} - ±2 weeks around ${selectedDate.toLocaleDateString()}`;
        
        // Prepare data for the two week period
        const twoWeekData = this.prepareTwoWeekData(waterLevels, selectedDate, warningLevelsData, selectedSensor);
        
        if (twoWeekData.length === 0) {
            this.showGraphNoData();
            return;
        }
        
        // Update statistics with animation
        this.updateGraphStats(twoWeekData);
        
        // Check if this is an update (graph already exists) or initial creation
        const svgElement = document.getElementById('two-week-water-level-graph-svg');
        const existingGraph = svgElement && svgElement.querySelector('svg');
        
        if (existingGraph) {
            // Animate transition to new data
            this.animateGraphTransition(twoWeekData, sensorName, selectedDate, warningLevelsData, selectedSensor);
        } else {
            // Create the D3 visualization for the first time
            this.renderTwoWeekGraph(twoWeekData, sensorName, selectedDate, warningLevelsData, selectedSensor);
            
            // Show graph and hide loading with fade in animation
            this.showGraphWithAnimation();
        }
    }
    
    /**
     * Show graph with smooth D3 fade-in animation
     */
    showGraphWithAnimation() {
        const loadingElement = document.getElementById('two-week-graph-loading');
        const svgElement = document.getElementById('two-week-water-level-graph-svg');
        const statsElement = document.getElementById('two-week-graph-stats');
        
        // Hide loading immediately
        if (loadingElement) loadingElement.style.display = 'none';
        
        // Show elements but make them invisible for D3 animation
        if (svgElement) svgElement.style.display = 'block';
        if (statsElement) statsElement.style.display = 'flex';
        
        // Use D3 to animate the SVG container
        if (svgElement) {
            d3.select(svgElement)
                .style('opacity', 0)
                .style('transform', 'translateY(10px)')
                .transition()
                .duration(400)
                .ease(d3.easeQuadOut)
                .style('opacity', 1)
                .style('transform', 'translateY(0px)');
        }
        
        // Use D3 to animate the stats container
        if (statsElement) {
            d3.select(statsElement)
                .style('opacity', 0)
                .style('transform', 'translateY(10px)')
                .transition()
                .duration(400)
                .delay(100)
                .ease(d3.easeQuadOut)
                .style('opacity', 1)
                .style('transform', 'translateY(0px)');
        }
        
        // Animate individual graph elements
        this.animateGraphElementsIn();
    }
    
    /**
     * Animate individual graph elements when first creating the graph
     */
    animateGraphElementsIn() {
        const container = document.getElementById('two-week-water-level-graph-svg');
        if (!container) return;
        
        const svg = d3.select(container).select('svg');
        if (svg.empty()) return;
        
        const g = svg.select('g');
        
        // Animate grid lines
        g.selectAll('.grid-line')
            .style('opacity', 0)
            .transition()
            .duration(300)
            .delay((d, i) => i * 20)
            .ease(d3.easeQuadOut)
            .style('opacity', 1);
        
        // Animate warning level lines
        g.selectAll('.warning-level-line')
            .style('opacity', 0)
            .style('stroke-dashoffset', '20px')
            .transition()
            .duration(500)
            .delay(200)
            .ease(d3.easeQuadOut)
            .style('opacity', 0.8)
            .style('stroke-dashoffset', '0px');
        
        // Animate warning level labels
        g.selectAll('.warning-level-label, .warning-level-label-bg')
            .style('opacity', 0)
            .transition()
            .duration(300)
            .delay(400)
            .ease(d3.easeQuadOut)
            .style('opacity', 1);
        
        // Animate main water line with path drawing effect
        const waterLine = g.select('.two-week-water-line');
        if (!waterLine.empty()) {
            const totalLength = waterLine.node().getTotalLength();
            waterLine
                .style('stroke-dasharray', totalLength + ' ' + totalLength)
                .style('stroke-dashoffset', totalLength)
                .style('opacity', 1)
                .transition()
                .duration(800)
                .delay(300)
                .ease(d3.easeQuadInOut)
                .style('stroke-dashoffset', 0)
                .on('end', function() {
                    // Remove dash array after animation
                    d3.select(this).style('stroke-dasharray', 'none');
                });
        }
        
        // Animate data points with staggered entrance
        g.selectAll('.data-point')
            .style('opacity', 0)
            .attr('r', 0)
            .transition()
            .duration(400)
            .delay((d, i) => 600 + i * 50)
            .ease(d3.easeBackOut.overshoot(1.2))
            .style('opacity', 1)
            .attr('r', d => d.isSelectedDate ? 6 : 3);
        
        // Animate selected date line
        g.select('.selected-date-line')
            .style('opacity', 0)
            .transition()
            .duration(400)
            .delay(800)
            .ease(d3.easeQuadOut)
            .style('opacity', 0.7);
        
        // Animate axes
        g.selectAll('.axis')
            .style('opacity', 0)
            .transition()
            .duration(400)
            .delay(100)
            .ease(d3.easeQuadOut)
            .style('opacity', 1);
        
        // Animate axis labels
        g.selectAll('.axis-label')
            .style('opacity', 0)
            .transition()
            .duration(400)
            .delay(500)
            .ease(d3.easeQuadOut)
            .style('opacity', 1);
        
        // Animate legend
        g.select('.two-week-graph-legend')
            .style('opacity', 0)
            .style('transform', 'translateX(20px)')
            .transition()
            .duration(400)
            .delay(700)
            .ease(d3.easeQuadOut)
            .style('opacity', 1)
            .style('transform', 'translateX(0px)');
    }
    
    /**
     * Animate transition between different data sets
     */
    animateGraphTransition(data, sensorName, selectedDate, warningLevelsData, selectedSensor) {
        const container = document.getElementById('two-week-water-level-graph-svg');
        if (!container) return;
        
        const svg = d3.select(container).select('svg');
        if (svg.empty()) {
            // Fallback to regular render if no existing SVG
            this.renderTwoWeekGraph(data, sensorName, selectedDate, warningLevelsData, selectedSensor);
            return;
        }
        
        // Store current data for comparison
        this.currentData = data;
        
        // Get scales and dimensions (reuse from renderTwoWeekGraph)
        const margin = { top: 20, right: 120, bottom: 80, left: 80 };
        const containerWidth = Math.min(container.offsetWidth || 800, 900);
        const width = containerWidth - margin.left - margin.right;
        const height = 350 - margin.top - margin.bottom;
        
        const g = svg.select('g');
        
        // Get warning level values for domain calculation
        const warningLevelValues = this.getWarningLevelValues(warningLevelsData, selectedSensor);
        
        // Create new scales
        const xScale = d3.scaleTime()
            .domain(d3.extent(data, d => d.date))
            .range([0, width]);
        
        const dataExtent = d3.extent(data, d => d.value);
        const yMin = Math.min(dataExtent[0] || 0, ...warningLevelValues);
        const yMax = Math.max(dataExtent[1] || 0, ...warningLevelValues);
        const padding = (yMax - yMin) * 0.1;
        
        const yScale = d3.scaleLinear()
            .domain([yMin - padding, yMax + padding])
            .nice()
            .range([height, 0]);
        
        // Create line generator
        const line = d3.line()
            .x(d => xScale(d.date))
            .y(d => yScale(d.value))
            .curve(d3.curveMonotoneX);
        
        // Animate main line transition with morphing effect
        const waterLine = g.select('.two-week-water-line');
        if (!waterLine.empty()) {
            waterLine
                .transition()
                .duration(600)
                .ease(d3.easeQuadInOut)
                .attr('d', line(data))
                .style('stroke-width', '4px')
                .transition()
                .duration(200)
                .ease(d3.easeQuadOut)
                .style('stroke-width', '3px');
        }
        
        // Enhanced data points animation with better enter/exit/update pattern
        const points = g.selectAll('.data-point')
            .data(data, d => d.dateStr);
        
        // Remove old points with shrinking animation
        points.exit()
            .transition()
            .duration(300)
            .ease(d3.easeQuadIn)
            .attr('r', 0)
            .style('opacity', 0)
            .remove();
        
        // Add new points with growing animation
        const newPoints = points.enter()
            .append('circle')
            .attr('class', 'data-point')
            .attr('cx', d => xScale(d.date))
            .attr('cy', d => yScale(d.value))
            .attr('r', 0)
            .style('fill', d => d.color)
            .style('stroke', 'white')
            .style('stroke-width', d => d.isSelectedDate ? 3 : 1)
            .style('cursor', 'pointer')
            .style('opacity', 0)
            .on('mouseover', (event, d) => {
                this.showGraphTooltip(event, d);
                // Add hover effect
                d3.select(event.target)
                    .transition()
                    .duration(150)
                    .attr('r', d => (d.isSelectedDate ? 8 : 5));
            })
            .on('mouseout', (event, d) => {
                this.hideGraphTooltip();
                // Remove hover effect
                d3.select(event.target)
                    .transition()
                    .duration(150)
                    .attr('r', d => (d.isSelectedDate ? 6 : 3));
            });
        
        // Animate new points in with staggered effect
        newPoints
            .transition()
            .duration(400)
            .delay((d, i) => i * 30 + 200)
            .ease(d3.easeBackOut.overshoot(1.1))
            .attr('r', d => d.isSelectedDate ? 6 : 3)
            .style('opacity', 1);
        
        // Update existing points with smooth transitions
        points
            .transition()
            .duration(500)
            .ease(d3.easeQuadInOut)
            .attr('cx', d => xScale(d.date))
            .attr('cy', d => yScale(d.value))
            .style('fill', d => d.color)
            .attr('r', d => d.isSelectedDate ? 6 : 3)
            .style('stroke-width', d => d.isSelectedDate ? 3 : 1);
        
        // Update selected date line with smooth transition
        const selectedData = data.find(d => d.isSelectedDate);
        const selectedDateLineColor = selectedData ? selectedData.color : '#ff6b6b';
        const selectedDateX = xScale(selectedDate);
        
        const selectedDateLine = g.select('.selected-date-line');
        if (!selectedDateLine.empty()) {
            selectedDateLine
                .transition()
                .duration(500)
                .ease(d3.easeQuadInOut)
                .attr('x1', selectedDateX)
                .attr('x2', selectedDateX)
                .style('stroke', selectedDateLineColor)
                .style('opacity', 0.9)
                .transition()
                .duration(200)
                .ease(d3.easeQuadOut)
                .style('opacity', 0.7);
        }
        
        // Update axes with smooth transitions
        const xAxis = g.selectAll('.axis').filter(function() {
            return d3.select(this).attr('transform') === `translate(0,${height})`;
        });
        const yAxis = g.selectAll('.axis').filter(function() {
            return !d3.select(this).attr('transform') || d3.select(this).attr('transform') === 'translate(0,0)';
        });
        
        xAxis.transition()
            .duration(500)
            .ease(d3.easeQuadInOut)
            .call(d3.axisBottom(xScale).tickFormat(d3.timeFormat('%m/%d')));
        
        yAxis.transition()
            .duration(500)
            .ease(d3.easeQuadInOut)
            .call(d3.axisLeft(yScale));
        
        // Animate grid line updates
        const verticalGridLines = g.selectAll('.grid-line').filter(function() {
            return d3.select(this).attr('y1') === '0';
        });
        const horizontalGridLines = g.selectAll('.grid-line').filter(function() {
            return d3.select(this).attr('y1') !== '0';
        });
        
        verticalGridLines.transition()
            .duration(500)
            .ease(d3.easeQuadInOut)
            .attr('x1', d => xScale(d))
            .attr('x2', d => xScale(d));
        
        horizontalGridLines.transition()
            .duration(500)
            .ease(d3.easeQuadInOut)
            .attr('y1', d => yScale(d))
            .attr('y2', d => yScale(d));
        
        // Re-render warning level lines and legend with smooth transitions
        const warningLevelElements = g.selectAll('.warning-level-line, .warning-level-label, .warning-level-label-bg');
        
        // Fade out old warning level elements
        warningLevelElements
            .transition()
            .duration(250)
            .ease(d3.easeQuadIn)
            .style('opacity', 0)
            .remove();
        
        // Add new warning level lines after a short delay
        setTimeout(() => {
            this.addWarningLevelLines(g, yScale, width, warningLevelsData, selectedSensor);
            
            // Animate new warning level elements in
            g.selectAll('.warning-level-line')
                .style('opacity', 0)
                .style('stroke-dashoffset', '10px')
                .transition()
                .duration(400)
                .ease(d3.easeQuadOut)
                .style('opacity', 0.8)
                .style('stroke-dashoffset', '0px');
            
            g.selectAll('.warning-level-label, .warning-level-label-bg')
                .style('opacity', 0)
                .transition()
                .duration(300)
                .delay(200)
                .ease(d3.easeQuadOut)
                .style('opacity', 1);
        }, 250);
        
        // Handle legend transition
        const existingLegend = g.select('.two-week-graph-legend');
        if (!existingLegend.empty()) {
            existingLegend
                .transition()
                .duration(250)
                .ease(d3.easeQuadIn)
                .style('opacity', 0)
                .style('transform', 'translateX(10px)')
                .remove();
        }
        
        // Add new legend after delay
        setTimeout(() => {
            this.addLegend(g, width, height, warningLevelsData, selectedSensor, data);
            
            // Animate legend in
            g.select('.two-week-graph-legend')
                .style('opacity', 0)
                .style('transform', 'translateX(10px)')
                .transition()
                .duration(400)
                .delay(100)
                .ease(d3.easeQuadOut)
                .style('opacity', 1)
                .style('transform', 'translateX(0px)');
        }, 250);
    }
    
    /**
     * Prepare data for ±2 weeks around selected date
     */
    prepareTwoWeekData(waterLevels, selectedDate, warningLevelsData, selectedSensor) {
        const data = [];
        
        // Calculate date range (±2 weeks = ±14 days)
        const startDate = new Date(selectedDate);
        startDate.setDate(startDate.getDate() - 14);
        
        const endDate = new Date(selectedDate);
        endDate.setDate(endDate.getDate() + 14);
        
        // Convert waterLevels object to array and filter by date range
        Object.entries(waterLevels).forEach(([dateStr, levelData]) => {
            const dataDate = new Date(dateStr);
            
            // Check if date is within our range
            if (dataDate >= startDate && dataDate <= endDate) {
                let value;
                
                // Handle different data formats
                if (typeof levelData === 'object' && levelData !== null) {
                    value = levelData.value;
                } else {
                    value = levelData;
                }
                
                if (value !== null && value !== undefined && !isNaN(value)) {
                    const isSelected = this.isSameDate(dataDate, selectedDate);
                    data.push({
                        date: dataDate,
                        value: parseFloat(value),
                        dateStr: dateStr,
                        isSelectedDate: isSelected,
                        color: isSelected ? this.getWarningLevelColor(value, warningLevelsData, selectedSensor) : '#0366d6'
                    });
                }
            }
        });
        
        // Sort by date
        data.sort((a, b) => a.date - b.date);
        
        return data;
    }
    
    /**
     * Get warning level color for a specific water level value
     */
    getWarningLevelColor(value, warningLevelsData, selectedSensor) {
        if (!warningLevelsData || !selectedSensor || !warningLevelsData.sensors || !warningLevelsData.sensors[selectedSensor]) {
            return '#0366d6'; // Default blue
        }
        
        const sensorWarningLevels = warningLevelsData.sensors[selectedSensor].warningLevels;
        if (!sensorWarningLevels) {
            return '#0366d6'; // Default blue
        }
        
        // Check warning levels from highest to lowest
        if (sensorWarningLevels.meldestufe4 !== null && value >= sensorWarningLevels.meldestufe4) {
            return '#F44336'; // Red - Level 4
        } else if (sensorWarningLevels.meldestufe3 !== null && value >= sensorWarningLevels.meldestufe3) {
            return '#FF5722'; // Deep Orange - Level 3
        } else if (sensorWarningLevels.meldestufe2 !== null && value >= sensorWarningLevels.meldestufe2) {
            return '#FF9800'; // Orange - Level 2
        } else if (sensorWarningLevels.meldestufe1 !== null && value >= sensorWarningLevels.meldestufe1) {
            return '#FFC107'; // Yellow - Level 1
        }
        
        return '#0366d6'; // Default blue - below warning levels
    }

    /**
     * Check if two dates are the same day
     */
    isSameDate(date1, date2) {
        return date1.getFullYear() === date2.getFullYear() &&
               date1.getMonth() === date2.getMonth() &&
               date1.getDate() === date2.getDate();
    }
    
    /**
     * Update graph statistics
     */
    updateGraphStats(data) {
        if (data.length === 0) return;
        
        const values = data.map(d => d.value);
        const min = Math.min(...values);
        const max = Math.max(...values);
        const avg = values.reduce((a, b) => a + b, 0) / values.length;
        
        // Use safe element selection
        const minElement = document.getElementById('two-week-stat-min');
        const avgElement = document.getElementById('two-week-stat-avg');
        const maxElement = document.getElementById('two-week-stat-max');
        const measurementsElement = document.getElementById('two-week-stat-measurements');
        
        if (minElement) minElement.textContent = min.toFixed(1);
        if (avgElement) avgElement.textContent = avg.toFixed(1);
        if (maxElement) maxElement.textContent = max.toFixed(1);
        if (measurementsElement) measurementsElement.textContent = data.length;
        
        
    }
    
    /**
     * Render the two week graph using D3
     */
    renderTwoWeekGraph(data, sensorName, selectedDate, warningLevelsData, selectedSensor) {
        const container = document.getElementById('two-week-water-level-graph-svg');
        if (!container) {
            console.error('TwoWeekGraph: Container element not found');
            return;
        }
        
        container.innerHTML = ''; // Clear previous graph
        
        
        
        // Set up dimensions
        const margin = { top: 20, right: 120, bottom: 80, left: 80 };
        const containerWidth = Math.min(container.offsetWidth || 800, 900); // Limit max width
        const width = containerWidth - margin.left - margin.right;
        const height = 350 - margin.top - margin.bottom; // Slightly smaller height
        
        // Create SVG
        const svg = d3.select(container)
            .append('svg')
            .attr('width', containerWidth)
            .attr('height', 430);
            
        const g = svg.append('g')
            .attr('transform', `translate(${margin.left},${margin.top})`);
        
        // Get warning level values to include in domain calculation
        const warningLevelValues = this.getWarningLevelValues(warningLevelsData, selectedSensor);
        
        // Create scales
        const xScale = d3.scaleTime()
            .domain(d3.extent(data, d => d.date))
            .range([0, width]);
        
        // Calculate y-domain including warning levels
        const dataExtent = d3.extent(data, d => d.value);
        const yMin = Math.min(dataExtent[0] || 0, ...warningLevelValues);
        const yMax = Math.max(dataExtent[1] || 0, ...warningLevelValues);
        
        // Add some padding to the domain
        const padding = (yMax - yMin) * 0.1;
        
        const yScale = d3.scaleLinear()
            .domain([yMin - padding, yMax + padding])
            .nice()
            .range([height, 0]);
        
        // Create line generator
        const line = d3.line()
            .x(d => xScale(d.date))
            .y(d => yScale(d.value))
            .curve(d3.curveMonotoneX);
        
        // Add grid lines
        g.selectAll('.grid-line-x')
            .data(xScale.ticks(8))
            .enter()
            .append('line')
            .attr('class', 'grid-line')
            .attr('x1', d => xScale(d))
            .attr('x2', d => xScale(d))
            .attr('y1', 0)
            .attr('y2', height)
            .style('stroke', '#e1e5e9')
            .style('stroke-width', '1px');
            
        g.selectAll('.grid-line-y')
            .data(yScale.ticks(6))
            .enter()
            .append('line')
            .attr('class', 'grid-line')
            .attr('x1', 0)
            .attr('x2', width)
            .attr('y1', d => yScale(d))
            .attr('y2', d => yScale(d))
            .style('stroke', '#e1e5e9')
            .style('stroke-width', '1px');
        
        // Add warning level lines
        this.addWarningLevelLines(g, yScale, width, warningLevelsData, selectedSensor);
        
        // Add main water level line
        g.append('path')
            .datum(data)
            .attr('class', 'two-week-water-line')
            .attr('d', line)
            .style('fill', 'none')
            .style('stroke', '#0366d6')
            .style('stroke-width', '3px');
        
        // Add data points
        g.selectAll('.data-point')
            .data(data)
            .enter()
            .append('circle')
            .attr('class', 'data-point')
            .attr('cx', d => xScale(d.date))
            .attr('cy', d => yScale(d.value))
            .attr('r', d => d.isSelectedDate ? 6 : 3)
            .style('fill', d => d.color) // Use the warning level color
            .style('stroke', 'white')
            .style('stroke-width', d => d.isSelectedDate ? 3 : 1)
            .style('cursor', 'pointer')
            .on('mouseover', (event, d) => {
                this.showGraphTooltip(event, d);
            })
            .on('mouseout', () => {
                this.hideGraphTooltip();
            });
        
        // Add selected date vertical line (use the same color as the selected point)
        const selectedData = data.find(d => d.isSelectedDate);
        const selectedDateLineColor = selectedData ? selectedData.color : '#ff6b6b';
        const selectedDateX = xScale(selectedDate);
        g.append('line')
            .attr('class', 'selected-date-line')
            .attr('x1', selectedDateX)
            .attr('x2', selectedDateX)
            .attr('y1', 0)
            .attr('y2', height)
            .style('stroke', selectedDateLineColor)
            .style('stroke-width', '2px')
            .style('stroke-dasharray', '5,5')
            .style('opacity', 0.7);
        
        // Add axes
        g.append('g')
            .attr('class', 'axis')
            .attr('transform', `translate(0,${height})`)
            .call(d3.axisBottom(xScale)
                .tickFormat(d3.timeFormat('%m/%d')))
            .selectAll('text')
            .style('font-size', '12px')
            .attr('transform', 'rotate(-45)')
            .style('text-anchor', 'end');
        
        g.append('g')
            .attr('class', 'axis')
            .call(d3.axisLeft(yScale))
            .selectAll('text')
            .style('font-size', '12px');
        
        // Add axis labels
        g.append('text')
            .attr('class', 'axis-label')
            .attr('transform', 'rotate(-90)')
            .attr('y', 0 - margin.left)
            .attr('x', 0 - (height / 2))
            .attr('dy', '1em')
            .style('text-anchor', 'middle')
            .style('font-size', '14px')
            .style('fill', '#24292f')
            .text('Water Level (cm)');
        
        g.append('text')
            .attr('class', 'axis-label')
            .attr('transform', `translate(${width / 2}, ${height + margin.bottom - 10})`)
            .style('text-anchor', 'middle')
            .style('font-size', '14px')
            .style('fill', '#24292f')
            .text('Date');
        
        // Add legend
        this.addLegend(g, width, height, warningLevelsData, selectedSensor, data);
    }
    
    /**
     * Get warning level values for domain calculation
     */
    getWarningLevelValues(warningLevelsData, selectedSensor) {
        const values = [];
        
        if (!warningLevelsData || !selectedSensor || !warningLevelsData.sensors || !warningLevelsData.sensors[selectedSensor]) {
            return values;
        }
        
        const sensorWarningLevels = warningLevelsData.sensors[selectedSensor].warningLevels;
        if (!sensorWarningLevels) {
            return values;
        }
        
        // Extract all valid warning level values
        ['meldestufe1', 'meldestufe2', 'meldestufe3', 'meldestufe4'].forEach(key => {
            const value = sensorWarningLevels[key];
            if (value !== null && value !== undefined && !isNaN(value)) {
                values.push(parseFloat(value));
            }
        });
        
        return values;
    }
    
    /**
     * Add warning level lines to the graph
     */
    addWarningLevelLines(g, yScale, width, warningLevelsData, selectedSensor) {
        if (!warningLevelsData || !selectedSensor || !warningLevelsData.sensors || !warningLevelsData.sensors[selectedSensor]) {
            return;
        }
        
        const sensorWarningLevels = warningLevelsData.sensors[selectedSensor].warningLevels;
        if (!sensorWarningLevels) {
            return;
        }
        
        // Define warning level configuration with colors
        const warningLevelConfig = [
            { 
                key: 'meldestufe1', 
                label: 'Warning Level 1',
                color: '#FFC107', // Yellow
                dashArray: '8,4'
            },
            { 
                key: 'meldestufe2', 
                label: 'Warning Level 2',
                color: '#FF9800', // Orange
                dashArray: '8,4'
            },
            { 
                key: 'meldestufe3', 
                label: 'Warning Level 3',
                color: '#FF5722', // Deep Orange
                dashArray: '8,4'
            },
            { 
                key: 'meldestufe4', 
                label: 'Warning Level 4',
                color: '#F44336', // Red
                dashArray: '8,4'
            }
        ];
        
        // Add warning level lines
        warningLevelConfig.forEach(config => {
            const levelValue = sensorWarningLevels[config.key];
            if (levelValue !== null && levelValue !== undefined && !isNaN(levelValue)) {
                // Add the warning level line
                g.append('line')
                    .attr('class', `warning-level-line ${config.key}`)
                    .attr('x1', 0)
                    .attr('x2', width)
                    .attr('y1', yScale(levelValue))
                    .attr('y2', yScale(levelValue))
                    .style('stroke', config.color)
                    .style('stroke-width', '2px')
                    .style('stroke-dasharray', config.dashArray)
                    .style('opacity', 0.8);
                
                // Add label for the warning level
                g.append('text')
                    .attr('class', `warning-level-label ${config.key}`)
                    .attr('x', width - 5)
                    .attr('y', yScale(levelValue) - 5)
                    .attr('text-anchor', 'end')
                    .style('font-size', '11px')
                    .style('font-weight', 'bold')
                    .style('fill', config.color)
                    .text(`${config.label} (${levelValue} cm)`);
                
                // Add background rect for better text readability
                const textElement = g.select(`.warning-level-label.${config.key}`);
                const bbox = textElement.node().getBBox();
                
                g.insert('rect', `.warning-level-label.${config.key}`)
                    .attr('class', `warning-level-label-bg ${config.key}`)
                    .attr('x', bbox.x - 2)
                    .attr('y', bbox.y - 1)
                    .attr('width', bbox.width + 4)
                    .attr('height', bbox.height + 2)
                    .style('fill', 'white')
                    .style('fill-opacity', 0.9)
                    .style('stroke', config.color)
                    .style('stroke-width', '1px')
                    .style('stroke-opacity', 0.3);
            }
        });
    }
    
    /**
     * Add legend to the graph
     */
    addLegend(g, width, height, warningLevelsData, selectedSensor, data) {
        const legend = g.append('g')
            .attr('class', 'two-week-graph-legend')
            .attr('transform', `translate(${width + 10}, 20)`);
        
        let legendYOffset = 0;
        
        // Add current data line legend
        const currentLegend = legend.append('g')
            .attr('transform', `translate(0, ${legendYOffset})`);
        
        currentLegend.append('line')
            .attr('x1', 0)
            .attr('x2', 20)
            .attr('y1', 0)
            .attr('y2', 0)
            .style('stroke', '#0366d6')
            .style('stroke-width', '3px');
        
        currentLegend.append('text')
            .attr('x', 25)
            .attr('y', 0)
            .attr('dy', '0.35em')
            .style('font-size', '12px')
            .style('fill', '#24292f')
            .text('Water Level');
        
        legendYOffset += 20;
        
        // Add selected date legend
        const selectedData = data.find(d => d.isSelectedDate);
        const selectedDateColor = selectedData ? selectedData.color : '#ff6b6b';
        
        const selectedDateLegend = legend.append('g')
            .attr('transform', `translate(0, ${legendYOffset})`);
        
        selectedDateLegend.append('circle')
            .attr('cx', 10)
            .attr('cy', 0)
            .attr('r', 6)
            .style('fill', selectedDateColor)
            .style('stroke', 'white')
            .style('stroke-width', '3px');
        
        selectedDateLegend.append('text')
            .attr('x', 25)
            .attr('y', 0)
            .attr('dy', '0.35em')
            .style('font-size', '12px')
            .style('fill', '#24292f')
            .text('Selected Date');
        
        legendYOffset += 25;
        
        // Add warning levels to legend
        this.addWarningLevelsToLegend(legend, legendYOffset, warningLevelsData, selectedSensor);
    }
    
    /**
     * Add warning levels to the legend
     */
    addWarningLevelsToLegend(legend, startOffset, warningLevelsData, selectedSensor) {
        if (!warningLevelsData || !selectedSensor || !warningLevelsData.sensors || !warningLevelsData.sensors[selectedSensor]) {
            return startOffset;
        }
        
        const sensorWarningLevels = warningLevelsData.sensors[selectedSensor].warningLevels;
        if (!sensorWarningLevels) {
            return startOffset;
        }
        
        // Define warning level configuration
        const warningLevelConfig = [
            { 
                key: 'meldestufe1', 
                label: 'Level 1',
                color: '#FFC107'
            },
            { 
                key: 'meldestufe2', 
                label: 'Level 2',
                color: '#FF9800'
            },
            { 
                key: 'meldestufe3', 
                label: 'Level 3',
                color: '#FF5722'
            },
            { 
                key: 'meldestufe4', 
                label: 'Level 4',
                color: '#F44336'
            }
        ];
        
        let currentOffset = startOffset;
        
        warningLevelConfig.forEach(config => {
            const levelValue = sensorWarningLevels[config.key];
            if (levelValue !== null && levelValue !== undefined && !isNaN(levelValue)) {
                const warningLevelLegend = legend.append('g')
                    .attr('transform', `translate(0, ${currentOffset})`);
                
                warningLevelLegend.append('line')
                    .attr('x1', 0)
                    .attr('x2', 20)
                    .attr('y1', 0)
                    .attr('y2', 0)
                    .style('stroke', config.color)
                    .style('stroke-width', '2px')
                    .style('stroke-dasharray', '8,4');
                
                warningLevelLegend.append('text')
                    .attr('x', 25)
                    .attr('y', 0)
                    .attr('dy', '0.35em')
                    .style('font-size', '12px')
                    .style('fill', '#24292f')
                    .text(`${config.label} (${levelValue} cm)`);
                
                currentOffset += 18;
            }
        });
        
        return currentOffset;
    }
    
    /**
     * Create tooltip for the graph
     */
    createGraphTooltip() {
        let tooltip = document.querySelector('.two-week-graph-tooltip');
        if (!tooltip) {
            tooltip = document.createElement('div');
            tooltip.className = 'two-week-graph-tooltip graph-tooltip';
            document.body.appendChild(tooltip);
        }
        this.tooltip = tooltip;
        return tooltip;
    }
    
    /**
     * Show tooltip with data information
     */
    showGraphTooltip(event, data) {
        const formattedDate = data.date.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        
        const selectedIndicator = data.isSelectedDate ? '<br><span style="color: #ff6b6b; font-weight: bold;">Selected Date</span>' : '';
        
        this.tooltip.innerHTML = `
            <strong>${formattedDate}</strong>${selectedIndicator}<br>
            Water Level: ${data.value.toFixed(1)} cm
        `;
        
        this.tooltip.classList.add('visible');
        this.updateTooltipPosition(event);
    }
    
    /**
     * Hide tooltip
     */
    hideGraphTooltip() {
        if (this.tooltip) {
            this.tooltip.classList.remove('visible');
        }
    }
    
    /**
     * Update tooltip position
     */
    updateTooltipPosition(event) {
        if (!this.tooltip) return;
        
        const rect = this.tooltip.getBoundingClientRect();
        
        let left = event.pageX - rect.width / 2;
        let top = event.pageY - rect.height - 10;
        
        // Keep tooltip within viewport
        if (left < 5) left = 5;
        if (left + rect.width > window.innerWidth - 5) {
            left = window.innerWidth - rect.width - 5;
        }
        if (top < 5) top = event.pageY + 10;
        
        this.tooltip.style.left = left + 'px';
        this.tooltip.style.top = top + 'px';
    }
    
    /**
     * Show no data message
     */
    showGraphNoData() {
        const loadingElement = document.getElementById('two-week-graph-loading');
        const svgElement = document.getElementById('two-week-water-level-graph-svg');
        const statsElement = document.getElementById('two-week-graph-stats');
        const contentElement = document.getElementById('two-week-graph-content');
        
        if (loadingElement) loadingElement.style.display = 'none';
        if (svgElement) svgElement.style.display = 'none';
        if (statsElement) statsElement.style.display = 'none';
        
        if (contentElement) {
            contentElement.innerHTML = `
                <div class="graph-loading">
                    <p>No water level data available for the selected period.</p>
                    <p>Please select a different date or measuring station.</p>
                </div>
            `;
        }
        
        
    }
    
    /**
     * Initialize with data from dateSelector (fallback method)
     */
    initWithDateSelector() {
        if (typeof window.dateSelector !== 'undefined') {
            const state = window.dateSelector.getCurrentState();
            
            
            if (state.selectedSensor && state.waterLevels && Object.keys(state.waterLevels).length > 0) {
                this.updateGraph(
                    state.waterLevels,
                    state.selectedSensor,
                    state.availableSensors,
                    state.selectedDate,
                    window.dateSelector.warningLevelsData
                );
            } else {
                
                this.showGraphNoData();
            }
        }
    }

    /**
     * Update the graph when date or sensor changes
     */
    updateGraph(waterLevels, selectedSensor, availableSensors, selectedDate, warningLevelsData) {
        // Don't show loading state during updates to prevent flash
        
        // Ensure container is created/updated first
        this.createGraphContainer();
        
        // Immediately create the graph without delay to ensure smooth transitions
        this.createTwoWeekGraph(waterLevels, selectedSensor, availableSensors, selectedDate, warningLevelsData);
    }
    
    /**
     * Destroy and cleanup
     */
    destroy() {
        if (this.tooltip && this.tooltip.parentNode) {
            this.tooltip.parentNode.removeChild(this.tooltip);
        }
        
        const container = document.getElementById(this.containerId);
        if (container && container.parentNode) {
            container.parentNode.removeChild(container);
        }
    }
}

// Auto-initialize if included in a page with the date selector
document.addEventListener('DOMContentLoaded', function() {
    // Wait a bit to ensure other components are initialized
    setTimeout(() => {
        if (typeof window.dateSelector !== 'undefined') {
            window.twoWeekWaterLevelGraph = new TwoWeekWaterLevelGraph();
            
            // Initial load if dateSelector already has data
            const initialState = window.dateSelector.getCurrentState();
            if (initialState.selectedSensor && initialState.waterLevels && Object.keys(initialState.waterLevels).length > 0) {
                window.twoWeekWaterLevelGraph.updateGraph(
                    initialState.waterLevels,
                    initialState.selectedSensor,
                    initialState.availableSensors,
                    initialState.selectedDate,
                    window.dateSelector.warningLevelsData
                );
            }
            
            // Listen for date/sensor changes to update the graph
            window.addEventListener('dateSelected', (event) => {
                if (window.twoWeekWaterLevelGraph && window.dateSelector) {
                    const state = window.dateSelector.getCurrentState();
                    if (state.selectedSensor && state.waterLevels) {
                        window.twoWeekWaterLevelGraph.updateGraph(
                            state.waterLevels,
                            state.selectedSensor,
                            state.availableSensors,
                            state.selectedDate,
                            window.dateSelector.warningLevelsData
                        );
                    }
                }
            });
            
            window.addEventListener('sensorChanged', (event) => {
                if (window.twoWeekWaterLevelGraph && window.dateSelector) {
                    const state = window.dateSelector.getCurrentState();
                    if (state.selectedSensor && state.waterLevels) {
                        window.twoWeekWaterLevelGraph.updateGraph(
                            state.waterLevels,
                            state.selectedSensor,
                            state.availableSensors,
                            state.selectedDate,
                            window.dateSelector.warningLevelsData
                        );
                    }
                }
            });
            
            // Listen for water data loaded event
            window.addEventListener('waterDataLoaded', (event) => {
                if (window.twoWeekWaterLevelGraph && window.dateSelector) {
                    const state = window.dateSelector.getCurrentState();
                    if (state.selectedSensor && state.waterLevels) {
                        window.twoWeekWaterLevelGraph.updateGraph(
                            state.waterLevels,
                            state.selectedSensor,
                            state.availableSensors,
                            state.selectedDate,
                            window.dateSelector.warningLevelsData
                        );
                    }
                }
            });
        }
    }, 1000); // Increased timeout to ensure dateSelector is fully loaded
});
