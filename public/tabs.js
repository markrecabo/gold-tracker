import { formatNumber } from './utils.js';

const SYMBOL_CONFIG = {
  XAUUSD: { name: 'Gold (XAU/USD)', color: '#ffd700', colorDim: '#ffd70033', precision: 2, decimals: 2 },
  DXY: { name: 'US Dollar Index (DXY)', color: '#3742fa', colorDim: '#3742fa33', precision: 2, decimals: 2 },
  USOIL: { name: 'WTI Crude Oil (USOIL)', color: '#ffa502', colorDim: '#ffa50233', precision: 2, decimals: 2 }
};

const INTERVALS = ['1m', '5m', '15m', '30m', '1h', '4h', '1d', '1w'];

export function initTabs() {
  const tabs = document.querySelectorAll('.tab');
  const panels = document.querySelectorAll('.tab-panel');
  
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const symbol = tab.dataset.tab;
      switchTab(symbol);
    });
  });

  // Initialize interval buttons for each tab
  INTERVALS.forEach(interval => {
    ['XAUUSD', 'DXY', 'USOIL'].forEach(symbol => {
      const container = document.getElementById(`intervals-${symbol}`);
      if (container) {
        const btn = document.createElement('button');
        btn.className = 'interval-btn' + (interval === '5m' ? ' active' : '');
        btn.dataset.interval = interval;
        btn.dataset.symbol = symbol;
        btn.textContent = interval.toUpperCase();
        btn.addEventListener('click', () => switchInterval(symbol, interval));
        container.appendChild(btn);
      }
    });
  });
}

function switchTab(symbol) {
  // Update tabs
  document.querySelectorAll('.tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === symbol);
    t.setAttribute('aria-selected', t.dataset.tab === symbol);
  });
  
  // Update panels
  document.querySelectorAll('.tab-panel').forEach(p => {
    p.classList.toggle('active', p.id === `panel-${symbol}`);
  });
  
  window.appState.currentSymbol = symbol;
  window.appState.currentInterval = '5m'; // Reset to default interval
  
  // Update interval buttons active state
  document.querySelectorAll(`[data-symbol="${symbol}"]`).forEach(btn => {
    btn.classList.toggle('active', btn.dataset.interval === '5m');
  });
  
  // Load chart data for this symbol
  const chart = window.appState.charts[symbol];
  if (chart) {
    chart.loadData('5m');
  }
}

function switchInterval(symbol, interval) {
  // Update buttons
  document.querySelectorAll(`[data-symbol="${symbol}"]`).forEach(btn => {
    btn.classList.toggle('active', btn.dataset.interval === interval);
  });
  
  window.appState.currentInterval = interval;
  
  // Load chart data
  const chart = window.appState.charts[symbol];
  if (chart) {
    chart.loadData(interval);
  }
}

export function updatePriceCard(symbol, data) {
  if (!data || data.error) return;
  
  const config = SYMBOL_CONFIG[symbol];
  const card = document.querySelector(`.price-card.${symbol.toLowerCase()}`);
  if (!card) return;
  
  const change = data.change || 0;
  const changePercent = data.changePercent || 0;
  const isUp = change > 0;
  const isDown = change < 0;
  
  card.innerHTML = `
    <div class="price-header">
      <span class="price-symbol">${symbol}</span>
      <span class="price-source">${data.source || 'live'}</span>
    </div>
    <div class="price-main">
      <span class="price-value mono">${formatNumber(data.price, config.decimals)}</span>
      <span class="price-change ${isUp ? 'up' : isDown ? 'down' : 'neutral'}">
        ${isUp ? '▲' : isDown ? '▼' : '●'} ${formatNumber(Math.abs(change), config.decimals)} (${formatNumber(Math.abs(changePercent), 2)}%)
      </span>
    </div>
    <div class="price-meta">
      <div class="price-meta-item">
        <span class="price-meta-label">High</span>
        <span class="price-meta-value mono">${formatNumber(data.high, config.decimals)}</span>
      </div>
      <div class="price-meta-item">
        <span class="price-meta-label">Low</span>
        <span class="price-meta-value mono">${formatNumber(data.low, config.decimals)}</span>
      </div>
      <div class="price-meta-item">
        <span class="price-meta-label">Open</span>
        <span class="price-meta-value mono">${formatNumber(data.open, config.decimals)}</span>
      </div>
      <div class="price-meta-item">
        <span class="price-meta-label">Prev</span>
        <span class="price-meta-value mono">${formatNumber(data.prevClose, config.decimals)}</span>
      </div>
    </div>
  `;
  
  // Update connection status
  const statusDot = document.getElementById('connectionStatus');
  const statusText = document.getElementById('connectionText');
  statusDot.classList.add('connected');
  statusText.textContent = `Live • ${new Date(data.timestamp).toLocaleTimeString()}`;
}