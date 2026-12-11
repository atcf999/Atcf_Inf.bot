// ============ JOY Business Bot — Vercel webhook entry ============
const { handleUpdate, BOT_TOKEN } = require('../lib/bot');
const tg = require('../lib/tg');

// Token system: bot.js er BOT_TOKEN (config) use hobe; khali thakle env TELEGRAM_BOT_TOKEN
tg.init(BOT_TOKEN);

module.exports = async (req, res) => {
    if (req.method === 'GET') {
        return res.status(200).json({ ok: true, bot: 'JOY Business Bot', mode: 'webhook' });
    }
    if (req.method !== 'POST') return res.status(405).end();

    // Optional webhook secret check (Telegram setWebhook secret_token)
    const secret = process.env.WEBHOOK_SECRET;
    if (secret) {
        const h = req.headers['x-telegram-bot-api-secret-token'];
        if (h !== secret) return res.status(401).json({ ok: false, error: 'bad secret' });
    }

    try {
        await handleUpdate(req.body || {});
    } catch (e) {
        console.error('[webhook]', e);
    }
    return res.status(200).json({ ok: true });
};
