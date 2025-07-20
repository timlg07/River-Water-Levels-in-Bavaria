class BoxplotGraph {
    constructor(containerId) {
        this.containerId = containerId;
        this.statsData = null;

        this.init();
        this.listenForStationChanges();
    }

    async init() {
        this.setupSVG();
        await this.loadData();
        this.waitForSensorSelection();
        this.setupStatListener();
    }

    waitForSensorSelection() {
        if (window.dateSelector && window.dateSelector.selectedSensor) {
            this.render(window.dateSelector.selectedSensor);
        } else {
            console.log("No sensor selected yet. Waiting for sensor selection...");
            setTimeout(() => this.waitForSensorSelection(), 100);
        }
    }

    setupSVG() {
        const container = document.querySelector(this.containerId);
        const bounds = container.getBoundingClientRect();

        this.margin = { top: 20, right: 30, bottom: 40, left: 60 };
        this.width = bounds.width - this.margin.left - this.margin.right;
        this.height = bounds.height - this.margin.top - this.margin.bottom;

        this.svg = d3.select(this.containerId)
            .attr("width", this.width + this.margin.left + this.margin.right)
            .attr("height", this.height + this.margin.top + this.margin.bottom)
            .append("g")
            .attr("transform", `translate(${this.margin.left},${this.margin.top})`);

        this.tooltip = d3.select("#boxplot-tooltip");
    }

    setupStatListener() {
        const changeDate = (() => {
            const dateInput = document.getElementById('date-input');
            return (date) => {
                // TODO: FIX
                if (dateInput) {
                    dateInput.value = date;
                    window.dateSelector.onDateSelected(date);
                }
            };
        })();
        const min = document.getElementById("station-min");
        if (min) {
            const parent = min.parentElement;
            parent.style.cursor = "pointer";
            parent.addEventListener("mouseenter", e => {
                const date = min.dataset.date;
                this.tooltip.transition().duration(200).style("opacity", .9);
                this.tooltip.html(`Overall minimum value for this station<br>Date: ${date}<br><em>Click to select this date</em>`)
                    .style("left", (e.pageX + 15) + "px")
                    .style("top", (e.pageY - 28) + "px");
            });
            parent.addEventListener("mouseleave", () => {
                this.tooltip.transition().duration(500).style("opacity", 0);
            });
            parent.addEventListener("click", () => {
                const date = min.dataset.date;
                if (date && date !== 'No date available') {
                    changeDate(date);
                } else {
                    console.warn("No date available for minimum value.");
                }
            });
        }
        const max = document.getElementById("station-max");
        if (max) {
            const parent = max.parentElement;
            parent.style.cursor = "pointer";
            parent.addEventListener("mouseenter", e => {
                const date = max.dataset.date;
                this.tooltip.transition().duration(200).style("opacity", .9);
                this.tooltip.html(`Overall maximum value for this station<br>Date: ${date}<br><em>Click to select this date</em>`)
                    .style("left", (e.pageX + 15) + "px")
                    .style("top", (e.pageY - 28) + "px");
            });
            parent.addEventListener("mouseleave", () => {
                this.tooltip.transition().duration(500).style("opacity", 0);
            });
            parent.addEventListener("click", () => {
                const date = max.dataset.date;
                if (date && date !== 'No date available') {
                    changeDate(date);
                } else {
                    console.warn("No date available for maximum value.");
                }
            });
        }
    }

    async loadData() {
        try {
            const response = await fetch('data/aggregated-water-data/water_level_boxplot_stats.json');
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            this.statsData = await response.json();
            document.querySelector("#boxplot-loading").style.display = 'none';
        } catch (error) {
            console.error("Error loading boxplot statistics:", error);
            document.querySelector("#boxplot-loading").textContent = 'Error loading data.';
        }
    }

    listenForStationChanges() {
        window.addEventListener('sensorChanged', (e) => {
            const newStationId = e.detail.selectedSensorId;
            if (newStationId) {
                this.render(newStationId);
            } else {
                console.warn("No station ID provided in sensorChanged event.");
            }
        });
    }

    render(stationId) {
        this.svg.selectAll("*").remove(); // Clear previous chart

        if (!this.statsData || !this.statsData.stations[stationId]) {
            console.warn(`No boxplot data available for station ${stationId}`);
            return;
        }

        const stationStats = this.statsData.stations[stationId].monthlyStats;

        // --- scales ---
        const yDomain = [
            d3.min(stationStats, d => d.min) * 0.95,
            d3.max(stationStats, d => d.max) * 1.05
        ];

        const xScale = d3.scaleBand()
            .range([0, this.width])
            .domain(d3.range(1, 13).map(m => new Date(2000, m - 1, 1).toLocaleString('default', { month: 'short' })))
            .paddingInner(0.2)
            .paddingOuter(0.1);

        const yScale = d3.scaleLinear()
            .domain(yDomain)
            .range([this.height, 0]);

        // --- Axes ---

        this.svg.append('g')
            .selectAll('.grid-line-x')
            .data(xScale.domain())
            .enter()
            .append('line')
            .attr('class', 'grid-line')
            .attr('x1', d => xScale(d))
            .attr('x2', d => xScale(d))
            .attr('y1', 0)
            .attr('y2', height)
            .style('stroke', '#e1e5e9')
            .style('stroke-width', '1px');
            
        this.svg.append('g')
            .selectAll('.grid-line-y')
            .data(yScale.ticks(5))
            .enter()
            .append('line')
            .attr('class', 'grid-line')
            .attr('x1', 0)
            .attr('x2', width)
            .attr('y1', d => yScale(d))
            .attr('y2', d => yScale(d))
            .style('stroke', '#e1e5e9')
            .style('stroke-width', '1px');

        this.svg.append("g")
            .attr("transform", `translate(0, ${this.height})`)
            .call(d3.axisBottom(xScale));

        this.svg.append("g")
            .call(d3.axisLeft(yScale))
            .append("text")
            .attr("transform", "rotate(-90)")
            .attr("y", -this.margin.left + 15)
            .attr("x", -this.height / 2)
            .attr("dy", "1em")
            .style("text-anchor", "middle")
            .style("fill", "#333")
            .text("Water Level (cm)");

        // --- Drawing Boxplots ---
        const boxWidth = xScale.bandwidth();

        // Vertical whisker lines
        this.svg.selectAll(".whisker")
            .data(stationStats)
            .enter()
            .append("line")
            .attr("class", "whisker")
            .attr("x1", d => xScale(new Date(2000, d.month - 1, 1).toLocaleString('default', { month: 'short' })) + boxWidth / 2)
            .attr("x2", d => xScale(new Date(2000, d.month - 1, 1).toLocaleString('default', { month: 'short' })) + boxWidth / 2)
            .attr("y1", d => yScale(d.min))
            .attr("y2", d => yScale(d.max));

        // IQR Boxes
        this.svg.selectAll(".box")
            .data(stationStats)
            .enter()
            .append("rect")
            .attr("class", "box")
            .attr("x", d => xScale(new Date(2000, d.month - 1, 1).toLocaleString('default', { month: 'short' })))
            .attr("y", d => yScale(d.q3))
            .attr("height", d => yScale(d.q1) - yScale(d.q3))
            .attr("width", boxWidth);

        // Median lines
        this.svg.selectAll(".median")
            .data(stationStats)
            .enter()
            .append("line")
            .attr("class", "median")
            .attr("x1", d => xScale(new Date(2000, d.month - 1, 1).toLocaleString('default', { month: 'short' })))
            .attr("x2", d => xScale(new Date(2000, d.month - 1, 1).toLocaleString('default', { month: 'short' })) + boxWidth)
            .attr("y1", d => yScale(d.median))
            .attr("y2", d => yScale(d.median));
            
        // Tooltip hover area
        this.svg.selectAll(".hover-area")
            .data(stationStats)
            .enter()
            .append("rect")
            .attr("class", "hover-area")
            .attr("x", d => xScale(new Date(2000, d.month - 1, 1).toLocaleString('default', { month: 'short' })))
            .attr("y", 0)
            .attr("height", this.height)
            .attr("width", boxWidth)
            .style("fill", "none")
            .style("pointer-events", "all")
            .on("mouseover", (event, d) => {
                this.tooltip.transition().duration(200).style("opacity", .9);
                this.tooltip.html(`
                    <strong>${new Date(2000, d.month - 1, 1).toLocaleString('default', { month: 'long' })}</strong>
                    Max: ${d.max.toFixed(0)} cm<br>
                    Q3: ${d.q3.toFixed(0)} cm<br>
                    Median: ${d.median.toFixed(0)} cm<br>
                    Q1: ${d.q1.toFixed(0)} cm<br>
                    Min: ${d.min.toFixed(0)} cm<br>
                    Count: ${d.count} days
                `)
                .style("left", (event.pageX + 15) + "px")
                .style("top", (event.pageY - 28) + "px");
            })
            .on("mouseout", () => {
                this.tooltip.transition().duration(500).style("opacity", 0);
            });

        this.updateStats(stationId);
    }

    updateStats(stationId) {
        const stats = this.statsData.stations[stationId];
        if (!stats.overallStats) {
            document.getElementById("boxplot-graph-stats").style.display = 'none';
            return;
        }

        document.getElementById("boxplot-graph-stats").style.display = 'flex';
        document.getElementById("station-min").textContent = stats.overallStats.min.toFixed(0);
        document.getElementById("station-min").dataset.date = stats.overallStats.minDate || 'No date available';
        document.getElementById("station-mean").textContent = stats.overallStats.MW.toFixed(0);
        document.getElementById("station-median").textContent = stats.overallStats.median.toFixed(0);
        document.getElementById("station-max").textContent = stats.overallStats.max.toFixed(0);
        document.getElementById("station-max").dataset.date = stats.overallStats.maxDate || 'No date available';
    }
}

// Initialize the graph once the DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
    window.boxplotGraph = new BoxplotGraph("#boxplot-graph");
});