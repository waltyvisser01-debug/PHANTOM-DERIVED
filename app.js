
// PHANTOM HUNTER - PHANTOM DERIVED
// MULTI-CONFIRMATION SIGNAL ENGINE
// DEMO PROPOSAL MODE ONLY - NO CONTRACT PURCHASES

"use strict";

// ELEMENTS
const connectBtn = document.getElementById("connectBtn");
const balanceEl = document.getElementById("balance");
const connectionNote = document.getElementById("connectionNote");
const modeDescription = document.getElementById("modeDescription");

const modeButtons = document.querySelectorAll(".mode");
const marketSelect = document.getElementById("market");
const strategySelect = document.getElementById("strategy");

const botButtons = document.querySelectorAll(".bot-select");
const selectedBotName = document.getElementById("selectedBotName");
const selectedBotMessage = document.getElementById("selectedBotMessage");

const stakeInput = document.getElementById("stake");
const durationInput = document.getElementById("duration");
const dailyLossInput = document.getElementById("dailyLoss");
const dailyProfitInput = document.getElementById("dailyProfit");

const tradeActivity = document.getElementById("tradeActivity");

// STATE
let derivAccounts = [];
let selectedAccount = null;
let currentMode = "manual";
let selectedBot = null;
let engineBusy = false;

let marketTimer = null;
let marketBusy = false;

let tickHistory = [];
let lastTickEpoch = null;

let candleData = {
  m1: [],
  m5: []
};

let currentSignal = "COLLECTING DATA";
let currentSignalReason = "Waiting for candle data...";

const MAX_TICKS = 30;

// SIGNAL TRACKER
let signalHistory = [];
let pendingSignals = [];
let lastTrackedSignal = "WAIT";

const SIGNAL_HISTORY_LIMIT = 20;
const SIGNAL_CHECK_TICKS = 5;

// STRATEGY SETTINGS
const EMA_FAST = 9;
const EMA_SLOW = 21;
const RSI_PERIOD = 14;
const ADX_PERIOD = 14;
const ATR_PERIOD = 14;
const MIN_ADX = 20;

// BOT CONFIGURATION
const botConfigurations = {
  "PHANTOM DIGITS HUNTER": {
    strategy: "Digit Matches / Differs",
    strategyValue: "matches_differs",
    description: "Digit-focused trading system selected."
  },

  "PHANTOM VOLATILITY HUNTER": {
    strategy: "Rise / Fall",
    strategyValue: "rise_fall",
    description: "Multi-confirmation trend system selected."
  },

  "PHANTOM OVER UNDER": {
    strategy: "Digit Over / Under",
    strategyValue: "over_under",
    description: "Digit Over/Under system selected."
  }
};

// STATUS
function setStatus(message) {
  if (modeDescription) {
    modeDescription.textContent = message;
  }
}

// ACTIVITY
function showActivity(message) {
  if (tradeActivity) {
    tradeActivity.textContent = message;
    tradeActivity.style.whiteSpace = "pre-wrap";
  }
}

// MARKET SYMBOL
function getMarketSymbol() {
  const market = marketSelect?.value || "R_10";

  const symbols = {
    "Volatility 10 Index": "R_10",
    "Volatility 25 Index": "R_25",
    "Volatility 50 Index": "R_50",
    "Volatility 75 Index": "R_75",
    "Volatility 100 Index": "R_100",
    "R_10": "R_10",
    "R_25": "R_25",
    "R_50": "R_50",
    "R_75": "R_75",
    "R_100": "R_100"
  };

  return symbols[market] || "R_10";
}

// MARKET DISPLAY
function createMarketDisplay() {
  let display = document.getElementById("phantomMarketPrice");

  if (!display && marketSelect) {
    display = document.createElement("div");
    display.id = "phantomMarketPrice";

    display.style.cssText = `
      margin-top:12px;
      padding:15px;
      background:#071629;
      border:1px solid #168cff;
      border-radius:10px;
      color:white;
      font-size:16px;
      font-weight:bold;
      text-align:center;
    `;

    marketSelect.insertAdjacentElement("afterend", display);
  }

  return display;
}

