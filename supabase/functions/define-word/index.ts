import { type Spec, str, jsonOf, cut, INJECTION_NOTE, Fail } from '../_shared/verso.ts';

type In = { term: string; lang: string; context: string };
export const spec: Spec<In, { definition: string; partOfSpeech?: string; example?: string }> = {
  name: 'define-word', dailyCap: 40, maxTokens: 200,
  system: `Tu es un lexicographe. Donne une définition courte, exacte et neutre d'un mot. ${INJECTION_NOTE} Format : {"definition": string (280 caractères max), "partOfSpeech": string, "example": string (une phrase courte)}.`,
  validate: (b) => {
    const o = (b ?? {}) as Record<string, unknown>;
    const lang = str(o.lang, 5);
    if (!['fr', 'en'].includes(lang)) throw new Fail('invalid_input', 400);
    return { term: str(o.term, 60), lang, context: str(o.context, 300, { req: false }) };
  },
  user: (i) => `Langue : ${i.lang}\n<donnees>${cut(i.term, 60)}</donnees>${i.context ? `\nPhrase d'origine : <donnees>${cut(i.context, 300)}</donnees>` : ''}`,
  parse: (t) => {
    const j = jsonOf(t) as Record<string, unknown>;
    const definition = cut(j.definition, 280).trim();
    if (!definition) throw new Fail('upstream_error', 502);
    return { definition, partOfSpeech: cut(j.partOfSpeech, 30) || undefined, example: cut(j.example, 200) || undefined };
  },
};
