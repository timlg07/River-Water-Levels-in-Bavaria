# Water Level Data Structures Documentation

This document describes the JSON data structures used in the Bavarian Water Level Visualization system.

## Overview

The system uses several JSON files to store different types of water level and sensor data:

1. **Water Level Data**: `water_levels_YYYY.json` - Annual measurement data
2. **Daily Averages**: `daily_averages_per_station.json` - Historical daily averages
3. **Warning Levels**: `warning_levels_per_station.json` - Alert thresholds per station
4. **Geographic Data**: Various GeoJSON files for maps

---

## 1. Water Level Data (`water_levels_YYYY.json`)

### File Structure
```json
{
  "year": "2024",
  "generatedAt": "2025-07-14T17:21:15.631Z",
  "totalSensors": 544,
  "totalMeasurements": 198481,
  "sensors": {
    "SENSOR_ID": {
      "metadata": { ... },
      "measurements": [ ... ]
    }
  }
}
```

### Sensor Metadata
Each sensor contains comprehensive metadata about the measuring station:

```json
{
  "metadata": {
    "messstellenName": "Neu Ulm, Bad Held",
    "messstellenNr": "10026301",
    "gewaesser": "Donau",
    "ostwert": "573054",
    "nordwert": "5360044",
    "koordinatenSystem": "ETRS89 / UTM Zone 32N",
    "pegelnullpunktshoehe": "464,86 m NHN (DHHN2016)"
  }
}
```

**Field Descriptions:**
- `messstellenName`: Station name (German)
- `messstellenNr`: Station number (same as sensor ID)
- `gewaesser`: Water body/river name (German)
- `ostwert`: East coordinate (UTM)
- `nordwert`: North coordinate (UTM)
- `koordinatenSystem`: Coordinate reference system
- `pegelnullpunktshoehe`: Gauge datum height

### Measurement Data
Daily water level measurements with statistical values:

```json
{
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
```

**Field Descriptions:**
- `datum`: Date in YYYY-MM-DD format
- `mittelwert`: Daily mean water level in cm (German: "average value")
- `maximum`: Daily maximum water level in cm
- `minimum`: Daily minimum water level in cm  
- `pruefstatus`: Data verification status (German: "verified")

### Usage Example
```javascript
// Load annual data
const data2024 = await fetch('./data/aggregated-water-data/water_levels_2024.json');
const waterData = await data2024.json();

// Access specific sensor
const sensor = waterData.sensors['10026301'];
const stationName = sensor.metadata.messstellenName; // "Neu Ulm, Bad Held"
const riverName = sensor.metadata.gewaesser; // "Donau"

// Process measurements
sensor.measurements.forEach(measurement => {
  const date = measurement.datum;
  const waterLevel = parseFloat(measurement.mittelwert);
  console.log(`${date}: ${waterLevel} cm`);
});
```

---

## 2. Daily Averages (`daily_averages_per_station.json`)

### File Structure
```json
{
  "metadata": {
    "generatedAt": "2025-07-15T19:18:56.814Z",
    "description": "Daily average water levels per measuring station across all available years",
    "yearsRange": "1954-2024",
    "totalStations": 544,
    "daysPerYear": 365,
    "note": "February 29th excluded for consistency across leap and non-leap years"
  },
  "stations": {
    "SENSOR_ID": {
      "metadata": { ... },
      "statistics": { ... },
      "dailyAverages": { ... }
    }
  }
}
```

### Station Statistics
```json
{
  "statistics": {
    "totalDaysWithData": 365,
    "totalMeasurements": 15756,
    "dataCompleteness": 100
  }
}
```

### Daily Averages Data
Historical averages for each day of the year:

```json
{
  "dailyAverages": {
    "01-01": {
      "average": 182.26,
      "measurementCount": 43,
      "yearsWithData": 43
    },
    "01-02": {
      "average": 182.16,
      "measurementCount": 43,
      "yearsWithData": 43
    }
  }
}
```

**Field Descriptions:**
- Key format: `"MM-DD"` (month-day, zero-padded)
- `average`: Mean water level across all years for this day
- `measurementCount`: Total number of measurements contributing to average
- `yearsWithData`: Number of different years with data for this day

### Usage Example
```javascript
// Load daily averages
const averagesData = await fetch('./data/daily_averages_per_station.json');
const dailyAverages = await averagesData.json();

// Get averages for specific sensor
const sensorAverages = dailyAverages.stations['10026301'].dailyAverages;

// Get average for January 1st
const jan1Average = sensorAverages['01-01'].average; // 182.26

// Generate yearly average line for visualization
Object.entries(sensorAverages).forEach(([monthDay, avgData]) => {
  const [month, day] = monthDay.split('-').map(num => parseInt(num, 10));
  const date = new Date(2024, month - 1, day);
  console.log(`${date}: ${avgData.average} cm (${avgData.yearsWithData} years)`);
});
```

---