// SIGNAL DISPLAY
function createSignalDisplay() {
  let display = document.getElementById("phantomSignal");

  if (!display) {
    const marketDisplay = createMarketDisplay();

    if (!marketDisplay) return null;

    display = document.createElement("div");
    display.id = "phantomSignal";

    display.style.cssText = `
      margin-top:10px;
      padding:16px;
      background:#071629;
      border:1px solid #168cff;
      border-radius:10px;
      color:white;
      text-align:center;
      font-weight:bold;
      line-height:1.7;
    `;

    marketDisplay.insertAdjacentElement("afterend", display);
  }

  return display;
}

// HISTORY DISPLAY
function createSignalHistoryDisplay() {
  let display = document.getElementById("phantomSignalHistory");

  if (!display) {
    const signalDisplay = createSignalDisplay();

    if (!signalDisplay) return null;

    display = document.createElement("div");
    display.id = "phantomSignalHistory";

    display.style.cssText = `
      margin-top:12px;
      padding:15px;
      background:#071629;
      border:1px solid #168cff;
      border-radius:10px;
      color:white;
      font-size:14px;
      line-height:1.7;
    `;

    signalDisplay.insertAdjacentElement("afterend", display);
  }

  return display;
}

// RESET
function resetSignalData() {
  tickHistory = [];
  lastTickEpoch = null;

  candleData = {
    m1: [],
    m5: []
  };

  currentSignal = "COLLECTING DATA";
  currentSignalReason = "Waiting for new candle data...";

  lastTrackedSignal = "WAIT";
  pendingSignals = [];
  signalHistory = [];

  updateSignalDisplay();
  updateSignalHistoryDisplay();
}

// AVERAGE
function average(values) {
  if (!values.length) return 0;

  return values.reduce((sum, value) => sum + value, 0) /
    values.length;
}

// SUM
function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

// EMA
function calculateEMA(values, period) {
  if (values.length < period) return [];

  const multiplier = 2 / (period + 1);
  let ema = average(values.slice(0, period));

  const results = [ema];

  for (let i = period; i < values.length; i++) {
    ema = (values[i] - ema) * multiplier + ema;
    results.push(ema);
  }

  return results;
}

// RSI 14
function calculateRSI(values, period = RSI_PERIOD) {
  if (values.length <= period) return null;

  let gains = 0;
  let losses = 0;

  for (let i = values.length - period; i < values.length; i++) {
    const change = values[i] - values[i - 1];

    if (change > 0) {
      gains += change;
    } else if (change < 0) {
      losses += Math.abs(change);
    }
  }

  const averageGain = gains / period;
  const averageLoss = losses / period;

  if (averageGain === 0 && averageLoss === 0) {
    return 50;
  }

  if (averageLoss === 0) {
    return 100;
  }

  if (averageGain === 0) {
    return 0;
  }

  const rs = averageGain / averageLoss;

  return 100 - (100 / (1 + rs));
}

// ATR SERIES
function calculateATRSeries(candles, period = ATR_PERIOD) {
  if (candles.length < period + 1) return [];

  const trueRanges = [];

  for (let i = 1; i < candles.length; i++) {
    const current = candles[i];
    const previous = candles[i - 1];

    trueRanges.push(
      Math.max(
        current.high - current.low,
        Math.abs(current.high - previous.close),
        Math.abs(current.low - previous.close)
      )
    );
  }

  const results = [];

  for (let i = period - 1; i < trueRanges.length; i++) {
    results.push(
      average(trueRanges.slice(i - period + 1, i + 1))
    );
  }

  return results;
}

