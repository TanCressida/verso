# Verso : synthèse du focus group (13 déc. 2026)

Méthode : 9 personas fictifs joués par 3 agents indépendants, chacun appuyé sur une recherche web. Les personas sont des hypothèses structurées, pas des entretiens réels. Les sources citées sont cliquables, et ce qui n'a pas pu être lu est signalé comme tel.

## Les 9 profils

| Groupe | Persona | Ce qui compte pour lui |
|---|---|---|
| Pressés | Marc, 32 ans, manager conseil (profil du propriétaire) | Saisie en 5 secondes, pas de minuteur, rattraper un jour oublié |
| Pressés | Inès, 33 ans, manager banque, enfant de 2 ans | Aucune remise à zéro, semaine allégée, rappel jamais accusateur |
| Pressés | Yanis, 29 ans, créatif | Friction minimale, beauté, un signal visuel de présence |
| Invétérés | Hélène, 58 ans, ancienne libraire | Export sans plafond, relectures, édition exacte, page obligatoire |
| Invétérés | Karim, 41 ans, entrepreneur | Capture vocale, une idée relue par jour, Markdown propre |
| Invétérés | Paul, 35 ans, collectionneur | Pile possédée, alerte doublon, choisir son prochain livre |
| Angles morts | Camille, 24 ans, lettres | Citation en moins de 10 s avec page, format académique, BibTeX |
| Angles morts | Jacqueline, 68 ans, retraitée | Texte à 200%, un gros bouton, annuler toute suppression |
| Angles morts | Tomás, 38 ans, trilingue | Hors ligne, langue par mot, export ouvert, journal des envois à l'IA |

## Consensus (9 sur 9 ou presque)

1. Aucune série (streak) stricte, aucun badge, classement, XP ni mascotte.
2. Objectif en cumul hebdomadaire, réglable, avec semaine allégée sans pénalité.
3. Saisie en moins de 10 secondes depuis l'accueil, sans minuteur obligatoire.
4. Rien d'accusateur après un trou : le message de reprise valorise le retour.
5. Un seul rappel, à heure choisie, décalable. Jamais de rappel multiple.
6. Export complet, ouvert, sans plafond, ré-importable, dès la 1ère version.
7. Rien ne part vers une IA sans geste explicite, message clair et journal des envois.
8. Toute IA est étiquetée « Rédigé par IA » et séparée du texte de l'utilisateur.
9. La recommandation de lecture explique pourquoi, exclut lus, possédés et abandonnés, et ne passe pas par un lien d'achat imposé.
10. L'accessibilité sert tout le monde : texte agrandissable, cibles de 44 pt, Réduire les animations, VoiceOver.

## Désaccords tranchés

| Sujet | Positions | Décision |
|---|---|---|
| Unité de l'objectif | Marc : minutes. Maquettes : pages. | Les deux. Une séance = minutes lues (obligatoire) + page atteinte (facultative). |
| Série vs cumul | Marc cumul, Inès refuse toute série, Yanis veut un signal de présence | Cumul hebdomadaire + fenêtre glissante « X jours sur 14 ». Jamais de remise à zéro. |
| Récompenses | Yanis oui (doux), les autres non | Pas de points ni de badges. Retours sobres : animations de complétion, mur de couvertures, clôture de semaine. |
| Rappel | Marc au départ, Inès décalable, Yanis via une citation | Un seul rappel, décalable en un geste, texte = la citation du jour ou une phrase neutre. |
| Reco IA | Hélène et Tomás méfiants, Karim, Paul intéressés | Opt-in, seuil réglable (80 à 90%), explication obligatoire, filtre lus, possédés, abandonnés. |
| Affiche, humeurs, collections | Camille pour, Jacqueline contre | Gardées derrière un réglage « Mode simple ». |
| Dictionnaire, test d'acquisition | Camille, Tomás pour, Yanis contre | Gardé, test facultatif, jamais bloquant. |

