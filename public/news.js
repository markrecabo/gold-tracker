import { formatDate, formatCompactNumber } from './utils.js';

const NEWS_LIST = document.getElementById('newsList');
const NEWS_FILTER = document.getElementById('newsFilter');

const CATEGORY_COLORS = {
  GOLD: { bg: '#ffd70022', text: '#ffd700', border: '#ffd700' },
  DXY: { bg: '#3742fa22', text: '#3742fa', border: '#3742fa' },
  OIL: { bg: '#ffa50222', text: '#ffa502', border: '#ffa502' },
  MACRO: { bg: '#3742fa22', text: '#3742fa', border: '#3742fa' },
  GEOPOLITICAL: { bg: '#ff475722', text: '#ff4757', border: '#ff4757' },
  GENERAL: { bg: '#2a2a2a', text: '#888', border: '#2a2a2a' }
};

export async function initNews() {
  try {
    const response = await fetch('/.netlify/functions/news');
    const result = await response.json();
    
    if (result.articles) {
      window.appState.newsData = result.articles;
      renderNews(result.articles);
    }
  } catch (e) {
    console.error('Failed to fetch news:', e);
    NEWS_LIST.innerHTML = '<div class="error">Failed to load news</div>';
  }
  
  // Setup filter buttons
  NEWS_FILTER.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      NEWS_FILTER.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      window.appState.newsFilter = btn.dataset.filter;
      renderNews(window.appState.newsData);
    });
  });
}

function renderNews(articles) {
  const filter = window.appState.newsFilter;
  
  const filtered = filter === 'ALL' 
    ? articles 
    : articles.filter(a => a.categories.includes(filter));
  
  if (!filtered.length) {
    NEWS_LIST.innerHTML = `<div class="loading" style="height:100px">No news for filter: ${filter}</div>`;
    return;
  }
  
  NEWS_LIST.innerHTML = filtered.map(article => createNewsItem(article)).join('');
  
  // Add click handlers
  NEWS_LIST.querySelectorAll('.news-item').forEach((el, i) => {
    el.addEventListener('click', () => {
      window.open(filtered[i].url, '_blank', 'noopener,noreferrer');
    });
  });
}

function createNewsItem(article) {
  const isHighImpact = article.relevance >= 15;
  const isBreaking = article.hoursAgo < 0.5 && article.relevance >= 10;
  const categories = article.categories.slice(0, 3);
  const relevancePct = Math.min(100, (article.relevance / 25) * 100);
  
  const primaryCat = categories[0] || 'GENERAL';
  const catColors = CATEGORY_COLORS[primaryCat] || CATEGORY_COLORS.GENERAL;
  
  return `
    <article class="news-item ${isHighImpact ? 'high-impact' : ''} ${isBreaking ? 'breaking' : ''}" style="border-left-color: ${catColors.border}">
      <div class="news-item-header">
        <div class="news-categories">
          ${categories.map(cat => {
            const colors = CATEGORY_COLORS[cat] || CATEGORY_COLORS.GENERAL;
            return `<span class="news-category ${cat}" style="background:${colors.bg};color:${colors.text};border:1px solid ${colors.border}">${cat}</span>`;
          }).join('')}
        </div>
        <span class="news-time mono">${article.hoursAgo}h ago</span>
      </div>
      <h3 class="news-title-text">${escapeHtml(article.title)}</h3>
      <div class="news-meta">
        <span class="news-source">${escapeHtml(article.source)}</span>
        <div class="news-relevance">
          <span class="mono">${relevancePct.toFixed(0)}%</span>
          <div class="relevance-bar"><div class="relevance-fill" style="width:${relevancePct}%;background:${catColors.text}"></div></div>
        </div>
      </div>
    </article>
  `;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}