// ADX 14
function calculateADX(candles, period = ADX_PERIOD) {
  if (candles.length < period * 2 + 1) return null;

  const trs = [];
  const plusDM = [];
  const minusDM = [];

  for (let i = 1; i < candles.length; i++) {
    const current = candles[i];
    const previous = candles[i - 1];

    const upMove = current.high - previous.high;
    const downMove = previous.low - current.low;

    plusDM.push(
      upMove > downMove && upMove > 0
        ? upMove
        : 0
    );

    minusDM.push(
      downMove > upMove && downMove > 0
        ? downMove
        : 0
    );

    trs.push(
      Math.max(
        current.high - current.low,
        Math.abs(current.high - previous.close),
        Math.abs(current.low - previous.close)
      )
    );
  }

  const dxValues = [];

  for (let i = period - 1; i < trs.length; i++) {
    const trSum = sum(trs.slice(i - period + 1, i + 1));
    const plusSum = sum(plusDM.slice(i - period + 1, i + 1));
    const minusSum = sum(minusDM.slice(i - period + 1, i + 1));

    if (trSum === 0) {
      dxValues.push(0);
      continue;
    }

    const plusDI = (plusSum / trSum) * 100;
    const minusDI = (minusSum / trSum) * 100;

    const denominator = plusDI + minusDI;

    const dx = denominator === 0
      ? 0
      : Math.abs(plusDI - minusDI) /
        denominator * 100;

    dxValues.push(dx);
  }

  if (dxValues.length < period) return null;

  return average(dxValues.slice(-period));
}

// VALIDATE CANDLES
function validCandles(candles) {
  if (!Array.isArray(candles)) return [];

  return candles
    .map(candle => ({
      epoch: Number(candle.epoch),
      open: Number(candle.open),
      high: Number(candle.high),
      low: Number(candle.low),
      close: Number(candle.close)
    }))
    .filter(candle =>
      Number.isFinite(candle.epoch) &&
      Number.isFinite(candle.open) &&
      Number.isFinite(candle.high) &&
      Number.isFinite(candle.low) &&
      Number.isFinite(candle.close) &&
      candle.high >= candle.low
    )
    .sort((a, b) => a.epoch - b.epoch);
}

// SIGNAL ENGINE
function calculateSignal() {
  const m1 = validCandles(candleData.m1);
  const m5 = validCandles(candleData.m5);

  if (m1.length < 35 || m5.length < 35) {
    currentSignal = "COLLECTING DATA";
    currentSignalReason =
      "Waiting for enough closed M1 and M5 candles.";

    lastTrackedSignal = "WAIT";

    updateSignalDisplay();
    updateSignalHistoryDisplay();
    return;
  }

  const m1Closes = m1.map(c => c.close);
  const m5Closes = m5.map(c => c.close);

  // M1 INDICATORS
  const m1FastSeries = calculateEMA(m1Closes, EMA_FAST);
  const m1SlowSeries = calculateEMA(m1Closes, EMA_SLOW);

  const m1Fast = m1FastSeries.at(-1);
  const m1Slow = m1SlowSeries.at(-1);

  const m1RSI = calculateRSI(m1Closes);
  const m1ADX = calculateADX(m1, ADX_PERIOD);
  const m1ATRSeries = calculateATRSeries(m1, ATR_PERIOD);

  const m1ATR = m1ATRSeries.at(-1);

  // M5 TREND
  const m5FastSeries = calculateEMA(m5Closes, EMA_FAST);
  const m5SlowSeries = calculateEMA(m5Closes, EMA_SLOW);

  const m5Fast = m5FastSeries.at(-1);
  const m5Slow = m5SlowSeries.at(-1);

  if (
    !Number.isFinite(m1Fast) ||
    !Number.isFinite(m1Slow) ||
    !Number.isFinite(m5Fast) ||
    !Number.isFinite(m5Slow) ||
    !Number.isFinite(m1RSI) ||
    !Number.isFinite(m1ADX) ||
    !Number.isFinite(m1ATR)
  ) {
    currentSignal = "WAIT";
    currentSignalReason = "Indicator data is incomplete.";

    updateSignalDisplay();
    updateSignalHistoryDisplay();
    return;
  }

  // ATR FILTER
  const recentATRValues = m1ATRSeries.slice(-20);
  const averageATR = average(recentATRValues);

  const atrValid =
    Number.isFinite(m1ATR) &&
    m1ATR > 0 &&
    averageATR > 0 &&
    m1ATR >= averageATR * 0.5 &&
    m1ATR <= averageATR * 2.5;

  // CANDLE CONFIRMATION
  const lastCandle = m1.at(-1);
  const previousCandle = m1.at(-2);

  const bullishCandle =
    lastCandle.close > lastCandle.open &&
    lastCandle.close > previousCandle.high;

  const bearishCandle =
    lastCandle.close < lastCandle.open &&
    lastCandle.close < previousCandle.low;

  // M5 TREND
  const m5Bullish = m5Fast > m5Slow;
  const m5Bearish = m5Fast < m5Slow;

  // M1 TREND
  const m1Bullish = m1Fast > m1Slow;
  const m1Bearish = m1Fast < m1Slow;

  // RSI MOMENTUM
  const bullishMomentum =
    m1RSI > 50 && m1RSI < 75;

  const bearishMomentum =
    m1RSI < 50 && m1RSI > 25;

  // ADX STRENGTH
  const trendStrong = m1ADX >= MIN_ADX;

  // RISE
  const riseConditions =
    m5Bullish &&
    m1Bullish &&
    bullishMomentum &&
    trendStrong &&
    atrValid &&
    bullishCandle;

  // FALL
  const fallConditions =
    m5Bearish &&
    m1Bearish &&
    bearishMomentum &&
    trendStrong &&
    atrValid &&
    bearishCandle;

  if (riseConditions) {
    currentSignal = "RISE";

    currentSignalReason =
      "M5 and M1 bullish trend confirmed. RSI, ADX, ATR and breakout candle passed.";

  } else if (fallConditions) {
    currentSignal = "FALL";

    currentSignalReason =
      "M5 and M1 bearish trend confirmed. RSI, ADX, ATR and breakout candle passed.";

  } else {
    currentSignal = "WAIT";

    currentSignalReason =
      "Confirmation incomplete. Waiting for stronger conditions.";
  }

  // TRACK SIGNAL
  const tick = tickHistory.at(-1);

  if (tick) {
    trackDirectionalSignal(tick.price);
  }

  updateSignalDisplay({
    m1Fast,
    m1Slow,
    m5Fast,
    m5Slow,
    rsi: m1RSI,
    adx: m1ADX,
    atr: m1ATR,
    atrValid,
    bullishCandle,
    bearishCandle
  });

  updateSignalHistoryDisplay();
}

