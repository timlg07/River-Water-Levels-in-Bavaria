# Bavaria Map with Rivers - Pre-filtering Setup

This project includes Node.js scripts to pre-filter large river datasets for efficient browser loading.

## 🎯 Problem Solved

The original rivers GeoJSON files are too large for browsers to process efficiently. These Node.js scripts pre-filter the rivers to create much smaller, optimized files.

## 📁 Required Files

Make sure you have these files in your project directory:
- `bavaria.geo.json` - Bavaria boundaries
- `more_rivers.geo.json` - Complete rivers dataset (for geographic filtering)
- `eu_hydro.geo.json` - European hydro dataset (for named rivers filtering)
- `cities_bavaria.geo.json` - Bavaria cities
- `mapTest.html` - Your map visualization
- `filter_rivers.js` - Geographic river filtering script
- `preprocess_river_data.js` - Named rivers filtering script
- `package.json` - Node.js project configuration

## 🚀 Setup & Usage

### Step 1: Install Node.js
Make sure you have Node.js installed (version 12+). Check with:
```bash
node --version
```

### Step 2: Filter Rivers by Geography (Optional)
If you have a large rivers dataset and want to filter by Bavaria boundaries:
```bash
# Filter rivers that intersect with Bavaria
node filter_rivers.js
# or
npm run filter
```

### Step 3: Process Rivers Data (Recommended)
Process river data with multiple resolution levels and optional grouping:
```bash
# Default: Generate all 4 resolution levels with grouping enabled
npm run preprocess
# or
node preprocess_river_data.js

# Enable grouping (combine river segments by name) - default behavior
npm run preprocess-grouped  
# or
node preprocess_river_data.js --group

# Disable grouping (keep individual segments separate)
npm run preprocess-separate
# or 
node preprocess_river_data.js --no-group
```

**Output files generated:**
- `eu_hydro_low.geo.json` - Low resolution (fastest loading)
- `eu_hydro_medium.geo.json` - Medium resolution (balanced)  
- `eu_hydro_high.geo.json` - High resolution (detailed)
- `eu_hydro_ultra.geo.json` - Ultra resolution (maximum detail, no simplification)

### Step 4: Open Your Map
After filtering completes, open `mapTest.html` in your browser. It will load the optimized river data.

## 📊 Expected Results

### Geographic Filtering (`filter_rivers.js`):
- ✅ Loads Bavaria boundaries and river data
- 🔍 Filters rivers that intersect with Bavaria
- 💾 Creates `more_rivers_bavaria.geo.json`
- 📈 Shows file size reduction (typically 80-95% smaller)

### Named Rivers Filtering (`preprocess_river_data.js`):
- ✅ Loads hydro dataset
- 🔍 Filters out unnamed water features (drainage, etc.)
- ⚡ Applies dynamic geometry simplification (10 points per 1000 length units)
- � **Optional:** Groups/combines river segments by name (`--group` flag)
- �💾 Creates `eu_hydro_named.geo.json`
- 📈 Shows feature reduction and file size savings
- 🌊 Keeps only actual named rivers and lakes

## 🗂️ Output Files

After running the scripts, you'll have:
- `eu_hydro_named.geo.json` - Named rivers only (recommended for map)
- `more_rivers_bavaria.geo.json` - Geographically filtered rivers
- Original files remain unchanged

## 🎨 Map Features

The map visualization includes:
- 🗺️ Interactive zoom and pan
- 🏙️ Clickable cities with zoom-to-fit
- 🌊 Hover tooltips for rivers and cities
- 🎛️ Control buttons for navigation

## 🛠️ Script Features

- **Smart Filtering**: Uses point-in-polygon algorithms to detect intersections
- **Progress Tracking**: Shows filtering progress for large datasets  
- **Error Handling**: Graceful handling of invalid geometry
- **File Size Reporting**: Shows before/after file sizes
- **Performance Optimized**: Efficient algorithms for large datasets

## 📝 Output Example

```
🚀 Bavaria Rivers Filter - Starting...

📍 Loading Bavaria boundaries...
✅ Loaded Bavaria with 1 feature(s)
🌊 Loading rivers data...
✅ Loaded 15,423 rivers
🔍 Filtering rivers that intersect with Bavaria...
   Processing river 1001/15423...
   Processing river 2001/15423...
✅ Filtering completed in 12.3s
🎯 Found 234 rivers in Bavaria (1.5% of total)
💾 Saving filtered rivers...

📊 Results:
   Original file: 45.2 MB
   Filtered file: 2.1 MB  
   Size reduction: 95.4%
   Rivers included: 234

🎉 Success! Use "rivers_bavaria_filtered.geo.json" in your map application.

🌊 Sample rivers found:
   - Danube
   - Main
   - Isar
   - Inn
   - Lech
   ... and 229 more
```

## 🗂️ Files Generated

- `rivers_bavaria_filtered.geo.json` - Optimized rivers for Bavaria (small file)

## 🔧 Troubleshooting

### ⚡ Grouping Feature

The `preprocess_river_data.js` script supports an optional grouping feature:

**Without grouping** (default):
- Each river segment remains as a separate feature
- More detailed, individual river segments
- Larger file size, more features to render

**With grouping** (`--group` flag):
- River segments with the same name are combined into single features
- Cleaner visualization with fewer overlapping segments
- Smaller file size, better browser performance
- Combined features include total length and segment count

**Example:**
```bash
# Create grouped/combined rivers (recommended)
npm run filter-grouped

# Or manually:
node preprocess_river_data.js --group
```

**"Required file not found" error:**
- Ensure `bavaria.geo.json` and `more_rivers.geo.json` exist in the project directory

**"Invalid data format" error:**
- Check that your GeoJSON files are valid JSON format
- Verify files aren't corrupted or empty

**Browser still slow:**
- Confirm the map is loading `rivers_bavaria_filtered.geo.json` (not the original large file)
- Check browser console for loading confirmation

## ⚠️ Warning Levels Scraper

This project includes a comprehensive scraper for extracting flood warning levels (Meldestufen) from all 544 Bavarian water monitoring stations.

### Quick Start
```bash
cd warning_levels
node test_scraper.js  # Test with 3 sensors
node scraper.js       # Full scrape (takes hours)
```

### What It Does
- Scrapes Meldestufe 1-4 warning thresholds for each station
- Extracts current water levels and station names
- Collects flood danger levels (Hochwassergefahrenfläche)
- Outputs structured JSON data for visualization

### Files
- `warning_levels/README.md` - Complete documentation
- `warning_levels/QUICKSTART.md` - Quick usage guide
- `warning_levels/scraper.js` - Main scraper (all 544 sensors)
- `warning_levels/test_scraper.js` - Test version (3 sensors)

The scraped data enables color-coded water level visualizations based on official warning thresholds.

Enjoy your fast-loading, interactive Bavaria map! 🗺️✨
