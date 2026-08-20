# Gold Tracker — Live XAUUSD, DXY, USOIL Dashboard

A real-time financial tracker for Gold (XAUUSD), US Dollar Index (DXY), and WTI Crude Oil (USOIL) with curated high-impact news, built for **free Netlify deployment**.

## Features

- **Live Price Bar**: Real-time quotes for all 3 assets with change %, high/low/open/prev close
- **Tabbed Charts**: TradingView Lightweight Charts with multiple intervals (1m → 1w)
- **Curated News**: Aggregated from NewsAPI, Finnhub, Reuters, CNBC, MarketWatch, Investing.com, OilPrice.com
- **Smart Filtering**: News categorized by GOLD, DXY, OIL, MACRO, GEOPOLITICAL with relevance scoring
- **Free APIs**: Uses Finnhub (free tier), Twelve Data (free tier), Yahoo Finance (no key), NewsAPI (free tier), RSS feeds
- **Netlify Functions**: Serverless proxies hide API keys, handle CORS, provide caching
- **Responsive**: Works on desktop and mobile

## Quick Deploy to Netlify

### Option 1: One-Click Deploy
[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/YOUR_USERNAME/gold-tracker)

### Option 2: Manual Deploy

1. **Fork/Clone this repo**
2. **Connect to Netlify**: New site from Git → select repo
3. **Build settings**: 
   - Build command: `npm run build` (or leave empty)
   - Publish directory: `public`
   - Functions directory: `netlify/functions`
4. **Add Environment Variables** in Netlify dashboard:
   ```
   FINNHUB_API_KEY=your_finnhub_key
   TWELVE_DATA_API_KEY=your_twelvedata_key
   NEWSAPI_KEY=your_newsapi_key
   ```
5. **Deploy!**

## Free API Keys Needed

| Service | Free Tier | Get Key |
|---------|-----------|---------|
| Finnhub | 60 calls/min | https://finnhub.io/register |
| Twelve Data | 800 calls/day | https://twelvedata.com/pricing |
| NewsAPI | 100 requests/day | https://newsapi.org/register |

**Without keys**: App works with `demo` fallbacks and Yahoo Finance (no key needed), but rate limited.

## Local Development

```bash
# Install dependencies
npm install

# Start Netlify dev server (runs functions + frontend)
npm run dev
# or
npx netlify dev
```

Opens at `http://localhost:8888`

## Project Structure

```
gold-tracker/
├── public/                 # Static frontend (served directly)
│   ├── index.html          # Main HTML
│   ├── charts.js           # Lightweight Charts wrapper
│   ├── pricebar.js         # Live price cards
│   ├── news.js             # News feed renderer
│   ├── tabs.js             # Tab/interval switching
│   └── utils.js            # Helpers
├── netlify/
│   └── functions/          # Serverless functions
│       ├── quotes.js       # Live quotes (multi-source)
│       ├── history.js      # Historical candles (multi-source)
│       └── news.js         # Curated news aggregation
├── netlify.toml            # Netlify config
└── package.json
```

## Data Sources

| Asset | Primary | Fallback 1 | Fallback 2 |
|-------|---------|------------|------------|
| XAUUSD | Finnhub (OANDA:XAU_USD) | Twelve Data | Yahoo (GC=F) |
| DXY | Finnhub (DXY) | Twelve Data | Yahoo (DX-Y.NYB) |
| USOIL | Finnhub (OANDA:WTICO_USD) | Twelve Data | Yahoo (CL=F) |

## News Relevance Scoring

Articles scored on:
- **Keywords**: gold, oil, dollar, fed, cpi, nfp, geopolitical, etc. (+2 each)
- **Source quality**: Reuters, Bloomberg, CNBC, etc. (+5)
- **Recency**: <1h (+10), <6h (+5), <24h (+2)
- **Minimum threshold**: 3 points to appear

## Customization

- **Intervals**: Edit `INTERVALS` array in `public/tabs.js`
- **Symbols**: Modify `SYMBOLS` in `netlify/functions/quotes.js`
- **News keywords**: Update `HIGH_IMPACT_KEYWORDS` in `netlify/functions/news.js`
- **Colors**: CSS variables in `public/index.html`

## Netlify Limits (Free Tier)

- **Functions**: 125k invocations/month
- **Bandwidth**: 100 GB/month
- **Build minutes**: 300/month
- **Execution time**: 10s (sync) / 15min (background)

Our functions are lightweight (~50-100ms) and cached, well within limits.

## License

MIT — Use freely for personal or commercial projects.