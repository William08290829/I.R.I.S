// 狀態保存：瀏覽器自動保存＋（電腦版 Chrome／Edge）同步到本機 JSON 檔，讓 AI 與備份共用同一份資料。
import { emptyState, sanitize } from './core/state.js';

const KEY = 'iris.state.v1';
const subs = new Set();
let db, saved, draft = null, handle = null;
export const file = { supported: typeof window !== 'undefined' && 'showSaveFilePicker' in window, name: null, status: 'none', error: '' };
export const notice = { text: '' };

export const subscribe = (fn) => subs.add(fn);
const emit = () => subs.forEach((fn) => fn());
export const state = () => draft || saved;
export const isTrial = () => draft !== null;

// 所有修改都走這裡。試算模式只改草稿，不寫回帳號。
export function update(fn) {
  const next = structuredClone(state());
  fn(next);
  if (draft) draft = next;
  else { next.updatedAt = Date.now(); saved = next; persist(); }
  emit();
}
export function setTrial(on) { draft = on ? structuredClone(saved) : null; emit(); }

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(saved)); notice.text = ''; }
  catch { notice.text = '瀏覽器無法保存資料（空間不足或處於無痕模式），請先匯出 JSON 備份。'; }
  writeFile();
}

export function replaceAll(obj) {
  const next = sanitize(obj, db); // 不合法會丟錯，現有資料不受影響
  draft = null; saved = next;
  if (!saved.updatedAt) saved.updatedAt = Date.now();
  persist(); emit();
}
export const exportText = () => JSON.stringify(saved, null, 2) + '\n';

// --- 檔案連結 ---
function idb(mode, fn) {
  return new Promise((res, rej) => {
    const o = indexedDB.open('iris', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('kv');
    o.onerror = () => rej(o.error);
    o.onsuccess = () => {
      const t = o.result.transaction('kv', mode), r = fn(t.objectStore('kv'));
      t.oncomplete = () => { res(r.result); o.result.close(); };
      t.onerror = () => rej(t.error);
    };
  });
}
let queue = Promise.resolve();
function writeFile() {
  if (!handle || file.status !== 'linked') return queue;
  queue = queue.then(async () => {
    try {
      const w = await handle.createWritable();
      await w.write(exportText()); await w.close();
      file.error = '';
    } catch (e) { file.status = 'error'; file.error = `寫入失敗：${e.message}`; emit(); }
  });
  return queue;
}
async function readFile() {
  const t = await (await handle.getFile()).text();
  return t.trim() ? sanitize(JSON.parse(t), db) : null;
}
// 檔案較新就採用檔案，否則以瀏覽器內的為準寫回檔案
async function sync() {
  await queue;
  const f = await readFile();
  if (f && f.updatedAt > saved.updatedAt) {
    saved = f;
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* persist 會提示 */ }
    emit();
  } else if (!f || f.updatedAt < saved.updatedAt) await writeFile();
}
async function attach(h, ask) {
  handle = h; file.name = h.name;
  const opt = { mode: 'readwrite' };
  let p = await h.queryPermission(opt);
  if (p !== 'granted' && ask) p = await h.requestPermission(opt);
  file.status = p === 'granted' ? 'linked' : 'paused';
  if (p === 'granted') {
    try { await sync(); file.error = ''; }
    catch (e) { file.status = 'error'; file.error = `檔案無法讀取，未覆寫：${e.message}`; }
  }
  emit();
}
const TYPES = [{ description: 'I.R.I.S 帳號資料', accept: { 'application/json': ['.json'] } }];
export async function linkFile(existing) {
  try {
    const h = existing ? (await window.showOpenFilePicker({ types: TYPES }))[0]
      : await window.showSaveFilePicker({ suggestedName: 'iris-account.json', types: TYPES });
    await attach(h, true);
    await idb('readwrite', (s) => s.put(h, 'file'));
  } catch (e) { if (e.name !== 'AbortError') { file.status = 'error'; file.error = e.message; emit(); } }
}
export const resumeFile = () => attach(handle, true);
export async function unlinkFile() {
  await queue; handle = null; file.name = null; file.status = 'none'; file.error = '';
  await idb('readwrite', (s) => s.delete('file')); emit();
}

export async function init(database) {
  db = database; saved = emptyState();
  const raw = localStorage.getItem(KEY);
  if (raw) {
    try { saved = sanitize(JSON.parse(raw), db); }
    catch (e) {
      localStorage.setItem(`${KEY}.broken`, raw); // 保留原檔，不直接丟棄
      notice.text = `上次保存的資料無法讀取（${e.message}），原始內容已另存在瀏覽器的 ${KEY}.broken。`;
    }
  }
  if (file.supported) {
    try { const h = await idb('readonly', (s) => s.get('file')); if (h) await attach(h, false); }
    catch { /* 沒有連結檔案或瀏覽器禁止，照常使用瀏覽器保存 */ }
    window.addEventListener('focus', () => { if (file.status === 'linked') sync().catch((e) => { file.status = 'error'; file.error = `檔案無法讀取，未覆寫：${e.message}`; emit(); }); });
  }
  window.addEventListener('storage', (e) => { // 其他分頁改動時同步
    if (e.key !== KEY || !e.newValue) return;
    try { const n = sanitize(JSON.parse(e.newValue), db); if (n.updatedAt > saved.updatedAt) { saved = n; emit(); } } catch { /* 忽略 */ }
  });
}
