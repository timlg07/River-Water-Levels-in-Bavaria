// Water Level Trends Line Graph Component
class WaterLevelGraph {
    constructor() {
        this.currentGraphElements = {};
        this.tooltip = null;
        this.init();
    }
    
    init() {
        this.createGraphContainer();
        this.createGraphTooltip();
    }
    
    createGraphContainer() {
        const graphContainer = document.getElementById('water-level-graph');
        if (graphContainer) {
            graphContainer.innerHTML = `
                    <div class="graph-content" id="graph-content">
                        <div class="graph-header">
                            <h2 class="graph-title" id="graph-title">Water Level Trends</h2>
                            <p class="graph-subtitle" id="graph-subtitle">Select a measuring station to view annual water level data</p>
                        </div>
                        <div class="graph-loading" id="graph-loading">Loading water level data...</div>
                        <div class="water-level-graph" id="water-level-graph-svg" style="display: none;"></div>
                        <div class="graph-stats" id="graph-stats" style="display: none;">
                            <div class="stat-item">
                                <span class="stat-value" id="stat-min">--</span>
                                <span class="stat-label">Minimum (cm)</span>
                            </div>
                            <div class="stat-item">
                                <span class="stat-value" id="stat-avg">--</span>
                                <span class="stat-label">Average (cm)</span>
                            </div>
                            <div class="stat-item">
                                <span class="stat-value" id="stat-max">--</span>
                                <span class="stat-label">Maximum (cm)</span>
                            </div>
                        </div>
                    </div>
            `;
        }
    }
    
    createWaterLevelGraph(waterLevels, selectedSensor, availableSensors, selectedDate, 
                           dailyAveragesData, onDateSelected, updateSelectedDateHighlight, warningLevelsData) {
        if (!selectedSensor || Object.keys(waterLevels).length === 0) {
            this.showGraphNoData();
            return;
        }
        
        const year = selectedDate.getFullYear();
        const sensorInfo = availableSensors.find(s => s.id === selectedSensor);
        const sensorName = sensorInfo ? sensorInfo.displayName : selectedSensor;
        
        // Update graph title
        const graphTitle = document.getElementById('graph-title');
        const graphSubtitle = document.getElementById('graph-subtitle');
        if (graphTitle) graphTitle.textContent = `Water Level Trends - ${year}`;
        if (graphSubtitle) graphSubtitle.textContent = sensorName;
        
        // Prepare data for visualization
        const currentYearData = this.prepareGraphData(waterLevels);
        const yearlyAverageData = this.prepareYearlyAverageData(selectedSensor, dailyAveragesData, year);
        
        if (currentYearData.length === 0 && yearlyAverageData.length === 0) {
            this.showGraphNoData();
            return;
        }
        
        // Update statistics (based on current year data)
        if (currentYearData.length > 0) {
            this.updateGraphStats(currentYearData);
        }
        
        // Create the D3 visualization
        this.renderGraph(currentYearData, yearlyAverageData, sensorName, year, 
                        selectedDate, onDateSelected, updateSelectedDateHighlight, warningLevelsData, selectedSensor);
        

        // Show graph and hide loading
        document.getElementById('graph-loading').style.display = 'none';
        document.getElementById('water-level-graph-svg').style.display = 'block';
        document.getElementById('graph-stats').style.display = 'flex';
    }
    
    prepareGraphData(waterLevels) {
        const data = [];
        
        // Convert waterLevels object to array suitable for D3
        Object.entries(waterLevels).forEach(([dateStr, levelData]) => {
            let value;
            
            // Handle different data formats
            if (typeof levelData === 'object' && levelData !== null) {
                value = levelData.value;
            } else {
                value = levelData;
            }
            
            if (value !== null && value !== undefined && !isNaN(value)) {
                data.push({
                    date: new Date(dateStr),
                    value: parseFloat(value),
                    dateStr: dateStr,
                    type: 'current'
                });
            }
        });
        
        // Sort by date
        data.sort((a, b) => a.date - b.date);
        
        return data;
    }
    
