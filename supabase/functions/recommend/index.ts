import { type Spec, str, list, jsonOf, cut, INJECTION_NOTE, Fail } from '../_shared/verso.ts';

type Bk = { title: string; authors: string[] };
type In = { interests: string[]; books: Bk[]; exclude: string[] };
type Out = { books: { title: string; authors: string[]; why: string; isbn13?: string }[] };

async function openLibrary(title: string, author: string): Promise<{ isbn13?: string; title: string; authors: string[] } | null> {
  try {
    const u = new URL('https://openlibrary.org/search.json');
    u.searchParams.set('title', title);
    if (author) u.searchParams.set('author', author);
    u.searchParams.set('limit', '3');
    u.searchParams.set('fields', 'title,author_name,isbn');
    const r = await fetch(u, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return null;
    const d = (await r.json()).docs?.[0];
    if (!d) return null;
    const isbn = (d.isbn ?? []).find((x: string) => /^97[89]\d{10}$/.test(x));
    return { title: d.title, authors: d.author_name ?? [], isbn13: isbn };
  } catch { return null; }
}

export const spec: Spec<In, Out> = {
  name: 'recommend', dailyCap: 5, maxTokens: 600,
  system: `Tu es libraire. Propose 5 livres réels (existants, publiés) à un lecteur, à partir de ses centres d'intérêt et de livres qu'il a aimés. Ne propose rien de la liste d'exclusion. Varie les auteurs. Pour chaque livre, une raison courte et concrète liée à ce que le lecteur a aimé. ${INJECTION_NOTE} Format : {"books":[{"title": string, "authors":[string], "why": string (240 caractères max)}]}.`,
  validate: (b) => {
    const o = (b ?? {}) as Record<string, unknown>;
    const interests = list(o.interests ?? [], 15).map((s) => str(s, 40));
    const books = list(o.books ?? [], 30).map((x) => {
      const bk = (x ?? {}) as Record<string, unknown>;
      return { title: str(bk.title, 200), authors: list(bk.authors ?? [], 3).map((a) => str(a, 120)) };
    });
    const exclude = list(o.exclude ?? [], 200).map((s) => str(s, 260));
    if (!interests.length && !books.length) throw new Fail('invalid_input', 400);
    return { interests, books, exclude };
  },
  user: (i) => `Centres d'intérêt : <donnees>${i.interests.map((s) => cut(s, 40)).join(', ') || 'aucun'}</donnees>\nLivres aimés :\n${i.books.map((b) => `- <donnees>${cut(b.title, 200)}, ${b.authors.map((a) => cut(a, 120)).join(' et ')}</donnees>`).join('\n') || '- aucun'}\nÀ exclure :\n${i.exclude.map((e) => `- <donnees>${cut(e, 260)}</donnees>`).join('\n') || '- rien'}`,
  parse: async (t) => {
    const j = jsonOf(t) as { books?: { title?: unknown; authors?: unknown; why?: unknown }[] };
    const out: Out['books'] = [];
    for (const b of (j.books ?? []).slice(0, 5)) {
      const title = cut(b.title, 200).trim();
      const authors = Array.isArray(b.authors) ? (b.authors as unknown[]).slice(0, 3).map((a) => cut(a, 120)) : [];
      if (!title) continue;
      const ol = await openLibrary(title, authors[0] ?? '');
      if (!ol) continue; // titre introuvable : écarté
      out.push({ title: ol.title, authors: ol.authors.length ? ol.authors.slice(0, 3) : authors, why: cut(b.why, 240).trim(), isbn13: ol.isbn13 });
      if (out.length === 3) break;
    }
    if (!out.length) throw new Fail('upstream_error', 502);
    return { books: out };
  },
};
