// ============ Telegram Bot API wrapper (zero deps, fetch only) ============
// Token source: lib/bot.js er BOT_TOKEN (config) -> env TELEGRAM_BOT_TOKEN.
// webhook.js init(token) diye config token pathay; config khali thakle env use hoy.
let TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
function init(token) { if (token) TOKEN = token; }
function apiUrl() { return `https://api.telegram.org/bot${TOKEN}`; }

async function call(method, body) {
    const res = await fetch(apiUrl() + '/' + method, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body || {}),
        signal: AbortSignal.timeout(15000)
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.ok === false) {
        throw new Error('Telegram API ' + method + ' failed: ' + (json.description || res.status));
    }
    return json.result;
}

const sendMessage = (chat_id, text, extra = {}) =>
    call('sendMessage', { chat_id, text, parse_mode: 'HTML', ...extra });

const copyMessage = (chat_id, from_chat_id, message_id, extra = {}) =>
    call('copyMessage', { chat_id, from_chat_id, message_id, ...extra });

const editMessageCaption = (chat_id, message_id, caption, extra = {}) =>
    call('editMessageCaption', { chat_id, message_id, caption, parse_mode: 'HTML', ...extra });

const editMessageText = (chat_id, message_id, text, extra = {}) =>
    call('editMessageText', { chat_id, message_id, text, parse_mode: 'HTML', ...extra });

const editMessageReplyMarkup = (chat_id, message_id, reply_markup) =>
    call('editMessageReplyMarkup', { chat_id, message_id, reply_markup });

const answerCallbackQuery = (callback_query_id, text, show_alert = false) =>
    call('answerCallbackQuery', { callback_query_id, text, show_alert });

module.exports = {
    init,
    call,
    sendMessage,
    copyMessage,
    editMessageCaption,
    editMessageText,
    editMessageReplyMarkup,
    answerCallbackQuery
};