    prepareYearlyAverageData(selectedSensor, dailyAveragesData, year) {
        const data = [];
        
        if (!selectedSensor || !dailyAveragesData.stations || !dailyAveragesData.stations[selectedSensor]) {
            return data;
        }
        
        const sensorAverages = dailyAveragesData.stations[selectedSensor].dailyAverages;
        
        // Convert daily averages to full year dates
        Object.entries(sensorAverages).forEach(([monthDay, avgData]) => {
            const [month, day] = monthDay.split('-').map(num => parseInt(num, 10));
            const date = new Date(year, month - 1, day); // month is 0-indexed in Date constructor
            
            if (!isNaN(date) && avgData && typeof avgData.average === 'number') {
                data.push({
                    date: date,
                    value: avgData.average,
                    type: 'average'
                });
            }
        });
        
        // Sort by date
        data.sort((a, b) => a.date - b.date);
        
        
        // TODO remove and block the current year
        // If no average data was found, generate some sample average data for demonstration
        if (data.length === 0) {
            for (let month = 0; month < 12; month++) {
                const daysInMonth = new Date(year, month + 1, 0).getDate();
                for (let day = 1; day <= daysInMonth; day += 7) { // Sample every 7 days
                    const date = new Date(year, month, day);
                    // Generate realistic water level averages (slightly lower than current peaks)
                    const baseLevel = 180 + Math.sin((month / 12) * 2 * Math.PI) * 50; // Seasonal variation
                    const noise = (Math.random() - 0.5) * 20; // Small random variation
                    const value = Math.max(100, baseLevel + noise); // Ensure minimum level
                    
                    data.push({
                        date: date,
                        value: value,
                        type: 'average'
                    });
                }
            }
            data.sort((a, b) => a.date - b.date);
        }
        
        return data;
    }
    
    updateGraphStats(data) {
        if (data.length === 0) return;
        
        const values = data.map(d => d.value);
        const min = Math.min(...values);
        const max = Math.max(...values);
        const avg = values.reduce((a, b) => a + b, 0) / values.length;
        
        document.getElementById('stat-min').textContent = min.toFixed(0);
        document.getElementById('stat-avg').textContent = avg.toFixed(1);
        document.getElementById('stat-max').textContent = max.toFixed(0);
    }
    
