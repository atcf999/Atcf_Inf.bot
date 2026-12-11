// ============ JOY Business Bot — core logic ============
// Flow:
//   /start -> "Documents / Info" button
//   button click -> user pic/video/file/text pathay
//   -> channel e forward hoy user er nam/username/UID soho + Accept/Reject button
//   admin Accept click -> user ke SUCCESS notification
//   admin Reject click -> user ke FAIL notification
// Channel: -1003892550960 | Admin: 6605056486 (env diye bodlano jay)

const tg = require('./tg');
const db = require('./db');

// ===== BOT TOKEN (token.json) =====
// Token alada file e thake: token.json (repo root).
// GitHub e token.json khule "BOT_TOKEN": "" er vitore token paste korun.
// token.json khali thakle Vercel env TELEGRAM_BOT_TOKEN use hoy.
// Token kokhono chat e ba public repo te diben na — ei repo PRIVATE rakhben.
let BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
try {
    const cfg = require('../token.json');
    if (cfg && cfg.BOT_TOKEN) BOT_TOKEN = cfg.BOT_TOKEN;
} catch (_) { /* token.json na thakle env use hobe */ }

const CHANNEL_ID = Number(process.env.CHANNEL_ID || '-1003892550960');
const ADMIN_ID = Number(process.env.ADMIN_ID || '6605056486');

const BTN_SUBMIT = 'biz_submit';
const BTN_CANCEL = 'biz_cancel';

// ---------- helpers ----------
function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function fullName(u) {
    return [u.first_name, u.last_name].filter(Boolean).join(' ') || '—';
}

function dhakaTime(d = new Date()) {
    return d.toLocaleString('en-GB', {
        timeZone: 'Asia/Dhaka',
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true
    });
}

function newSubId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function startMenuText() {
    return '👋 <b>আসসালামু আলাইকুম \n\n AT-TAQWA CYBER FORCE আপনাকে স্বাগতম দয়া করে আমাদেরকে সঠিক তথ্যগুলা দিবেন এবং বক্সের সকল নিয়ম মেনে চলবেন ধন্যবাদ!</b>\n\n'
        + '📄 Documents / Info pathate nicher button e click korun.\n'
        + 'Pic, video, file ba text — ja pathaben ta admin er kache jabe.';
}

function startKeyboard() {
    return { inline_keyboard: [[{ text: '📄 Documents / Info', callback_data: BTN_SUBMIT }]] };
}

function decisionKeyboard(subId, userId) {
    return {
        inline_keyboard: [[
            { text: '✅ Accept', callback_data: `biz_acc:${subId}:${userId}` },
            { text: '❌ Reject', callback_data: `biz_rej:${subId}:${userId}` }
        ]]
    };
}

function detailsCaption(user, subId, extraCaption) {
    let c = '📄 <b>New Submission #' + esc(subId) + '</b>\n\n'
        + '👤 <b>Name:</b> ' + esc(fullName(user)) + '\n'
        + '🆔 <b>UID:</b> <code>' + user.id + '</code>\n'
        + '👤 <b>Username:</b> ' + (user.username ? '@' + esc(user.username) : '—') + '\n'
        + '🕐 <b>Time:</b> ' + esc(dhakaTime());
    if (extraCaption) c += '\n\n💬 <b>Caption:</b> ' + esc(extraCaption);
    return c;
}

// DB fail-open helpers (DB down thakleo flow cholbe)
async function dbSet(key, value, ttl) {
    try { await db.set(key, value, ttl); } catch (e) { console.error('[db] set failed:', e.message); }
}
async function dbGet(key) {
    try { return await db.get(key); } catch (e) { console.error('[db] get failed:', e.message); return null; }
}
async function dbDel(key) {
    try { await db.del(key); } catch (e) { console.error('[db] del failed:', e.message); }
}

// ---------- submission ----------
function detectType(msg) {
    if (msg.photo) return 'photo';
    if (msg.video) return 'video';
    if (msg.document) return 'document';
    if (msg.audio) return 'audio';
    if (msg.voice) return 'voice';
    if (msg.video_note) return 'video_note';
    if (msg.animation) return 'animation';
    if (msg.sticker) return 'sticker';
    if (msg.text) return 'text';
    return null;
}

