# Verso : architecture, réglages, export, IA, accessibilité (13 déc. 2026)

Périmètre : PWA iPhone, 1 utilisateur, local first. Les points non vérifiables sans appareil sont marqués « à valider sur iPhone » et ont un repli.

Écarts des maquettes v3 à corriger : libellés d'onglets inactifs masqués (à afficher) ; saisie centrée sur la page (minutes obligatoires, page facultative) ; Bilan « Encore 176 pages pour un 10ème » (retiré, pression contraire au focus group) ; rappel « par raccourci iPhone » (remplacé par un fichier calendrier) ; avatar de l'Accueil (devient le bouton « Réglages »).

## 1. Architecture d'information

**Onglets (5, identiques en Mode simple) :** Accueil, Livres, Citations, Mots, Bilan, libellés toujours visibles. Au-delà de 150% de texte système, la barre devient « Menu » (section courante) + bouton « Noter » ; Menu ouvre une feuille de 5 grandes lignes.

**Niveau 1 :** Noter ma lecture (bouton principal de l'Accueil, ≤ 10 s), livre en cours, « X jours sur 14 », ajout de citation (+), recherche de mots, Bilan.

**Réglages :** engrenage en haut à droite de l'Accueil et ligne en bas de Bilan.

**Mode simple (off par défaut) masque :** Collections, Affiche, humeur et lieu de séance, pile possédée et emplacement, intérêts et recommandations, test d'acquisition, journal des envois. Les données masquées restent stockées et exportées.

**Navigation :** une pile par onglet, état conservé. Routage par hash (`#/livres/<id>`), 1 `pushState` par écran et par feuille : le balayage depuis le bord ferme la feuille ou remonte d'un écran. Tout écran hors onglet a un « Retour » à gauche (pas de barre d'adresse). Brouillons de formulaire dans le store `drafts`.

**Cartographie (états décrits au tableau suivant) :**

| Onglet | Écrans |
|---|---|
| Accueil | Accueil, Noter ma lecture (feuille), Reprise sans spoiler, Proposition de suite |
| Livres | Les miens (en cours, à lire, pile, terminés, abandonnés), Collections, Fiche livre, Ajout (scan, recherche, saisie), Choix de couverture, Édition, Fin de lecture, Abandon, Affiche |
| Citations | Liste et recherche plein texte, Capture (texte, photo), Détail et copie APA, Chicago, BibTeX |
| Mots | Liste et recherche, Fiche mot, Test d'acquisition |
| Bilan | Année, Clôture de semaine |
| Réglages | Rythme, Apparence, Livres, IA, Journal des envois, Données (sauvegarde, import, corbeille, effacement), À propos, Diagnostic |
| Hors onglet | 1re ouverture (installer, réglages minimaux, importer ou commencer), Installation sur l'écran d'accueil |

**États, règle commune :**

| État | Règle |
|---|---|
| Vide | Une phrase + 1 bouton d'action (« Aucune citation. Ajouter la première. »). |
| Chargement | Données locales : aucun écran de chargement (< 100 ms). Réseau (IA, couvertures) : indicateur dans le bouton, annonce « Recherche en cours », annulable, délai 20 s. |
| Erreur | Cause en 1 ligne, action (Réessayer, Saisir à la main), jamais de code brut. Erreur d'écriture : bandeau « Exporter maintenant ». |
| Hors ligne | Bandeau « Hors ligne » sur les seuls écrans réseau ; boutons IA et couverture désactivés avec la raison écrite. |
| 1re ouverture | Hors mode installé : instructions d'installation d'abord. Installée : `persist()`, objectif hebdo, import facultatif. |

Exceptions : Accueil sans livre en cours propose « Ajouter un livre » ; Choix de couverture hors ligne propose photo ou couverture typographique.

## 2. Modèle de données (schemaVersion 1)

**Base IndexedDB `verso`, version = schemaVersion.** Champs communs à tout enregistrement : `id` (UUID v4, `crypto.randomUUID`), `createdAt`, `updatedAt` (ISO 8601 UTC avec ms, « 2026-12-13T21:30:12.345Z »), `deletedAt` (null ou ISO), `rev` (entier, +1 à chaque écriture). Les jours calendaires sont des chaînes `AAAA-MM-JJ` en heure locale, figées à l'écriture (pas de dérive de fuseau). IndexedDB n'indexe ni les booléens ni `null` : `owned` et `favorite` valent 0 ou 1, et la suppression douce se filtre en mémoire (< 20 000 lignes).