    renderGraph(currentYearData, yearlyAverageData, sensorName, year, selectedDate, 
                onDateSelected, updateSelectedDateHighlight, warningLevelsData, selectedSensor) {
        const container = document.getElementById('water-level-graph-svg');
        container.innerHTML = ''; // Clear previous graph
        
        // Set up dimensions
        const margin = { top: 20, right: 120, bottom: 60, left: 80 };
        const containerWidth = 1100;
        const width = containerWidth - margin.left - margin.right;
        const height = 350 - margin.top - margin.bottom;
        
        // Create SVG
        const svg = d3.select(container)
            .append('svg')
            .attr('width', containerWidth)
            .attr('height', 350);
            
        const g = svg.append('g')
            .attr('transform', `translate(${margin.left},${margin.top})`);
        
        // Combine data for scales
        const allData = [...currentYearData, ...yearlyAverageData];
        
        // Get warning level values to include in domain calculation
        const warningLevelValues = this.getWarningLevelValues(warningLevelsData, selectedSensor);
        
        // Create scales
        const xScale = d3.scaleTime()
            .domain(d3.extent(allData, d => d.date))
            .range([0, width]);
        
        // Calculate y-domain including warning levels
        const dataExtent = d3.extent(allData, d => d.value);
        const yMin = Math.min(dataExtent[0] || 0, ...warningLevelValues);
        const yMax = Math.max(dataExtent[1] || 0, ...warningLevelValues);
        
        // Add some padding to the domain
        const padding = (yMax - yMin) * 0.1;
        
        const yScale = d3.scaleLinear()
            .domain([yMin - padding, yMax + padding])
            .nice()
            .range([height, 0]);
        
        // Create line generators
        const line = d3.line()
            .x(d => xScale(d.date))
            .y(d => yScale(d.value))
            .curve(d3.curveMonotoneX);
        
        // Add grid lines
        g.selectAll('.grid-line-x')
            .data(xScale.ticks(6))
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
        
        // Add yearly average line (if data exists)
        if (yearlyAverageData.length > 0) {
            g.append('path')
                .datum(yearlyAverageData)
                .attr('class', 'yearly-average-line')
                .attr('d', line)
                .style('fill', 'none')
                .style('stroke', '#86909c')
                .style('stroke-width', '2px');
        }
        
        // Add current year line (if data exists)
        if (currentYearData.length > 0) {
            g.append('path')
                .datum(currentYearData)
                .attr('class', 'current-year-line')
                .attr('d', line)
                .style('fill', 'none')
                .style('stroke', '#0366d6')
                .style('stroke-width', '3px');
        }
        
        // Add hover line and points
        const hoverLine = g.append('line')
            .attr('class', 'hover-line')
            .attr('y1', 0)
            .attr('y2', height);
            
        const hoverPointCurrent = g.append('circle')
            .attr('class', 'hover-point current')
            .attr('r', 4);
            
        const hoverPointAverage = g.append('circle')
            .attr('class', 'hover-point average')
            .attr('r', 4);
        
        // Add selected date indicators (persistent markers)
        const selectedLine = g.append('line')
            .attr('class', 'selected-date-line')
            .attr('y1', 0)
            .attr('y2', height)
            .style('stroke', '#007acc')
            .style('stroke-width', '2px')
            .style('stroke-dasharray', '2,2')
            .style('opacity', 0);
            
        const selectedPointCurrent = g.append('circle')
            .attr('class', 'selected-point current')
            .attr('r', 5)
            .style('fill', '#007acc')
            .style('stroke', 'white')
            .style('stroke-width', '3px')
            .style('opacity', 0);
            
        const selectedPointAverage = g.append('circle')
            .attr('class', 'selected-point average')
            .attr('r', 5)
            .style('fill', '#007acc')
            .style('stroke', 'white')
            .style('stroke-width', '3px')
            .style('opacity', 0);
        
        // Store references for later use
        this.currentGraphElements = {
            xScale,
            yScale,
            currentYearData,
            yearlyAverageData,
            selectedLine,
            selectedPointCurrent,
            selectedPointAverage,
            graphTooltip: this.createGraphTooltip()
        };
        
        // Update selected date marker on initial load
        this.updateSelectedDateMarker(selectedDate);
        
        // Create interactive overlay for mouse tracking
        const graphTooltip = this.currentGraphElements.graphTooltip;
        
        g.append('rect')
            .attr('class', 'graph-overlay')
            .attr('width', width)
            .attr('height', height)
            .on('mousemove', (event) => {
                const [mouseX] = d3.pointer(event);
                const mouseDate = xScale.invert(mouseX);
                
                // Find closest data points
                const closestCurrent = this.findClosestDataPoint(currentYearData, mouseDate);
                const closestAverage = this.findClosestDataPoint(yearlyAverageData, mouseDate);
                
                // Update hover line position
                hoverLine
                    .attr('x1', mouseX)
                    .attr('x2', mouseX)
                    .classed('visible', true);
                
                // Update hover points and show tooltip
                let primaryData = null;
                
                if (closestCurrent) {
                    hoverPointCurrent
                        .attr('cx', xScale(closestCurrent.date))
                        .attr('cy', yScale(closestCurrent.value))
                        .classed('visible', true);
                    primaryData = { ...closestCurrent, dataType: 'Current Year', color: '#0366d6' };
                }
                
                if (closestAverage) {
                    hoverPointAverage
                        .attr('cx', xScale(closestAverage.date))
                        .attr('cy', yScale(closestAverage.value))
                        .classed('visible', true);
                    
                    // If no current year data, use average as primary
                    if (!primaryData) {
                        primaryData = { ...closestAverage, dataType: 'Long-term Average', color: '#86909c' };
                    }
                }
                
                // Show tooltip with primary data
                if (primaryData) {
                    this.showGraphTooltipInteractive(event, primaryData, closestCurrent, closestAverage, graphTooltip);
                }
            })
            .on('click', (event) => {
                const [mouseX] = d3.pointer(event);
                const mouseDate = xScale.invert(mouseX);
                
                // Find closest data points
                const closestCurrent = this.findClosestDataPoint(currentYearData, mouseDate);
                const closestAverage = this.findClosestDataPoint(yearlyAverageData, mouseDate);
                
                // Use the closest data point (prefer current year data)
                const selectedDataPoint = closestCurrent || closestAverage;
                
                if (selectedDataPoint) {
                    // Create the new selected date
                    const newSelectedDate = new Date(selectedDataPoint.date);
                    
                    // Update the date input
                    const dateInput = document.getElementById('date-input');
                    if (dateInput) {
                        dateInput.value = this.formatDate(newSelectedDate);
                    }
                    
                    // Update calendar highlighting
                    if (updateSelectedDateHighlight) {
                        updateSelectedDateHighlight();
                    }
                    
                    // Update graph marker
                    this.updateSelectedDateMarker(newSelectedDate);
                    
                    // Trigger date selected event
                    if (onDateSelected) {
                        onDateSelected(this.formatDate(newSelectedDate));
                    }
                }
            })
            .on('mouseout', () => {
                hoverLine.classed('visible', false);
                hoverPointCurrent.classed('visible', false);
                hoverPointAverage.classed('visible', false);
                this.hideGraphTooltip(graphTooltip);
            });
        
        // Add axes
        g.append('g')
            .attr('class', 'axis')
            .attr('transform', `translate(0,${height})`)
            .call(d3.axisBottom(xScale)
                .tickFormat(d3.timeFormat('%b %d')))
            .selectAll('text')
            .style('font-size', '12px');
        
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
            .text(`Date (${year})`);
        
        // Add legend
        const legend = g.append('g')
            .attr('class', 'legend')
            .attr('transform', `translate(${width + 10}, 20)`);
        
        let legendYOffset = 0;
        
        if (currentYearData.length > 0) {
            const currentYearLegend = legend.append('g')
                .attr('transform', `translate(0, ${legendYOffset})`);
            
            currentYearLegend.append('line')
                .attr('x1', 0)
                .attr('x2', 20)
                .attr('y1', 0)
                .attr('y2', 0)
                .style('stroke', '#0366d6')
                .style('stroke-width', '3px');
            
            currentYearLegend.append('text')
                .attr('x', 25)
                .attr('y', 0)
                .attr('dy', '0.35em')
                .style('font-size', '12px')
                .style('fill', '#24292f')
                .text(`${year} Data`);
            
            legendYOffset += 20;
        }
        
        if (yearlyAverageData.length > 0) {
            const averageLegend = legend.append('g')
                .attr('transform', `translate(0, ${legendYOffset})`);
            
            averageLegend.append('line')
                .attr('x1', 0)
                .attr('x2', 20)
                .attr('y1', 0)
                .attr('y2', 0)
                .style('stroke', '#86909c')
                .style('stroke-width', '2px');
            
            averageLegend.append('text')
                .attr('x', 25)
                .attr('y', 0)
                .attr('dy', '0.35em')
                .style('font-size', '12px')
                .style('fill', '#24292f')
                .text('Average');
            
            legendYOffset += 20;
        }
        
        // Add warning levels to legend
        this.addWarningLevelsToLegend(legend, legendYOffset, warningLevelsData, selectedSensor);
    }
    
