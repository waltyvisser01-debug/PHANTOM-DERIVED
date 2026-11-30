
import WebSocket from "ws";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed"
    });
  }

  const symbol = String(req.query?.symbol || "R_10");

  const allowedSymbols = [
    "R_10",
    "R_25",
    "R_50",
    "R_75",
    "R_100"
  ];

  if (!allowedSymbols.includes(symbol)) {
    return res.status(400).json({
      success: false,
      error: "Invalid market symbol"
    });
  }

  let socket;

  try {
    const marketData = await new Promise((resolve, reject) => {
      let settled = false;
      let tick = null;
      let m1 = null;
      let m5 = null;

      const timer = setTimeout(() => {
        finish(reject, new Error("Market data timed out"));
      }, 15000);

      function finish(callback, value) {
        if (settled) return;

        settled = true;
        clearTimeout(timer);

        try {
          socket?.close();
        } catch {}

        callback(value);
      }

      socket = new WebSocket(
        "wss://api.derivws.com/trading/v1/options/ws/public"
      );

      socket.on("open", () => {
        socket.send(JSON.stringify({
          ticks: symbol,
          req_id: 1
        }));

        socket.send(JSON.stringify({
          ticks_history: symbol,
          end: "latest",
          count: 100,
          style: "candles",
          granularity: 60,
          req_id: 2
        }));

        socket.send(JSON.stringify({
          ticks_history: symbol,
          end: "latest",
          count: 100,
          style: "candles",
          granularity: 300,
          req_id: 3
        }));
      });

      socket.on("message", message => {
        try {
          const data = JSON.parse(message.toString());

          if (data.error) {
            finish(
              reject,
              new Error(data.error.message || "Market data error")
            );
            return;
          }

          if (data.tick && data.req_id === 1) {
            tick = {
              symbol: data.tick.symbol,
              price: Number(data.tick.quote),
              epoch: Number(data.tick.epoch)
            };
          }

          if (data.candles && data.req_id === 2) {
            m1 = data.candles;
          }

          if (data.candles && data.req_id === 3) {
            m5 = data.candles;
          }

          if (tick && m1 && m5) {
            const normalizeCandles = (candles, granularity) => {
              return candles
                .map(c => ({
                  epoch: Number(c.epoch),
                  open: Number(c.open),
                  high: Number(c.high),
                  low: Number(c.low),
                  close: Number(c.close)
                }))
                .filter(c =>
                  Number.isFinite(c.epoch) &&
                  Number.isFinite(c.open) &&
                  Number.isFinite(c.high) &&
                  Number.isFinite(c.low) &&
                  Number.isFinite(c.close) &&
                  c.epoch + granularity <= tick.epoch
                )
                .sort((a, b) => a.epoch - b.epoch);
            };

            const candles1m = normalizeCandles(m1, 60);
            const candles5m = normalizeCandles(m5, 300);

            finish(resolve, {
              tick,
              candles: {
                m1: candles1m,
                m5: candles5m
              }
            });
          }
        } catch {
          finish(reject, new Error("Invalid market response"));
        }
      });

      socket.on("error", error => {
        finish(reject, new Error(error.message));
      });

      socket.on("close", () => {
        if (!settled) {
          finish(reject, new Error("Connection closed"));
        }
      });
    });

    return res.status(200).json({
      success: true,
      mode: "MARKET_DATA_ONLY",
      tick: marketData.tick,
      candles: marketData.candles
    });

  } catch (error) {
    return res.status(502).json({
      success: false,
      error: error.message || "Market data request failed"
    });
  }
}
