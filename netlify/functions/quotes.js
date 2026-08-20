import fetch from 'node-fetch';

const FINNHUB_API_KEY = process.env.FINNHUB_API_KEY || 'demo';
const TWELVE_DATA_API_KEY = process.env.TWELVE_DATA_API_KEY || 'demo';

const SYMBOLS = {
  'XAUUSD': 'OANDA:XAU_USD',
  'DXY': 'DX-Y.NYB',
  'USOIL': 'OANDA:WTICO_USD'
};

const SYMBOL_NAMES = {
  'XAUUSD': 'Gold (XAU/USD)',
  'DXY': 'US Dollar Index (DXY)',
  'USOIL': 'WTI Crude Oil (USOIL)'
};

async function fetchFinnhubQuote(symbol) {
  try {
    // Skip Finnhub for DXY - doesn't support it
    if (symbol === 'DX-Y.NYB') return null;
    
    const response = await fetch(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${FINNHUB_API_KEY}`);
    if (!response.ok) throw new Error(`Finnhub ${response.status}`);
    const data = await response.json();
    // Check if valid data returned
    if (!data.c || data.c === 0) return null;
    return {
      symbol,
      price: data.c,
      change: data.d,
      changePercent: data.dp,
      high: data.h,
      low: data.l,
      open: data.o,
      prevClose: data.pc,
      timestamp: data.t * 1000,
      source: 'finnhub'
    };
  } catch (e) {
    return null;
  }
}

async function fetchTwelveDataQuote(symbol) {
  try {
    // Skip TwelveData for DXY - doesn't have a reliable symbol
    if (symbol === 'DX-Y.NYB') return null;
    
    const response = await fetch(`https://api.twelvedata.com/quote?symbol=${encodeURIComponent(symbol)}&apikey=${TWELVE_DATA_API_KEY}`);
    if (!response.ok) throw new Error(`TwelveData ${response.status}`);
    const data = await response.json();
    if (data.status === 'error') throw new Error(data.message);
    return {
      symbol,
      price: parseFloat(data.close),
      change: parseFloat(data.change),
      changePercent: parseFloat(data.percent_change.replace('%', '')),
      high: parseFloat(data.high),
      low: parseFloat(data.low),
      open: parseFloat(data.open),
      prevClose: parseFloat(data.previous_close),
      timestamp: new Date(data.datetime).getTime(),
      source: 'twelvedata'
    };
  } catch (e) {
    return null;
  }
}

async function fetchYahooFinanceQuote(symbol) {
  const yahooSymbols = {
    'XAUUSD': 'GC=F',
    'DXY': 'DX-Y.NYB',
    'USOIL': 'CL=F'
  };
  const ySymbol = yahooSymbols[symbol] || symbol;
  try {
    const response = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${ySymbol}?interval=1m&range=1d`);
    if (!response.ok) throw new Error(`Yahoo ${response.status}`);
    const data = await response.json();
    const result = data.chart.result[0];
    const meta = result.meta;
    const quotes = result.indicators.quote[0];
    const timestamps = result.timestamp;
    const lastIdx = timestamps.length - 1;
    const price = meta.regularMarketPrice || quotes.close[lastIdx];
    const prevClose = meta.previousClose;
    const change = price - prevClose;
    const changePercent = (change / prevClose) * 100;
    return {
      symbol,
      price,
      change,
      changePercent,
      high: meta.regularMarketDayHigh,
      low: meta.regularMarketDayLow,
      open: meta.regularMarketOpen,
      prevClose,
      timestamp: timestamps[lastIdx] * 1000,
      source: 'yahoo'
    };
  } catch (e) {
    return null;
  }
}

export async function handler(event, context) {
  const { symbol } = event.queryStringParameters || {};
  const symbols = symbol ? [symbol.toUpperCase()] : Object.keys(SYMBOLS);
  
  const results = await Promise.all(
    symbols.map(async (s) => {
      const finnhubSymbol = SYMBOLS[s] || s;
      let quote = await fetchFinnhubQuote(finnhubSymbol);
      if (!quote) quote = await fetchTwelveDataQuote(finnhubSymbol);
      if (!quote) quote = await fetchYahooFinanceQuote(s);
      if (!quote) {
        return { symbol: s, error: 'All sources failed', name: SYMBOL_NAMES[s] || s };
      }
      return { ...quote, name: SYMBOL_NAMES[s] || s, symbol: s };
    })
  );

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=30, s-maxage=30'
    },
    body: JSON.stringify({ data: results, timestamp: Date.now() })
  };
}