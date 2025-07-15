# Quick Start Guide

## Test the Scraper (3 sensors only)
```bash
cd warning_levels
node test_scraper.js
```

## Extract All Sensor IDs
```bash
cd warning_levels  
node extract_sensor_ids.js
```

## Run Full Scraper (All 544 sensors - takes several hours)
```bash
cd warning_levels
node scraper.js
```

## Check Results
- Test results: `test_warning_levels.json`
- Full results: `../data/warning_levels_per_station.json`
- Sensor list: `sensor_ids.json` or `sensor_ids.txt`

## What Gets Scraped

For each sensor, the scraper extracts:
- ✅ Station name
- ✅ Meldestufe 1-4 (warning thresholds in cm)
- ✅ Last measurement value and timestamp  
- ✅ Hochwassergefahrenfläche HW100 (flood level)

## Example Output
```json
{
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
```
