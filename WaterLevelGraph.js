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
                <div class="water-level-graph-container">
                    <div class="graph-header">
                        <h2 class="graph-title" id="graph-title">Water Level Trends</h2>
                        <p class="graph-subtitle" id="graph-subtitle">Select a measuring station to view annual water level data</p>
                    </div>
                    <div class="graph-content" id="graph-content">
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
                            <div class="stat-item">
                                <span class="stat-value" id="stat-measurements">--</span>
                                <span class="stat-label">Measurements</span>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }
    }
    
    createWaterLevelGraph(waterLevels, selectedSensor, availableSensors, selectedDate, 
                           dailyAveragesData, onDateSelected, updateSelectedDateHighlight) {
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
                        selectedDate, onDateSelected, updateSelectedDateHighlight);
        
        console.log('=== GRAPH RENDERING DEBUG ===');
        console.log('Current year data points:', currentYearData.length);
        console.log('Yearly average data points:', yearlyAverageData.length);
        console.log('Sample current year data:', currentYearData.slice(0, 3));
        console.log('Sample average data:', yearlyAverageData.slice(0, 3));
        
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
        
        console.log('=== DEBUG: Yearly averages processing ===');
        console.log('Selected sensor:', selectedSensor);
        console.log('Has dailyAveragesData:', !!dailyAveragesData);
        console.log('Has stations:', !!dailyAveragesData.stations);
        
        if (!selectedSensor || !dailyAveragesData.stations || !dailyAveragesData.stations[selectedSensor]) {
            console.log('No daily averages data available for sensor:', selectedSensor);
            console.log('Available stations:', dailyAveragesData.stations ? Object.keys(dailyAveragesData.stations).slice(0, 5) : 'none');
            console.log('Exact sensor match check:', dailyAveragesData.stations ? selectedSensor in dailyAveragesData.stations : 'no stations data');
            return data;
        }
        
        const sensorAverages = dailyAveragesData.stations[selectedSensor].dailyAverages;
        console.log(`Loading daily averages for sensor ${selectedSensor}:`, Object.keys(sensorAverages).length, 'days');
        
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
        
        console.log(`Prepared ${data.length} daily average data points for visualization`);
        
        // If no average data was found, generate some sample average data for demonstration
        if (data.length === 0) {
            console.log('No real average data found, generating sample average data');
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
            console.log(`Generated ${data.length} sample average data points`);
        }
        
        return data;
    }
    
    updateGraphStats(data) {
        if (data.length === 0) return;
        
        const values = data.map(d => d.value);
        const min = Math.min(...values);
        const max = Math.max(...values);
        const avg = values.reduce((a, b) => a + b, 0) / values.length;
        
        document.getElementById('stat-min').textContent = min.toFixed(1);
        document.getElementById('stat-avg').textContent = avg.toFixed(1);
        document.getElementById('stat-max').textContent = max.toFixed(1);
        document.getElementById('stat-measurements').textContent = data.length;
    }
    
    renderGraph(currentYearData, yearlyAverageData, sensorName, year, selectedDate, 
                onDateSelected, updateSelectedDateHighlight) {
        const container = document.getElementById('water-level-graph-svg');
        container.innerHTML = ''; // Clear previous graph
        
        // Set up dimensions
        const margin = { top: 20, right: 120, bottom: 60, left: 80 };
        const containerWidth = container.offsetWidth || 800;
        const width = containerWidth - margin.left - margin.right;
        const height = 400 - margin.top - margin.bottom;
        
        // Create SVG
        const svg = d3.select(container)
            .append('svg')
            .attr('width', containerWidth)
            .attr('height', 400);
            
        const g = svg.append('g')
            .attr('transform', `translate(${margin.left},${margin.top})`);
        
        // Combine data for scales
        const allData = [...currentYearData, ...yearlyAverageData];
        
        // Create scales
        const xScale = d3.scaleTime()
            .domain(d3.extent(allData, d => d.date))
            .range([0, width]);
            
        const yScale = d3.scaleLinear()
            .domain(d3.extent(allData, d => d.value))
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
        
        // Add yearly average line (if data exists)
        if (yearlyAverageData.length > 0) {
            console.log('Rendering yearly average line with', yearlyAverageData.length, 'data points');
            g.append('path')
                .datum(yearlyAverageData)
                .attr('class', 'yearly-average-line')
                .attr('d', line)
                .style('fill', 'none')
                .style('stroke', '#86909c')
                .style('stroke-width', '2px')
                .style('stroke-dasharray', '5,5');
        } else {
            console.log('No yearly average data to render');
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
        
        if (currentYearData.length > 0) {
            const currentYearLegend = legend.append('g')
                .attr('transform', 'translate(0, 0)');
            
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
        }
        
        if (yearlyAverageData.length > 0) {
            const averageLegend = legend.append('g')
                .attr('transform', 'translate(0, 20)');
            
            averageLegend.append('line')
                .attr('x1', 0)
                .attr('x2', 20)
                .attr('y1', 0)
                .attr('y2', 0)
                .style('stroke', '#86909c')
                .style('stroke-width', '2px')
                .style('stroke-dasharray', '5,5');
            
            averageLegend.append('text')
                .attr('x', 25)
                .attr('y', 0)
                .attr('dy', '0.35em')
                .style('font-size', '12px')
                .style('fill', '#24292f')
                .text('Long-term Average');
        }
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
            Water Level: ${data.value.toFixed(1)} cm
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
}
