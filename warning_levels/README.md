# Warning Levels Scraper for Bavarian Water Monitoring

This directory contains scripts to scrape warning levels (Meldestufen) from the Bavarian water level monitoring system at https://www.hnd.bayern.de/.

## Overview

The scraper extracts warning level thresholds for all 544 water level monitoring stations in Bavaria. For each station, it collects:

- **Meldestufe 1-4**: Warning level thresholds in centimeters
- **Station name**: Official name of the monitoring station
- **Last measurement**: Most recent water level reading
- **Hochwassergefahrenfläche HW100**: 100-year flood level threshold

## Files

### Core Scripts

- **`scraper.js`** - Main production scraper for all 544 sensors
- **`test_scraper.js`** - Test version that processes only 3 sensors for validation
- **`extract_sensor_ids.js`** - Utility to extract sensor IDs from daily averages data

### Generated Data Files

- **`sensor_ids.json`** - List of all 544 sensor IDs
- **`sensor_ids.txt`** - Text file with one sensor ID per line
- **`test_warning_levels.json`** - Sample results from test scraper
- **`warning_levels_per_station.json`** - Final output with all scraped data (generated after full run)

## Installation

1. Install Node.js dependencies:
```bash
npm install puppeteer
```

2. Ensure you have the daily averages data file at:
```
../data/daily_averages_per_station.json
```

## Usage

### Quick Test (3 sensors)
```bash
node test_scraper.js
```

### Extract Sensor IDs Only
```bash
node extract_sensor_ids.js
```

### Full Scraping (All 544 sensors)
```bash
node scraper.js
```

**⚠️ Warning**: The full scraper takes several hours to complete as it processes 544 sensors with respectful delays between requests.

## How It Works

### 1. Sensor ID Extraction
The scraper first reads all sensor IDs from the daily averages JSON file:
```javascript
const data = JSON.parse(fs.readFileSync('./data/daily_averages_per_station.json', 'utf8'));
const sensorIds = Object.keys(data.stations); // 544 sensor IDs
```

### 2. Web Scraping Process
For each sensor ID, the scraper:

1. **Searches** for the sensor on https://www.hnd.bayern.de/search?suche={sensorId}
2. **Finds** the "Pegel" link in the search results
3. **Navigates** to the sensor detail page
4. **Extracts** warning levels from the `<ul class="listcolor">` element

### 3. Data Extraction
The scraper looks for specific patterns in the HTML:

```html
<ul class="listcolor">
  <li style="color:#2AAAFF">
    <span style="color:black">Letzter Messwert vom <b>15.07.25 22:45</b> Uhr: <b>59</b> cm</span>
  </li>
  <li style="color:#CEB510">
    <span style="color:black"><strong>Meldestufe 1</strong> 500 cm</span>
  </li>
  <li style="color:#FF9C00">
    <span style="color:black"><strong>Meldestufe 2</strong> 550 cm</span>
  </li>
  <li style="color:#FF0000">
    <span style="color:black"><strong>Meldestufe 3</strong> 600 cm</span>
  </li>
  <li style="color:#840084">
    <span style="color:black"><strong>Meldestufe 4</strong> 780 cm</span>
  </li>
  <li style="color:black">
    <span style="color:black"><b>Hochwassergefahrenfläche HW<sub>100</sub></b> 800 cm</span>
  </li>
</ul>
```

## Output Format

The scraper generates a JSON file with the following structure:

```json
{
  "metadata": {
    "scrapedAt": "2025-07-15T20:30:00.000Z",
    "totalSensors": 544,
    "successfullyProcessed": 542,
    "failed": 2,
    "source": "https://www.hnd.bayern.de/"
  },
  "sensors": {
    "18004506": {
      "sensorId": "18004506",
      "stationName": "Mühldorf",
      "warningLevels": {
        "meldestufe1": 500,
        "meldestufe2": 550,
        "meldestufe3": 600,
        "meldestufe4": 780
      },
      "lastMeasurement": {
        "value": 59,
        "rawText": "Letzter Messwert vom 15.07.25 22:45 Uhr: 59 cm"
      },
      "hochwassergefahrflaeche": 800
    }
  }
}
```