async function handleSubmission(msg) {
    const user = msg.from;
    const type = detectType(msg);
    if (!type) {
        await tg.sendMessage(msg.chat.id, '⚠️ Ei type er message support kore na. Pic, video, file ba text pathan.');
        return;
    }

    const subId = newSubId();
    const caption = detailsCaption(user, subId, msg.caption || '');
    const keyboard = decisionKeyboard(subId, user.id);
    let channelMsgId = null;

    try {
        if (type === 'text') {
            const text = caption + '\n\n📝 <b>Message:</b>\n' + esc(msg.text);
            const sent = await tg.sendMessage(CHANNEL_ID, text, { reply_markup: keyboard });
            channelMsgId = sent.message_id;
        } else {
            // Media copy: channel e original media + details caption + buttons
            const sent = await tg.copyMessage(CHANNEL_ID, msg.chat.id, msg.message_id, {
                caption,
                parse_mode: 'HTML',
                reply_markup: keyboard
            });
            channelMsgId = sent.message_id;
        }
    } catch (e) {
        console.error('[submit] channel send failed:', e.message);
        await tg.sendMessage(msg.chat.id, '⚠️ Channel e pathate parlam na. Bot ke channel er admin banano ache kina check korun, tarpor abar try korun.');
        return;
    }

    // Record GitHub-backed DB te (fail-open)
    await dbSet('bizdoc:' + subId, {
        id: subId, userId: user.id, chatId: msg.chat.id,
        username: user.username || '', name: fullName(user),
        type, text: type === 'text' ? msg.text : (msg.caption || ''),
        channelMsgId, status: 'pending', createdAt: new Date().toISOString()
    }, 0);
    await dbDel('bizdoc:state:' + user.id);

    await tg.sendMessage(msg.chat.id,
        '✅ <b>Apnar documents pathano hoyeche!</b>\n\n'
        + '🆔 Submission ID: <code>#' + esc(subId) + '</code>\n'
        + 'Admin review korbe. Accept / Reject hole apnake ekhanei janano hobe.');
}

// ---------- accept / reject ----------
async function handleDecision(query, accepted) {
    const parts = (query.data || '').split(':'); // biz_acc:<subId>:<userId>
    const subId = parts[1];
    const targetUserId = Number(parts[2]);
    const chatId = query.message.chat.id;
    const msgId = query.message.message_id;

    // Sudhu admin Accept/Reject korte parbe
    if (query.from.id !== ADMIN_ID) {
        await tg.answerCallbackQuery(query.id, '❌ Only admin can Accept/Reject.', true);
        return;
    }
    if (!subId || !targetUserId) {
        await tg.answerCallbackQuery(query.id, '⚠️ Invalid submission.', true);
        return;
    }

    const record = await dbGet('bizdoc:' + subId);
    if (record && record.status && record.status !== 'pending') {
        await tg.answerCallbackQuery(query.id, 'Already decided: ' + record.status, true);
        return;
    }

    const status = accepted ? 'accepted' : 'rejected';
    const mark = accepted ? '✅ ACCEPTED' : '❌ REJECTED';

    // DB record update (fail-open)
    if (record) {
        await dbSet('bizdoc:' + subId, {
            ...record, status, decidedAt: new Date().toISOString(), decidedBy: query.from.id
        }, 0);
    }

    // Channel message e decision bosano + button sorano
    const origText = query.message.text || '';
    const origCaption = query.message.caption || '';
    const decidedLine = '\n\n' + mark + ' — ' + esc(dhakaTime());
    try {
        if (origCaption) {
            await tg.editMessageCaption(chatId, msgId, origCaption + decidedLine, { reply_markup: { inline_keyboard: [] } });
        } else {
            await tg.editMessageText(chatId, msgId, origText + decidedLine, { reply_markup: { inline_keyboard: [] } });
        }
    } catch (e) {
        // Caption/text jeta-i hok, button soranor chesta
        try { await tg.editMessageReplyMarkup(chatId, msgId, { inline_keyboard: [] }); } catch (_) {}
        console.error('[decision] channel edit failed:', e.message);
    }

    // User ke notification
    try {
        if (accepted) {
            await tg.sendMessage(targetUserId,
                '✅ <b>Success!</b>\n\nApnar documents (#' + esc(subId) + ') <b>accept</b> kora hoyeche. 🎉');
        } else {
            await tg.sendMessage(targetUserId,
                '❌ <b>Failed!</b>\n\nApnar documents (#' + esc(subId) + ') <b>reject</b> kora hoyeche. '
                + 'Abar check kore pathan ba admin er sathe contact korun.');
        }
    } catch (e) {
        console.error('[decision] user notify failed:', e.message);
    }

    await tg.answerCallbackQuery(query.id, accepted ? '✅ Accepted — user ke janano hoyeche' : '❌ Rejected — user ke janano hoyeche');
}

