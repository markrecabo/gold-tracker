import { updatePriceCard } from './tabs.js';

const SYMBOLS = ['XAUUSD', 'DXY', 'USOIL'];
const PRICE_BAR = document.getElementById('priceBar');

export async function initPriceBar() {
  // Create price cards if they don't exist
  if (PRICE_BAR.children.length === 0) {
    SYMBOLS.forEach(symbol => {
      const config = {
        XAUUSD: { class: 'gold', icon: 'AU' },
        DXY: { class: 'dxy', icon: '$' },
        USOIL: { class: 'oil', icon: 'OIL' }
      }[symbol];
      
      const card = document.createElement('div');
      card.className = `price-card ${config.class} ${symbol.toLowerCase()}`;
      card.innerHTML = `<div class="loading"><div class="spinner"></div>Loading ${symbol}...</div>`;
      PRICE_BAR.appendChild(card);
    });
  }
  
  try {
    const response = await fetch('/.netlify/functions/quotes');
    const result = await response.json();
    
    if (result.data) {
      result.data.forEach(item => {
        updatePriceCard(item.symbol, item);
      });
      
      // Store in app state
      window.appState.priceData = {};
      result.data.forEach(item => {
        window.appState.priceData[item.symbol] = item;
      });
    }
  } catch (e) {
    console.error('Failed to fetch quotes:', e);
    SYMBOLS.forEach(symbol => {
      const card = document.querySelector(`.price-card.${symbol.toLowerCase()}`);
      if (card) card.innerHTML = `<div class="error">Failed to load</div>`;
    });
  }
}

// WebSocket-like simulation for real-time feel
export function simulateRealtimeUpdates() {
  setInterval(() => {
    SYMBOLS.forEach(symbol => {
      const data = window.appState.priceData[symbol];
      if (!data) return;
      
      // Small random walk
      const volatility = symbol === 'XAUUSD' ? 0.5 : symbol === 'DXY' ? 0.02 : 0.3;
      const change = (Math.random() - 0.5) * volatility;
      data.price += change;
      data.change = data.price - data.prevClose;
      data.changePercent = (data.change / data.prevClose) * 100;
      data.timestamp = Date.now();
      
      updatePriceCard(symbol, data);
    });
  }, 3000); // Update every 3 seconds for visual effect
}