const fs = require('fs');

// Read and inspect the 2024 data
const data2024 = JSON.parse(fs.readFileSync('./aggregated-water-data/water_levels_2024.json', 'utf-8'));

console.log('=== Water Level Data 2024 Summary ===');
console.log('Year:', data2024.year);
console.log('Total Sensors:', data2024.totalSensors);
console.log('Total Measurements:', data2024.totalMeasurements);
console.log('Generated at:', data2024.generatedAt);
console.log('\n=== Sample Sensors ===');

const sensorIds = Object.keys(data2024.sensors).slice(0, 5);
sensorIds.forEach(sensorId => {
    const sensor = data2024.sensors[sensorId];
    console.log(`- Sensor ${sensorId}:`);
    console.log(`  Name: ${sensor.metadata.messstellenName}`);
    console.log(`  River: ${sensor.metadata.gewaesser}`);
    console.log(`  Location: East ${sensor.metadata.ostwert}, North ${sensor.metadata.nordwert}`);
    console.log(`  Measurements: ${sensor.measurements.length}`);
    if (sensor.measurements.length > 0) {
        const firstDate = sensor.measurements[0].datum;
        const lastDate = sensor.measurements[sensor.measurements.length - 1].datum;
        console.log(`  Date range: ${firstDate} to ${lastDate}`);
    }
    console.log('');
});

// Check available years
const files = fs.readdirSync('./aggregated-water-data/').filter(f => f.endsWith('.json'));
console.log(`\n=== Available Years (${files.length} total) ===`);
const years = files.map(f => f.replace('water_levels_', '').replace('.json', ''));
console.log('Years:', years.slice(0, 10).join(', '), '...', years.slice(-5).join(', '));
