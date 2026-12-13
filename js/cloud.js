// Google login and sync, using Firebase's web APIs directly (no SDK needed).
import { CLOUD } from './cloud-config.js';
import { canon, fromDoc, merge, toDocs } from './store.js';

const KEY = 'nutrilog.account', OAUTH = 'nutrilog.oauth';
export const enabled = !!CLOUD;
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* reported when the log itself is saved */ } };

// { uid, email, name, refresh, expired, cursor, revs: {doc: updateTime}, sent: {doc: hash of the cloud copy} }
let account = enabled ? read(KEY) : null;
let token = null; // { value, until }
const keep = () => write(KEY, account);
export const user = () => account;
addEventListener('storage', e => { if (enabled && (e.key === KEY || e.key === null)) { const was = account?.uid; account = read(KEY); if (was !== account?.uid) token = null; } });

/** code: 'offline' | 'login' (sign in again) | 'denied' (not on the list) | 'other' */
export class CloudError extends Error { constructor(code, detail = '') { super(detail || code); this.code = code; } }

async function call(url, options = {}) {
  let res;
  try { res = await fetch(url, { ...options, signal: AbortSignal.timeout(20000) }); } catch { throw new CloudError('offline'); }
  const body = await res.json().catch(() => null);
  if (res.ok) return body;
  const err = (Array.isArray(body) ? body[0] : body)?.error;
  const e = new CloudError(res.status >= 500 || res.status === 429 ? 'offline' : 'other', String(err?.message || res.status));
  e.status = err?.status || res.status;
  throw e;
}

/* ---------- login: a full-page trip to Google and back, which also works in iPhone home-screen apps ---------- */
const home = () => location.origin + location.pathname.replace(/index\.html$/, '');
export function signIn() {
  const state = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  write(OAUTH, state);
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: CLOUD.clientId, redirect_uri: home(), response_type: 'token', scope: 'openid email profile', state, prompt: 'select_account', ...(account ? { login_hint: account.email } : {}),
  }));
}
/** Completes a login if we have just come back from Google. Returns true if it did. */
export async function finishSignIn() {
  if (!enabled) return false;
  const back = new URLSearchParams(location.hash.slice(1));
  if (!back.has('state') || !(back.has('access_token') || back.has('error'))) return false;
  history.replaceState(null, '', location.pathname + location.search); // keep the token out of the address bar and history
  const expected = read(OAUTH);
  write(OAUTH, null);
  if (!expected || back.get('state') !== expected) throw new CloudError('other', 'That login had expired. Please try again.');
  if (back.has('error')) throw new CloudError('other', back.get('error') === 'access_denied' ? 'Login was cancelled.' : 'Google could not log you in. Please try again.');
  const r = await call(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=${CLOUD.apiKey}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ postBody: new URLSearchParams({ access_token: back.get('access_token'), providerId: 'google.com' }).toString(), requestUri: home(), returnSecureToken: true }),
  });
  if (account && account.uid !== r.localId) throw new CloudError('other', `This device has the food log of ${account.email}. Log in with that account, or log out first.`);
  account = { cursor: null, revs: {}, sent: {}, ...account, uid: r.localId, email: r.email || '', name: r.firstName || r.displayName || '', refresh: r.refreshToken, expired: false };
  token = { value: r.idToken, until: Date.now() + (r.expiresIn - 120) * 1000 };
  keep();
  return true;
}
export function signOut() { account = token = null; write(KEY, null); }

async function idToken() {
  if (token && Date.now() < token.until) return token.value;
  if (account.expired) throw new CloudError('login');
  const who = account.uid;
  try {
    const r = await call(`https://securetoken.googleapis.com/v1/token?key=${CLOUD.apiKey}`, { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: account.refresh }) });
    if (account?.uid !== who) throw new CloudError('login');
    account.refresh = r.refresh_token; keep();
    token = { value: r.id_token, until: Date.now() + (r.expires_in - 120) * 1000 };
    return token.value;
  } catch (e) {
    if (/TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN|INVALID_GRANT/.test(e.message) && account?.uid === who) { account.expired = true; keep(); throw new CloudError('login'); }
    throw e;
  }
}

/* ---------- sync ---------- */
function hash(text) { // cyrb53
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const changed = state => Object.entries(toDocs(state)).map(([id, d]) => ({ id, text: canon(d) })).map(d => ({ ...d, hash: hash(d.text) })).filter(d => account.sent[d.id] !== d.hash);
/** True if something on this device has not reached the account yet. */
export const pending = state => !!account && changed(state).length > 0;

const root = () => `projects/${CLOUD.projectId}/databases/(default)/documents`;
async function firestore(path, body, method = 'POST') {
  const t = await idToken();
  try {
    return await call(`https://firestore.googleapis.com/v1/${root()}${path}`, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }, ...(body ? { body: JSON.stringify(body) } : {}) });
  } catch (e) {
    if (e.status === 'PERMISSION_DENIED') throw new CloudError('denied');
    if (e.status === 'UNAUTHENTICATED') { token = null; throw new CloudError('offline'); }
    throw e;
  }
}

