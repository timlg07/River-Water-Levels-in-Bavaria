# Data Sources

This document outlines the data sources used for the Bavaria map visualization project.

## 🗺️ Bavaria Boundaries

**Source:** [deutschlandGeoJSON](https://github.com/isellsoap/deutschlandGeoJSON)
- **URL:** `https://raw.githubusercontent.com/isellsoap/deutschlandGeoJSON/main/2_bundeslaender/1_sehr_hoch.geo.json`
- **Usage:** Bavaria state geometry boundaries
- **Quality:** High resolution, accurate boundaries

## 🏙️ Cities

**Source:** [geojson-world-cities](https://github.com/drei01/geojson-world-cities)
- **URL:** `https://raw.githubusercontent.com/drei01/geojson-world-cities/master/cities.geojson`
- **Processing:** Filtered to include only cities within Bavaria geometry
- **Quality:** Good coverage of major cities

## 🌊 Rivers

### Attempt 1: Natural Earth Data
**Source:** [Natural Earth Data](https://www.naturalearthdata.com/downloads/10m-physical-vectors/)
- **Processing:** 
  - Converted to GeoJSON format using [MyGeodata Cloud](https://mygeodata.cloud/)
  - Combined rivers with rivers Europe supplement
  - Filtered to include only rivers in bavaria
- **❌ Problem:** Only contained ~6 rivers in Bavaria (insufficient coverage)

### Attempt 2: VDSTech Data
**Source:** [VDSTech World Data](https://web.archive.org/web/20180423190124/http://www.vdstech.com/world-data.aspx)
- **Dataset:** [Rivers.zip](https://web.archive.org/web/20160408043602/http://vdstech.com/mapdata/vmap/Rivers.zip)
- **Processing:**
  - Converted to GeoJSON format using [MyGeodata Cloud](https://mygeodata.cloud/)
  - file was so huge that it would crash when loading in memory completely (in node-js, browser wouldn't even fetch the whole file), so we implemented a node JS program that would use a streaming pipeline to process river parts individually and determine if they are in bavaria or not to create a reasonable sized output file
  - Geographic filtering to extract Bavarian rivers and those close by (within 20km of the border)

- **❌ Problems:**
    - Many rivers were unnamed (manual naming attempted)
    - Limited detail level

### Final Solution: Copernicus EU Data
**Source:** [Copernicus Land Monitoring Service](https://land.copernicus.eu/en/map-viewer?dataset=99585ce3333d49d8adf24b13b1337704)
- **Export:** Bavarian subset (area=DE2)
- **Quality:** Very high resolution, comprehensive coverage

**❌ Problems:**
- Enormous dataset with unnecessary layers (drainage, etc. which are still exported if deleted in the tool)
- Rivers at borders partially excluded
- Each river segmented into tiny parts with different names
- Very high resolution → huge file size & browser performance issues

**✅ Solutions Implemented:**
1. **Remove** all unnecessary features
2. **Feature Grouping:** Combine river segments with same name using `--group` flag
3. **Geometry Simplification:** Dynamic point reduction based on river length
4. **Property Cleaning:** Remove unnecessary metadata to reduce file size
