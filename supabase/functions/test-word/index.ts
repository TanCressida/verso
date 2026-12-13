import { type Spec, str, list, jsonOf, cut, INJECTION_NOTE, Fail } from '../_shared/verso.ts';

type In = { term: string; lang: string; definition: string; sentences: string[] };
export const spec: Spec<In, { verdicts: { ok: boolean; comment: string }[]; overall: string }> = {
  name: 'test-word', dailyCap: 30, maxTokens: 300,
  system: `Tu corriges des phrases écrites par un lecteur pour employer un mot nouveau. Pour chaque phrase, dis si le mot est employé correctement (sens, registre, construction) et explique en une phrase. Sois exigeant mais bienveillant. ${INJECTION_NOTE} Format : {"verdicts":[{"ok": boolean, "comment": string (160 caractères max)}], "overall": string}.`,
  validate: (b) => {
    const o = (b ?? {}) as Record<string, unknown>;
    const lang = str(o.lang, 5);
    if (!['fr', 'en'].includes(lang)) throw new Fail('invalid_input', 400);
    const sentences = list(o.sentences, 3).map((s) => str(s, 200));
    if (!sentences.length) throw new Fail('invalid_input', 400);
    return { term: str(o.term, 60), lang, definition: str(o.definition, 280), sentences };
  },
  user: (i) => `Mot : <donnees>${cut(i.term, 60)}</donnees>\nDéfinition : <donnees>${cut(i.definition, 280)}</donnees>\n${i.sentences.map((s, k) => `Phrase ${k + 1} : <donnees>${cut(s, 200)}</donnees>`).join('\n')}`,
  parse: (t, i) => {
    const j = jsonOf(t) as { verdicts?: { ok?: unknown; comment?: unknown }[]; overall?: unknown };
    const v = (j.verdicts ?? []).slice(0, i.sentences.length).map((x) => ({ ok: x.ok === true, comment: cut(x.comment, 160) }));
    if (v.length !== i.sentences.length) throw new Fail('upstream_error', 502);
    return { verdicts: v, overall: cut(j.overall, 200) };
  },
};
