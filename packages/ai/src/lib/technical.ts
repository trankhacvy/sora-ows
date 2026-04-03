interface OHLCVCandle {
  unixTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface OHLCVData {
  data?: {
    items?: OHLCVCandle[];
  };
}

export function computeTechnicalScore(ohlcv: OHLCVData): number {
  const items = ohlcv.data?.items;
  if (!items || items.length < 14) return 0.5;

  const closes = items.map((c) => c.close);
  const volumes = items.map((c) => c.volume);

  const rsiScore = normalizeRSI(calculateRSI(closes, 14));
  const macdScore = normalizeMacd(calculateMACD(closes));
  const bbScore = normalizeBB(closes);
  const volumeScore = normalizeVolume(volumes);

  return rsiScore * 0.3 + macdScore * 0.25 + bbScore * 0.25 + volumeScore * 0.2;
}

function calculateEMA(values: number[], period: number): number[] {
  const ema: number[] = [];
  const multiplier = 2 / (period + 1);

  ema[0] = values[0];
  for (let i = 1; i < values.length; i++) {
    ema[i] = (values[i] - ema[i - 1]) * multiplier + ema[i - 1];
  }

  return ema;
}

function calculateRSI(closes: number[], period: number): number {
  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const change = closes[i] - closes[i - 1];
    if (change > 0) gains += change;
    else losses += Math.abs(change);
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;

  for (let i = period + 1; i < closes.length; i++) {
    const change = closes[i] - closes[i - 1];
    if (change > 0) {
      avgGain = (avgGain * (period - 1) + change) / period;
      avgLoss = (avgLoss * (period - 1)) / period;
    } else {
      avgGain = (avgGain * (period - 1)) / period;
      avgLoss = (avgLoss * (period - 1) + Math.abs(change)) / period;
    }
  }

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function normalizeRSI(rsi: number): number {
  if (rsi < 30) return 0.8;
  if (rsi > 70) return 0.2;
  return 0.8 - ((rsi - 30) / 40) * 0.6;
}

function calculateMACD(closes: number[]): { macd: number; signal: number } {
  const ema12 = calculateEMA(closes, 12);
  const ema26 = calculateEMA(closes, 26);

  const macdLine: number[] = [];
  for (let i = 0; i < closes.length; i++) {
    macdLine[i] = ema12[i] - ema26[i];
  }

  const signalLine = calculateEMA(macdLine, 9);

  return {
    macd: macdLine[macdLine.length - 1],
    signal: signalLine[signalLine.length - 1],
  };
}

function normalizeMacd(result: { macd: number; signal: number }): number {
  const diff = result.macd - result.signal;
  if (diff > 0) return Math.min(0.5 + diff * 10, 1.0);
  return Math.max(0.5 + diff * 10, 0.0);
}

function normalizeVolume(volumes: number[]): number {
  if (volumes.length < 2) return 0.5;

  const recent = volumes.slice(-3);
  const older = volumes.slice(0, -3);

  if (older.length === 0) return 0.5;

  const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
  const olderAvg = older.reduce((a, b) => a + b, 0) / older.length;

  if (olderAvg === 0) return 0.5;

  const ratio = recentAvg / olderAvg;
  if (ratio > 3) return 1.0;
  if (ratio > 1.5) return 0.7;
  if (ratio > 0.8) return 0.5;
  return 0.3;
}

function normalizeBB(closes: number[]): number {
  const period = 20;
  if (closes.length < period) return 0.5;

  const recent = closes.slice(-period);
  const mean = recent.reduce((a, b) => a + b, 0) / period;
  const variance =
    recent.reduce((sum, val) => sum + (val - mean) ** 2, 0) / period;
  const stdDev = Math.sqrt(variance);

  if (stdDev === 0) return 0.5;

  const upperBand = mean + 2 * stdDev;
  const lowerBand = mean - 2 * stdDev;
  const currentPrice = closes[closes.length - 1];

  const position = (currentPrice - lowerBand) / (upperBand - lowerBand);

  if (position < 0.2) return 0.8;
  if (position > 0.8) return 0.2;
  return 1.0 - position;
}
