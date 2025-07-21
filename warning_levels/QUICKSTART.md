# Quick Start Guide

## Run Scraper
```bash
cd warning_levels
node scraper.js
```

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