// TRACK SIGNAL
function trackDirectionalSignal(price) {
  if (currentSignal !== "RISE" && currentSignal !== "FALL") {
    lastTrackedSignal = "WAIT";
    return;
  }

  // One pending signal at a time
  if (pendingSignals.length > 0) {
    lastTrackedSignal = currentSignal;
    return;
  }

  // Avoid duplicate signals
  if (currentSignal === lastTrackedSignal) {
    return;
  }

  const tick = tickHistory.at(-1);

  if (!tick || !Number.isFinite(price)) return;

  pendingSignals.push({
    direction: currentSignal,
    entryPrice: price,
    entryEpoch: tick.epoch,
    ticksPassed: 0,
    status: "PENDING",
    exitPrice: null,
    result: null
  });

  lastTrackedSignal = currentSignal;

  updateSignalHistoryDisplay();
}

// EVALUATE SIGNALS
function evaluatePendingSignals(tick) {
  for (let i = pendingSignals.length - 1; i >= 0; i--) {
    const signal = pendingSignals[i];

    if (tick.epoch <= signal.entryEpoch) {
      continue;
    }

    signal.ticksPassed++;

    if (signal.ticksPassed < SIGNAL_CHECK_TICKS) {
      continue;
    }

    signal.exitPrice = tick.price;

    const difference =
      signal.exitPrice - signal.entryPrice;

    if (difference === 0) {
      signal.result = "FLAT";

    } else if (
      signal.direction === "RISE" &&
      difference > 0
    ) {
      signal.result = "WIN";

    } else if (
      signal.direction === "FALL" &&
      difference < 0
    ) {
      signal.result = "WIN";

    } else {
      signal.result = "LOSS";
    }

    signal.status = "COMPLETED";

    signalHistory.unshift(signal);

    if (signalHistory.length > SIGNAL_HISTORY_LIMIT) {
      signalHistory.pop();
    }

    pendingSignals.splice(i, 1);
  }

  updateSignalHistoryDisplay();
}

