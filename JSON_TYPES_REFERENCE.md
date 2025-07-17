# JSON Data Types Documentation

This document provides a technical overview of the JSON data structures used in the Bavarian Water Level Visualization system.

## Quick Reference

| File | Purpose | Size | Structure |
|------|---------|------|-----------|
| `water_levels_YYYY.json` | Annual measurement data | ~20MB | `{year, sensors: {ID: {metadata, measurements}}}` |
| `daily_averages_per_station.json` | Historical daily averages | ~2MB | `{metadata, stations: {ID: {metadata, statistics, dailyAverages}}}` |
| `warning_levels_per_station.json` | Alert thresholds | ~100KB | `{metadata, sensors: {ID: {metadata, warningLevels}}}` |

## Water Level Data Format

### Annual Files (`water_levels_2024.json`)
```json
{
  "year": "2024",
  "totalSensors": 544,
  "totalMeasurements": 198481,
  "sensors": {
    "10026301": {
      "metadata": {
        "messstellenName": "Neu Ulm, Bad Held",
        "gewaesser": "Donau",
        "ostwert": "573054",
        "nordwert": "5360044"
      },
      "measurements": [
        {
          "datum": "2024-01-01",
          "mittelwert": "209.00",
          "maximum": "211.00",
          "minimum": "206.00",
          "pruefstatus": "Geprueft"
        }
      ]
    }
  }
}
```

**Key German Terms:**
- `messstellenName` = Station name
- `gewaesser` = Water body/river
- `datum` = Date
- `mittelwert` = Average value (main measurement)
- `pruefstatus` = Verification status

## Daily Averages Format

### Historical Averages (`daily_averages_per_station.json`)
```json
{
  "metadata": {
    "yearsRange": "1954-2024",
    "totalStations": 544
  },
  "stations": {
    "10026301": {
      "dailyAverages": {
        "01-01": {
          "average": 182.26,
          "measurementCount": 43,
          "yearsWithData": 43
        }
      }
    }
  }
}
```

**Usage:** Provides baseline for comparison graphs showing normal vs. current levels.

## Warning Levels Format

### Alert Thresholds (`warning_levels_per_station.json`)
```json
{
  "metadata": {
    "totalStations": 537,
    "warningLevels": ["meldestufe1", "meldestufe2", "meldestufe3", "meldestufe4"]
  },
  "sensors": {
    "10026301": {
      "warningLevels": {
        "meldestufe1": 280,
        "meldestufe2": 350,
        "meldestufe3": 430,
        "meldestufe4": 480
      }
    }
  }
}
```

**Warning Levels:**
- `meldestufe1` = Minor flooding (yellow)
- `meldestufe2` = Moderate flooding (orange)  
- `meldestufe3` = Significant flooding (red)
- `meldestufe4` = Severe flooding (dark red)

## Data Processing Examples

### Loading Current Year Data
```javascript
const response = await fetch('./data/aggregated-water-data/water_levels_2024.json');
const data = await response.json();

// Extract sensor info
Object.keys(data.sensors).forEach(sensorId => {
  const sensor = data.sensors[sensorId];
  const name = sensor.metadata.messstellenName;
  const river = sensor.metadata.gewaesser;
  console.log(`${name} on ${river}`);
});
```

### Processing Measurements
```javascript
const sensor = data.sensors['10026301'];
sensor.measurements.forEach(measurement => {
  const date = measurement.datum;          // "2024-01-01"
  const level = measurement.mittelwert;    // "209.00"
  const value = parseFloat(level);         // 209.0
  
  // Convert date
  const dateObj = new Date(date);
  console.log(`${dateObj.toDateString()}: ${value} cm`);
});
```

### Accessing Historical Averages
```javascript
const averages = dailyAveragesData.stations['10026301'].dailyAverages;

// Get average for specific day
const jan1 = averages['01-01'].average;  // 182.26

// Generate full year of averages for graphing
const yearlyAverages = Object.entries(averages).map(([monthDay, data]) => {
  const [month, day] = monthDay.split('-').map(Number);
  return {
    date: new Date(2024, month - 1, day),
    value: data.average
  };
});
```

