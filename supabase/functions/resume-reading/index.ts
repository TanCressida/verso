import { type Spec, str, list, jsonOf, cut, INJECTION_NOTE, Fail } from '../_shared/verso.ts';

type In = { title: string; author: string; page: number; notes: string[] };
export const spec: Spec<In, { summary: string }> = {
  name: 'resume-reading', dailyCap: 15, maxTokens: 350,
  system: `Tu aides un lecteur à reprendre un livre sans spoiler. Tu résumes UNIQUEMENT à partir des notes et citations fournies, jamais depuis ta mémoire du livre : si les notes ne permettent pas de dire quelque chose, ne le dis pas. N'évoque rien qui dépasse la page indiquée. ${INJECTION_NOTE} Format : {"summary": string (600 caractères max)}.`,
  validate: (b) => {
    const o = (b ?? {}) as Record<string, unknown>;
    const page = Number(o.page);
    if (!Number.isInteger(page) || page < 0 || page > 20000) throw new Fail('invalid_input', 400);
    const notes = list(o.notes, 10).map((n) => str(n, 400));
    if (!notes.length) throw new Fail('invalid_input', 400);
    return { title: str(o.title, 200), author: str(o.author, 120, { req: false }), page, notes };
  },
  user: (i) => `Livre : <donnees>${cut(i.title, 200)}${i.author ? `, ${cut(i.author, 120)}` : ''}</donnees>\nPage atteinte : ${i.page}\nNotes du lecteur :\n${i.notes.map((n) => `- <donnees>${cut(n, 400)}</donnees>`).join('\n')}`,
  parse: (t) => {
    const s = cut((jsonOf(t) as Record<string, unknown>).summary, 600).trim();
    if (!s) throw new Fail('upstream_error', 502);
    return { summary: s };
  },
};
