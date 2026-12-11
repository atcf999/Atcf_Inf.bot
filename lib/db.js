// ============ JOY Database API client (GitHub-backed storage) ============
// Data thake GitHub repo te (JOY Database API -> MR-JOY-420-API/joy-database).
// Key shudhu env theke: DB_API_KEY. Code e kono key hardcode kora hoy na.
// DB na thakleo bot er main flow (submit -> accept/reject) cholbe,
// karon callback_data te user id thake; DB sudhu record/status er jonno.

const API_URL = process.env.DB_API_URL || 'https://joy-database-api.vercel.app';
const API_KEY = process.env.DB_API_KEY || '';

async function call(method, path, body) {
    if (!API_KEY) throw new Error('DB_API_KEY missing');
    const res = await fetch(API_URL + path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(15000)
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.status === false) throw new Error('DB API error: ' + (json.error || res.status));
    return json;
}

/** ttlSeconds na dile default 1 din; 0 dile permanent. */
async function set(key, value, ttlSeconds) {
    const body = { key: API_KEY, k: String(key), value };
    if (ttlSeconds !== undefined) body.ttl = ttlSeconds;
    await call('POST', '/db/set', body);
}

async function get(key) {
    const r = await call('GET', '/db/get?key=' + encodeURIComponent(API_KEY) + '&k=' + encodeURIComponent(String(key)));
    return r.found ? r.value : null;
}

async function del(key) {
    const r = await call('POST', '/db/del', { key: API_KEY, k: String(key) });
    return r.deleted;
}

async function list(prefix = '') {
    const r = await call('GET', '/db/list?key=' + encodeURIComponent(API_KEY) + '&prefix=' + encodeURIComponent(prefix));
    return r.keys || [];
}

module.exports = { set, get, del, list };
