# Verso

Carnet de lecture personnel pour iPhone : rythme de lecture, citations, mots, bilan. Installable sur l'écran d'accueil (PWA), sans compte, données stockées sur l'appareil, export complet à tout moment.

## Utiliser l'app
1. Ouvrir l'adresse du site dans Safari sur iPhone.
2. Partager, puis « Sur l'écran d'accueil ».
3. Lancer Verso depuis l'icône (sinon iOS peut effacer les données de Safari).

## Développer
```
npm ci
npm test            # tests unitaires
npm run build       # produit dist/
python3 -m http.server 8765 -d dist
npm run test:e2e    # parcours + accessibilité (Playwright, Chromium)
```

## Fonctions IA (facultatives)
Quatre Edge Functions Supabase (`supabase/functions/`) : définition d'un mot, test d'une phrase, reprise sans spoiler, recommandation. Secrets du projet : `ANTHROPIC_API_KEY`, `VERSO_TOKEN`, `VERSO_ALLOWED_ORIGINS`. La migration `supabase/migrations/` crée le compteur de plafond journalier. Aucune clé n'est jamais stockée dans l'app ni dans ce dépôt.

## Documentation
`docs/` : focus groups, direction artistique, système de régularité, architecture et accessibilité.
