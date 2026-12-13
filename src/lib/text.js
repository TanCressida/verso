/** Clé de recherche : minuscules, sans accents ni ligatures, espaces réduits. */
export function foldKey(s) {
  return String(s ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').replace(/ß/g, 'ss')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
export function titleKey(title) {
  return foldKey(title).replace(/^(le|la|les|l|un|une|the|a|an) /, '');
}
export function slug(s, max = 48) {
  return foldKey(s).replace(/ /g, '-').slice(0, max).replace(/-+$/, '') || 'sans-titre';
}