// HISTORY DISPLAY
function updateSignalHistoryDisplay() {
  const display = createSignalHistoryDisplay();

  if (!display) return;

  const wins = signalHistory.filter(
    item => item.result === "WIN"
  ).length;

  const losses = signalHistory.filter(
    item => item.result === "LOSS"
  ).length;

  const flats = signalHistory.filter(
    item => item.result === "FLAT"
  ).length;

  const completed = wins + losses + flats;

  const winRate = completed
    ? ((wins / completed) * 100).toFixed(1)
    : "0.0";

  let pendingHTML = "";

  if (pendingSignals.length) {
    pendingHTML = pendingSignals.map(signal => `
      <div style="padding:8px;margin-top:6px;border-bottom:1px solid #20344c;">
        <span style="color:${signal.direction === "RISE" ? "#20d68b" : "#ff6262"}">${signal.direction}</span>
        | Entry: ${signal.entryPrice}
        | ${signal.ticksPassed}/${SIGNAL_CHECK_TICKS} observations
        | PENDING
      </div>
    `).join("");
  } else {
    pendingHTML = `
      <div style="margin-top:8px;color:#9fb4cc;">
        No pending signals.
      </div>
    `;
  }

  let historyHTML = "";

  if (signalHistory.length) {
    historyHTML = signalHistory.map(signal => {
      const resultColor =
        signal.result === "WIN"
          ? "#20d68b"
          : signal.result === "LOSS"
          ? "#ff6262"
          : "#ffc857";

      return `
        <div style="padding:9px;margin-top:7px;border-bottom:1px solid #20344c;">
          <span style="color:${signal.direction === "RISE" ? "#20d68b" : "#ff6262"}">${signal.direction}</span>
          | Entry: ${signal.entryPrice}
          | Exit: ${signal.exitPrice}
          | <span style="color:${resultColor}">${signal.result}</span>
          <br>
          <small>${new Date(signal.entryEpoch * 1000).toLocaleTimeString()}</small>
        </div>
      `;
    }).join("");
  } else {
    historyHTML = `
      <div style="margin-top:8px;color:#9fb4cc;">
        No completed signals yet.
      </div>
    `;
  }

  display.innerHTML = `
    <div style="font-size:17px;font-weight:bold;color:#168cff;">
      PHANTOM SIGNAL HISTORY
    </div>

    <div style="margin-top:8px;">
      Completed: ${completed}
      | Wins: <span style="color:#20d68b">${wins}</span>
      | Losses: <span style="color:#ff6262">${losses}</span>
      | Flat: <span style="color:#ffc857">${flats}</span>
    </div>

    <div style="margin-top:5px;">
      Experimental directional hit rate: ${winRate}%
    </div>

    <hr style="border-color:#20344c;">

    <div style="font-weight:bold;">PENDING SIGNALS</div>

    ${pendingHTML}

    <hr style="border-color:#20344c;">

    <div style="font-weight:bold;">RECENT RESULTS</div>

    ${historyHTML}

    <small style="display:block;margin-top:10px;color:#9fb4cc;">
      Experimental tracker • 5 sampled observations •
      Not actual contract outcomes • No contracts purchased
    </small>
  `;
}

// SIGNAL DISPLAY
function updateSignalDisplay(details = null) {
  const display = createSignalDisplay();

  if (!display) return;

  let signalColor = "#ffffff";

  if (currentSignal === "RISE") {
    signalColor = "#20d68b";
  } else if (currentSignal === "FALL") {
    signalColor = "#ff6262";
  } else if (currentSignal === "WAIT") {
    signalColor = "#ffc857";
  }

  let extra = "";

  if (details) {
    extra = `
      <br>M1 EMA 9: ${details.m1Fast.toFixed(5)}
      <br>M1 EMA 21: ${details.m1Slow.toFixed(5)}
      <br>M5 EMA 9: ${details.m5Fast.toFixed(5)}
      <br>M5 EMA 21: ${details.m5Slow.toFixed(5)}
      <br>RSI 14: ${details.rsi.toFixed(2)}
      <br>ADX 14: ${details.adx.toFixed(2)}
      <br>ATR 14: ${details.atr.toFixed(5)}
      <br>ATR filter: ${details.atrValid ? "PASS" : "FAIL"}
      <br>Candle: ${
        details.bullishCandle
          ? "BULLISH CONFIRMED"
          : details.bearishCandle
          ? "BEARISH CONFIRMED"
          : "NOT CONFIRMED"
      }
    `;
  }

  display.innerHTML =
    `PHANTOM MULTI-CONFIRMATION ENGINE<br>` +
    `<span style="color:${signalColor};font-size:23px;">${currentSignal}</span>` +
    `<br>${currentSignalReason}` +
    `<br>Ticks collected: ${tickHistory.length}/${MAX_TICKS}` +
    extra +
    `<br><small>Analysis only • No contract purchased</small>`;
}

