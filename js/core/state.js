// 帳號狀態的格式定義、驗證與匯入。所有外部資料（檔案、舊版本）都要先經過 sanitize。
export const SCHEMA = 1;

export const emptyState = () => ({
  schema: SCHEMA, updatedAt: 0,
  inventory: {},                 // { 素材ID: 數量 }，全系統唯一的庫存來源
  owned: {},                     // { 共鳴者ID: { chain } }
  plans: {},                     // { 共鳴者ID: { current, target, weapon } }
  activeChar: null,
  wallet: { astrite: null, radiant: null, forging: null, lustrous: null, plates: null, weeklyLeft: null },
  gacha: { charPity: null, charGuaranteed: false, weaponPity: null },
  yields: { roleExp: null, weaponExp: null, boss: null, weekly: null, forgery: [null, null, null, null] },
  calendar: { marks: {}, custom: [] },
});

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, max = 1e9) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Math.min(max, Number(v)));
const whole = (v, max) => { const n = num(v, max); return n === null ? null : Math.floor(n); };
const text = (v, max) => String(v ?? '').slice(0, max);

function lv(o) { return { level: whole(o?.level, 90) || 1, phase: whole(o?.phase, 6) || 0 }; }
function build(o) {
  return { ...lv(o), skills: [0, 1, 2, 3, 4].map((i) => Math.max(1, whole(o?.skills?.[i], 10) || 1)),
    inherent: whole(o?.inherent, 2) || 0, small: whole(o?.small, 4) || 0, big: whole(o?.big, 4) || 0 };
}

export function sanitize(input, db) {
  if (!isObj(input)) throw new Error('檔案內容不是 I.R.I.S 帳號資料');
  if (input.schema !== SCHEMA) throw new Error(`不支援的資料版本：${text(input.schema, 20) || '（沒有標示）'}`);
  const s = emptyState();
  s.updatedAt = num(input.updatedAt, 8.64e15) || 0;
  const each = (o, has, fn) => { if (isObj(o)) for (const [k, v] of Object.entries(o)) if (has(Number(k))) fn(Number(k), v); };
  each(input.inventory, (k) => db.itemById.has(k), (k, v) => { const n = whole(v); if (n) s.inventory[k] = n; });
  each(input.owned, (k) => db.charById.has(k), (k, v) => { s.owned[k] = { chain: whole(v?.chain, 6) }; });
  each(input.plans, (k) => db.charById.has(k), (k, v) => {
    const w = db.weaponById.get(Number(v?.weapon?.id));
    const ok = w && w.weaponType === db.charById.get(k).weaponType;
    s.plans[k] = { current: build(v?.current), target: build(v?.target),
      weapon: ok ? { id: w.id, current: lv(v.weapon.current), target: lv(v.weapon.target) } : null };
  });
  s.activeChar = s.plans[input.activeChar] ? Number(input.activeChar) : Number(Object.keys(s.plans)[0]) || null;
  for (const k of Object.keys(s.wallet)) s.wallet[k] = whole(input.wallet?.[k]);
  s.wallet.weeklyLeft = whole(input.wallet?.weeklyLeft, db.system.weeklyLimit);
  s.gacha = { charPity: whole(input.gacha?.charPity, 79), charGuaranteed: !!input.gacha?.charGuaranteed, weaponPity: whole(input.gacha?.weaponPity, 79) };
  for (const k of ['roleExp', 'weaponExp', 'boss', 'weekly']) s.yields[k] = num(input.yields?.[k], 1e6);
  s.yields.forgery = [0, 1, 2, 3].map((i) => num(input.yields?.forgery?.[i], 1000));
  if (Array.isArray(input.calendar?.custom)) {
    for (const e of input.calendar.custom.slice(0, 200)) {
      const start = Date.parse(e?.start), end = Date.parse(e?.end);
      if (!e?.name || !(end > start)) continue;
      s.calendar.custom.push({ id: `c-${text(e.id, 40).replace(/[^\w-]/g, '').replace(/^c-/, '')}`, name: text(e.name, 60), category: 'custom',
        start: new Date(start).toISOString(), end: new Date(end).toISOString() });
    }
  }
  if (isObj(input.calendar?.marks)) {
    for (const [k, v] of Object.entries(input.calendar.marks).slice(0, 1000)) {
      if (/^[\w-]{1,60}$/.test(k)) s.calendar.marks[k] = { done: !!v?.done, hours: num(v?.hours, 999) };
    }
  }
  return s;
}