## Besoins non comblés par les applications existantes (priorisés)

1. Export total et ré-importable (JSON, CSV, Markdown). Sources : fermeture de l'API Goodreads (déc. 2020), export StoryGraph incomplet, surlignages Kindle plafonnés.
2. Régularité sans culpabilité : cumul, fenêtre glissante, rattrapage d'un jour oublié, semaine allégée, seuil minimal (« 5 min comptent »).
3. Lectures multiples d'un même livre (relectures), chacune avec dates et avis.
4. Abandon assumé (DNF) avec page d'arrêt, hors objectifs.
5. Édition exacte (ISBN, éditeur, couverture photo propre).
6. Citation avec page, correction du texte reconnu par OCR, saisie manuelle de secours.
7. Pile possédée, alerte doublon au scan, « choisis-moi un livre » selon humeur et durée.
8. Support par séance (papier, audio, liseuse), cumulé dans l'objectif.
9. Recherche plein texte dans les citations et liens entre livres.
10. Recommandation explicable.

## À ne surtout pas faire

- Minuteur obligatoire, prédiction de date de fin, vitesse de lecture (cas Bookly).
- Série stricte, remise à zéro, notification de rupture (Silverman et Barasch 2023 ; INSEAD).
- XP, badges, mascotte, trophées factices.
- Rappels multiples ou moralisateurs.
- Notes envoyées à une IA par défaut.
- Lien d'achat par défaut dans la recommandation.
- Empiler les fonctions au détriment de la saisie du jour : la régularité se joue sur 10 secondes.

## Sources principales

- Lally et al. 2010, UCL : 66 jours en moyenne pour l'automaticité, un oubli isolé sans effet significatif. https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit
- Silverman et Barasch 2023, série brisée et reprise : https://www.psychologytoday.com/us/blog/ulterior-motives/202306/how-broken-streaks-sap-motivation ; INSEAD : https://knowledge.insead.edu/marketing/consumer-streaks-are-motivating-the-key-is-keeping-them-alive-19011
- Mind the Product, concevoir des séries : https://www.mindtheproduct.com/designing-streaks-for-long-term-user-growth/
- Reddit r/books, le tracker qui crée un trou de lecture : https://lr.ggtyler.dev/r/books/comments/1fhkuem/reading_tracker_caused_my_reading_slump
- Gollwitzer et Sheeran 2006, intentions d'implémentation (d = 0,65) : https://pmc.ncbi.nlm.nih.gov/articles/PMC8149892
- Wendy Wood, APA 2026 : https://www.apa.org/monitor/2026/01-02/wendy-wood-habits-behavior-change
- Apple HIG, Accessibility : https://developer.apple.com/design/human-interface-guidelines/accessibility ; Typography : https://developer.apple.com/design/human-interface-guidelines/typography
- WCAG 2.2, taille des cibles : https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum
- Goodreads et son API : https://developers.slashdot.org/story/20/12/17/1522242/goodreads-is-retiring-its-current-api-and-book-loving-developers-arent-happy
- StoryGraph, export CSV : https://roadmap.thestorygraph.com/requests-ideas/posts/export-csv
- Recommandations IA et livres déjà lus : https://www.tomsguide.com/ai/i-read-100-books-a-year-and-meta-ai-struggles-to-come-up-with-new-recommendations
- Fable et ses résumés IA : https://bookriot.com/?p=587537
- Gamification et lecture : https://lithub.com/what-we-lose-when-we-gamify-reading/

## Réserves

- Aucune étude solide sur l'efficacité des rappels quotidiens pour la lecture n'a été trouvée.
- Le comportement du stockage des web apps iOS (purge, expiration) n'a pas pu être vérifié depuis la source WebKit : à tester sur l'iPhone, et ne jamais faire du navigateur l'unique exemplaire des données.
- Les effets sur les séries viennent d'expériences courtes en laboratoire : à prendre comme indices.