## Configuration

### Scraper Settings
- **Batch Size**: 10 sensors per batch (configurable)
- **Delay Between Requests**: 2000ms (2 seconds) to be respectful to the server
- **Timeout**: 30 seconds per page load
- **Browser**: Headless Chrome with no-sandbox mode

### Rate Limiting
The scraper implements several measures to avoid overwhelming the server:
- Processes sensors in small batches
- 2-3 second delays between requests
- Saves progress after each batch
- Graceful error handling and retries

## Error Handling

The scraper handles various error conditions:
- **Network timeouts**: Logs error and continues with next sensor
- **Missing Pegel links**: Some sensors may not have detail pages
- **Parse errors**: Malformed HTML or unexpected page structure
- **Browser crashes**: Automatically closes browser and reports errors

## Progress Monitoring

The scraper provides detailed console output:
```
🚀 Starting warning levels scraping process...
📖 Reading sensor IDs from daily averages file...
✅ Found 544 sensor IDs
🌐 Launching browser...

📦 Processing batch 1/55 (sensors 1-10)
  🔍 Processing sensor: 10026301
    ✅ Extracted data for 10026301: {...}
  🔍 Processing sensor: 10032009
    ✅ Extracted data for 10032009: {...}
💾 Saving progress... (2 successful, 0 failed)
```

## Data Usage

The scraped warning levels can be used to:
1. **Color-code water level visualizations** based on warning thresholds
2. **Generate alerts** when current levels approach warning stages
3. **Historical analysis** of how often warning levels are exceeded
4. **Risk assessment** for flood planning and management

## Integration with Main Project

The warning levels data integrates with the main water visualization project:

```javascript
// In dateSelector.js - apply warning level colors
function getWaterLevelClass(value, sensorId, warningLevels) {
    if (!warningLevels[sensorId]) return 'level-normal';
    
    const levels = warningLevels[sensorId].warningLevels;
    if (value >= levels.meldestufe4) return 'level-critical';
    if (value >= levels.meldestufe3) return 'level-warning3';
    if (value >= levels.meldestufe2) return 'level-warning2';
    if (value >= levels.meldestufe1) return 'level-warning1';
    return 'level-normal';
}
```

## Maintenance

### Updating Data
Run the scraper periodically to update warning levels, as they may change:
```bash
# Monthly update recommended
node scraper.js
```

### Monitoring Changes
The scraper saves timestamp and metadata to track when data was last updated:
```json
{
  "metadata": {
    "scrapedAt": "2025-07-15T20:30:00.000Z",
    "totalSensors": 544
  }
}
```

## Technical Notes

### Browser Configuration
The scraper uses specific Chrome flags for stability:
```javascript
args: [
  '--no-sandbox',
  '--disable-setuid-sandbox', 
  '--disable-dev-shm-usage',
  '--disable-gpu'
]
```

### User Agent
Uses a standard Chrome user agent to avoid being blocked:
```javascript
'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
```

### Memory Management
The scraper is designed for long-running operations:
- Reuses single browser instance
- Processes data in batches
- Regular garbage collection through batch processing

## Troubleshooting

### Common Issues

1. **Puppeteer Installation**: If Puppeteer fails to install, try:
   ```bash
   npm install puppeteer --unsafe-perm=true --allow-root
   ```

2. **Network Errors**: The scraper includes retries and error handling for network issues

3. **Memory Issues**: For large datasets, the batch processing prevents memory overflow

4. **Website Changes**: If the target website structure changes, update the selectors in the scraper

### Debug Mode
For troubleshooting, run the test scraper with visible browser:
```javascript
const browser = await puppeteer.launch({ headless: false });
```

## License

This scraper is for educational and research purposes. Please respect the terms of service of the target website and implement appropriate rate limiting.
