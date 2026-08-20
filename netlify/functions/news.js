import fetch from 'node-fetch';

const NEWSAPI_KEY = process.env.NEWSAPI_KEY || 'demo';
const FINNHUB_API_KEY = process.env.FINNHUB_API_KEY || 'demo';

const HIGH_IMPACT_KEYWORDS = [
  'gold', 'xau', 'bullion', 'precious metal',
  'dollar index', 'dxy', 'usd', 'greenback',
  'crude', 'wti', 'brent', 'oil', 'petroleum', 'energy',
  'fomc', 'fed', 'federal reserve', 'interest rate', 'rate cut', 'rate hike',
  'cpi', 'inflation', 'pce', 'ppi', 'nfp', 'nonfarm', 'payroll',
  'gdp', 'retail sales', 'unemployment', 'jobless claims',
  'central bank', 'ecb', 'boj', 'boe', 'rba', 'boc',
  'geopolitical', 'war', 'conflict', 'sanctions', 'middle east',
  'china', 'demand', 'supply', 'opec', 'inventory', 'eia'
];

const HIGH_IMPACT_SOURCES = [
  'reuters.com', 'bloomberg.com', 'cnbc.com', 'marketwatch.com',
  'financial-times.com', 'wsj.com', 'ft.com', 'investing.com',
  'fxstreet.com', 'dailyfx.com', 'forexlive.com', 'kitco.com',
  'goldseek.com', 'mining.com', 'oilprice.com', 'rigzone.com'
];

function calculateRelevance(article) {
  const text = `${article.title} ${article.description || ''} ${article.content || ''}`.toLowerCase();
  let score = 0;
  
  for (const keyword of HIGH_IMPACT_KEYWORDS) {
    if (text.includes(keyword)) score += 2;
  }
  
  for (const source of HIGH_IMPACT_SOURCES) {
    if (article.url?.includes(source)) {
      score += 5;
      break;
    }
  }
  
  const hoursAgo = (Date.now() - new Date(article.publishedAt).getTime()) / 3600000;
  if (hoursAgo < 1) score += 10;
  else if (hoursAgo < 6) score += 5;
  else if (hoursAgo < 24) score += 2;
  
  return score;
}

function categorizeArticle(article) {
  const text = `${article.title} ${article.description || ''}`.toLowerCase();
  const categories = [];
  
  if (text.match(/\b(gold|xau|bullion|precious metal)\b/)) categories.push('GOLD');
  if (text.match(/\b(dollar index|dxy|usd|greenback)\b/)) categories.push('DXY');
  if (text.match(/\b(crude|wti|brent|oil|petroleum)\b/)) categories.push('OIL');
  if (text.match(/\b(fed|fomc|rate|interest|cpi|inflation|nfp|jobs)\b/)) categories.push('MACRO');
  if (text.match(/\b(geopolitical|war|conflict|sanctions|middle east|iran|israel)\b/)) categories.push('GEOPOLITICAL');
  
  return categories.length > 0 ? categories : ['GENERAL'];
}

async function fetchNewsAPI() {
  try {
    const params = new URLSearchParams({
      q: 'gold OR oil OR dollar OR federal reserve OR crude OR WTI OR DXY',
      language: 'en',
      sortBy: 'publishedAt',
      pageSize: 50,
      apiKey: NEWSAPI_KEY
    });
    const response = await fetch(`https://newsapi.org/v2/everything?${params}`);
    if (!response.ok) throw new Error(`NewsAPI ${response.status}`);
    const data = await response.json();
    return data.articles || [];
  } catch (e) {
    return [];
  }
}

async function fetchFinnhubNews() {
  try {
    const response = await fetch(`https://finnhub.io/api/v1/news?category=general&token=${FINNHUB_API_KEY}`);
    if (!response.ok) throw new Error(`Finnhub News ${response.status}`);
    const data = await response.json();
    return data.map(item => ({
      title: item.headline,
      description: item.summary,
      url: item.url,
      urlToImage: item.image,
      publishedAt: new Date(item.datetime * 1000).toISOString(),
      source: { name: item.source },
      content: item.summary
    }));
  } catch (e) {
    return [];
  }
}

async function fetchRSSFeeds() {
  const feeds = [
    'https://www.reuters.com/business/markets/rss',
    'https://www.cnbc.com/id/100003114/device/rss/rss.html',
    'https://feeds.marketwatch.com/marketwatch/topstories/',
    'https://www.investing.com/rss/news_285.rss',
    'https://oilprice.com/rss/main.xml'
  ];
  
  const results = await Promise.allSettled(
    feeds.map(async (feedUrl) => {
      try {
        const response = await fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feedUrl)}`);
        const data = await response.json();
        return data.items || [];
      } catch {
        return [];
      }
    })
  );
  
  return results.flatMap(r => r.status === 'fulfilled' ? r.value : []);
}

export async function handler(event, context) {
  const [newsApi, finnhubNews, rssNews] = await Promise.all([
    fetchNewsAPI(),
    fetchFinnhubNews(),
    fetchRSSFeeds()
  ]);
  
  const allNews = [...newsApi, ...finnhubNews, ...rssNews];
  
  const enriched = allNews
    .filter(a => a.title && a.url)
    .map(article => ({
      id: article.url,
      title: article.title,
      description: article.description || article.summary || '',
      url: article.url,
      image: article.urlToImage || article.image,
      publishedAt: article.publishedAt,
      source: article.source?.name || 'Unknown',
      categories: categorizeArticle(article),
      relevance: calculateRelevance(article),
      hoursAgo: ((Date.now() - new Date(article.publishedAt).getTime()) / 3600000).toFixed(1)
    }))
    .filter(a => a.relevance >= 3)
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, 30);
  
  const byCategory = {};
  for (const article of enriched) {
    for (const cat of article.categories) {
      if (!byCategory[cat]) byCategory[cat] = [];
      byCategory[cat].push(article);
    }
  }
  
  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300, s-maxage=300'
    },
    body: JSON.stringify({
      articles: enriched,
      byCategory,
      timestamp: Date.now(),
      total: enriched.length
    })
  };
}