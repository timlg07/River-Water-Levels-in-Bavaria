// Function to convert UTM coordinates to WGS84 (longitude, latitude)
function utmToWgs84(easting, northing, zone = 32) {
    // Proper UTM to WGS84 conversion for Zone 32N (Bavaria region)
    // Based on the standard UTM projection formulas
    
    // Basic input validation
    if (!easting || !northing || isNaN(easting) || isNaN(northing)) {
        console.warn('Invalid UTM coordinates:', easting, northing);
        return [null, null];
    }
    
    // WGS84 ellipsoid constants
    const a = 6378137.0;                    // Semi-major axis
    const f = 1/298.257223563;              // Flattening
    const e = Math.sqrt(2*f - f*f);         // First eccentricity
    const e1sq = e*e / (1 - e*e);           // Second eccentricity squared
    
    // UTM constants
    const k0 = 0.9996;                      // Scale factor
    const E0 = 500000;                      // False easting
    const N0 = 0;                           // False northing for northern hemisphere
    
    // Calculate central meridian
    const lonOrigin = (zone - 1) * 6 - 177; // Central meridian in degrees
    const lonOriginRad = lonOrigin * Math.PI / 180;
    
    // Remove false easting and northing
    const x = easting - E0;
    const y = northing - N0;
    
    // Calculate footprint latitude
    const M = y / k0;
    const mu = M / (a * (1 - e*e/4 - 3*e*e*e*e/64 - 5*e*e*e*e*e*e/256));
    
    const e1 = (1 - Math.sqrt(1 - e*e)) / (1 + Math.sqrt(1 - e*e));
    const J1 = (3*e1/2 - 27*e1*e1*e1/32);
    const J2 = (21*e1*e1/16 - 55*e1*e1*e1*e1/32);
    const J3 = (151*e1*e1*e1/96);
    const J4 = (1097*e1*e1*e1*e1/512);
    
    const fp = mu + J1*Math.sin(2*mu) + J2*Math.sin(4*mu) + J3*Math.sin(6*mu) + J4*Math.sin(8*mu);
    
    // Calculate latitude and longitude
    const C1 = e1sq * Math.cos(fp) * Math.cos(fp);
    const T1 = Math.tan(fp) * Math.tan(fp);
    const R1 = a * (1 - e*e) / Math.pow(1 - e*e * Math.sin(fp) * Math.sin(fp), 1.5);
    const N1 = a / Math.sqrt(1 - e*e * Math.sin(fp) * Math.sin(fp));
    const D = x / (N1 * k0);
    
    // Calculate latitude
    const Q1 = N1 * Math.tan(fp) / R1;
    const Q2 = D * D / 2;
    const Q3 = (5 + 3*T1 + 10*C1 - 4*C1*C1 - 9*e1sq) * D*D*D*D / 24;
    const Q4 = (61 + 90*T1 + 298*C1 + 45*T1*T1 - 1.6*e1sq - 37*e1sq*C1) * D*D*D*D*D*D / 720;
    const lat = fp - Q1 * (Q2 - Q3 + Q4);
    
    // Calculate longitude
    const Q5 = D;
    const Q6 = (1 + 2*T1 + C1) * D*D*D / 6;
    const Q7 = (5 - 2*C1 + 28*T1 - 3*C1*C1 + 8*e1sq + 24*T1*T1) * D*D*D*D*D / 120;
    const lon = lonOriginRad + (Q5 - Q6 + Q7) / Math.cos(fp);
    
    // Convert to degrees
    const latDeg = lat * 180 / Math.PI;
    const lonDeg = lon * 180 / Math.PI;
    
    // Validate results are within reasonable bounds for Bavaria
    if (latDeg < 47 || latDeg > 51 || lonDeg < 8 || lonDeg > 14) {
        console.warn('Converted coordinates outside Bavaria bounds:', lonDeg, latDeg, 'from UTM:', easting, northing);
        // Still return the values, they might be correct
    }
    
    return [lonDeg, latDeg];
}