| Store | Champs | Index |
|---|---|---|
| `books` | `title`, `subtitle?`, `authors[]`, `isbn13?`, `isbn10?`, `publisher?`, `editionLabel?` (ex. « Folio, 2021 »), `publishedYear?`, `lang` (BCP 47), `pageCount?`, `format` (paper, ebook, audio), `status` (toread, reading, finished, abandoned), `owned` (0/1), `location?` (≤ 60), `pileRank?`, `coverMediaId?`, `coverSource` (openlibrary, google, photo, typo), `coverColor?` (#RRGGBB), `coverStatus` (ok, pending, none), `notes?` (≤ 2000), `titleKey`, `source` (scan, search, manual, import) | `status`, `isbn13` (alerte doublon), `titleKey`, `updatedAt` |
| `readings` | `bookId`, `ordinal` (1, 2, 3 pour les relectures), `state` (reading, paused, finished, abandoned), `startedOn?`, `endedOn?`, `format`, `stoppedAtPage?`, `abandonReason?` (not_for_me, bad_time, too_hard, boring, other), `abandonNote?` (≤ 300), `rating?` (entier 1 à 5), `review?` (≤ 4000) | `bookId`, `state` |
| `sessions` | `readingId`, `bookId`, `at` (ISO), `day`, `minutes` (entier 1 à 600, obligatoire), `pageTo?`, `format?`, `mood?` (calm, focused, tired, distracted, joy), `place?` (≤ 30), `backfilled` (si saisie d'un jour passé) | `day`, `readingId`, `[bookId, day]` |
| `quotes` | `bookId`, `readingId?`, `text` (≤ 2000), `page?` (chaîne, « 142 » ou « xii »), `pageNum?`, `comment?` (≤ 1000), `lang`, `sourceKind` (typed, photo, imported), `photoMediaId?`, `favorite` (0/1), `searchKey` (texte normalisé sans accents) | `bookId`, `lang`, `createdAt`, `favorite` |
| `words` | `term`, `termKey`, `lang`, `definition?` (≤ 600), `definitionOrigin` (ai, user), `definitionModel?`, `example?`, `bookId?`, `quoteId?`, `box` (0 à 4), `nextReviewDay?`, `acquiredAt?` | `[lang, termKey]` unique, `box`, `nextReviewDay` |
| `wordTests` | `wordId`, `at`, `sentences[3]` (≤ 200 chacune), `verdict?` (ok, to_fix), `feedback?` (≤ 300), `feedbackOrigin` (ai, user), `model?` | `wordId` |
| `collections` | `name` (≤ 60), `icon?`, `bookIds[]` (ordonné) | `name` |
| `interests` | `label` (≤ 40, 15 maximum) | `label` |
| `recommendations` | `triggerBookId`, `title`, `authors[]`, `isbn13?`, `why` (≤ 300, origine IA), `basedOn` ({interestIds, bookIds}), `status` (proposed, accepted, dismissed, added), `addedBookId?`, `model`, `linkUrl?` | `status`, `createdAt` |
| `aiLog` | `fn`, `at`, `payloadSent` (texte exact, ≤ 4000), `bytes`, `consent` (standing, per_call), `status` (pending, ok, error), `errorCode?`, `durationMs?`, `model?` | `at`, `fn` |
| `media` | `kind` (cover, quote_photo), `ownerKind`, `ownerId`, `mime`, `w`, `h`, `bytes`, `sha256`, `blob` | `[ownerKind, ownerId]`, `sha256` |
| `events` | `at`, `type` (« book.created », « session.added », « export.done », etc.), `entityType`, `entityId`, `summary?` (≤ 120), `before?` (copie avant suppression, pour annuler) | `at`, `[entityType, entityId]` |
| `settings` | un enregistrement `main` (section 3) | clé |
| `meta` | `schemaVersion`, `deviceId`, `installedAt`, `lastBackupAt`, `changesSinceBackup`, `storagePersisted` | clé |
| `diag`, `drafts`, `snapshots` | journal de diagnostic (200 lignes), brouillons, 2 sauvegardes internes avant migration ou import | `at` |

**Règles :**
- Une séance appartient à une lecture ; le statut du livre suit sa lecture la plus récente. Une relecture crée une nouvelle lecture sans toucher aux anciennes.
- Abandon : lecture `abandoned` + `stoppedAtPage` + `abandonReason`. Les minutes lues restent dans le cumul ; le livre n'entre pas dans « terminés ».
- Suppression douce en cascade (livre, lectures, séances, citations, `deletedWith: bookId`), corbeille 30 jours puis purge physique au démarrage, médias orphelins compris. « Annuler » pendant 10 s.
- Un `isbn13` en double déclenche une alerte, pas un blocage.
- Événements : 24 mois, 20 000 lignes maximum ; servent à l'annulation, au compteur de modifications, à l'audit d'import.
- Migrations : tableau `migrations[n]`, idempotentes, additives, exécutées dans la transaction `versionchange` après un `snapshot`. Refus d'ouvrir si la base est plus récente que le code. Les mêmes fonctions pures migrent un JSON importé.
- Photos réduites à l'enregistrement (couverture 480×720 ≈ 40 ko ; photo de citation 1600 px ≈ 250 ko), original non gardé.

## 3. Réglages

Enregistrés dans `settings.main`, exportés sauf `apiToken`.

| Réglage | Défaut | Plage | Pourquoi |
|---|---|---|---|
| **Rythme** | | | |
| Objectif hebdomadaire (minutes) | 150 (210 pour Leroy : 30 min par jour) | 10 à 1680, pas de 10 | Cumul, pas de série. |
| Objectif en pages | off | 10 à 3000 | Pour qui lit en pages. |
| Début de semaine | lundi | lundi, samedi, dimanche | Bilan hebdomadaire. |
| Semaine allégée | 50% | 20% à 100% | Réduit l'objectif d'une semaine en 1 geste. |
| Seuil d'une journée « présente » | 5 min | 1 à 30 | Alimente « X jours sur 14 ». |
| Rappel (heure, jours, phrase) | off, 21:30, tous, 1 phrase neutre sur 3 | HH:MM, jours, ≤ 60 car. | Un seul rappel, par fichier calendrier décalable dans iOS (risque 3). |
| Affichage de l'avancement | pages | pages, pourcentage | Lisibilité selon le support. |
| **Apparence** | | | |
| Thème | auto | auto, clair, sombre | Suit iOS, sinon choix. |
| Teinte du livre | on | on, off (cobalt fixe) | Interface teintée par la couverture, contraste forcé à 4,5:1. |
| Taille du texte | 100% du système | 85% à 200%, pas de 5 | Se cumule à Dynamic Type ; repli si iOS ne le propage pas. |
| Réduire les animations | auto | auto, forcé, jamais | Suit `prefers-reduced-motion`. |
| Texte plus épais | auto | auto, on | Repli de « Texte en gras » (à valider sur iPhone). |
| **Livres** | | | |
| Support par défaut | papier | papier, liseuse, audio | Préremplit la séance. |
| Style de citation | APA | APA, Chicago, BibTeX | Copie en 1 geste. |
| Langues de lecture | fr, en | 1 à 6 | Étiquette de langue des citations et mots. |
| Mode simple | off | on, off | Voir section 1. |
| Centres d'intérêt | vide | 15 libellés | Entrée des recommandations. |
| **IA** | | | |
| Définition, test, reprise, recommandation | off, 4 interrupteurs | on, off | Consentement par fonction. |
| Confirmer avant envoi | sensibles | toujours, sensibles, jamais | Aperçu pour reprise et recommandation par défaut. |
| Seuil de recommandation | 85% du livre | 70% à 95% | Moment où « Proposer une suite ? » apparaît. |
| Plafond quotidien d'appels | 50 | 0 à 100 | Coût ; le serveur plafonne aussi. |
| Conservation du journal | 180 jours | 30 à 365 | Taille. |
| Jeton Verso | vide | texte | Ouvre les Edge Functions. Jamais exporté. |
| **Données** | | | |
| Rappel de sauvegarde mensuel | on, le 1er | 1 à 28 | Bandeau à l'ouverture si échéance dépassée. |
| Suggérer une sauvegarde après N modifications | 30 | 10 à 200, 0 = off | Défense contre la purge. |
| Stockage persistant | statut | lecture seule + bouton « Demander » | Visibilité du risque. |
| Copie chiffrée serveur (lot 2) | off | passphrase + jeton | Section 4. |
| Corbeille, Effacer le journal IA, Tout effacer | actions | confirmation « EFFACER » | Export proposé avant. |
| **À propos** | | | |
| Version, build, diagnostic, attributions (Open Library, Google Books) | lecture | | Support, licences. |

**Exclus :** sons, haptique (absent du web iOS), push, comptes, langue d'interface (français seul), objectif annuel de livres, thèmes de couleur, widgets, vitesse de lecture.

## 4. Export, import et défense contre la perte

**Principe :** le JSON est la source de vérité ; Markdown, CSV et citations sont dérivés et non ré-importables.

**JSON `verso-AAAA-MM-JJ-HHMM.json` :** `{format:"verso-backup", schemaVersion:1, appVersion, exportedAt, deviceId, counts, checksum:"sha256:…", data:{books, readings, sessions, quotes, words, wordTests, collections, interests, recommendations, aiLog, events, settings, media:[{id, ownerKind, ownerId, mime, w, h, bytes, sha256, path}]}}`. Les supprimés sont inclus avec `deletedAt` (la fusion propage les suppressions). Images hors JSON : `path` pointe vers `media/` du ZIP. `checksum` porte sur `data` en JSON canonique (clés triées). `verso-v1.schema.json` (Draft 2020-12) est généré depuis la section 2 et versionné.

**Markdown :** `markdown/Livres/<slug-titre>-<4 car. id>.md` par livre. Entête YAML : `verso_id`, `verso_schema`, `title`, `authors` (liste), `isbn13`, `publisher`, `edition`, `lang`, `pages`, `status`, `owned`, `location`, `cover` (chemin relatif), `minutes_total`, `readings` (liste : `n`, `started`, `ended`, `state`, `rating`, `stopped_at_page`, `abandon_reason`), `collections`, `aliases`, `created`, `modified` (`AAAA-MM-JJ`). Corps : `# Titre`, `## Avis`, `## Citations` (bloc `>` puis `p. 142 · fr`, commentaire dessous), `## Mots`. Tout texte IA est précédé d'une ligne en gras « Rédigé par IA ». Mots sans livre : `Mots.md`.

**CSV :** UTF-8 avec BOM, virgule (RFC 4180), dates ISO, décimaux à point. `books.csv`, `readings.csv`, `sessions.csv`, `quotes.csv`, `words.csv`, colonnes = champs du modèle à plat (`authors` joints par « ; »). Cellule commençant par `=`, `+`, `-` ou `@` : apostrophe en tête.

**ZIP `verso-AAAA-MM-JJ-HHMM.zip` :** `verso.json`, `markdown/`, `csv/`, `media/covers/<id>.jpg`, `media/quotes/<id>.jpg`, `citations/references.bib`, `LISEZMOI.txt`. Écrit sans compression (méthode 0, CRC32, noms UTF-8, ≈ 100 lignes). Import : méthode 0, et méthode 8 via `DecompressionStream('deflate-raw')` si disponible.

**Citations :**
- APA 7 : `Nom, P. (Année). *Titre*. Éditeur.` ; en texte `(Nom, Année, p. 142)` ; sans année `(s. d.)`.
- Chicago (notes) : `Prénom Nom, *Titre* (Éditeur, Année), 142.` ; bibliographie `Nom, Prénom. *Titre*. Éditeur, Année.` Le lieu n'est pas stocké : simplification assumée.
- BibTeX : `@book{nom2021mot, author = {Nom, Prénom and …}, title, publisher, year, isbn, language = {french}, note = {p. 142}}`. Clé = nom ASCII minuscule + année + 1er mot du titre, suffixe a, b si collision ; échappement de `& % $ # _ { } ~ ^ \`.

**Partage iOS :** « Préparer la sauvegarde » construit le `File` et affiche sa taille ; « Enregistrer dans Fichiers » appelle aussitôt `navigator.share({files:[file]})` (après `canShare`), car l'activation utilisateur expire pendant un calcul long. `AbortError` = annulation silencieuse. Repli 1 : lien `download` (peut quitter l'app, à valider sur iPhone). Repli 2 : « Copier le JSON ». `lastBackupAt` est posé quand le partage se résout ; l'arrivée du fichier n'est pas vérifiable, d'où « Vérifier une sauvegarde » (import à blanc).

**Import :** lecture, `format` et `schemaVersion` (plus récent = refus, plus ancien = migration), validation de chaque enregistrement (UUID, ISO, bornes, enums), unicité des `id`, `checksum`, intégrité référentielle (orphelins mis en quarantaine et listés). Rapport à blanc : nouveaux, modifiés, identiques, conflits, doublons ISBN. Puis :
- Fusion (défaut) : même `id`, `updatedAt` le plus récent gagne ; une suppression gagne si son `deletedAt` dépasse l'`updatedAt` adverse ; égalité = local ; réglages inchangés ; événements dédupliqués par `id`.
- Remplacement : `snapshot` automatique, confirmation en toutes lettres, transaction unique (erreur = rien d'écrit).

**Tests aller-retour :** export, effacement, import en remplacement, nouvel export : `checksum` identique. Fusion du même fichier 2 fois : 0 modification. Fixtures de chaque version dans la chaîne de migration. Jeu de 2 000 livres, 50 000 séances, 5 000 citations : export < 5 s, import < 10 s. Markdown et CSV comparés à des fichiers de référence.

**Purge du stockage : état des lieux.** Vérifié (WebKit, « Updates to Storage Policy ») : `navigator.storage.persist()` est pris en charge depuis Safari 17 et accordé selon des heuristiques, dont l'ouverture en web app installée ; hors mode persistant, l'éviction est possible sous pression disque ou après inactivité. Non vérifié, à tester sur l'iPhone : l'exemption des web apps installées du plafond de 7 jours, le stockage séparé entre Safari et l'app installée, la suppression des données avec l'icône, la stabilité de la plateforme (l'UE a connu une annonce puis un retrait avec iOS 17.4). Le navigateur ne doit donc jamais être l'unique exemplaire.

**Défense :**
1. Lot 1 : `persist()` à chaque lancement installé (bandeau si refusé), saisie bloquée hors mode installé avec avertissement, suggestion d'export après 30 modifications, rappel mensuel, import à blanc.
2. Lot 2 : copie chiffrée serveur. **Verdict : pertinente**, car l'export manuel est justement l'habitude que le produit refuse d'imposer ; elle complète l'export sans le remplacer. AES-GCM 256 dans l'app (clé PBKDF2-SHA256, 600 000 itérations), JSON sans images ni `apiToken` (< 2 Mo), 1 table `verso_backup(id, created_at, schema_version, bytes, sha256, salt, iv, ciphertext)`, RLS active sans policy (seule l'Edge Function `backup` y accède), jeton `X-Verso-Token`, 5 versions, envoi 1 fois par jour au plus. La passphrase s'affiche une fois ; perdue, la copie est irrécupérable.

## 5. Intelligence artificielle

**Contrat commun.** `POST https://<projet>.supabase.co/functions/v1/<fn>`, `Content-Type: application/json`, en-tête `X-Verso-Token`. Succès : `{ok:true, data, meta:{model, requestId, usage:{in,out}, remainingToday}}`. Échec : `{ok:false, error:{code, message, retryAfterS?}}`.

| HTTP | `code` | Sens |
|---|---|---|
| 400 | `invalid_input` | Champ absent, trop long, enum inconnue |
| 401 | `bad_token` | Jeton absent ou faux |
| 403 | `origin_not_allowed` | Origine CORS hors liste (seul `https://<compte>.github.io`) |
| 413 | `too_large` | Corps > 8 ko |
| 429 | `daily_cap`, `rate_limited` | Plafond du jour, ou plus de 10 appels par minute (`Retry-After`) |
| 502, 504 | `upstream_error`, `timeout` | Modèle ou fournisseur en échec ; 1 réessai client avec délai aléatoire |
| 503 | `ai_disabled` | Interrupteur serveur `AI_ENABLED=false` |
| 500 | `internal` | Aucune donnée dans le message |

**Fonctions :**

| Fonction | Envoyé (et rien d'autre) | Réponse `data` | Plafond/jour, `max_tokens` | Mode dégradé |
|---|---|---|---|---|
| `define-word` | `term` (≤ 60), `lang`, `context?` (phrase ≤ 300, case à cocher, décochée) | `definition` (≤ 280), `partOfSpeech?`, `example?` | 40, 200 | Saisie libre de la définition, lien Wiktionnaire du terme ; origine « utilisateur ». |
| `test-word` | `term`, `lang`, `definition` stockée, 3 phrases (≤ 200) | `verdicts[3]:{ok, comment ≤ 160}`, `overall` | 30, 300 | Définition affichée, auto-évaluation « Je l'ai bien employé » ; origine « utilisateur ». |
| `resume-reading` | titre, auteur, page actuelle, ≤ 10 notes ou citations de l'utilisateur dont la page ≤ page actuelle (filtre côté client) | `summary` (≤ 600) | 15, 350 | Affiche directement les dernières notes de l'utilisateur. Sans aucune note : pas d'appel. |
| `recommend` | centres d'intérêt, titres et auteurs des livres terminés notés ≥ 4 (≤ 30), liste d'exclusion « titre, auteur » (lus, possédés, abandonnés, à lire ; ≤ 200) | ≤ 3 `{title, authors, why ≤ 240, isbn13?}` | 5, 600 | « Choisis-moi un livre » : tirage local dans la pile, filtré par durée. |

Décisions :
- **Reprise sans spoiler :** le résumé se fonde seulement sur les notes fournies, jamais sur la mémoire du modèle, donc il ne peut pas révéler la suite. Le prompt serveur l'impose et la réponse est refusée si elle dépasse 600 caractères.
- **Recommandation :** le serveur vérifie chaque titre auprès d'Open Library et écarte les inconnus (hallucinations). Le client retire tout ce qui figure déjà dans la bibliothèque (ISBN ou titre normalisé). Aucun lien d'achat : fiche Open Library ou Google Books. Ni citations ni avis ne sont envoyés.
- **Dictée :** pas de fonction serveur. Le micro du clavier iOS suffit, gratuit et local. **Photo de citation :** pas d'OCR maison ; la photo est conservée comme source, le texte se saisit avec « Scanner du texte » du clavier iOS (Texte en direct), puis correction à la main.
- **Consentement :** à la 1ère activation d'une fonction, une feuille liste mot pour mot ce qui est envoyé et à qui (prestataire du modèle, via ton Edge Function). Le geste d'envoi est toujours un bouton ; la recommandation ne s'envoie jamais seule au seuil, elle affiche « Proposer une suite ? ».
- **Journal :** la ligne `aiLog` (texte exact) est écrite avant l'appel avec `status: pending`, puis mise à jour. Aucun envoi sans trace.
- **Étiquetage :** tout texte IA est dans un bloc distinct, badge texte « Rédigé par IA » (pas seulement une icône), `origin: "ai"`. Modifié par l'utilisateur, il passe à `user`.
- **Protection serveur :** comparaison du jeton en temps constant, liste d'origines CORS, validation stricte des entrées, prompts système fixes, texte utilisateur cité comme donnée (anti-injection), sortie validée contre un schéma et rendue en texte (jamais en HTML), aucun contenu journalisé côté serveur. Plafond par fonction : table `ai_usage(day, fn, n)` incrémentée atomiquement (`insert … on conflict do update … returning n`). Le jeton est extractible d'un appareil : le vrai garde-fou est le plafond, la rotation du jeton et l'interrupteur.
- **Coût :** petit modèle rapide, `max_tokens` bornés ci-dessus, définition mise en cache dans `words` (jamais redemandée), 100 appels par jour au maximum. Ordre de grandeur : quelques centimes par mois ; à mesurer sur 30 jours avant d'élargir.

## 6. Couvertures

Toutes les recherches passent par 2 Edge Functions sans IA : `cover-search` (`{isbn13?, title?, authors?}` vers `{candidates:[{source, id, thumbUrl, w, h}]}`) et `cover-image` (`GET ?src=ol|gb&id=…`, liste blanche d'hôtes, ≤ 2 Mo, `image/*`, CORS ouvert pour le canvas). La clé Google Books reste côté serveur. Ordre :
1. Cache `media` (clé livre).
2. Open Library par ISBN.
3. Google Books par ISBN.
4. Recherche titre et auteur, présentée en choix (écran Choix de couverture).
5. Photo de la couverture (`<input type="file" accept="image/*" capture>`, sans permission caméra).
6. Couverture typographique SVG (titre, auteur, couleur déterministe tirée du titre, contraste ≥ 4,5:1).

Rejet d'un candidat : < 120×180 px, ratio hors 0,5 à 0,8, ou empreinte d'image « non disponible » connue. Couleur dominante : réduction à 32×48 sur canvas, seaux de teinte en ignorant blancs, noirs et gris, teinte la plus peuplée, luminosité (OKLCH) ajustée pour tenir le contraste ; résultat dans `coverColor`. Hors ligne ou échec : couverture typographique, `coverStatus: pending`, 3 relances espacées d'un jour, bouton « Réessayer ». Les couvertures déjà enregistrées s'affichent sans réseau (images décodées, 60 en cache mémoire).

## 7. Accessibilité

**Critères transversaux (chaque écran les satisfait) :**

| # | Critère | Test |
|---|---|---|
| A1 | Nom accessible contenant le libellé visible (Contrôle vocal) | axe `label-content-name-mismatch` |
| A2 | 1 `h1` par écran, focus placé dessus à chaque changement d'écran, `title` mis à jour | Playwright |
| A3 | Ordre de lecture = ordre visuel ; rotor Titres, Liens, Boutons, Champs cohérent | VoiceOver |
| A4 | Confirmations en `role="status"` (« Séance enregistrée : 20 minutes »), erreurs en `role="alert"`, rien ne disparaît avant 6 s | Playwright, VoiceOver |
| A5 | Feuilles : `role="dialog"`, `aria-modal`, fond `inert`, focus piégé puis rendu, « Fermer » visible | Playwright |
| A6 | Cibles ≥ 44×44 pt hors liens en ligne, écart ≥ 8 pt | mesure des rectangles |
| A7 | Contraste ≥ 4,5:1 (3:1 texte large, composants) en clair, sombre, teinte du livre (360 teintes) | calcul sur les jetons, axe |
| A8 | Aucune information par la couleur seule : statuts en texte, barres du Bilan avec lettre | revue, « Différencier sans la couleur » |
| A9 | Tailles de texte ×1, ×1,5, ×2, ×3,1 (accessibilité iOS) sans perte ni chevauchement ; aucun défilement horizontal à 320 px | captures |
| A10 | Mouvement réduit : fondu < 150 ms, ni ressort ni parallaxe | Playwright `reducedMotion` |
| A11 | Contraste augmenté et Réduire la transparence : fonds opaques, bordures 2 px | iPhone |
| A12 | Inversion intelligente : `@media (inverted-colors: inverse)` ré-inverse couvertures et photos | iPhone |
| A13 | Clavier externe : Tab, Entrée, Espace, Échap ; focus visible ≥ 3:1 | Playwright |
| A14 | Couverture `alt="Couverture de {titre}"` (ou `alt=""` si titre adjacent) ; graphique = `role="img"` + tableau texte | axe |
| A15 | Anneau = `role="progressbar"` + texte ; note = `role="slider"` réglable par balayage | VoiceOver |
| A16 | Tout glisser a un équivalent bouton | revue |

Points propres : Accueil, la fenêtre 14 jours se lit « lu 9 jours sur 14 » ; Noter ma lecture, minutes en `inputmode="numeric"` avec boutons ±5 ; Mots, « Rédigé par IA » lu avant la définition ; Réglages, `role="switch"`.

**Critères PWA iOS :**
- Viewport `width=device-width, initial-scale=1, viewport-fit=cover`, sans `maximum-scale` ni `user-scalable=no`.
- Champs à 16 px minimum (`max(16px, 1rem)`), sinon zoom automatique.
- `env(safe-area-inset-*)` sur en-tête, barre d'onglets (bas ≥ 8 pt + inset) et paysage.
- Clavier : `visualViewport`, barre d'onglets masquée au focus d'un champ, champ remis en vue à 16 pt du clavier, « Enregistrer » jamais masqué.
- Retour par balayage : 1 `pushState` par écran et feuille, aucun écran sans retour, état conservé après un lien externe (`target="_blank"`).
- Mode autonome : `display: standalone`, `apple-mobile-web-app-capable`, 2 `theme-color` (clair, sombre), `apple-touch-icon` 180 px, icônes 192 et 512 px dont une masquable.
- Installation : écran « Partager, puis Sur l'écran d'accueil, puis Ajouter » tant que `navigator.standalone` est faux.

**Procédure automatisée (CI, chaque commit) :** Playwright WebKit, profil iPhone 14, 4 variantes (clair, sombre, texte ×2, mouvement réduit) × tous les écrans × états vide, rempli, erreur. Par combinaison : `@axe-core/playwright` (`wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`), mesure des cibles, contrastes calculés depuis le fichier de jetons, défilement horizontal à 320 px, captures. Seuil : 0 violation, 0 erreur console. Limite : Playwright n'émule pas Dynamic Type, d'où la simulation par taille de racine puis la procédure manuelle.

**Procédure manuelle (≈ 45 min, iPhone réel, avant chaque livraison) :**
1. Installer sur l'écran d'accueil, relancer.
2. VoiceOver : noter une séance, ajouter une citation, définir un mot, exporter, écran masqué.
3. Rotor : 4 catégories.
4. Contrôle vocal : « Afficher les noms », activer 5 boutons par leur nom, puis « Afficher les numéros ».
5. Texte au maximum d'accessibilité iOS, puis réglage 200%.
6. Texte en gras, Augmenter le contraste, Différencier sans la couleur, Réduire les animations, Réduire la transparence, Inverser les couleurs.
7. Clavier Bluetooth.
8. Clavier virtuel sur chaque formulaire, rotation.
9. Balayage de retour sur 10 écrans.
10. Mode avion sur les fonctions locales.
Chaque échec devient un test automatisé.

## 8. Performance et fiabilité

**Budgets :** JS ≤ 120 ko gzip (sans framework), CSS ≤ 25 ko, icônes ≤ 15 ko, polices système, précache ≤ 300 ko. À la demande : décodeur de code-barres (≤ 300 ko, si `BarcodeDetector` est absent), module ZIP. Lancement à froid < 1,5 s, accueil < 300 ms avec 5 000 séances, enregistrement d'une séance < 50 ms, images < 200 Mo (avertissement au-delà).

**Hors ligne :** service worker, cache `verso-shell-<buildId>`, ressources à noms hachés, cache d'abord pour le shell, `index.html` revalidé, `sw.js` avec `updateViaCache: 'none'`, aucune réponse d'API en cache. Mise à jour : pas de `skipWaiting` automatique ; bandeau « Nouvelle version prête, relancer » à l'inactivité ; vérification au lancement et à chaque `visibilitychange` (iOS garde l'app en mémoire des jours) ; `db.onversionchange` ferme la connexion et propose le rechargement. Une mise à jour ne touche jamais aux données.

**Erreurs :** `error` et `unhandledrejection` écrivent dans `diag` (date, niveau, code, route, version, jamais de contenu). Une écriture n'est confirmée qu'après `tx.oncomplete`. `QuotaExceededError` ou transaction abandonnée : bandeau « Exporter maintenant ». Le diagnostic se consulte et se partage dans À propos.

**Tests unitaires (Vitest) :** semaines et début de semaine, semaine allégée, fenêtre « X sur 14 » (trou, rattrapage, fuseau, heure d'été), cumul avec abandon, statut selon les lectures, relectures, `titleKey` et `termKey`, ISBN-10 et 13, APA, Chicago, BibTeX (accents, `&`, auteurs multiples, année absente), YAML (guillemets, deux-points), CSV et formules, ZIP (CRC32, UTF-8), JSON canonique, migrations par version, fusion (égalité, suppression contre modification), exclusions de recommandation, filtre de page de la reprise, couleur dominante, plafond quotidien.

**Tests de bout en bout (Playwright WebKit) :** 1re ouverture et installation ; séance en 3 taps ; rattrapage d'un jour ; semaine allégée ; ajout par ISBN, par titre, à la main ; doublon ; couverture indisponible puis rattrapée ; relecture ; abandon avec page et raison ; suppression, annulation, corbeille ; citation texte et photo, recherche ; définition IA, puis IA indisponible, puis hors ligne ; test d'acquisition ; recommandation filtrée ; consentement et journal avant envoi ; plafond IA atteint ; exports JSON, ZIP, Markdown, CSV ; import fusion, remplacement, fichier corrompu, schéma trop récent ; mode simple ; mode avion ; mise à jour du service worker avec migration.

**Critères de sortie « zéro bug » :** 0 test en échec, 0 violation axe, 0 erreur console, aller-retour identique, checklist iPhone signée, 14 jours d'usage réel par Leroy sans bug de gravité 1 ou 2 ouvert. Gravité 1 : perte de données, séance impossible à noter, envoi IA non journalisé. Gravité 2 : parcours principal dégradé ou barrière d'accessibilité. Seuls des défauts esthétiques listés dans les notes de version peuvent rester.

## 9. Les 12 plus gros risques sur iPhone

| # | Risque | Parade |
|---|---|---|
| 1 | Purge ou suppression des données (éviction, icône supprimée, changement de plateforme) | `persist()`, export suggéré après 30 modifications, rappel mensuel, copie chiffrée serveur (lot 2) |
| 2 | Stockage de Safari séparé de celui de l'app installée : données saisies avant l'installation perdues | Blocage de la saisie hors mode installé, import de fichier à l'installation |
| 3 | Pas de rappel fiable : le push web iOS exige un serveur, un abonnement et une app installée, et reste incertain | Fichier `.ics` récurrent avec alarme, décalable dans iOS ; pas de push |
| 4 | Ancienne version coincée en cache ou en mémoire | Noms hachés, `updateViaCache: 'none'`, bandeau de mise à jour, vérification à chaque retour au premier plan |
| 5 | Clavier virtuel qui masque champs et boutons, hauteur `100vh` fausse | `visualViewport`, `100dvh`, défilement vers le champ, barre d'onglets masquée |
| 6 | Zoom automatique sous 16 px, zoom interdit par erreur, zones sûres, geste retour mal géré | Règles PWA de la section 7, tests A6 et A13 |
| 7 | Partage de fichier refusé après un calcul long, ou téléchargement qui éjecte de l'app | Fichier préparé avant le tap, 2 replis, test sur appareil |
| 8 | `BarcodeDetector` absent, caméra qui redemande l'autorisation | Décodeur chargé à la demande, saisie ISBN, photo par `input file` |
| 9 | Transactions IndexedDB fermées par un `await` étranger, blobs, arrêt en arrière-plan | Enveloppe de promesses courtes, écritures atomiques, confirmation sur `oncomplete`, relecture après `visibilitychange` |
| 10 | Dynamic Type non propagé en mode autonome, mise en page cassée aux tailles d'accessibilité | Police `-apple-system-body`, réglage de repli jusqu'à 200%, barre « Menu », tests A9 à valider sur iPhone |
| 11 | Edge Functions abusées via le jeton extrait, ou IA qui hallucine ou divulgue la suite d'un livre | Plafonds serveur, interrupteur, rotation du jeton, reprise fondée sur les notes, vérification Open Library |
| 12 | Import ou migration qui corrompt la base | Snapshot avant toute migration ou import, validation complète, transaction unique, aller-retour en CI |

**Premières actions :** (1) tester sur l'iPhone `persist()`, le stockage séparé Safari et app installée, le partage de fichier et `-apple-system-body` avec un prototype de 50 lignes, avant d'écrire le reste ; (2) écrire le schéma `verso-v1.schema.json` et les jeux de fixtures ; (3) corriger les 5 écarts de maquette listés en tête.
