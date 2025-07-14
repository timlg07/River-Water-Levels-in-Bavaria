## 📅 Date Selector Component

### ✨ Overview
A beautiful, interactive date selector with GitHub-style calendar visualization for water level monitoring! 🌊💧

### 🚀 Features

#### 🎯 Core Functionality
- 📅 **Date Input Field** - Select any date with a modern date picker
- 🏭 **Measuring Points Dropdown** - Choose from 8 Bavarian river monitoring stations
- 📊 **Year-based Calendar** - Shows the entire year of the selected date (not just last 365 days!)
- 🎯 **Selected Date Highlighting** - Blue border with glow effect around the chosen date

#### 🎨 GitHub-Style Calendar
- 📦 **Grid Layout** - 53 weeks × 7 days in a compact grid
- 🔄 **Proper Direction** - Fills top-to-bottom, then left-to-right (like GitHub commits!)
- 🏷️ **Month Labels** - Shows month names above the calendar
- 📋 **Weekday Labels** - Mon, Wed, Fri, Sun labels on the left side
- 🎨 **Perfect Alignment** - All labels and squares perfectly aligned

#### 🌊 Water Level Visualization
- 🔵 **Normal Level** - Blue squares for normal water conditions
- 🟡 **Warning Level 1** - Yellow squares for first warning threshold
- 🟠 **Warning Level 2** - Orange squares for second warning threshold  
- 🔴 **Critical Level** - Red squares for dangerous water levels
- ⚪ **No Data** - Light gray squares when no measurements available

#### 🎬 Animation System
- ▶️ **Play/Pause Button** - Compact button with play/pause icons
- 🎞️ **Smooth Animation** - Cycles through remaining days of the year
- ⏱️ **Perfect Speed** - 200ms between days for optimal viewing
- 🛑 **Smart Controls** - Auto-stops at year end, manual stop anytime
- 🔄 **Real-time Updates** - Date input and calendar highlighting update live

#### 💡 Interactive Features
- 🖱️ **Click to Select** - Click any calendar square to select that date
- 🏷️ **Hover Tooltips** - Rich tooltips showing date, level, and measurement values
- 📱 **Responsive Design** - Works beautifully on all screen sizes
- ⚡ **Instant Feedback** - Smooth transitions and visual feedback

### 🛠️ Technical Implementation

#### 📁 File Structure
- `dateSelect.html` - Main HTML page with all dependencies
- `dateSelector.css` - Modern styling with gradients and animations
- `dateSelector.js` - Complete JavaScript class with all functionality

#### 🎨 Styling Features
- 🌈 **Beautiful Gradients** - Blue gradient background container
- 🤍 **Clean Cards** - White card-style sections with shadows
- 🎯 **Focus States** - Proper focus rings for accessibility
- ✨ **Hover Effects** - Smooth transitions on all interactive elements
- 📐 **Perfect Spacing** - Consistent margins, padding, and alignment

#### ⚙️ JavaScript Architecture
- 🏗️ **Class-based Design** - Clean, maintainable DateSelector class
- 🔄 **Event Management** - Proper event binding and cleanup
- 📊 **Data Generation** - Smart sample data generation for entire years
- 🎯 **State Management** - Tracks selected date, animation state, etc.
- 🧹 **Memory Safe** - Proper interval cleanup to prevent memory leaks

### 🎮 Usage Examples

#### 🚀 Basic Initialization
```javascript
// Simple setup - just provide a container ID! 
const dateSelector = new DateSelector('date-selector');
```

#### 🎛️ Custom Event Handling
```javascript
// Override event handlers for custom behavior
dateSelector.onDateSelected = function(date) {
    console.log('User selected:', date); 📅
    // Your custom logic here! 
};

dateSelector.onMeasuringPointChanged = function(point) {
    console.log('Switched to:', point); 🏭
    // Load real data for this measuring point
};
```

#### 🎬 Animation Control
```javascript
// Programmatically control animation
dateSelector.startAnimation(); ▶️
dateSelector.stopAnimation(); ⏸️
dateSelector.toggleAnimation(); 🔄
```

### 🎯 Future Enhancements
- 🔌 **Real Data Integration** - Connect to actual water level APIs
- 🖼️ **Custom Play Icons** - Replace Unicode symbols with custom images  
- 📈 **Historical Data** - Load and display historical water measurements
- 🌍 **More Locations** - Expand beyond Bavaria to other regions
- 📱 **Mobile Optimization** - Enhanced mobile experience with touch gestures
- 🎨 **Theme Support** - Light/dark mode toggle
- 🔄 **Live Updates** - Real-time data refresh capabilities

---

## Map in D3
- Create basic map: 
    - https://d3-graph-gallery.com/graph/backgroundmap_basic.html
- Make map interactive: 
    - https://dev.to/yakovlev_alexey/creating-an-interactive-svg-map-on-the-web-2d64  
    - https://codepen.io/yakovlev-alexey/pen/MWGqKER

    ```js
    import * as d3 from "https://cdn.skypack.dev/d3@7.6.1";

    // create a D3 selection of the SVG itself
    const svg = d3.select("#map");
    // create a D3 selection of the image element
    const image = svg.selectChild("#image");

    const { width, height } = image.node().getBoundingClientRect();

    // ===========================================

    const zoom = d3.zoom().on("zoom", zoomed);

    function updateExtents() {
    const {
        width: svgWidth,
        height: svgHeight
    } = svg.node().getBoundingClientRect();

    const minScale = Math.max(svgWidth / width, svgHeight / height);

    zoom
        // scale extent is how much you can zoom into or out of the image
        .scaleExtent([minScale, 8])
        // extent is mostly used to calculate things and make them smooth during zooming and panning
        // by default it is the viewbox or width and height of the nearest SVG ancestor - this works for us
        .extent([
        [0, 0],
        [svgWidth, svgHeight]
        ])
        // translate extent is optional and is used to bound the viewport to the image
        .translateExtent([
        [0, 0],
        [width, height]
        ]);

    // apply calculated default scale
    zoom.scaleTo(svg, minScale);
    }

    // ===========================================

    const preview = svg.select("#preview");

    const rect = preview
    .append("rect")
    .style("fill-opacity", "0")
    .style("stroke", "red")
    .style("stroke-width", "3px");

    function updateViewport() {
    const {
        width: svgWidth,
        height: svgHeight
    } = svg.node().getBoundingClientRect();

    rect.attr("width", svgWidth).attr("height", svgHeight);
    }

    // ===========================================

    // apply configured zoom behaviour to our svg
    svg.call(zoom);

    updateExtents();
    updateViewport();

    window.addEventListener("resize", updateExtents);
    window.addEventListener("resize", updateViewport);

    function zoomed(event) {
    const { transform } = event;
    // apply calculated transform to the image
    image.attr("transform", transform.toString());

    const scale = 1 / transform.k;

    const inverseTransform = new d3.ZoomTransform(
        scale,
        -transform.x * scale,
        -transform.y * scale
    );

    rect.attr("transform", inverseTransform.toString());
    }

    // ===========================================

    preview.on("click", handleMinimapClick);

    const previewRect = preview.node().getBoundingClientRect();

    const PREVIEW_SCALE = 0.1;

    function handleMinimapClick(event) {
    const dx = event.clientX - previewRect.x,
        dy = event.clientY - previewRect.y;

    const position = [dx / PREVIEW_SCALE, dy / PREVIEW_SCALE];

    zoom.translateTo(svg, ...position);
    }

    ```