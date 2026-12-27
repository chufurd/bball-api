export const statKeys = ['ppg', 'rpg', 'apg', 'spg', 'bpg'];
export const demoSource = 'Fictional demo data — not NBA statistics';
export function parseQuery(params = new URLSearchParams(), random = false) {
  const q = (params.get('q') || '').trim();
  const filters = Object.fromEntries(['team', 'season', 'position'].map(key => [key, params.get(key) || '']));
  const sort = params.get('sort') || 'ppg';
  const order = params.get('order') || 'desc';
  const limit = Number(params.get('limit') ?? (random ? 10 : 100));
  const offset = Number(params.get('offset') ?? 0);
  if (![...statKeys, 'name'].includes(sort) || !['asc', 'desc'].includes(order) ||
      !Number.isInteger(limit) || limit < 1 || limit > 100 ||
      !Number.isSafeInteger(offset) || offset < 0 ||
      [q, ...Object.values(filters)].some(v => v.length > 120) ||
      (random && offset !== 0)) throw new Error('Invalid query parameter');
  return { q, filters, sort, order, limit, offset, random };
}
export function compareText(a, b) { return a === b ? 0 : a < b ? -1 : 1; }
export function searchDemo(rows, options) {
  const {q, filters, sort, order, limit, offset, random} = options;
  const matches = rows.filter(row => row.name.toLowerCase().includes(q.toLowerCase()) &&
    Object.entries(filters).every(([key,value]) => !value || row[key] === value));
  if (random) {
    for (let i = matches.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [matches[i], matches[j]] = [matches[j], matches[i]];
    }
  } else {
    matches.sort((a,b) => (order === 'desc' ? -1 : 1) *
      (sort === 'name' ? compareText(a.name,b.name) : a[sort]-b[sort]) || compareText(a.id,b.id));
  }
  return {players:matches.slice(offset,offset+limit),total:matches.length,limit,offset};
}
export function demoMeta(rows) {
  const values = key => [...new Set(rows.map(p=>p[key]))].sort();
  return {source:demoSource,total:rows.length,seasons:values('season').reverse(),teams:values('team'),positions:values('position')};
}
