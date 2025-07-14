# Water Level Data Reaggregation

This project contains a Node.js script that reaggregates water level measurement data from Bavarian rivers into yearly files.

## Overview

The original data is stored in individual CSV files for each sensor, with the format:
```
{sensor_id}_beginn_bis_{date}_tmw_0.csv
```

The reaggregation process groups all sensor data by year, creating one JSON file per year containing all sensors and their measurements for that year.

## Data Structure

### Input CSV Format
Each CSV file contains:
- **Metadata**: Sensor name, sensor number, river name (Gewässer), coordinates (Ostwert/Nordwert), reference height
- **Measurements**: Daily water level data with date, mean/max/min values, and verification status

### Output JSON Format
Each yearly JSON file contains:
```json
{
  "year": "2024",
  "generatedAt": "2025-07-14T16:43:59.760Z", 
  "totalSensors": 544,
  "totalMeasurements": 198481,
  "sensors": {
    "10026301": {
      "metadata": {
        "messstellenName": "Neu Ulm, Bad Held",
        "messstellenNr": "10026301", 
        "gewaesser": "Donau",
        "ostwert": "573054",
        "nordwert": "5360044",
        "koordinatenSystem": "ETRS89 / UTM Zone 32N",
        "pegelnullpunktshoehe": "464,86 m NHN (DHHN2016)"
      },
      "measurements": [
        {
          "datum": "2024-01-01",
          "mittelwert": "209.00",
          "maximum": "211.00", 
          "minimum": "206.00",
          "pruefstatus": "Geprueft"
        }
        // ... more measurements
      ]
    }
    // ... more sensors
  }
}
```

## Usage

### Running the Reaggregation

```bash
# Run the reaggregation script
node reaggregate_water_data.js

# Or use npm script
npm run reaggregate
```

### Input Requirements
- CSV files must be in the `./fluesse-wasserstand/` directory
- Files must match the pattern: `(\d+)_beginn_bis_(\d{2}\.\d{2}\.\d{4})_tmw_0.csv`

### Output
- Generated files are saved in `./aggregated-water-data/`
- One JSON file per year: `water_levels_{year}.json`
- Files are sorted by measurement date within each sensor

## Data Information

### Extracted Metadata
- **messstellenName**: Measurement station name
- **messstellenNr**: Measurement station number (sensor ID)
- **gewaesser**: River/water body name  
- **ostwert**: East coordinate (UTM)
- **nordwert**: North coordinate (UTM)
- **koordinatenSystem**: Coordinate reference system
- **pegelnullpunktshoehe**: Gauge datum height

### Measurement Data
- **datum**: Date (YYYY-MM-DD format)
- **mittelwert**: Daily mean water level [cm]
- **maximum**: Daily maximum water level [cm]
- **minimum**: Daily minimum water level [cm]
- **pruefstatus**: Data verification status

## Statistics

The processed dataset includes:
- **143 years** of data (1882-2024)
- **544 sensors** in 2024
- Over **198,000 measurements** for 2024 alone
- Hundreds of thousands of historical measurements

## Usage Examples

### Inspecting Generated Data
```bash
# Run the inspection script to see data structure
node inspect_data.js
```

### Loading Data in Applications
```javascript
const fs = require('fs');

// Load specific year
const data2024 = JSON.parse(fs.readFileSync('./aggregated-water-data/water_levels_2024.json', 'utf-8'));

// Get all sensors for the Danube river
const danubeSensors = Object.values(data2024.sensors)
  .filter(sensor => sensor.metadata.gewaesser === 'Donau');

// Get measurements for a specific sensor
const sensorMeasurements = data2024.sensors['10026301'].measurements;
```

## File Structure

```
.
├── fluesse-wasserstand/           # Input CSV files
├── aggregated-water-data/         # Output JSON files  
├── reaggregate_water_data.js      # Main reaggregation script
├── inspect_data.js               # Data inspection utility
├── package.json                  # Node.js project configuration
└── README.md                     # This documentation
```

## Dependencies

- Node.js (version 12.0.0 or higher)
- No external dependencies required (uses only Node.js built-in modules)

## Contributing

The reaggregation script can be extended to:
- Support additional file formats
- Include more metadata fields
- Generate different output formats (CSV, XML, etc.)
- Add data validation and quality checks
- Support incremental updates
