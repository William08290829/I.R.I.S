import { readFileSync } from 'node:fs';
import { buildDb, FILES } from '../js/core/db.js';
export const db = buildDb(Object.fromEntries(FILES.map((f) => [f, JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)))])));
export const char = (n) => db.characters.find((c) => c.name === n);
export const weapon = (n) => db.weapons.find((w) => w.name === n);
export const item = (n) => db.items.find((i) => i.name === n);
