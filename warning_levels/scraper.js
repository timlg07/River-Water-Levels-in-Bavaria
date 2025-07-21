const fs = require('fs');
const puppeteer = require('puppeteer');
const path = require('path');


const DAILY_AVERAGES_FILE = path.join(__dirname, '..', 'data', 'daily_averages_per_station.json');
const OUTPUT_FILE = path.join(__dirname, '..', 'data', 'warning_levels_per_station.json');
const BASE_SEARCH_URL = 'https://www.hnd.bayern.de/search?suche=';
const BATCH_SIZE = 10;
const DELAY_BETWEEN_REQUESTS = 2000; // just to not ddos their server T_T

function extractSensorIds() {
    try {
        const data = JSON.parse(fs.readFileSync(DAILY_AVERAGES_FILE, 'utf8'));
        const sensorIds = Object.keys(data.stations);
        
        return sensorIds;
    } catch (error) {
        console.error('Error reading daily averages file:', error.message);
        process.exit(1);
    }
}

async function extractWarningLevels(page, sensorId) {
    try {
        const searchUrl = `${BASE_SEARCH_URL}${sensorId}`;
        await page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 30000 });
        
        const pegelLinkSelector = 'ol.linkliste li.intern a';
        await page.waitForSelector(pegelLinkSelector, { timeout: 10000 });
        
        const pegelLink = await page.evaluate((sensorId) => {
            const links = Array.from(document.querySelectorAll('ol.linkliste li.intern a'));
            const targetLink = links.find(link => {
                const text = link.textContent || '';
                return text.includes('Pegel') && text.includes(sensorId);
            });
            return targetLink ? targetLink.href : null;
        }, sensorId);
        
        if (!pegelLink) {
            return null;
        }
        
        await page.goto(pegelLink, { waitUntil: 'networkidle2', timeout: 30000 });
        
        const sensorData = await page.evaluate((sensorId) => {
            const result = {
                sensorId: sensorId,
                warningLevels: {},
                lastMeasurement: null,
                hochwassergefahrflaeche: null
            };
            
            const listItems = document.querySelectorAll('ul.listcolor li');
            
            listItems.forEach(li => {
                const text = li.textContent || '';
                const cleanText = text.replace(/\s+/g, ' ').trim();
                
                if (cleanText.includes('Letzter Messwert')) {
                    const measurementMatch = cleanText.match(/Letzter Messwert vom.*?(\d+)\s*cm/);
                    if (measurementMatch) {
                        result.lastMeasurement = {
                            value: parseInt(measurementMatch[1]),
                            rawText: cleanText
                        };
                    }
                }
                
                const meldestufeMatch = cleanText.match(/Meldestufe (\d+)\s+(\d+)\s*cm/);
                if (meldestufeMatch) {
                    const level = parseInt(meldestufeMatch[1]);
                    const value = parseInt(meldestufeMatch[2]);
                    result.warningLevels[`meldestufe${level}`] = value;
                }
                
                const hochwasserMatch = cleanText.match(/Hochwassergefahrenfläche.*?(\d+)\s*cm/);
                if (hochwasserMatch) {
                    result.hochwassergefahrflaeche = parseInt(hochwasserMatch[1]);
                }
            });
            
            return result;
        }, sensorId);
        console.log(`Processed sensor ${sensorId}`);
        return sensorData;
        
    } catch (error) {
        console.error(`Error processing sensor ${sensorId}:`, error.message);
        return null;
    }
}

async function scrapeWarningLevels() {
    const sensorIds = extractSensorIds();
    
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
    
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
    
    try {
        for (let i = 0; i < sensorIds.length; i += BATCH_SIZE) {
            const batch = sensorIds.slice(i, i + BATCH_SIZE);
            
            for (const sensorId of batch) {
                const sensorData = await extractWarningLevels(page, sensorId);
                
                if (sensorData) {
                    results.sensors[sensorId] = sensorData;
                    results.metadata.successfullyProcessed++;
                } else {
                    results.metadata.failed++;
                }
                
                await sleep(DELAY_BETWEEN_REQUESTS);
            }
            
            fs.writeFileSync(OUTPUT_FILE, JSON.stringify(results, null, 2));
        }
        
    } finally {
        await browser.close();
    }
}

async function checkDependencies() {
    try {
        require('puppeteer');
        return true;
    } catch (error) {
        return false;
    }
}

async function main() {
    if (await checkDependencies()) {
        await scrapeWarningLevels();
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
});
