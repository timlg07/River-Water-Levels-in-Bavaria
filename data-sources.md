# Data Sources


## Bavaria
https://raw.githubusercontent.com/isellsoap/deutschlandGeoJSON/main/2_bundeslaender/1_sehr_hoch.geo.json
-> use bavaria geometry

## Cities
https://raw.githubusercontent.com/drei01/geojson-world-cities/master/cities.geojson
-> filter only cities that are contained by the bavaria geometry



## Rivers
## naturalearthdata
https://www.naturalearthdata.com/downloads/10m-physical-vectors/
-> converted to GeoJSON format using https://mygeodata.cloud/
-> combined rivers with rivers europe supplement
problem: contained only like 6 rivers in bavaria


### more exact data from vdstech:
data from https://web.archive.org/web/20180423190124/http://www.vdstech.com/world-data.aspx
(using dataset: https://web.archive.org/web/20160408043602/http://vdstech.com/mapdata/vmap/Rivers.zip)  
-> converted to GeoJSON format using https://mygeodata.cloud/
-> file was so huge that it would crash when loading in memory completely (in node-js, browser wouldn't even fetch the whole file), so we implemented a node JS program that would use a streaming pipeline to process river parts individually and determine if they are in bavaria or not to create a reasonable sized output file
⚡ problems: 
- many rivers were unnamed (started manually naming them, but simultaniously searched for a different dataset)
- still not soo detailed

### final dataset from copernicus.eu:
https://land.copernicus.eu/en/map-viewer?dataset=99585ce3333d49d8adf24b13b1337704
-> exported bavarian subset (area=DE2)
problems:
- huge dataset containing gigantic layers not even necessary (and still exported if deleted in the tool) like drainage
- rivers at the border partially not included
- each river is segemented into tiny parts with different names
- very high resolution -> huge filesize, many DOM elements => browser lags
solutions:
=> combine parts of rivers that seem to be from the same river (by name)
=> simplify geometries by dropping points