// ---------- /pending (admin only) ----------
async function handlePending(msg) {
    if (msg.from.id !== ADMIN_ID) {
        await tg.sendMessage(msg.chat.id, '❌ Only admin can use this command.');
        return;
    }
    let keys = [];
    try { keys = await db.list('bizdoc:'); } catch (e) { console.error('[pending] list failed:', e.message); }
    const recKeys = keys.filter(k => k.startsWith('bizdoc:') && !k.includes(':state:'));
    const pending = [];
    for (const k of recKeys.slice(0, 30)) {
        const r = await dbGet(k);
        if (r && r.status === 'pending') pending.push(r);
    }
    if (!pending.length) {
        await tg.sendMessage(msg.chat.id, '📭 Kono pending submission nai.');
        return;
    }
    const lines = pending.map(r =>
        '#' + esc(r.id) + ' — ' + esc(r.name) + (r.username ? ' (@' + esc(r.username) + ')' : '')
        + ' — ' + esc(r.type) + ' — ' + esc(dhakaTime(new Date(r.createdAt))));
    await tg.sendMessage(msg.chat.id, '⏳ <b>Pending submissions (' + pending.length + '):</b>\n\n' + lines.join('\n'));
}

// ---------- main update handler ----------
async function handleUpdate(update) {
    // Callback button
    if (update.callback_query) {
        const q = update.callback_query;
        if (q.data === BTN_SUBMIT) {
            await dbSet('bizdoc:state:' + q.from.id, { mode: 'awaiting', ts: Date.now() }, 86400);
            await tg.answerCallbackQuery(q.id, '📄 Ekhon documents pathan');
            try {
                await tg.editMessageText(q.message.chat.id, q.message.message_id,
                    '📄 <b>Documents / Info pathan</b>\n\nPic, video, file ba text — jekono ekta pathan. '
                    + 'Pathale-i ta channel e forward hobe.',
                    { reply_markup: { inline_keyboard: [[{ text: '❌ Cancel', callback_data: BTN_CANCEL }]] } });
            } catch (_) {
                await tg.sendMessage(q.message.chat.id, '📄 Ekhon documents pathan — pic, video, file ba text.');
            }
            return;
        }
        if (q.data === BTN_CANCEL) {
            await dbDel('bizdoc:state:' + q.from.id);
            await tg.answerCallbackQuery(q.id, 'Cancelled');
            try {
                await tg.editMessageText(q.message.chat.id, q.message.message_id,
                    startMenuText(), { reply_markup: startKeyboard() });
            } catch (_) {}
            return;
        }
        if (q.data && (q.data.startsWith('biz_acc:') || q.data.startsWith('biz_rej:'))) {
            await handleDecision(q, q.data.startsWith('biz_acc:'));
            return;
        }
        await tg.answerCallbackQuery(q.id, '');
        return;
    }

    // Private message
    if (update.message && update.message.chat && update.message.chat.type === 'private') {
        const msg = update.message;
        const text = (msg.text || '').trim();

        if (text === '/start') {
            await dbDel('bizdoc:state:' + msg.from.id);
            await tg.sendMessage(msg.chat.id, startMenuText(), { reply_markup: startKeyboard() });
            return;
        }
        if (text === '/cancel') {
            await dbDel('bizdoc:state:' + msg.from.id);
            await tg.sendMessage(msg.chat.id, '❌ Cancel kora hoyeche.', { reply_markup: startKeyboard() });
            return;
        }
        if (text === '/pending') {
            await handlePending(msg);
            return;
        }
        if (text.startsWith('/')) {
            await tg.sendMessage(msg.chat.id, startMenuText(), { reply_markup: startKeyboard() });
            return;
        }

        const state = await dbGet('bizdoc:state:' + msg.from.id);
        if (state && state.mode === 'awaiting') {
            await handleSubmission(msg);
            return;
        }

        // Button na chepe kichu pathale hint
        await tg.sendMessage(msg.chat.id,
            '📄 Documents pathate age nicher button e click korun.',
            { reply_markup: startKeyboard() });
        return;
    }

    // Channel post / group / onno update — ignore
}

module.exports = { handleUpdate, BOT_TOKEN };