## 3. Warning Levels (`warning_levels_per_station.json`)

### File Structure
```json
{
  "metadata": {
    "generatedAt": "2025-07-15T19:18:56.814Z",
    "description": "Warning levels (Meldestufen) per measuring station",
    "totalStations": 537,
    "warningLevels": ["meldestufe1", "meldestufe2", "meldestufe3", "meldestufe4"]
  },
  "sensors": {
    "SENSOR_ID": {
      "metadata": { ... },
      "warningLevels": { ... }
    }
  }
}
```

### Warning Levels Data
```json
{
  "warningLevels": {
    "meldestufe1": 280,
    "meldestufe2": 350,
    "meldestufe3": 430,
    "meldestufe4": 480
  }
}
```

**Field Descriptions:**
- `meldestufe1`: Warning Level 1 threshold (cm) - Minor flooding
- `meldestufe2`: Warning Level 2 threshold (cm) - Moderate flooding  
- `meldestufe3`: Warning Level 3 threshold (cm) - Significant flooding
- `meldestufe4`: Warning Level 4 threshold (cm) - Severe flooding

### Usage Example
```javascript
// Load warning levels
const warningData = await fetch('./data/warning_levels_per_station.json');
const warningLevels = await warningData.json();

// Check warning level for current measurement
function getWarningLevel(waterLevel, sensorId) {
  const levels = warningLevels.sensors[sensorId]?.warningLevels;
  if (!levels) return 'normal';
  
  if (waterLevel >= levels.meldestufe4) return 'severe';
  if (waterLevel >= levels.meldestufe3) return 'significant';
  if (waterLevel >= levels.meldestufe2) return 'moderate';
  if (waterLevel >= levels.meldestufe1) return 'minor';
  return 'normal';
}

// Example usage
const currentLevel = 285; // cm
const status = getWarningLevel(currentLevel, '10026301'); // 'minor'
```

---

## 4. Geographic Data

### Bavaria Boundaries (`bavaria.geo.json`)
Standard GeoJSON format containing the outline of Bavaria:

```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": {
        "NAME_1": "Bayern"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [[[x, y], [x, y], ...]]
      }
    }
  ]
}
```

### Cities Data (`cities_bavaria.geo.json`)
GeoJSON with Bavarian cities and population data:

```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": {
        "NAME": "München",
        "POPULATION": 1471508,
        "TYPE": "city"
      },
      "geometry": {
        "type": "Point",
        "coordinates": [11.5820, 48.1351]
      }
    }
  ]
}
```

---

## Data Processing Pipeline

### 1. Raw Data → Aggregated Water Levels
```
CSV files (fluesse-wasserstand/*.csv) 
    ↓ [reaggregate_water_data.js]
water_levels_YYYY.json
```

### 2. Historical Analysis → Daily Averages  
```
Multiple years of water_levels_YYYY.json
    ↓ [calculate daily averages across years]
daily_averages_per_station.json
```

### 3. Threshold Configuration → Warning Levels
```
Station configuration data
    ↓ [manual configuration/import]
warning_levels_per_station.json
```

## File Sizes and Performance

| File Type | Typical Size | Load Time | Usage |
|-----------|-------------|-----------|--------|
| `water_levels_2024.json` | ~20MB | 2-3s | Current year data |
| `daily_averages_per_station.json` | ~2MB | <1s | Historical baselines |
| `warning_levels_per_station.json` | ~100KB | <0.5s | Alert thresholds |
| `bavaria.geo.json` | ~2MB | <1s | Map boundaries |
| `cities_bavaria.geo.json` | ~500KB | <0.5s | City markers |

## Error Handling

### Missing Data Scenarios
- **No sensor data**: System falls back to sample data generation
- **Incomplete measurements**: Individual dates show "No Data" 
- **Missing warning levels**: Default to "normal" status
- **Network errors**: Graceful degradation with local fallbacks

### Data Validation
- Date format validation (YYYY-MM-DD)
- Numeric value range checks (water levels 0-1000 cm)
- Coordinate system validation (UTM Zone 32N)
- Metadata completeness verification

## Integration Points

### Frontend JavaScript
```javascript
// Main data loading sequence
class DateSelector {
  async init() {
    await this.loadWarningLevels();     // Load thresholds first
    await this.loadDailyAverages();     // Load historical baselines  
    await this.loadWaterDataForYear();  // Load current year data
  }
}
```

### Map Integration
```javascript
// Station positioning from metadata
const coordinates = [
  parseFloat(sensor.metadata.ostwert),   // UTM East
  parseFloat(sensor.metadata.nordwert)   // UTM North  
];
const latLng = proj4(utmProjection, wgs84Projection, coordinates);
```

### Graph Visualization
```javascript
// Combine current year + historical averages
const currentData = processWaterLevels(waterLevels);
const averageData = processDailyAverages(dailyAveragesData, sensorId, year);
renderGraph(currentData, averageData);
```
