const fs = require('fs');

/**
 * Extract all sensor IDs from the daily averages file
 */

function extractAllSensorIds() {
    console.log('📖 Extracting all sensor IDs from daily averages file...');
    
    try {
        const data = JSON.parse(fs.readFileSync('../data/daily_averages_per_station.json', 'utf8'));
        const sensorIds = Object.keys(data.stations);
        
        console.log(`✅ Found ${sensorIds.length} sensor IDs`);
        console.log('\n📋 First 20 sensor IDs:');
        sensorIds.slice(0, 20).forEach((id, index) => {
            console.log(`  ${index + 1}. ${id}`);
        });
        
        console.log('\n📋 Last 10 sensor IDs:');
        sensorIds.slice(-10).forEach((id, index) => {
            console.log(`  ${sensorIds.length - 10 + index + 1}. ${id}`);
        });
        
        // Save all sensor IDs to a file for reference
        fs.writeFileSync('./sensor_ids.txt', sensorIds.join('\n'));
        console.log('\n💾 All sensor IDs saved to sensor_ids.txt');
        
        // Also save as JSON
        fs.writeFileSync('./sensor_ids.json', JSON.stringify(sensorIds, null, 2));
        console.log('💾 All sensor IDs saved to sensor_ids.json');
        
        return sensorIds;
        
    } catch (error) {
        console.error('❌ Error reading daily averages file:', error.message);
        return [];
    }
}

extractAllSensorIds();