async function pull(get, set) {
  // Look back a little before the newest copy we have seen. Combining the same copy twice is harmless.
  const since = account.cursor && new Date(Date.parse(account.cursor) - 15000).toISOString();
  const field = { fieldPath: 'updated' };
  const rows = await firestore(`/users/${account.uid}:runQuery`, { structuredQuery: {
    from: [{ collectionId: 'docs' }], orderBy: [{ field }], ...(since ? { where: { fieldFilter: { field, op: 'GREATER_THAN_OR_EQUAL', value: { timestampValue: since } } } } : {}),
  } });
  const docs = rows.map(r => r.document).filter(d => d && account.revs[d.name.split('/').pop()] !== d.updateTime);
  if (!docs.length || !account) return;
  let next = get();
  const before = canon(next);
  for (const d of docs) {
    const id = d.name.split('/').pop();
    let data = null;
    try { data = JSON.parse(d.fields.data.stringValue); } catch { /* unreadable copy: this device's version replaces it */ }
    const remote = fromDoc(id, data);
    next = merge(next, remote);
    account.sent[id] = hash(canon(toDocs(remote)[id] ?? null));
    account.revs[id] = d.updateTime;
    if (!account.cursor || Date.parse(d.fields.updated.timestampValue) > Date.parse(account.cursor)) account.cursor = d.fields.updated.timestampValue;
  }
  if (canon(next) !== before) set(next);
  keep();
}

async function push(get) {
  const docs = changed(get()).slice(0, 200);
  if (!docs.length) return true;
  const { commitTime, writeResults } = await firestore(':commit', { writes: docs.map(d => ({
    update: { name: `${root()}/users/${account.uid}/docs/${d.id}`, fields: { data: { stringValue: d.text } } },
    updateTransforms: [{ fieldPath: 'updated', setToServerValue: 'REQUEST_TIME' }],
    // Refuse to overwrite a copy we have not seen yet.
    currentDocument: account.revs[d.id] ? { updateTime: account.revs[d.id] } : { exists: false },
  })) });
  if (!account) return true;
  docs.forEach((d, i) => { account.revs[d.id] = writeResults[i].updateTime || commitTime; account.sent[d.id] = d.hash; });
  keep();
  return changed(get()).length === 0;
}

const alone = fn => navigator.locks ? navigator.locks.request('nutrilog-sync', fn) : fn(); // one tab at a time
let running = null;
/** get() returns the current state; set(state) stores a combined one. Both must be synchronous. */
export function sync(get, set) {
  if (!account) return Promise.reject(new CloudError('login'));
  return running ||= alone(async () => {
    account = read(KEY) || account;
    for (let tries = 0; tries < 12 && account; tries++) {
      await pull(get, set);
      try { if (!account || await push(get)) return; } catch (e) {
        if (!['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'ABORTED', 'NOT_FOUND'].includes(e.status)) throw e;
        if (tries) Object.assign(account, { cursor: null, revs: {} }); // another device got there first; read everything again
      }
    }
    if (account) throw new CloudError('offline');
  }).finally(() => { running = null; });
}

/* ---------- steps sent by the phone ---------- */
// The phone cannot log in, so each person has a long random key. Whoever has it can add a step count and nothing else.
export const stepLink = key => `https://firestore.googleapis.com/v1/${root()}/stepkeys/${key}/in?documentId=`;
export async function connectSteps() {
  const key = [...crypto.getRandomValues(new Uint8Array(20))].map(b => b.toString(16).padStart(2, '0')).join('');
  await firestore(`/stepkeys?documentId=${key}`, { fields: { uid: { stringValue: account.uid } } });
  return key;
}
/** Counts waiting to be collected: [{ doc, at, n }]. */
export async function readSteps(key) {
  const { documents = [] } = await firestore(`/stepkeys/${key}/in?pageSize=300`, null, 'GET') || {};
  return documents.map(d => ({ doc: d.name, at: Date.parse(d.createTime), n: parseFloat(decodeURIComponent(d.name.split('/').pop()).replace(/[,\s]/g, '')) || 0 }));
}
const remove = docs => docs.length && firestore(':commit', { writes: docs.map(d => ({ delete: d })) });
export const clearSteps = rows => remove(rows.map(r => r.doc));
/** Makes the link stop working. */
export const disconnectSteps = async key => remove([...(await readSteps(key)).map(r => r.doc), `${root()}/stepkeys/${key}`]);
