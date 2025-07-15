const fs = require('fs');
const puppeteer = require('puppeteer');
const path = require('path');

/**
 * Scraper for extracting warning levels (Meldestufen) from Bavarian water level monitoring
 * This script extracts sensor IDs from daily averages and scrapes warning thresholds
 */

// Configuration
const DAILY_AVERAGES_FILE = path.join(__dirname, '..', 'data', 'daily_averages_per_station.json');
const OUTPUT_FILE = path.join(__dirname, '..', 'data', 'warning_levels_per_station.json');
const BASE_SEARCH_URL = 'https://www.hnd.bayern.de/search?suche=';
const BATCH_SIZE = 10; // Process sensors in batches to avoid overwhelming the server
const DELAY_BETWEEN_REQUESTS = 2000; // 2 seconds delay between requests

/**
 * Extract all sensor IDs from the daily averages file
 */
function extractSensorIds() {
    console.log('📖 Reading sensor IDs from daily averages file...');
    
    try {
        const data = JSON.parse(fs.readFileSync(DAILY_AVERAGES_FILE, 'utf8'));
        const sensorIds = Object.keys(data.stations);
        
        console.log(`✅ Found ${sensorIds.length} sensor IDs`);
        return sensorIds;
    } catch (error) {
        console.error('❌ Error reading daily averages file:', error.message);
        process.exit(1);
    }
}

/**
 * Sleep for a specified number of milliseconds
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Extract warning levels from the sensor's detail page
 */
async function extractWarningLevels(page, sensorId) {
    try {
        console.log(`  🔍 Processing sensor: ${sensorId}`);
        
        // Navigate to search page for this sensor
        const searchUrl = `${BASE_SEARCH_URL}${sensorId}`;
        await page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 30000 });
        
        // Look for the link that starts with "Pegel" and contains the sensor ID
        const pegelLinkSelector = 'ol.linkliste li.intern a';
        await page.waitForSelector(pegelLinkSelector, { timeout: 10000 });
        
        // Find the correct link
        const pegelLink = await page.evaluate((sensorId) => {
            const links = Array.from(document.querySelectorAll('ol.linkliste li.intern a'));
            const targetLink = links.find(link => {
                const text = link.textContent || '';
                return text.includes('Pegel') && text.includes(sensorId);
            });
            return targetLink ? targetLink.href : null;
        }, sensorId);
        
        if (!pegelLink) {
            console.log(`    ⚠️  No Pegel link found for sensor ${sensorId}`);
            return null;
        }
        
        // Navigate to the sensor detail page
        await page.goto(pegelLink, { waitUntil: 'networkidle2', timeout: 30000 });
        
        // Extract warning levels
        const sensorData = await page.evaluate((sensorId) => {
            const result = {
                sensorId: sensorId,
                warningLevels: {},
                lastMeasurement: null,
                hochwassergefahrflaeche: null
            };
            
            // Extract warning levels from the ul.listcolor
            const listItems = document.querySelectorAll('ul.listcolor li');
            
            listItems.forEach(li => {
                const text = li.textContent || '';
                const cleanText = text.replace(/\s+/g, ' ').trim();
                
                // Extract last measurement
                if (cleanText.includes('Letzter Messwert')) {
                    const measurementMatch = cleanText.match(/Letzter Messwert vom.*?(\d+)\s*cm/);
                    if (measurementMatch) {
                        result.lastMeasurement = {
                            value: parseInt(measurementMatch[1]),
                            rawText: cleanText
                        };
                    }
                }
                
                // Extract Meldestufen (warning levels)
                const meldestufeMatch = cleanText.match(/Meldestufe (\d+)\s+(\d+)\s*cm/);
                if (meldestufeMatch) {
                    const level = parseInt(meldestufeMatch[1]);
                    const value = parseInt(meldestufeMatch[2]);
                    result.warningLevels[`meldestufe${level}`] = value;
                }
                
                // Extract Hochwassergefahrenfläche HW100
                const hochwasserMatch = cleanText.match(/Hochwassergefahrenfläche.*?(\d+)\s*cm/);
                if (hochwasserMatch) {
                    result.hochwassergefahrflaeche = parseInt(hochwasserMatch[1]);
                }
            });
            
            return result;
        }, sensorId);
        
        console.log(`    ✅ Extracted data for ${sensorId}:`, {
            warningLevels: Object.keys(sensorData.warningLevels).length,
            hasLastMeasurement: !!sensorData.lastMeasurement
        });
        
        return sensorData;
        
    } catch (error) {
        console.log(`    ❌ Error processing sensor ${sensorId}:`, error.message);
        return null;
    }
}

/**
 * Main scraping function
 */
async function scrapeWarningLevels() {
    console.log('🚀 Starting warning levels scraping process...');
    
    // Extract sensor IDs
    const sensorIds = extractSensorIds();
    
    // Initialize results
    const results = {
        metadata: {
            scrapedAt: new Date().toISOString(),
            totalSensors: sensorIds.length,
            successfullyProcessed: 0,
            failed: 0,
            source: 'https://www.hnd.bayern.de/'
        },
        sensors: {}
    };
    
    // Launch browser
    console.log('🌐 Launching browser...');
    const browser = await puppeteer.launch({
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--disable-gpu'
        ]
    });
    
    const page = await browser.newPage();
    
    // Set user agent to avoid being blocked
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
    
    try {
        // Process sensors in batches
        for (let i = 0; i < sensorIds.length; i += BATCH_SIZE) {
            const batch = sensorIds.slice(i, i + BATCH_SIZE);
            
            console.log(`\n📦 Processing batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(sensorIds.length / BATCH_SIZE)} (sensors ${i + 1}-${Math.min(i + BATCH_SIZE, sensorIds.length)})`);
            
            for (const sensorId of batch) {
                const sensorData = await extractWarningLevels(page, sensorId);
                
                if (sensorData) {
                    results.sensors[sensorId] = sensorData;
                    results.metadata.successfullyProcessed++;
                } else {
                    results.metadata.failed++;
                }
                
                // Add delay between requests
                await sleep(DELAY_BETWEEN_REQUESTS);
            }
            
            // Save progress after each batch
            console.log(`💾 Saving progress... (${results.metadata.successfullyProcessed} successful, ${results.metadata.failed} failed)`);
            fs.writeFileSync(OUTPUT_FILE, JSON.stringify(results, null, 2));
        }
        
    } finally {
        await browser.close();
    }
    
    console.log('\n🎉 Scraping completed!');
    console.log(`📊 Final results:`);
    console.log(`   Total sensors: ${results.metadata.totalSensors}`);
    console.log(`   Successfully processed: ${results.metadata.successfullyProcessed}`);
    console.log(`   Failed: ${results.metadata.failed}`);
    console.log(`   Success rate: ${Math.round((results.metadata.successfullyProcessed / results.metadata.totalSensors) * 100)}%`);
    console.log(`💾 Results saved to: ${OUTPUT_FILE}`);
    
    // Show sample of extracted data
    const sampleSensor = Object.values(results.sensors)[0];
    if (sampleSensor) {
        console.log('\n📋 Sample extracted data:');
        console.log(JSON.stringify(sampleSensor, null, 2));
    }
}

// Check if we need to install puppeteer
async function checkDependencies() {
    try {
        require('puppeteer');
        console.log('✅ Puppeteer is available');
        return true;
    } catch (error) {
        console.log('❌ Puppeteer not found. Installing...');
        console.log('Please run: npm install puppeteer');
        return false;
    }
}

// Run the scraper
async function main() {
    if (await checkDependencies()) {
        await scrapeWarningLevels();
    }
}

main().catch(error => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
});