// RECORD TICK
function recordMarketTick(tick) {
  const price = Number(tick.price);
  const epoch = Number(tick.epoch);

  if (!Number.isFinite(price) || !Number.isFinite(epoch)) {
    return;
  }

  // Prevent duplicate observations
  if (epoch === lastTickEpoch) {
    return;
  }

  lastTickEpoch = epoch;

  // Evaluate existing signals before adding the new observation
  evaluatePendingSignals({
    price,
    epoch
  });

  tickHistory.push({
    price,
    epoch
  });

  if (tickHistory.length > MAX_TICKS) {
    tickHistory.shift();
  }

  calculateSignal();
}

// FETCH MARKET
async function updateLiveMarket() {
  if (marketBusy) return;

  marketBusy = true;

  const display = createMarketDisplay();

  try {
    const symbol = getMarketSymbol();

    const response = await fetch(
      `/api/market?symbol=${encodeURIComponent(symbol)}`,
      {
        cache: "no-store",
        credentials: "same-origin"
      }
    );

    const data = await response.json();

    if (
      !response.ok ||
      !data.success ||
      !data.tick ||
      !data.candles
    ) {
      throw new Error(data.error || "Market data unavailable.");
    }

    if (display) {
      const price = Number(data.tick.price);

      display.textContent =
        `LIVE ${data.tick.symbol} | ${
          Number.isFinite(price)
            ? price.toLocaleString("en-US")
            : "Unavailable"
        } | ${new Date(
          Number(data.tick.epoch) * 1000
        ).toLocaleTimeString()}`;
    }

    candleData.m1 = Array.isArray(data.candles.m1)
      ? data.candles.m1
      : [];

    candleData.m5 = Array.isArray(data.candles.m5)
      ? data.candles.m5
      : [];

    recordMarketTick(data.tick);

    calculateSignal();

  } catch (error) {
    if (display) {
      display.textContent =
        "Market connection: " + error.message;
    }

    console.error("PHANTOM MARKET:", error);

  } finally {
    marketBusy = false;
  }
}

// START MARKET
function startMarketUpdates() {
  stopMarketUpdates();

  updateLiveMarket();

  marketTimer = setInterval(
    updateLiveMarket,
    3000
  );
}

// STOP MARKET
function stopMarketUpdates() {
  if (marketTimer) {
    clearInterval(marketTimer);
    marketTimer = null;
  }
}

// MARKET SELECTION
if (marketSelect) {
  marketSelect.addEventListener("change", () => {
    resetSignalData();
    updateLiveMarket();
  });
}

// DERIV LOGIN
if (connectBtn) {
  connectBtn.addEventListener("click", () => {
    window.location.href = "/api/auth/deriv/login";
  });
}

// MODE
function updateMode() {
  if (currentMode === "manual") {
    setStatus(
      selectedBot
        ? `${selectedBot} selected. Manual mode is active.`
        : "Manual mode selected. Select a PHANTOM bot."
    );
  }
}

// MODE CONTROL
modeButtons.forEach(button => {
  button.addEventListener("click", async () => {
    const mode = button.dataset.mode;

    if (!["manual", "automatic"].includes(mode)) {
      return;
    }

    if (mode === "manual") {
      currentMode = "manual";

      modeButtons.forEach(item => {
        item.classList.toggle(
          "active",
          item.dataset.mode === "manual"
        );
      });

      updateMode();
      return;
    }

    if (engineBusy) return;

    if (!selectedBot) {
      setStatus("Please select a PHANTOM bot first.");
      return;
    }

    if (
      !selectedAccount ||
      String(selectedAccount.account_type).toLowerCase() !== "demo"
    ) {
      setStatus("A connected DEMO account is required.");
      return;
    }

    if (!validateSettings()) {
      setStatus("Please correct your trading settings.");
      return;
    }

    if (
      selectedBot !== "PHANTOM VOLATILITY HUNTER" ||
      strategySelect?.value !== "rise_fall"
    ) {
      setStatus(
        "Only PHANTOM VOLATILITY HUNTER Rise/Fall quotes are currently supported."
      );
      return;
    }

    await activateAutomaticMode();
  });
});

