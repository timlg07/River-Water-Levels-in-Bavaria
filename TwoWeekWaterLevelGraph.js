/**
 * Two Week Water Level Graph Component
 * Displays water level data for ±2 weeks around the selected date
 */
class TwoWeekWaterLevelGraph {
    constructor(containerId = 'two-week-graph-container') {
        this.containerId = containerId;
        this.currentGraphElements = {};
        this.tooltip = null;
        this.init();
    }
    
    init() {
        this.createGraphContainer();
        this.createGraphTooltip();
        
        setTimeout(() => {
            this.initWithDateSelector();
        }, 100); // wait because the html needs to be rendered :/
    }
    
    createGraphContainer() {
        const graphContainer = document.getElementById(this.containerId);
        
        if (!graphContainer) {
            console.error(`Two Week Graph container '${this.containerId}' not found`);
            return;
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
    createTwoWeekGraph(waterLevels, selectedSensor, availableSensors, selectedDate, warningLevelsData, onDateSelected, updateSelectedDateHighlight) {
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
            this.animateGraphTransition(twoWeekData, sensorName, selectedDate, warningLevelsData, selectedSensor, onDateSelected, updateSelectedDateHighlight);
        } else {
            setTimeout(() => {
                // Create the D3 visualization for the first time
                this.renderTwoWeekGraph(twoWeekData, sensorName, selectedDate, warningLevelsData, selectedSensor, onDateSelected, updateSelectedDateHighlight, false);
                
                // Show graph and hide loading with fade in animation
            this.showGraphWithAnimation();
            }, 100); // delay needed because HTML is added dynamically :/
        }
    }
    
    /**
     * Show graph immediately without animations
     */
    showGraphWithAnimation() {
        const loadingElement = document.getElementById('two-week-graph-loading');
        const svgElement = document.getElementById('two-week-water-level-graph-svg');
        const statsElement = document.getElementById('two-week-graph-stats');
        
        // Hide loading immediately
        if (loadingElement) loadingElement.style.display = 'none';
        
        // Show elements immediately without animations
        if (svgElement) {
            svgElement.style.display = 'block';
            svgElement.style.opacity = '1';
            svgElement.style.transform = 'translateY(0px)';
        }
        if (statsElement) {
            statsElement.style.display = 'flex';
            statsElement.style.opacity = '1';
            statsElement.style.transform = 'translateY(0px)';
        }
    }
    /**
     * Update graph data instantly without animations
     */
    animateGraphTransition(data, sensorName, selectedDate, warningLevelsData, selectedSensor, onDateSelected, updateSelectedDateHighlight) {
        const container = document.getElementById('two-week-water-level-graph-svg');
        if (!container) return;
        
        const svg = d3.select(container).select('svg');
        if (svg.empty()) {
            // Fallback to regular render if no existing SVG
            this.renderTwoWeekGraph(data, sensorName, selectedDate, warningLevelsData, selectedSensor, onDateSelected, updateSelectedDateHighlight, false);
            return;
        }
        
        // Store current data for comparison
        this.currentData = data;
        
        // Get scales and dimensions (reuse from renderTwoWeekGraph)
        const margin = { top: 15, right: 80, bottom: 60, left: 60 };
        const bounds = container.getBoundingClientRect();
        const width = bounds.width - margin.left - margin.right;
        const height = bounds.height - margin.top - margin.bottom;
        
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
        
        // Update main line instantly (no animation)
        const waterLine = g.select('.two-week-water-line');
        if (!waterLine.empty()) {
            waterLine.attr('d', line(data));
        }
        
        // Update data points instantly with enter/exit/update pattern
        const points = g.selectAll('.data-point')
            .data(data, d => d.dateStr);
        
        // Remove old points instantly
        points.exit().remove();
        
        // Add new points instantly
        const newPoints = points.enter()
            .append('circle')
            .attr('class', 'data-point')
            .attr('cx', d => xScale(d.date))
            .attr('cy', d => yScale(d.value))
            .attr('r', d => d.isSelectedDate ? 6 : 3)
            .style('fill', d => d.color)
            .style('stroke', 'white')
            .style('stroke-width', d => d.isSelectedDate ? 3 : 1)
            .style('cursor', 'pointer')
            .style('opacity', 1)
            .on('mouseover', (event, d) => {
                this.showGraphTooltip(event, d);
            })
            .on('mouseout', (event, d) => {
                this.hideGraphTooltip();
            });
        
        // Update existing points instantly
        points
            .attr('cx', d => xScale(d.date))
            .attr('cy', d => yScale(d.value))
            .style('fill', d => d.color)
            .attr('r', d => d.isSelectedDate ? 6 : 3)
            .style('stroke-width', d => d.isSelectedDate ? 3 : 1);
        
        // Update selected date line instantly
        const selectedData = data.find(d => d.isSelectedDate);
        const selectedDateLineColor = selectedData ? selectedData.color : '#ff6b6b';
        const selectedDateX = xScale(selectedDate);
        
        const selectedDateLine = g.select('.selected-date-line');
        if (!selectedDateLine.empty()) {
            selectedDateLine
                .attr('x1', selectedDateX)
                .attr('x2', selectedDateX)
                .style('stroke', selectedDateLineColor);
        }
        
        // Update axes instantly
        const xAxis = g.selectAll('.axis').filter(function() {
            return d3.select(this).attr('transform') === `translate(0,${height})`;
        });
        const yAxis = g.selectAll('.axis').filter(function() {
            return !d3.select(this).attr('transform') || d3.select(this).attr('transform') === 'translate(0,0)';
        });
        
        xAxis.call(d3.axisBottom(xScale).tickFormat(d3.timeFormat('%m/%d')));
        yAxis.call(d3.axisLeft(yScale));
        
        // Update grid lines instantly
        const verticalGridLines = g.selectAll('.grid-line').filter(function() {
            return d3.select(this).attr('y1') === '0';
        });
        const horizontalGridLines = g.selectAll('.grid-line').filter(function() {
            return d3.select(this).attr('y1') !== '0';
        });
        
        verticalGridLines
            .attr('x1', d => xScale(d))
            .attr('x2', d => xScale(d));
        
        horizontalGridLines
            .attr('y1', d => yScale(d))
            .attr('y2', d => yScale(d));
        
        // Re-render warning level lines and legend instantly
        const warningLevelElements = g.selectAll('.warning-level-line, .warning-level-label, .warning-level-label-bg');
        warningLevelElements.remove();
        
        // Add new warning level lines
        this.addWarningLevelLines(g, yScale, width, warningLevelsData, selectedSensor);
        
        // Handle legend replacement
        const existingLegend = g.select('.two-week-graph-legend');
        existingLegend.remove();
        
        // Add new legend
        //this.addLegend(g, width, height, warningLevelsData, selectedSensor, data);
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
            return '#ca1104'; // Red - Level 4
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
    renderTwoWeekGraph(data, sensorName, selectedDate, warningLevelsData, selectedSensor, onDateSelected, updateSelectedDateHighlight, isRetry = false) {
        const container = document.getElementById('two-week-water-level-graph-svg');
        if (!container) {
            console.error('TwoWeekGraph: Container element not found');
            return;
        }
        
        container.innerHTML = ''; // Clear previous graph
        
        // Set up dimensions
        const margin = { top: 15, right: 80, bottom: 60, left: 60 };
        const containerBounds = container.getBoundingClientRect();
        const width = containerBounds.width - margin.left - margin.right;
        const height = containerBounds.height - margin.top - margin.bottom; // Fixed height for grid layout
        
        if (width <= 0 || height <= 0) {
            if (!isRetry) {
                // Retry after a short delay to allow CSS layout to complete
                setTimeout(() => {
                    this.renderTwoWeekGraph(data, sensorName, selectedDate, warningLevelsData, selectedSensor, onDateSelected, updateSelectedDateHighlight, true);
                }, 50);
            }
            return;
        }
        
        // Create SVG
        const svg = d3.select(container)
            .append('svg')
            .attr('width', containerBounds.width)
            .attr('height', containerBounds.height);
            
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
        
        // Add hover line for interactive feedback
        const hoverLine = g.append('line')
            .attr('class', 'hover-line')
            .attr('y1', 0)
            .attr('y2', height)
            .style('stroke', '#666')
            .style('stroke-width', '1px')
            .style('stroke-dasharray', '3,3')
            .style('opacity', 0);
            
        const hoverPoint = g.append('circle')
            .attr('class', 'hover-point')
            .attr('r', 5)
            .style('fill', '#0366d6')
            .style('stroke', 'white')
            .style('stroke-width', '2px')
            .style('opacity', 0);
        
        // Create interactive overlay for mouse tracking and clicking
        const graphTooltip = this.createGraphTooltip();
        
        // Safety check to prevent negative dimensions
        const safeWidth = Math.max(1, width);
        const safeHeight = Math.max(1, height);
        
        g.append('rect')
            .attr('class', 'graph-overlay')
            .attr('width', safeWidth)
            .attr('height', safeHeight)
            .style('fill', 'none')
            .style('pointer-events', 'all')
            .style('cursor', 'pointer')
            .on('mousemove', (event) => {
                if (!onDateSelected) return; // Only show hover effects if clicking is enabled
                
                const [mouseX] = d3.pointer(event);
                const mouseDate = xScale.invert(mouseX);
                
                // Find closest data point
                const closestData = this.findClosestDataPoint(data, mouseDate);
                
                if (closestData) {
                    // Update hover line position
                    hoverLine
                        .attr('x1', xScale(closestData.date))
                        .attr('x2', xScale(closestData.date))
                        .style('opacity', 0.6);
                    
                    // Update hover point
                    hoverPoint
                        .attr('cx', xScale(closestData.date))
                        .attr('cy', yScale(closestData.value))
                        .style('opacity', 0.8);
                    
                    // Show tooltip
                    this.showGraphTooltip(event, closestData, graphTooltip);
                }
            })
            .on('click', (event) => {
                if (!onDateSelected) return; // Only handle clicks if callback is provided
                
                const [mouseX] = d3.pointer(event);
                const mouseDate = xScale.invert(mouseX);
                
                // Find closest data point
                const closestData = this.findClosestDataPoint(data, mouseDate);
                
                if (closestData) {
                    // Create the new selected date
                    const newSelectedDate = new Date(closestData.date);
                    
                    // Update the date input
                    const dateInput = document.getElementById('date-input');
                    if (dateInput) {
                        dateInput.value = this.formatDate(newSelectedDate);
                    }
                    
                    // Update calendar highlighting
                    if (updateSelectedDateHighlight) {
                        updateSelectedDateHighlight();
                    }
                    
                    // Trigger date selected event
                    onDateSelected(this.formatDate(newSelectedDate));
                }
            })
            .on('mouseout', () => {
                hoverLine.style('opacity', 0);
                hoverPoint.style('opacity', 0);
                this.hideGraphTooltip(graphTooltip);
            });
        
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
        //this.addLegend(g, width, height, warningLevelsData, selectedSensor, data);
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
                color: '#ca1104', // Red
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
                    .style('text-shadow', '1px 1px 2px rgba(255,255,255,0.8), -1px -1px 2px rgba(255,255,255,0.8), 1px -1px 2px rgba(255,255,255,0.8), -1px 1px 2px rgba(255,255,255,0.8)')
                    .text(`${config.label} (${levelValue} cm)`);
            }
        });
    }
    
    /**
     * Add legend to the graph
     */
    addLegend(g, width, height, warningLevelsData, selectedSensor, data) {
        const legend = g.append('g')
            .attr('class', 'two-week-graph-legend')
            .attr('transform', `translate(-40, ${height + 65})`);
        
        let legendXOffset = 0;
        
        // Add current data line legend
        const currentLegend = legend.append('g')
            .attr('transform', `translate(${legendXOffset}, 0)`);
        
        currentLegend.append('line')
            .attr('x1', 0)
            .attr('x2', 15)
            .attr('y1', 0)
            .attr('y2', 0)
            .style('stroke', '#0366d6')
            .style('stroke-width', '2px');
        
        currentLegend.append('text')
            .attr('x', 20)
            .attr('y', 0)
            .attr('dy', '0.35em')
            .style('font-size', '11px')
            .style('fill', '#24292f')
            .text('Water Level');
        
        legendXOffset += 100;
        
        // Add selected date legend
        const selectedData = data.find(d => d.isSelectedDate);
        const selectedDateColor = selectedData ? selectedData.color : '#ff6b6b';
        
        const selectedDateLegend = legend.append('g')
            .attr('transform', `translate(${legendXOffset}, 0)`);
        
        selectedDateLegend.append('circle')
            .attr('cx', 8)
            .attr('cy', 0)
            .attr('r', 4)
            .style('fill', selectedDateColor)
            .style('stroke', 'white')
            .style('stroke-width', '2px');
        
        selectedDateLegend.append('text')
            .attr('x', 18)
            .attr('y', 0)
            .attr('dy', '0.35em')
            .style('font-size', '11px')
            .style('fill', '#24292f')
            .text('Selected Date');
        
        legendXOffset += 120;
        
        // Add warning levels to legend
        this.addWarningLevelsToLegend(legend, legendXOffset, warningLevelsData, selectedSensor);
    }
    
    /**
     * Add warning levels to the legend
     */
    addWarningLevelsToLegend(legend, startOffset, warningLevelsData, selectedSensor) {
        if (!warningLevelsData || !selectedSensor || !warningLevelsData.sensors || !warningLevelsData.sensors[selectedSensor]) {
            // Show "No warning levels defined" when no data is available
            const noDataLegend = legend.append('g')
                .attr('transform', `translate(${startOffset}, 0)`);
            
            noDataLegend.append('text')
                .attr('x', 0)
                .attr('y', 0)
                .attr('dy', '0.35em')
                .style('font-size', '10px')
                .style('fill', '#6c757d')
                .style('font-style', 'italic')
                .text('No warning levels defined');
            
            return startOffset + 150; // Give enough space for the text
        }
        
        const sensorWarningLevels = warningLevelsData.sensors[selectedSensor].warningLevels;
        if (!sensorWarningLevels) {
            // Show "No warning levels defined" when sensor has no warning levels
            const noDataLegend = legend.append('g')
                .attr('transform', `translate(${startOffset}, 0)`);
            
            noDataLegend.append('text')
                .attr('x', 0)
                .attr('y', 0)
                .attr('dy', '0.35em')
                .style('font-size', '10px')
                .style('fill', '#6c757d')
                .style('font-style', 'italic')
                .text('No warning levels defined');
            
            return startOffset + 150; // Give enough space for the text
        }
        
        // Check if any warning levels are defined for this sensor
        const hasWarningLevels = Object.keys(sensorWarningLevels).some(key => 
            sensorWarningLevels[key] !== null && 
            sensorWarningLevels[key] !== undefined && 
            !isNaN(sensorWarningLevels[key])
        );
        
        if (!hasWarningLevels) {
            // Show "No warning levels defined" when all warning levels are null/undefined
            const noDataLegend = legend.append('g')
                .attr('transform', `translate(${startOffset}, 0)`);
            
            noDataLegend.append('text')
                .attr('x', 0)
                .attr('y', 0)
                .attr('dy', '0.35em')
                .style('font-size', '10px')
                .style('fill', '#6c757d')
                .style('font-style', 'italic')
                .text('No warning levels defined');
            
            return startOffset + 150; // Give enough space for the text
        }
        
        // Define warning level configuration
        const warningLevelConfig = [
            { 
                key: 'meldestufe1', 
                label: 'L1',
                color: '#FFC107'
            },
            { 
                key: 'meldestufe2', 
                label: 'L2',
                color: '#FF9800'
            },
            { 
                key: 'meldestufe3', 
                label: 'L3',
                color: '#FF5722'
            },
            { 
                key: 'meldestufe4', 
                label: 'L4',
                color: '#ca1104'
            }
        ];
        
        let currentOffset = startOffset;
        
        warningLevelConfig.forEach(config => {
            const levelValue = sensorWarningLevels[config.key];
            if (levelValue !== null && levelValue !== undefined && !isNaN(levelValue)) {
                const warningLevelLegend = legend.append('g')
                    .attr('transform', `translate(${currentOffset}, 0)`);
                
                warningLevelLegend.append('line')
                    .attr('x1', 0)
                    .attr('x2', 15)
                    .attr('y1', 0)
                    .attr('y2', 0)
                    .style('stroke', config.color)
                    .style('stroke-width', '2px')
                    .style('stroke-dasharray', '4,2');
                
                warningLevelLegend.append('text')
                    .attr('x', 18)
                    .attr('y', 0)
                    .attr('dy', '0.35em')
                    .style('font-size', '10px')
                    .style('fill', '#24292f')
                    .text(`${config.label} (${levelValue})`);
                
                currentOffset += 70;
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
    showGraphTooltip(event, data, tooltip = null) {
        const formattedDate = data.date.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        
        const selectedIndicator = data.isSelectedDate ? '<br><span style="color: #ff6b6b; font-weight: bold;">Selected Date</span>' : '';
        
        const targetTooltip = tooltip || this.tooltip;
        targetTooltip.innerHTML = `
            <strong>${formattedDate}</strong>${selectedIndicator}<br>
            Water Level: ${data.value.toFixed(1)} cm
        `;
        
        targetTooltip.classList.add('visible');
        this.updateTooltipPosition(event, targetTooltip);
    }
    
    /**
     * Hide tooltip
     */
    hideGraphTooltip(tooltip = null) {
        const targetTooltip = tooltip || this.tooltip;
        if (targetTooltip) {
            targetTooltip.classList.remove('visible');
        }
    }
    
    /**
     * Update tooltip position
     */
    updateTooltipPosition(event, tooltip = null) {
        const targetTooltip = tooltip || this.tooltip;
        if (!targetTooltip) return;
        
        const rect = targetTooltip.getBoundingClientRect();
        
        let left = event.pageX - rect.width / 2;
        let top = event.pageY - rect.height - 10;
        
        // Keep tooltip within viewport
        if (left < 5) left = 5;
        if (left + rect.width > window.innerWidth - 5) {
            left = window.innerWidth - rect.width - 5;
        }
        if (top < 5) top = event.pageY + 10;
        
        targetTooltip.style.left = left + 'px';
        targetTooltip.style.top = top + 'px';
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
                // Get callbacks from dateSelector
                const onDateSelected = window.dateSelector ? (dateString) => window.dateSelector.onDateSelected(dateString) : null;
                const updateSelectedDateHighlight = window.dateSelector && window.dateSelector.calendar ? () => window.dateSelector.calendar.updateSelectedDateHighlight() : null;
                
                this.updateGraph(
                    state.waterLevels,
                    state.selectedSensor,
                    state.availableSensors,
                    state.selectedDate,
                    window.dateSelector.warningLevelsData,
                    onDateSelected,
                    updateSelectedDateHighlight
                );
            } else {
                
                this.showGraphNoData();
            }
        }
    }

    /**
     * Update the graph when date or sensor changes
     */
    updateGraph(waterLevels, selectedSensor, availableSensors, selectedDate, warningLevelsData, onDateSelected, updateSelectedDateHighlight) {
        // Don't show loading state during updates to prevent flash
        
        // Ensure container is created/updated first
        this.createGraphContainer(); // TODO: why is this done here again?
        
        // Immediately create the graph without delay to ensure smooth transitions
        this.createTwoWeekGraph(waterLevels, selectedSensor, availableSensors, selectedDate, warningLevelsData, onDateSelected, updateSelectedDateHighlight);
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
    
    /**
     * Find the closest data point to a target date
     */
    findClosestDataPoint(data, targetDate) {
        if (!data || data.length === 0) return null;
        
        let closest = null;
        let closestDistance = Infinity;
        
        data.forEach(point => {
            const distance = Math.abs(point.date - targetDate);
            if (distance < closestDistance) {
                closestDistance = distance;
                closest = point;
            }
        });
        
        return closest;
    }
    
    /**
     * Format date as YYYY-MM-DD string
     */
    formatDate(date) {
        return date.toISOString().split('T')[0];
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
                // Get callbacks from dateSelector
                const onDateSelected = window.dateSelector ? (dateString) => window.dateSelector.onDateSelected(dateString) : null;
                const updateSelectedDateHighlight = window.dateSelector && window.dateSelector.calendar ? () => window.dateSelector.calendar.updateSelectedDateHighlight() : null;
                
                window.twoWeekWaterLevelGraph.updateGraph(
                    initialState.waterLevels,
                    initialState.selectedSensor,
                    initialState.availableSensors,
                    initialState.selectedDate,
                    window.dateSelector.warningLevelsData,
                    onDateSelected,
                    updateSelectedDateHighlight
                );
            }
            
            // Listen for date/sensor changes to update the graph
            window.addEventListener('dateSelected', (event) => {
                if (window.twoWeekWaterLevelGraph && window.dateSelector) {
                    const state = window.dateSelector.getCurrentState();
                    if (state.selectedSensor && state.waterLevels) {
                        // Get callbacks from dateSelector
                        const onDateSelected = window.dateSelector ? (dateString) => window.dateSelector.onDateSelected(dateString) : null;
                        const updateSelectedDateHighlight = window.dateSelector && window.dateSelector.calendar ? () => window.dateSelector.calendar.updateSelectedDateHighlight() : null;
                        
                        window.twoWeekWaterLevelGraph.updateGraph(
                            state.waterLevels,
                            state.selectedSensor,
                            state.availableSensors,
                            state.selectedDate,
                            window.dateSelector.warningLevelsData,
                            onDateSelected,
                            updateSelectedDateHighlight
                        );
                    }
                }
            });
            
            window.addEventListener('sensorChanged', (event) => {
                if (window.twoWeekWaterLevelGraph && window.dateSelector) {
                    const state = window.dateSelector.getCurrentState();
                    if (state.selectedSensor && state.waterLevels) {
                        // Get callbacks from dateSelector
                        const onDateSelected = window.dateSelector ? (dateString) => window.dateSelector.onDateSelected(dateString) : null;
                        const updateSelectedDateHighlight = window.dateSelector && window.dateSelector.calendar ? () => window.dateSelector.calendar.updateSelectedDateHighlight() : null;
                        
                        window.twoWeekWaterLevelGraph.updateGraph(
                            state.waterLevels,
                            state.selectedSensor,
                            state.availableSensors,
                            state.selectedDate,
                            window.dateSelector.warningLevelsData,
                            onDateSelected,
                            updateSelectedDateHighlight
                        );
                    }
                }
            });
            
            // Listen for water data loaded event
            window.addEventListener('waterDataLoaded', (event) => {
                if (window.twoWeekWaterLevelGraph && window.dateSelector) {
                    const state = window.dateSelector.getCurrentState();
                    if (state.selectedSensor && state.waterLevels) {
                        // Get callbacks from dateSelector
                        const onDateSelected = window.dateSelector ? (dateString) => window.dateSelector.onDateSelected(dateString) : null;
                        const updateSelectedDateHighlight = window.dateSelector && window.dateSelector.calendar ? () => window.dateSelector.calendar.updateSelectedDateHighlight() : null;
                        
                        window.twoWeekWaterLevelGraph.updateGraph(
                            state.waterLevels,
                            state.selectedSensor,
                            state.availableSensors,
                            state.selectedDate,
                            window.dateSelector.warningLevelsData,
                            onDateSelected,
                            updateSelectedDateHighlight
                        );
                    }
                }
            });
        }
    }, 1000); // Increased timeout to ensure dateSelector is fully loaded
});