    createGraphTooltip() {
        let tooltip = document.querySelector('.graph-tooltip');
        if (!tooltip) {
            tooltip = document.createElement('div');
            tooltip.className = 'graph-tooltip';
            document.body.appendChild(tooltip);
        }
        return tooltip;
    }
    
    showGraphTooltip(event, data, tooltip) {
        const formattedDate = data.date.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        
        const dataTypeInfo = data.dataType ? `<br><span style="color: ${data.color}; font-weight: bold;">${data.dataType}</span>` : '';
        
        tooltip.innerHTML = `
            <strong>${formattedDate}</strong>${dataTypeInfo}<br>
            Water Level: ${data.value.toFixed(0)} cm
        `;
        
        tooltip.classList.add('visible');
        this.updateGraphTooltipPosition(event, tooltip);
    }
    
    updateGraphTooltipPosition(event, tooltip) {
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
    
    showGraphTooltipInteractive(event, primaryData, currentData, averageData, tooltip) {
        const formattedDate = primaryData.date.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        
        let tooltipContent = `<strong>${formattedDate}</strong><br>`;
        
        // Show current year data if available
        if (currentData) {
            tooltipContent += `<span style="color: #0366d6; font-weight: bold;">Current Year:</span> ${currentData.value.toFixed(1)} cm<br>`;
        }
        
        // Show average data if available
        if (averageData) {
            tooltipContent += `<span style="color: #86909c; font-weight: bold;">Long-term Avg:</span> ${averageData.value.toFixed(1)} cm<br>`;
        }
        
        // Remove trailing <br>
        tooltipContent = tooltipContent.replace(/<br>$/, '');
        
        tooltip.innerHTML = tooltipContent;
        tooltip.classList.add('visible');
        this.updateGraphTooltipPosition(event, tooltip);
    }
    
    hideGraphTooltip(tooltip) {
        tooltip.classList.remove('visible');
    }
    
    showGraphNoData() {
        const loadingElement = document.getElementById('graph-loading');
        const graphElement = document.getElementById('water-level-graph-svg');
        const statsElement = document.getElementById('graph-stats');
        
        if (loadingElement) {
            loadingElement.innerHTML = `
                <div class="graph-no-data">
                    <div class="graph-no-data-icon">📊</div>
                    <div>No water level data available</div>
                    <div style="font-size: 14px; opacity: 0.7;">Select a measuring station with available data</div>
                </div>
            `;
            loadingElement.style.display = 'flex';
        }
        
        if (graphElement) graphElement.style.display = 'none';
        if (statsElement) statsElement.style.display = 'none';
    }
    
    updateSelectedDateMarker(selectedDate) {
        if (!this.currentGraphElements || !selectedDate) return;
        
        const {
            xScale,
            yScale,
            currentYearData,
            yearlyAverageData,
            selectedLine,
            selectedPointCurrent,
            selectedPointAverage
        } = this.currentGraphElements;
        
        // Find data points for the selected date
        const selectedDateObj = new Date(selectedDate);
        const closestCurrent = this.findClosestDataPoint(currentYearData, selectedDateObj);
        const closestAverage = this.findClosestDataPoint(yearlyAverageData, selectedDateObj);
        
        if (closestCurrent || closestAverage) {
            // Use the date from whichever data point we found (prefer current year)
            const referenceDate = closestCurrent ? closestCurrent.date : closestAverage.date;
            const selectedX = xScale(referenceDate);
            
            // Show and position the selected date line
            selectedLine
                .attr('x1', selectedX)
                .attr('x2', selectedX)
                .style('opacity', 0.8);
                
            // Show current year point if data exists
            if (closestCurrent) {
                selectedPointCurrent
                    .attr('cx', xScale(closestCurrent.date))
                    .attr('cy', yScale(closestCurrent.value))
                    .style('opacity', 0.9);
            } else {
                selectedPointCurrent.style('opacity', 0);
            }
            
            // Show average point if data exists
            if (closestAverage) {
                selectedPointAverage
                    .attr('cx', xScale(closestAverage.date))
                    .attr('cy', yScale(closestAverage.value))
                    .style('opacity', 0.9);
            } else {
                selectedPointAverage.style('opacity', 0);
            }
        } else {
            // Hide all selected date indicators if no data found
            selectedLine.style('opacity', 0);
            selectedPointCurrent.style('opacity', 0);
            selectedPointAverage.style('opacity', 0);
        }
    }
    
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
    
    formatDate(date) {
        return date.toISOString().split('T')[0];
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
        
        // Define warning level configuration with colors matching CSS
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
                    .style('background', 'white')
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
     * Add warning levels to the legend
     */
    addWarningLevelsToLegend(legend, startOffset, warningLevelsData, selectedSensor) {
        if (!warningLevelsData || !selectedSensor || !warningLevelsData.sensors || !warningLevelsData.sensors[selectedSensor]) {
            let currentOffset = startOffset + 10;
            
            const noDataLegend = legend.append('g')
                .attr('transform', `translate(0, ${currentOffset})`);
            
            noDataLegend.append('text')
                .attr('x', 0)
                .attr('y', 0)
                .attr('dy', '0.35em')
                .style('font-size', '11px')
                .style('fill', '#6c757d')
                .style('font-style', 'italic')
                .text('No warning levels defined');
            
            return currentOffset + 15;
        }
        
        const sensorWarningLevels = warningLevelsData.sensors[selectedSensor].warningLevels;
        if (!sensorWarningLevels) {
            // Show "No warning levels defined" when sensor has no warning levels
            let currentOffset = startOffset + 10;
            
            const noDataLegend = legend.append('g')
                .attr('transform', `translate(0, ${currentOffset})`);
            
            noDataLegend.append('text')
                .attr('x', 0)
                .attr('y', 0)
                .attr('dy', '0.35em')
                .style('font-size', '11px')
                .style('fill', '#6c757d')
                .style('font-style', 'italic')
                .text('No warning levels defined');
            
            return currentOffset + 15;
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
                color: '#ca1104'
            }
        ];
        
        let currentOffset = startOffset + 10; // Add some spacing
        
        // Check if any warning levels are defined for this sensor
        const hasWarningLevels = Object.keys(sensorWarningLevels).some(key => 
            sensorWarningLevels[key] !== null && 
            sensorWarningLevels[key] !== undefined && 
            !isNaN(sensorWarningLevels[key])
        );
        
        if (!hasWarningLevels) {
            // Show "No warning levels defined" when all warning levels are null/undefined
            const noDataLegend = legend.append('g')
                .attr('transform', `translate(0, ${currentOffset})`);
            
            noDataLegend.append('text')
                .attr('x', 0)
                .attr('y', 0)
                .attr('dy', '0.35em')
                .style('font-size', '11px')
                .style('fill', '#6c757d')
                .style('font-style', 'italic')
                .text('No warning levels defined');
            
            return currentOffset + 15;
        }
        
        // Add title for warning levels section
        const titleLegend = legend.append('g')
            .attr('transform', `translate(0, ${currentOffset})`);
        
        titleLegend.append('text')
            .attr('x', 0)
            .attr('y', 0)
            .attr('dy', '0.35em')
            .style('font-size', '11px')
            .style('font-weight', 'bold')
            .style('fill', '#24292f')
            .text('Warning Levels:');
        
        currentOffset += 15;
        
        // Add warning level legend items
        warningLevelConfig.forEach(config => {
            const levelValue = sensorWarningLevels[config.key];
            if (levelValue !== null && levelValue !== undefined && !isNaN(levelValue)) {
                const warningLegend = legend.append('g')
                    .attr('transform', `translate(0, ${currentOffset})`);
                
                warningLegend.append('line')
                    .attr('x1', 0)
                    .attr('x2', 15)
                    .attr('y1', 0)
                    .attr('y2', 0)
                    .style('stroke', config.color)
                    .style('stroke-width', '2px')
                    .style('stroke-dasharray', '4,2');
                
                warningLegend.append('text')
                    .attr('x', 20)
                    .attr('y', 0)
                    .attr('dy', '0.35em')
                    .style('font-size', '10px')
                    .style('fill', '#24292f')
                    .text(`${config.label} (${levelValue}cm)`);
                
                currentOffset += 15;
            }
        });
        
        return currentOffset;
    }
}
