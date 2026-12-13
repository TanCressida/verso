// Définition libre sans IA : Wiktionnaire (fr) ou dictionaryapi.dev (en). Repli : lien vers la page.
const strip = (html) => String(html).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

export const wiktionaryUrl = (term, lang = 'fr') => `https://${lang === 'en' ? 'en' : 'fr'}.wiktionary.org/wiki/${encodeURIComponent(term)}`;

export async function lookup(term, lang = 'fr', { fetchImpl = fetch, signal } = {}) {
  const t = term.trim();
  if (!t) return null;
  try {
    if (lang === 'en') {
      const r = await fetchImpl(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(t)}`, { signal });
      if (!r.ok) return null;
      const j = await r.json();
      const m = j[0] && j[0].meanings && j[0].meanings[0];
      const d = m && m.definitions && m.definitions[0];
      return d ? { definition: d.definition, example: d.example, partOfSpeech: m.partOfSpeech } : null;
    }
    const r = await fetchImpl(`https://${lang}.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(t)}`, { signal });
    if (!r.ok) return null;
    const j = await r.json();
    const entries = j[lang] || j.fr || Object.values(j)[0] || [];
    const e = entries[0];
    const d = e && (e.definitions || []).find((x) => strip(x.definition).length > 3);
    if (!d) return null;
    const ex = d.examples && d.examples[0];
    return { definition: strip(d.definition), example: ex ? strip(ex) : undefined, partOfSpeech: e.partOfSpeech };
  } catch { return null; }
}
