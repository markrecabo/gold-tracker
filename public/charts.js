import { formatNumber, formatTime, formatDate } from './utils.js';

const SYMBOL_CONFIG = {
  XAUUSD: { color: '#ffd700', colorDim: '#ffd70033', upColor: '#00d4aa', downColor: '#ff4757', precision: 2 },
  DXY: { color: '#3742fa', colorDim: '#3742fa33', upColor: '#00d4aa', downColor: '#ff4757', precision: 2 },
  USOIL: { color: '#ffa502', colorDim: '#ffa50233', upColor: '#00d4aa', downColor: '#ff4757', precision: 2 }
};

const CHART_CONTAINERS = {
  XAUUSD: 'chartWrapper-XAUUSD',
  DXY: 'chartWrapper-DXY',
  USOIL: 'chartWrapper-USOIL'
};

const INFO_ELEMENTS = {
  XAUUSD: 'chartInfo-XAUUSD',
  DXY: 'chartInfo-DXY',
  USOIL: 'chartInfo-USOIL'
};

class SymbolChart {
  constructor(symbol) {
    this.symbol = symbol;
    this.config = SYMBOL_CONFIG[symbol];
    this.chart = null;
    this.candleSeries = null;
    this.volumeSeries = null;
    this.currentInterval = '5m';
    this.data = [];
    this.container = document.getElementById(CHART_CONTAINERS[symbol]);
    this.infoEl = document.getElementById(INFO_ELEMENTS[symbol]);
    this.init();
  }

  init() {
    if (!this.container) return;
    
    this.container.innerHTML = '<div id="chart-' + this.symbol + '" style="width:100%;height:100%"></div>';
    const chartEl = document.getElementById('chart-' + this.symbol);
    
    this.chart = LightweightCharts.createChart(chartEl, {
      layout: {
        background: { type: 'solid', color: '#0d0d0d' },
        textColor: '#888',
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: 11
      },
      grid: {
        vertLines: { color: '#1a1a1a' },
        horzLines: { color: '#1a1a1a' }
      },
      rightPriceScale: {
        borderColor: '#2a2a2a',
        scaleMargins: { top: 0.1, bottom: 0.05 },
        autoScale: true
      },
      timeScale: {
        borderColor: '#2a2a2a',
        timeVisible: true,
        secondsVisible: false,
        tickMarkFormatter: (time) => {
          const date = new Date(time * 1000);
          return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        }
      },
      crosshair: {
        mode: LightweightCharts.CrosshairMode.Normal,
        vertLine: { color: '#333', width: 1, style: LightweightCharts.LineStyle.Dashed },
        horzLine: { color: '#333', width: 1, style: LightweightCharts.LineStyle.Dashed }
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true },
      handleScale: { mouseWheel: true, pinch: true }
    });

    // Main candle series
    this.candleSeries = this.chart.addCandlestickSeries({
      upColor: this.config.upColor,
      downColor: this.config.downColor,
      borderUpColor: this.config.upColor,
      borderDownColor: this.config.downColor,
      wickUpColor: this.config.upColor + 'AA',
      wickDownColor: this.config.downColor + 'AA',
      priceFormat: { type: 'price', precision: this.config.precision, minMove: 0.01 }
    });

    // Volume series (histogram)
    this.volumeSeries = this.chart.addHistogramSeries({
      color: '#3742fa88',
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
      base: 0
    });

    // Set volume scale
    this.chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.7, bottom: 0 },
      borderVisible: false,
      autoScale: true
    });

    // Subscribe to crosshair for info (v4 API: on chart, not series)
    this.chart.subscribeCrosshairMove(param => this.onCrosshairMove(param));
    
    // Load initial data
    this.loadData('5m');
  }

  async loadData(interval) {
    this.currentInterval = interval;
    this.showLoading();
    
    try {
      const response = await fetch(`/.netlify/functions/history?symbol=${this.symbol}&interval=${interval}`);
      const result = await response.json();
      
      if (result.data && result.data.length > 0) {
        this.data = result.data;
        this.renderChart();
      } else {
        this.showError('No data available');
      }
    } catch (e) {
      console.error(`Failed to load ${this.symbol} ${interval}:`, e);
      this.showError('Failed to load chart');
    }
  }

  renderChart() {
    if (!this.candleSeries || !this.volumeSeries || !this.data.length) return;
    
    // Convert to Lightweight Charts format
    const candleData = this.data.map(d => ({
      time: d.time / 1000,
      open: d.open,
      high: d.high,
      low: d.low,
      close: d.close
    }));
    
    const volumeData = this.data.map(d => ({
      time: d.time / 1000,
      value: d.volume || 0,
      color: d.close >= d.open ? this.config.upColor + '88' : this.config.downColor + '88'
    }));

    this.candleSeries.setData(candleData);
    this.volumeSeries.setData(volumeData);
    
    // Update info
    const last = this.data[this.data.length - 1];
    const first = this.data[0];
    const change = last.close - first.open;
    const changePct = (change / first.open) * 100;
    
    this.infoEl.textContent = `${this.symbol} • ${this.currentInterval.toUpperCase()} • ${this.data.length} bars • ${formatNumber(change, 2)} (${formatNumber(changePct, 2)}%) • Last: ${formatDate(last.time)}`;
    
    // Fit content
    this.chart.timeScale().fitContent();
  }

  onCrosshairMove(param) {
    if (!param.point) return;
    
    const candle = this.candleSeries.dataByIndex(param.point.index);
    if (!candle) return;
    
    const time = new Date(candle.time * 1000);
    this.infoEl.textContent = `${this.symbol} ${this.currentInterval.toUpperCase()} • ${formatDate(candle.time * 1000)} • O:${formatNumber(candle.open)} H:${formatNumber(candle.high)} L:${formatNumber(candle.low)} C:${formatNumber(candle.close)}`;
  }

  showLoading() {
    if (this.infoEl) this.infoEl.textContent = 'Loading chart data...';
  }

  showError(msg) {
    if (this.infoEl) this.infoEl.textContent = msg;
    this.container.innerHTML = `<div class="error" style="display:flex;align-items:center;justify-content:center;height:100%;color:var(--danger);">${msg}</div>`;
  }

  resize() {
    if (this.chart) this.chart.resize(this.container.clientWidth, this.container.clientHeight);
  }
}

export function initCharts() {
  ['XAUUSD', 'DXY', 'USOIL'].forEach(symbol => {
    window.appState.charts[symbol] = new SymbolChart(symbol);
  });
  
  // Handle resize
  window.addEventListener('resize', () => {
    Object.values(window.appState.charts).forEach(chart => chart.resize());
  });
}