// BOT LIBRARY
botButtons.forEach(button => {
  button.addEventListener("click", () => {
    const botName = button.dataset.bot;
    const config = botConfigurations[botName];

    if (!config) return;

    selectedBot = botName;

    if (strategySelect) {
      const option = Array.from(strategySelect.options).find(
        item =>
          item.value === config.strategyValue ||
          item.text.trim() === config.strategy
      );

      if (option) {
        strategySelect.value = option.value;
      }
    }

    if (selectedBotName) {
      selectedBotName.textContent = botName;
    }

    if (selectedBotMessage) {
      selectedBotMessage.textContent = config.description;
    }

    botButtons.forEach(item => {
      item.classList.remove("selected");
      item.textContent = "Select Bot";
    });

    button.classList.add("selected");
    button.textContent = "Selected";

    showActivity("Selected bot: " + botName);

    updateMode();
  });
});

// ACCOUNT DISPLAY
function displayAccount(account) {
  if (!account) return;

  selectedAccount = account;

  if (balanceEl) {
    balanceEl.textContent =
      `${account.currency || "USD"} ${Number(
        account.balance || 0
      ).toFixed(2)}`;
  }

  if (connectionNote) {
    connectionNote.textContent =
      `Connected • ${account.account_id} • ${
        String(account.account_type || "").toUpperCase()
      }`;
  }

  let selector = document.getElementById("derivAccountSelector");

  if (!selector && connectionNote) {
    selector = document.createElement("select");
    selector.id = "derivAccountSelector";

    selector.style.cssText =
      "width:100%;padding:12px;margin-top:12px;border-radius:8px;background:#071629;color:white;border:1px solid #168cff;";

    connectionNote.insertAdjacentElement("afterend", selector);

    selector.addEventListener("change", () => {
      const selected = derivAccounts.find(
        item => item.account_id === selector.value
      );

      if (!selected) return;

      displayAccount(selected);

      if (
        String(selected.account_type).toLowerCase() !== "demo"
      ) {
        stopAutomaticMode(
          "REAL account selected. Demo proposal mode stopped."
        );
      }
    });
  }

  if (selector) {
    selector.innerHTML = "";

    derivAccounts.forEach(item => {
      const option = document.createElement("option");

      option.value = item.account_id;

      option.textContent =
        `${String(item.account_type || "").toUpperCase()} • ${item.account_id}`;

      option.selected =
        item.account_id === account.account_id;

      selector.appendChild(option);
    });
  }

  const status = document.querySelector(".status");

  if (status) {
    status.textContent = "DERIV CONNECTED";
  }

  if (connectBtn) {
    connectBtn.textContent = "Deriv account connected";
  }
}

// CONNECTION CHECK
async function checkDerivConnection() {
  try {
    const response = await fetch(
      "/api/auth/deriv/status",
      {
        cache: "no-store",
        credentials: "same-origin"
      }
    );

    const data = await response.json();

    if (!response.ok || !data.connected) {
      selectedAccount = null;
      derivAccounts = [];

      if (balanceEl) {
        balanceEl.textContent = "—";
      }

      if (connectionNote) {
        connectionNote.textContent =
          data.error || "Not connected to Deriv.";
      }

      if (connectBtn) {
        connectBtn.textContent =
          "Connect Deriv account";
      }

      return;
    }

    derivAccounts = Array.isArray(data.accounts)
      ? data.accounts
      : [];

    const preferredAccount =
      derivAccounts.find(account =>
        account.account_id === selectedAccount?.account_id
      ) ||
      derivAccounts.find(account =>
        String(account.account_type).toLowerCase() === "demo"
      ) ||
      derivAccounts[0];

    if (preferredAccount) {
      displayAccount(preferredAccount);
    }

  } catch (error) {
    if (connectionNote) {
      connectionNote.textContent =
        "Connection check failed.";
    }

    console.error("PHANTOM CONNECTION:", error);
  }
}

