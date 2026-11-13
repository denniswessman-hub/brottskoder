export function normalize(value) {
  return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[–—−]/g, '-').replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function prepare(records) {
  // Search aliases supplement the register's statute-based wording; they do not
  // change the source description or choose a degree of offence.
  const aliases = {
    '5004':'narkotikabrott', '5005':'narkotikabrott',
    '5010':'narkotikabrott', '5011':'narkotikabrott',
    '5013':'dopningsbrott dopingbrott', '5014':'dopningsbrott dopingbrott',
    '5015':'dopningsbrott dopingbrott', '5016':'dopningsbrott dopingbrott',
    '3070':'drograttfylleri'
  };
  return records.map(record => ({...record, searchText: normalize(record.description+' '+(aliases[record.code]||''))}));
}

export function search(records, query = '', {category = '', favorites = null} = {}) {
  const normalized = normalize(query);
  const tokens = normalized.split(' ').filter(Boolean);
  const numeric = /^\d+$/.test(normalized);
  return records.filter(record => {
    if (category && record.category !== category) return false;
    if (favorites && !favorites.has(record.code)) return false;
    if (!tokens.length) return true;
    if (numeric) return record.code.includes(normalized);
    return tokens.every(token => /^\d{4}$/.test(token)
      ? record.code.includes(token) || record.searchText.includes(token)
      : record.searchText.includes(token));
  }).map(record => ({record, score:
    (record.code === normalized ? 100 : 0) +
    (numeric && record.code.startsWith(normalized) ? 40 : 0) +
    (record.searchText.startsWith(normalized) ? 20 : 0)
  })).sort((a,b) => b.score-a.score || a.record.code.localeCompare(b.record.code))
    .map(item => item.record);
}