### Warning Level Checking
```javascript
function getWarningLevel(waterLevel, sensorId) {
  const levels = warningLevelsData.sensors[sensorId]?.warningLevels;
  if (!levels) return 'normal';
  
  if (waterLevel >= levels.meldestufe4) return 'severe';
  if (waterLevel >= levels.meldestufe3) return 'significant';  
  if (waterLevel >= levels.meldestufe2) return 'moderate';
  if (waterLevel >= levels.meldestufe1) return 'minor';
  return 'normal';
}

// Usage
const currentLevel = 285;
const status = getWarningLevel(currentLevel, '10026301'); // 'minor'
```

## Geographic Data Integration

### Coordinate System
All sensors use **UTM Zone 32N (ETRS89)** coordinates:
```javascript
const sensor = data.sensors['10026301'];
const eastUTM = parseFloat(sensor.metadata.ostwert);   // 573054
const northUTM = parseFloat(sensor.metadata.nordwert); // 5360044

// Convert to lat/lng for mapping
const [lng, lat] = proj4(utmProjection, wgs84Projection, [eastUTM, northUTM]);
```

### Station Positioning
```javascript
// Extract all sensor coordinates
const stationLocations = Object.entries(data.sensors)
  .filter(([id, sensor]) => sensor.metadata.ostwert && sensor.metadata.nordwert)
  .map(([id, sensor]) => ({
    id: id,
    name: sensor.metadata.messstellenName,
    river: sensor.metadata.gewaesser,
    coordinates: [
      parseFloat(sensor.metadata.ostwert),
      parseFloat(sensor.metadata.nordwert)
    ]
  }));
```

## Performance Considerations

### File Loading Strategy
```javascript
// Load in optimal order
async function initializeData() {
  // 1. Load lightweight configuration first
  await loadWarningLevels();      // ~100KB
  
  // 2. Load historical baselines  
  await loadDailyAverages();      // ~2MB
  
  // 3. Load current year data last
  await loadWaterDataForYear();   // ~20MB
}
```

### Memory Management
- Large files: Stream processing for measurements
- Cache strategies: Keep current year + previous year
- Lazy loading: Load years on demand

### Data Validation
```javascript
function validateMeasurement(measurement) {
  return measurement.datum && 
         measurement.mittelwert &&
         !isNaN(parseFloat(measurement.mittelwert)) &&
         parseFloat(measurement.mittelwert) >= 0 &&
         parseFloat(measurement.mittelwert) <= 1000; // reasonable range
}
```

## Error Handling Patterns

### Graceful Degradation
```javascript
// Fallback for missing data
if (!yearData || !yearData.sensors || !yearData.sensors[sensorId]) {
  console.log('No data available, using sample data');
  generateSampleData();
  return;
}

// Handle missing measurements
const measurements = stationData.measurements || [];
if (measurements.length === 0) {
  console.log('No measurements found for sensor');
  // Show "No Data" in UI
}
```

### Data Structure Checks
```javascript
// Defensive programming
const hasValidStructure = 
  data && 
  data.sensors && 
  typeof data.sensors === 'object' &&
  Object.keys(data.sensors).length > 0;

if (!hasValidStructure) {
  throw new Error('Invalid data structure');
}
```

## Data Statistics

### 2024 Dataset
- **Total Sensors:** 544 active measuring stations
- **Total Measurements:** 198,481 daily readings
- **Coverage:** Complete year with 366 days (leap year)
- **Data Completeness:** ~99.8% (minimal gaps)
- **Geographic Coverage:** All major rivers in Bavaria

### Historical Range
- **Years Available:** 1954-2024 (70+ years)
- **Data Quality:** Improving over time, most complete after 1980
- **Station Network:** Growing from ~50 stations (1950s) to 544 (2024)

## Integration Checklist

### Frontend Requirements
- [ ] Handle async data loading
- [ ] Implement loading states
- [ ] Validate data structures
- [ ] Graceful error handling
- [ ] Memory management for large files

### Backend Processing
- [ ] Consistent date formatting (YYYY-MM-DD)
- [ ] UTF-8 encoding for German characters
- [ ] Coordinate system transformations
- [ ] Data quality validation
- [ ] Compression for large files

### Visualization
- [ ] Time series data preparation
- [ ] Warning level color coding
- [ ] Historical baseline comparison
- [ ] Geographic positioning
- [ ] Interactive tooltips with metadata
