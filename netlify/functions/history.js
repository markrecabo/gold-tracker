import fetch from 'node-fetch';

const FINNHUB_API_KEY = process.env.FINNHUB_API_KEY || 'demo';
const TWELVE_DATA_API_KEY = process.env.TWELVE_DATA_API_KEY || 'demo';

const SYMBOLS = {
  'XAUUSD': 'OANDA:XAU_USD',
  'DXY': 'DXY',
  'USOIL': 'OANDA:WTICO_USD'
};

const INTERVAL_MAP = {
  '1m': '1',
  '5m': '5',
  '15m': '15',
  '30m': '30',
  '1h': '60',
  '4h': '240',
  '1d': 'D',
  '1w': 'W'
};

async function fetchFinnhubCandles(symbol, resolution, from, to) {
  try {
    const params = new URLSearchParams({
      symbol,
      resolution,
      from: Math.floor(from / 1000),
      to: Math.floor(to / 1000),
      token: FINNHUB_API_KEY
    });
    const response = await fetch(`https://finnhub.io/api/v1/stock/candle?${params}`);
    if (!response.ok) throw new Error(`Finnhub ${response.status}`);
    const data = await response.json();
    if (data.s !== 'ok') throw new Error(data.s);
    return data.t.map((t, i) => ({
      time: t * 1000,
      open: data.o[i],
      high: data.h[i],
      low: data.l[i],
      close: data.c[i],
      volume: data.v[i]
    }));
  } catch (e) {
    return null;
  }
}

async function fetchTwelveDataCandles(symbol, interval, outputsize = 100) {
  try {
    const params = new URLSearchParams({
      symbol,
      interval,
      outputsize: outputsize.toString(),
      apikey: TWELVE_DATA_API_KEY
    });
    const response = await fetch(`https://api.twelvedata.com/time_series?${params}`);
    if (!response.ok) throw new Error(`TwelveData ${response.status}`);
    const data = await response.json();
    if (data.status === 'error') throw new Error(data.message);
    return data.values.map(v => ({
      time: new Date(v.datetime).getTime(),
      open: parseFloat(v.open),
      high: parseFloat(v.high),
      low: parseFloat(v.low),
      close: parseFloat(v.close),
      volume: parseFloat(v.volume || 0)
    })).reverse();
  } catch (e) {
    return null;
  }
}

async function fetchYahooCandles(symbol, interval, range) {
  const yahooSymbols = {
    'XAUUSD': 'GC=F',
    'DXY': 'DX-Y.NYB',
    'USOIL': 'CL=F'
  };
  const ySymbol = yahooSymbols[symbol] || symbol;
  try {
    const response = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${ySymbol}?interval=${interval}&range=${range}`);
    if (!response.ok) throw new Error(`Yahoo ${response.status}`);
    const data = await response.json();
    const result = data.chart.result[0];
    const timestamps = result.timestamp;
    const quotes = result.indicators.quote[0];
    return timestamps.map((t, i) => ({
      time: t * 1000,
      open: quotes.open[i],
      high: quotes.high[i],
      low: quotes.low[i],
      close: quotes.close[i],
      volume: quotes.volume[i]
    })).filter(c => c.open !== null);
  } catch (e) {
    return null;
  }
}

export async function handler(event, context) {
  const { symbol, interval = '5m', range = '1d' } = event.queryStringParameters || {};
  
  if (!symbol) {
    return { statusCode: 400, body: JSON.stringify({ error: 'symbol required' }) };
  }
  
  const upperSymbol = symbol.toUpperCase();
  const finnhubSymbol = SYMBOLS[upperSymbol] || upperSymbol;
  const resolution = INTERVAL_MAP[interval] || '5';
  
  const now = Date.now();
  const ranges = {
    '1m': 1 * 24 * 60 * 60 * 1000,
    '5m': 1 * 24 * 60 * 60 * 1000,
    '15m': 2 * 24 * 60 * 60 * 1000,
    '30m': 5 * 24 * 60 * 60 * 1000,
    '1h': 10 * 24 * 60 * 60 * 1000,
    '4h': 30 * 24 * 60 * 60 * 1000,
    '1d': 90 * 24 * 60 * 60 * 1000,
    '1w': 365 * 24 * 60 * 60 * 1000
  };
  const from = now - (ranges[interval] || ranges['5m']);
  const to = now;
  
  let candles = await fetchFinnhubCandles(finnhubSymbol, resolution, from, to);
  if (!candles || candles.length === 0) {
    candles = await fetchTwelveDataCandles(finnhubSymbol, interval, 200);
  }
  if (!candles || candles.length === 0) {
    candles = await fetchYahooCandles(upperSymbol, interval, range);
  }
  
  if (!candles || candles.length === 0) {
    return { statusCode: 503, body: JSON.stringify({ error: 'All sources failed', symbol: upperSymbol }) };
  }
  
  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=60, s-maxage=60'
    },
    body: JSON.stringify({ symbol: upperSymbol, interval, data: candles, timestamp: Date.now() })
  };
}