import { type Spec, str, list, jsonOf, cut, INJECTION_NOTE, Fail } from '../_shared/verso.ts';

type Style = { tutoie: boolean; about: string; interests: string[] };
type In = { term: string; lang: string; context: string; style: Style | null; avoid: string };
export const spec: Spec<In, { definition: string; partOfSpeech?: string; example?: string }> = {
  name: 'define-word', dailyCap: 40, maxTokens: 300,
  system: `Tu es un lexicographe. Donne une définition courte, exacte et neutre d'un mot, puis une phrase d'exemple. L'exemple emploie le mot dans son sens exact, en une phrase de 160 caractères maximum, concrète et mémorable. Si un profil de lecteur est fourni, place l'exemple dans une situation plausible de son quotidien ou de ses centres d'intérêt, sans inventer de fait précis sur lui (pas de prénom, d'employeur ni de lieu). Si le tutoiement est demandé, utilise « tu » quand une adresse directe est naturelle, sinon une phrase impersonnelle. Sans profil, l'exemple reste neutre. Si une phrase à éviter est fournie, propose un exemple différent. ${INJECTION_NOTE} Format : {"definition": string (280 caractères max), "partOfSpeech": string, "example": string}.`,
  validate: (b) => {
    const o = (b ?? {}) as Record<string, unknown>;
    const lang = str(o.lang, 5);
    if (!['fr', 'en'].includes(lang)) throw new Fail('invalid_input', 400);
    let style: Style | null = null;
    if (o.style !== undefined && o.style !== null) {
      const st = o.style as Record<string, unknown>;
      if (typeof st !== 'object') throw new Fail('invalid_input', 400);
      const interests = st.interests === undefined ? [] : list(st.interests, 10).map((x) => str(x, 40));
      style = { tutoie: st.tutoie === true, about: str(st.about, 300, { req: false }), interests };
    }
    return { term: str(o.term, 60), lang, context: str(o.context, 300, { req: false }), style, avoid: str(o.avoid, 200, { req: false }) };
  },
  user: (i) => `Langue : ${i.lang}\n<donnees>${cut(i.term, 60)}</donnees>${i.context ? `\nPhrase d'origine : <donnees>${cut(i.context, 300)}</donnees>` : ''}${i.style ? `\nProfil du lecteur : tutoiement ${i.style.tutoie ? 'oui' : 'non'}${i.style.about ? `, quotidien : <donnees>${cut(i.style.about, 300)}</donnees>` : ''}${i.style.interests.length ? `, centres d'intérêt : <donnees>${cut(i.style.interests.join(', '), 400)}</donnees>` : ''}` : ''}${i.avoid ? `\nExemple à éviter : <donnees>${cut(i.avoid, 200)}</donnees>` : ''}`,
  parse: (t) => {
    const j = jsonOf(t) as Record<string, unknown>;
    const definition = cut(j.definition, 280).trim();
    if (!definition) throw new Fail('upstream_error', 502);
    return { definition, partOfSpeech: cut(j.partOfSpeech, 30) || undefined, example: cut(j.example, 200) || undefined };
  },
};
