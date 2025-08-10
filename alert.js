require("dotenv").config();
const axios = require("axios");
const cron = require("node-cron");

const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
const CHAT_ID = process.env.CHAT_ID;
const STOCK_CODE = process.env.STOCK_CODE;
const TARGET_BUY = parseFloat(process.env.TARGET_BUY);
const TARGET_SELL = parseFloat(process.env.TARGET_SELL);
const TARGET_LOSS = parseFloat(process.env.TARGET_LOSS);

// Kirim alert ke Telegram
async function sendTelegramMessage(message) {
  try {
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: CHAT_ID,
      text: message
    });
    console.log("✅ Alert terkirim:", message);
  } catch (error) {
    console.error("❌ Gagal kirim Telegram:", error.message);
  }
}

// Ambil harga saham dari Yahoo Finance
async function getStockPrice(code) {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${code}.JK?interval=1m&range=1d`;
    const { data } = await axios.get(url, {
      headers: {
        "User-Agent": "Mozilla/5.0",
        "Accept": "application/json"
      }
    });

    const result = data.chart?.result?.[0];
    if (!result) throw new Error("Data kosong");

    return result.meta.regularMarketPrice;
  } catch (error) {
    console.error("❌ Gagal ambil harga:", error.message);
    return null;
  }
}

// Cek apakah sekarang jam trading BEI
function isTradingHours() {
  const now = new Date();
  const h = now.getHours();
  const m = now.getMinutes();

  // Sesi 1: 09:00 - 12:00 WIB
  const session1 = (h === 9 && m >= 0) || (h > 9 && h < 12) || (h === 12 && m === 0);
  // Sesi 2: 13:30 - 15:00 WIB
  const session2 = (h === 13 && m >= 30) || (h > 13 && h < 15);

  return session1 || session2;
}

// Fungsi utama pengecekan harga
async function checkStock() {
  if (!isTradingHours()) return; // Lewatkan jika bukan jam trading

  const price = await getStockPrice(STOCK_CODE);
  if (!price) return;

  console.log(`[${new Date().toLocaleTimeString()}] ${STOCK_CODE} = Rp${price}`);

  if (price <= TARGET_BUY) {
    if (price <= TARGET_LOSS) {
      await sendTelegramMessage(`${STOCK_CODE} Harga Rp${price}! 🚨 URGENT SELL!!`);
    } else {
      await sendTelegramMessage(`${STOCK_CODE} Harga Rp${price}! 📈 BUY!`);
    }
  } else if (price > TARGET_SELL) {
    await sendTelegramMessage(`${STOCK_CODE} Harga Rp${price}! 📉 SELL!!`);
  }
}

// Jalankan setiap 5 detik, Senin–Jumat
cron.schedule("*/5 * * * 1-5", checkStock);

console.log("🚀 Monitoring saham dimulai...");