// SETTINGS
function validateSettings() {
  const stake = Number(stakeInput?.value);
  const duration = Number(durationInput?.value);
  const dailyLoss = Number(dailyLossInput?.value);
  const dailyProfit = Number(dailyProfitInput?.value);

  return (
    Number.isFinite(stake) &&
    stake >= 0.35 &&
    stake <= 10 &&
    Number.isInteger(duration) &&
    duration >= 1 &&
    duration <= 100 &&
    Number.isFinite(dailyLoss) &&
    dailyLoss > 0 &&
    Number.isFinite(dailyProfit) &&
    dailyProfit > 0
  );
}

// SETTINGS FEEDBACK
[
  stakeInput,
  durationInput,
  dailyLossInput,
  dailyProfitInput
].forEach(input => {
  if (!input) return;

  input.addEventListener("change", () => {
    input.style.borderColor =
      validateSettings() ? "" : "#ff4d4d";
  });
});

// QUOTE FORMAT
function formatQuote(value, currency) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "Unavailable";
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "Unavailable";
  }

  return `${currency || ""} ${number.toFixed(2)}`.trim();
}

// AUTOMATIC MODE
// DEMO PROPOSALS ONLY - NO PURCHASE
async function activateAutomaticMode() {
  if (engineBusy) return;

  if (
    !selectedAccount ||
    String(selectedAccount.account_type).toLowerCase() !== "demo"
  ) {
    setStatus("DEMO account required.");
    return;
  }

  engineBusy = true;
  currentMode = "manual";

  setStatus(
    "PHANTOM is requesting Rise and Fall quotes..."
  );

  showActivity(
    "Connecting to Deriv proposal service..."
  );

  try {
    const symbol = getMarketSymbol();

    const response = await fetch("/api/trade", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      credentials: "same-origin",
      body: JSON.stringify({
        mode: "automatic",
        account_id: selectedAccount.account_id,
        bot: selectedBot,
        market: symbol,
        symbol: symbol,
        strategy: "rise_fall",
        stake: Number(stakeInput?.value),
        duration: Number(durationInput?.value),
        daily_loss: Number(dailyLossInput?.value),
        daily_profit: Number(dailyProfitInput?.value)
      })
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(
        data.error || "Proposal request failed."
      );
    }

    const rise =
      data.proposals?.rise ||
      data.rise;

    const fall =
      data.proposals?.fall ||
      data.fall;

    if (!rise || !fall) {
      throw new Error(
        "Deriv did not return both proposals."
      );
    }

    const currency =
      selectedAccount.currency || "USD";

    showActivity(
      "PHANTOM VOLATILITY HUNTER\n" +
      "DEMO PROPOSAL RESULTS\n\n" +
      "MARKET: " + symbol + "\n" +
      "SIGNAL: " + currentSignal + "\n" +
      "STAKE: " +
      formatQuote(stakeInput?.value, currency) + "\n" +
      "DURATION: " +
      durationInput?.value + " ticks\n\n" +
      "RISE QUOTE\n" +
      "Price: " +
      formatQuote(rise.ask_price, currency) + "\n" +
      "Payout: " +
      formatQuote(rise.payout, currency) + "\n\n" +
      "FALL QUOTE\n" +
      "Price: " +
      formatQuote(fall.ask_price, currency) + "\n" +
      "Payout: " +
      formatQuote(fall.payout, currency) + "\n\n" +
      "STATUS: QUOTES RECEIVED\n" +
      "NO CONTRACT PURCHASED"
    );

    setStatus(
      "Rise and Fall quotes received. No trade was purchased."
    );

  } catch (error) {
    showActivity(
      "PROPOSAL REQUEST FAILED\n\n" +
      error.message
    );

    setStatus(
      "Proposal check failed: " + error.message
    );

    console.error("PHANTOM PROPOSALS:", error);

  } finally {
    engineBusy = false;
    currentMode = "manual";

    modeButtons.forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.mode === "manual"
      );
    });
  }
}

// STOP MODE
function stopAutomaticMode(message) {
  currentMode = "manual";

  modeButtons.forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.mode === "manual"
    );
  });

  setStatus(
    message || "Automatic mode stopped."
  );
}

// INITIALIZE
updateMode();
updateSignalDisplay();
updateSignalHistoryDisplay();
checkDerivConnection();
startMarketUpdates();
