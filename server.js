import express from 'express';
import cors from 'cors';
import puppeteer from 'puppeteer';

const app = express();
const PORT = 3001;

app.use(cors());

let browser;

async function initBrowser() {
  if (!browser) {
    try {
      browser = await puppeteer.launch({
        headless: 'new',
        args: [
          '--no-sandbox', 
          '--disable-setuid-sandbox', 
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--no-zygote',
          '--single-process'
        ]
      });
      console.log('Puppeteer headless browser initialized!');
    } catch (e) {
      console.error('Failed to launch Puppeteer:', e);
    }
  }
  return browser;
}

app.get('/api/proxy', async (req, res) => {
  let { url } = req.query;

  if (!url) {
    return res.status(400).json({ error: 'URL is required' });
  }

  if (!url.startsWith('http')) {
    url = `https://${url}`;
  }

  let page;
  try {
    console.log(`[PROXY] Deep Scanning via Puppeteer: ${url}`);
    
    // Ensure browser is running
    const b = await initBrowser();
    if (!b) {
      throw new Error("Chromium engine failed to start.");
    }
    
    page = await b.newPage();
    
    // Intercept requests to significantly speed up page load
    // We don't need CSS or Images to scrape SEO data!
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      const resourceType = request.resourceType();
      if (['image', 'stylesheet', 'font', 'media'].includes(resourceType)) {
        request.abort();
      } else {
        request.continue();
      }
    });

    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    const status = response ? response.status() : 200;
    
    // Wait briefly for react/vue routers to mount internal links to the DOM
    await new Promise(r => setTimeout(r, 800)); 

    const html = await page.content();
    
    // Close the tab immediately to save RAM
    await page.close();
    page = null;

    if (status >= 400) {
      console.warn(`[PROXY] Warning: ${url} returned status ${status}`);
    }

    res.header('X-Scraped-Status', status);
    res.send(html);

  } catch (error) {
    console.error(`[PROXY] Critical Error for ${url}:`, error.message);
    if (page && !page.isClosed()) {
      await page.close();
    }
    res.status(500).json({ 
      error: 'Proxy Fetch Failed', 
      details: error.message 
    });
  }
});

app.listen(PORT, () => {
  console.log(`SEO Proxy Server (Puppeteer Activated) running on http://localhost:${PORT}`);
});

process.on('SIGINT', async () => {
  if (browser) await browser.close();
  process.exit();
});
