// 把 data/*.json 整理成方便查詢的結構。瀏覽器與 Node 共用。
export const FILES = ['characters', 'weapons', 'materials', 'levels', 'meta', 'events'];

export function buildDb(raw) {
  const byId = (list) => new Map(list.map((x) => [x.id, x]));
  return {
    characters: raw.characters, charById: byId(raw.characters),
    weapons: raw.weapons, weaponById: byId(raw.weapons),
    items: raw.materials.items, itemById: byId(raw.materials.items),
    chains: raw.materials.chains,
    levels: raw.levels, meta: raw.meta, system: raw.meta.system,
    events: raw.events.events, eventsMeta: raw.events.meta,
    missingIcons: new Set(raw.meta.missingIcons),
  };
}
