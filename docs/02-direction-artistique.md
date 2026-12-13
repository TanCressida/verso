# Verso : direction artistique (13 déc. 2026)

Parti pris : une application d'objet, pas de gadget. Le livre fournit la couleur de la pièce, Apple fournit la typographie et le mouvement, un seul rouge fournit le geste (le signet). Cible technique : Safari iOS 18 minimum, iOS 26 supposé. Version d'iOS de l'iPhone de Leroy à confirmer.

## 1. Critique des maquettes actuelles

**Ce qui fait générique ou « IA »**
- Cobalt #2F4BE0 avec pastilles menthe, lilas et beurre : la palette par défaut de 2024.
- Fraunces et Inter, dernier mot du titre en italique bleu surligné au feutre : la signature la plus reconnaissable des interfaces générées.
- Halo radial lilas, grain, ombres teintées de bleu à 22%.
- Boutons à biseau (liseré sombre de 3 px, dégradé, ombre colorée) : esthétique de jeu, contradictoire avec « aucune gamification ».
- Cartes empilées en éventail derrière la carte principale : effet décoratif, aucune information.
- Portrait illustré de Leroy et tuiles pastel à icône : application mono-utilisateur, l'identité n'apporte rien.
- Un seul rayon (28 px) partout, aucune hiérarchie de matières.
- Anneau de progression, quatre boutons (−10, −1, +1, +10), onglet actif en pilule bleue avec libellé seul : patrons de fitness ou d'Android.
- Fausses couvertures illustrées (lune, collines) : à remplacer par des couvertures réelles ou un gabarit typographique.
- Icônes : livre ouvert avec ruban jaune (cliché) et V sur page (lu comme une icône de fichier).

**Ce qui est réussi, à garder**
- Le ton des textes (« Rien lu hier. Ta semaine reste ouverte. »), sans reproche.
- Les chiffres tabulaires, les cibles de 44 pt, la saisie en un geste.
- L'idée du bilan où chaque livre est une barre : la meilleure idée visuelle, à pousser.
- L'écran de scan, sobre et sombre.

**Emprunts**
- Apple Livres : la couverture commande l'écran, New York réservé au contenu des livres.
- Pocket Casts : la pochette teinte le lecteur, d'où « la pièce s'imprègne ». Arc fait de même par espace.
- Things 3 : un seul accent, des animations qui expliquent, un grand titre qui se replie.
- Flighty : une donnée devenue un bel objet, un chiffre dominant.
- Halide : la saisie tactile (règle).
- Journal, Day One, Stoic : des marges généreuses, le passage du jour en grande serif.
- Bear : une hiérarchie dense avec un seul rouge. Craft : des rayons concentriques, des zooms continus.
- Opal et Streaks : un gros chiffre arrondi, un bouton unique (sans série).

## 2. Système typographique 100% Apple

**Rôles.** SF Pro pour l'interface. New York (`ui-serif`) uniquement pour ce qui vient du livre : titres d'œuvres, citations. SF Rounded (`ui-rounded`) uniquement pour les chiffres qui se comptent. SF Mono (`ui-monospace`) pour pages, ISBN, exports. Aucune italique d'emphase, aucun mot de titre en couleur.

**Base Dynamic Type.** Le root prend le corps système, 17 pt à la taille par défaut. Toutes les tailles sont en rem, donc elles suivent le réglage de l'utilisateur.

```css
html{font:-apple-system-body;font-family:-apple-system,system-ui,sans-serif;-webkit-text-size-adjust:100%}
@supports not (font:-apple-system-body){html{font:17px/1.29 -apple-system,system-ui,sans-serif}}
:root{--ui:-apple-system,system-ui,sans-serif;--serif:ui-serif,"New York",Charter,Georgia,serif;
--round:ui-rounded,"SF Pro Rounded",var(--ui);--mono:ui-monospace,"SF Mono",Menlo,monospace}
.num-hero{font:700 min(4.47rem,22vw)/1 var(--round);font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.book-title{font:700 2rem/1.12 var(--serif);text-wrap:balance}
```

- WebKit expose `-apple-system-headline`, `-subheadline`, `-footnote`, `-caption1`, `-caption2`, pas de mots-clés de titres : tout est dérivé du corps (1 rem = 17 pt).
- Aucun `letter-spacing` sur les polices système : CoreText applique le crénage optique par taille. Seuls écarts voulus : ceux du tableau.
- `font-optical-sizing:auto` (défaut) bascule Text/Display vers 20 pt, New York idem. Ne jamais forcer `font-variation-settings`.
- Gras système : « Texte en gras » peut épaissir les graisses. Garder 200 d'écart entre deux niveaux (400 et 600) et doubler par la taille et la couleur. À tester sur l'appareil.
- Contrôle au démarrage : `getComputedStyle(document.documentElement).fontSize` vaut 17px par défaut, sinon repli en px.
- Au-delà de 1,6x, les rangées se replient avec `@container (max-width:26rem)` : la largeur en rem diminue d'elle-même.

| Style | Police | Graisse | pt | rem | Interligne | Notes |
|---|---|---|---|---|---|---|
| Grand titre | SF Pro | 700 | 34 | 2 | 1,2 | se replie en titre inline au scroll |
| Titre 1 | SF Pro | 700 | 28 | 1,647 | 1,22 | bilans |
| Titre 2 | SF Pro | 600 | 22 | 1,294 | 1,27 | sections |
| Titre 3 | SF Pro | 600 | 20 | 1,176 | 1,25 | |
| Headline | SF Pro | 600 | 17 | 1 | 1,29 | libellés de bouton |
| Corps | SF Pro | 400 | 17 | 1 | 1,29 (1,45 si texte long) | |
| Sous-titre | SF Pro | 400 | 15 | 0,882 | 1,33 | auteurs, secondaire |
| Note | SF Pro | 400 | 13 | 0,765 | 1,38 | |
| Légende | SF Pro | 500 | 12 | 0,706 | 1,33 | jours de la semaine |
| Chiffre héros | SF Rounded | 700 | 76 | 4,47 | 1 | tabulaire, -0,02em |
| Chiffre 2 | SF Rounded | 600 | 34 | 2 | 1,1 | tabulaire |
| Chiffre 3 | SF Rounded | 600 | 22 | 1,294 | 1,2 | tabulaire |
| Titre d'œuvre (fiche) | New York | 700 | 34 | 2 | 1,12 | `text-wrap:balance` |
| Titre d'œuvre (liste) | New York | 600 | 17 | 1 | 1,25 | 2 lignes max |
| Citation | New York | 400 | 20 | 1,176 | 1,4 | romain, `text-wrap:pretty` |
| Citation grande | New York | 500 | 26 | 1,53 | 1,3 | accueil, affiche |
| Référence | SF Mono | 500 | 13 | 0,765 | 1,4 | « p. 142 », tabulaire |

Les chiffres animés restent tabulaires pour éviter tout sautillement. La barre d'onglets passe à 11 pt, libellés masqués au-delà de 1,6x.

## 3. Palette, matières, grille

Accent unique : **Signet**, un rouge de ruban de reliure. Il sert aux actions de lecture (ruban de progression, onglet actif, sélection) et nulle part ailleurs. Les boutons primaires sont couleur encre. La **teinte du livre** donne l'ambiance (fond, ombres) et ne colore jamais un texte.

| Rôle | Clair | Sombre | Contraste |
|---|---|---|---|
| Fond | #F4F4F2 | #0B0B0D | |
| Surface | #FFFFFF | #161618 | |
| Remplissage | #EBEBE8 | #232326 | |
| Encre | #0E0E10 | #F5F5F7 | 17,5:1 / 18,1:1 |
| Encre 2 | #5C5C63 | #A2A2AA | 6,0:1 / 7,8:1 (sur surface : 6,6 / 7,1) |
| Encre 3 | #85858D | #6E6E76 | 3,3:1 / 3,9:1, éléments décoratifs seulement |
| Filet | rgba(14,14,16,.12) | rgba(255,255,255,.14) | |
| Signet | #C9301C | #FF6A4D | 4,9:1 sur fond, 5,35:1 sur blanc / 7,0:1 |
| Sur signet | #FFFFFF | #1A0804 | 5,35:1 / 6,9:1 |
| Alerte (texte uniquement, jamais en aplat) | #B3261E | #FF8A80 | 5,9:1 / 8,6:1 |

Tous les couples de texte dépassent 4,5:1 (calcul WCAG 2.2 sur les valeurs ci-dessus).

**Teinte par livre.** Extraite une fois à l'ajout de la couverture, stockée avec le livre.

```js
function tint(img){const W=24,H=36,x=new OffscreenCanvas(W,H).getContext('2d',{willReadFrequently:true});
x.drawImage(img,0,0,W,H);const d=x.getImageData(0,0,W,H).data,b=Array.from({length:12},()=>({w:0,h:0,c:0}));
for(let i=0;i<d.length;i+=4){const[L,C,Hh]=toOklch(d[i],d[i+1],d[i+2]);if(C<.04||L<.15||L>.95)continue;
const k=Math.floor(Hh/30)%12,w=C*C;b[k].w+=w;b[k].h+=Hh*w;b[k].c+=C*w}
const t=b.reduce((m,o)=>o.w>m.w?o:m);return t.w<.02?{h:250,c:0}:{h:t.h/t.w,c:Math.min(t.c/t.w,.16)}}
```

```css
@property --h{syntax:'<number>';inherits:true;initial-value:250}
@property --c{syntax:'<number>';inherits:true;initial-value:0}
:root{--room:oklch(.96 min(var(--c),.035) var(--h));--room2:oklch(.91 min(var(--c),.06) var(--h));transition:--h 450ms var(--ease-io),--c 450ms var(--ease-io)}
@media(prefers-color-scheme:dark){:root{--room:oklch(.26 min(var(--c),.06) var(--h));--room2:oklch(.32 min(var(--c),.08) var(--h))}}
body{background:linear-gradient(180deg,var(--room),var(--bg) 26rem) no-repeat,var(--bg)}
```

Encre 2 sur `--room` : 5,4:1 minimum sur 18 teintes testées. Aucun texte ne se pose directement sur `--room2` (ombres, filets et pastilles seulement). Couverture sans couleur (noir, blanc) : teinte neutre, la pièce reste grise.

**Matières.**
- Barres vitrées : `background:color-mix(in srgb,var(--bg) 72%,transparent);backdrop-filter:blur(20px) saturate(1.8)` (avec préfixe `-webkit-`), filet `box-shadow:0 0 0 .5px var(--line)`.
- Clair, élévation 1 : `0 0 0 .5px rgba(14,14,16,.08),0 1px 2px rgba(14,14,16,.05),0 6px 16px -4px rgba(14,14,16,.08)`. Feuille : `0 -12px 40px rgba(14,14,16,.12)`.
- Sombre : aucune ombre, surface plus claire et `inset 0 .5px 0 rgba(255,255,255,.08)`.
- Couverture : `0 0 0 .5px rgba(0,0,0,.18),0 1px 1px rgba(0,0,0,.12),0 12px 24px -8px oklch(.4 var(--c) var(--h)/.5)` et reflet de reliure à gauche (dégradé de 8% de la largeur).
- Filets de 0,5 px : à valider sur appareil 3x. Repli : 1 px à 12% d'opacité.

**Rayons concentriques** (rayon intérieur = rayon extérieur − marge, minimum 4) : couverture 6, contrôle 10, rangée 16, carte 24, feuille 32, capsule 999. Une carte de 24 avec marge de 16 contient des éléments de 8.

**Grille.** Pas de 8 pt (4 pt pour les ajustements). Marges 20, gouttière 12, rangées 56 minimum, cibles 44 minimum. Rythme vertical : 32 entre blocs, 12 à 16 dans un bloc. Zones de sécurité : `viewport-fit=cover`, `padding-top:max(env(safe-area-inset-top),20px)`, barre d'onglets à `bottom:max(env(safe-area-inset-bottom),12px)`, `100dvh`, clavier via `visualViewport`. Barre d'état `black-translucent` pour que la teinte passe dessous.

## 4. Logo et icône

Trois pistes, toutes dans `/home/claude/verso/design/` (aperçus en 1024, 180 et 60 px dans `preview/`).

1. **logo-1.svg, le signet.** Un ruban de marque-page sur fond encre : le geste de reprendre, et le composant de progression de l'application. Force : un seul objet, lisible à 60 px. Faiblesse du premier jet : trop vide.
2. **logo-2.svg, l'éventail de pages.** Cinq feuilles, la dernière en rouge : le feuilletage. Force : mouvement. Faiblesse : on y lit un jeu de cartes ou un nuancier.
3. **logo-3.svg, le rayonnage.** Quatre dos de livres et un ouvrage penché, en rouge : le mur et la pile. Force : chaleur. Faiblesse : pictogramme de bibliothèque, détail perdu à 60 px.

**Choix : la piste 1, affinée en `logo-final.svg`.** C'est la seule qui devienne un système (ruban de progression, animation de lancement). Affinage : satin à reflet décalé, lisière claire, ombre en deux couches, entrée dans la reliure assombrie, rainure de charnière à x=196 qui signale une couverture cartonnée et contrebalance le ruban. Ruban de x 500 à 756, encoche de 128 à 45°, centré à 61% de la largeur, 15 px de large à 60 px.

Variantes :
- `logo-final-dark.svg` : iOS 18 sombre, fond #000, ruban plus clair (#FF6A4D).
- `logo-final-mono.svg` : teintée, niveaux de gris, ruban blanc sur noir.
- `logo-launch.svg` : ruban seul, fond transparent, à poser sur #0B0B0D.

Réalité PWA : seule `apple-touch-icon` (PNG 180, sans transparence ni coins arrondis) est sûre. Le traitement sombre et teinté des icônes web n'est pas garanti, à vérifier sur l'iPhone. Écran de lancement : `apple-touch-startup-image` pour les tailles iPhone en usage (1170x2532, 1179x2556, 1206x2622, 1290x2796, 1320x2868), fond #0B0B0D, ruban au centre. Au démarrage, le ruban descend de 24 pt en `open`, puis l'accueil prend sa place.

## 5. Langage de mouvement

Ressorts calculés (masse 1, `response` = période) et échantillonnés en `linear()` (Safari 17.2 minimum). Repli sous `@supports not (transition-timing-function:linear(0,1))` : `cubic-bezier(.22,1,.36,1)`.

| Nom | Réponse / amortissement | Durée | Usage |
|---|---|---|---|
| `snap` | 0,15 / 1,0 | 190 ms | pression, bascule, filtre |
| `tap` | 0,20 / 0,70 | 230 ms | relâchement d'un bouton (rebond de 4%) |
| `std` | 0,32 / 0,90 | 290 ms | listes, onglets, ruban |
| `open` | 0,42 / 0,90 | 380 ms | couverture vers fiche, lancement |
| `sheet` | 0,40 / 0,86 | 430 ms | feuille de saisie |
| `pop` | 0,26 / 0,55 | 390 ms | coche, complétion (rebond de 12%) |
| `land` | 0,30 / 0,60 | 440 ms | couverture qui rejoint le mur (rebond de 9%) |
| `tight` | 0,20 / 1,0 | 250 ms | Réduire les animations |

```css
:root{
--snap:linear(0,.063,.187,.31,.443,.548,.648,.721,.787,.834,.875,.906,.928,.946,.959,.97,.977,.983,.987,.99,.993,.995,1);
--tap:linear(0,.056,.167,.305,.449,.585,.717,.815,.893,.951,.992,1.021,1.035,1.042,1.043,1.04,1.035,1.028,1.022,1.016,1.011,1.007,1);
--std:linear(0,.035,.107,.199,.299,.399,.493,.579,.654,.72,.776,.826,.864,.895,.92,.94,.956,.968,.977,.984,.989,.993,1);
--open:linear(0,.033,.104,.195,.295,.394,.488,.574,.654,.72,.776,.822,.861,.893,.918,.94,.955,.967,.977,.984,.989,.993,1);
--sheet:linear(0,.044,.136,.252,.379,.494,.598,.692,.766,.827,.877,.914,.942,.963,.978,.988,.995,1,1.002,1.004,1.004,1.004,1);
--pop:linear(0,.085,.262,.487,.69,.87,.994,1.077,1.115,1.123,1.111,1.087,1.061,1.036,1.014,.999,.99,.985,.985,.986,.99,.993,1);
--land:linear(0,.085,.261,.468,.666,.831,.953,1.033,1.076,1.092,1.089,1.075,1.056,1.037,1.021,1.008,.999,.994,.992,.992,.993,.994,1);
--tight:linear(0,.061,.172,.299,.433,.542,.636,.72,.782,.831,.873,.903,.926,.945,.958,.968,.977,.982,.987,.99,.993,.995,1);
--ease-out:cubic-bezier(.22,1,.36,1);--ease-in:cubic-bezier(.4,0,1,1);--ease-io:cubic-bezier(.65,0,.35,1)}
```

Durées hors ressort : sortie 150 ms (`ease-in`), fondu 200 ms (`ease-out`), teinte et fond 450 ms (`ease-io`).

**Transitions signatures**
1. **Couverture vers fiche.** `document.startViewTransition()` (Safari 18). On pose `view-transition-name:cover` sur la couverture touchée juste avant, on le retire sur `transition.finished`. `::view-transition-group(cover){animation-duration:380ms;animation-timing-function:var(--open);overflow:clip;border-radius:6px}`. Le ratio 2:3 est constant, donc sans déformation. La teinte `--h` et `--c` glisse en parallèle. Repli : FLIP avec `el.animate([...],{duration:380,easing:'var(--open)'})`. Le support de `view-transition-class` et des types est à vérifier sur l'appareil.
2. **Saisie.** La feuille monte en `sheet`, fond assombri à 32% d'encre, pastille de couverture issue de la couverture du livre. Fermeture par glisser vers le bas : seuil de 25% de la hauteur ou 0,5 px/ms, relâchement en `std` avec la vitesse du doigt.
3. **Complétion de semaine.** Le ruban atteint 100% en `std`, le chiffre passe de 700 à 800 de graisse, un reflet de satin traverse le ruban en 700 ms (`background-position`), un retour haptique, rien d'autre.
4. **Listes.** Décalage de 30 ms par ligne, 8 lignes maximum, `translateY(12px)` et opacité en `std`, uniquement à la première apparition de la session (`@starting-style`).
5. **Retour.** Le bouton déclenche la transition inverse. Le glissement depuis le bord est géré par le système (instantané, sans transition personnalisée par-dessus). Pas de `history` factice : un `pushState` par écran.
6. **Squelette.** Mêmes formes que le contenu, reflet de 1 400 ms en `linear`, affiché seulement après 250 ms d'attente, fondu de sortie de 200 ms.
7. **Enregistrement.** Le libellé du bouton laisse place à une coche tracée en 240 ms (`stroke-dashoffset`) puis la feuille se ferme 250 ms après. Sur l'accueil, le ruban s'allonge et le chiffre défile (colonnes de chiffres tabulaires).

**Haptique réaliste.** Pas d'API de vibration sur iOS. Seul levier : `<input type="checkbox" switch>` (Safari 17.4+) émet un retour léger au basculement.

```js
const h=document.createElement('label');h.innerHTML='<input type="checkbox" switch>';
h.style.cssText='position:fixed;left:-99px;opacity:0;pointer-events:none';document.body.append(h);
export const tick=()=>h.click(); // uniquement dans un gestionnaire de geste
```

À tester sur appareil : mode autonome, « Haptiques du système » activé, cran unique léger (pas de motif), double tick à 70 ms pour la validation, comportement clavier ouvert. Usage limité à l'enregistrement, la complétion et les segments.

**Réduire les animations** (`prefers-reduced-motion:reduce`) : ressorts remplacés par `tight`, durées plafonnées à 200 ms, fondus seuls. Pas de `transform` animé (x, y, z, échelle), pas de flou animé, pas de reflet de ruban, pas de défilement de chiffres. Transition de vue : `::view-transition-group(*){animation:none}` et fondu de 150 ms sur `root`. Squelette fixe, ruban qui prend sa longueur finale sans animation. Même règle côté JS (`matchMedia`) pour `element.animate`.

## 6. Écrans clés

**Accueil** (le plus important). Fond : `--room` en dégradé vertical de 26 rem, sous la barre d'état.
- Zone haute : date en note ink2 (« dimanche 13 déc. »), grand titre « Bon après-midi », bouton réglages vitré de 44 en haut à droite. Sous-titre en corps ink2.
- Héros : défilement horizontal à crans (`scroll-snap-type:x mandatory`) des livres en cours. Couverture de 148x222 à gauche, colonne à droite : titre New York 600 de 22 (3 lignes max), auteur en sous-titre, « p. 142 sur 318 » en SF Mono. Défiler d'un livre à l'autre change la pièce (voir les moments).
- Ruban de progression sur toute la largeur de 353 : piste à 8 de haut, remplissage Signet, extrémité en queue d'aronde (`clip-path:polygon(0 0,100% 0,calc(100% - 6px) 50%,100% 100%,0 100%)`).
- Bouton primaire encre de 54 de haut, capsule, « Noter ma lecture ». Dessous, un lien de 44 : « Ajouter une séance d'hier ». Deux appuis suffisent : bouton, puis « Enregistrer » (minutes préremplies avec la dernière durée).
- « Cette semaine » : seul bloc en surface de carte (rayon 24, marge 16). Titre en headline, à droite « 98 / 150 min » en SF Rounded 600 de 22, ruban, puis 7 dos de livres (barres de 8 de large, hauteur proportionnelle aux minutes, 48 maximum, jour sans lecture : filet de 4). Le jour courant est cerclé de Signet. Note : « 11 jours sur 14 ». Aucune remise à zéro visible.
- « Un passage » : sans carte, filet haut, citation en New York 20, référence en SF Mono.
- « À lire ensuite » : couvertures de 96x144, gouttière 12, la dernière dépasse de 24.
- Barre d'onglets vitrée en capsule (hauteur 64, marges 12, rayon 32), quatre icônes SVG de trait 1,75 avec libellés visibles.
- Vide : à la place du héros, un gabarit de couverture en filet pointillé et « Quel livre ouvres-tu ? » avec « Ajouter un livre » et « Scanner un code-barres ». Chargement : squelette de la couverture, de deux lignes et du ruban. Erreur : ligne discrète sous le titre, icône en trait, « L'export n'a pas pu se faire. Tes données sont intactes sur cet iPhone. » et « Réessayer », jamais bloquant. Reprise après absence : « Content de te revoir. On reprend page 142. »
- Sombre : fond #0B0B0D, pièce à L 0,26, surfaces #161618, ruban #FF6A4D, ombres supprimées.

**Fiche d'un livre.** Pièce teintée plein écran en haut. Couverture centrée de 176x264, légère parallaxe au scroll (translateY 0,15x, désactivée si mouvement réduit). Titre New York 700 de 34, auteur en sous-titre, pastille d'état. Trois repères dans un seul bloc séparé par des filets : page, temps lu, date de début (aucune date de fin estimée). Contrôle segmenté Citations, Mots, Notes (pastille glissante en `snap`). Citations : bloc typographique, texte New York 20, référence en SF Mono, guillemets français en New York 600 à 40% d'opacité. Barre d'action vitrée en bas : « Noter ». Lectures multiples : rangée « 2 lectures ». Abandon : « Ranger pour plus tard » dans le menu. Vide : « Aucune citation. Photographie un passage. » avec le geste. Couverture absente : gabarit typographique teinté par un hachage du titre.

**Saisie d'une séance.** Feuille de 62% de hauteur, extensible. En-tête : pastille de couverture et titre. Minutes en chiffre héros (SF Rounded 700, 76), sous une règle horizontale glissante (un cran par minute, trait long tous les 5). Raccourcis 5, 10, 20, 30 en capsules de 44. Rangées : « Page atteinte » (facultative, clavier numérique `inputmode="numeric"`), date (« Aujourd'hui », « Hier », choix natif), support (papier, audio, liseuse) en contrôle segmenté. Bouton « Enregistrer » encre de 54, ancré au-dessus de la zone de sécurité. Page inférieure à la précédente : message « Tu étais page 142 », sans blocage.

**Bibliothèque.** Grand titre « Livres », champ de recherche vitré qui se révèle en tirant. Contrôle segmenté En cours, À lire, Lus, Rangés. Grille de 3 colonnes (couvertures de 109,7 de large, gouttière 12) ou liste (couverture 48x72, titre, filet de progression). Tri par menu. Chaque couverture porte son filet intérieur de 0,5 px. Squelette en grille. Vide : une phrase et « Ajouter un livre ».

**Mur de couvertures.** Grille de 5 colonnes (65,8 de large, gouttière 6) classée par date de fin. Emplacements restants de l'objectif annuel en filets, qui se remplissent au fil de l'année. Fond neutre sur cet écran. Vide : « Ton mur commence avec le premier livre terminé. »

**Bilan de la semaine.** Titre « Semaine du 7 au 13 déc. », chiffre héros (minutes), ruban complet, 7 dos de livres, livres touchés (3 couvertures), passage de la semaine. Comparaison affichée seulement si elle est positive. Clôture : « Une nouvelle semaine s'ouvre lundi. »

**Bilan de l'année.** « 9 livres » en SF Rounded 700, puis pages et minutes. Livres en dos : largeur proportionnelle au nombre de pages, hauteur à la durée de lecture, teinte de chaque dos issue de sa couverture. Histogramme mensuel en 12 filets. Citation de l'année. Vide : « Ton année commence au premier livre. »

**Première ouverture.** Fond #0B0B0D. Le ruban descend du haut en `open`, puis le mot « Verso » apparaît en New York 600 de 48, et une phrase : « Ton carnet de lecture, sur cet iPhone. » Un bouton « Commencer ». Trois choix sur une seule feuille, tous passables : objectif hebdomadaire (60, 90, 150 min, « 5 min comptent »), premier livre (scan, titre, plus tard), rappel facultatif (heure). Hors mode autonome : consigne « Ajouter à l'écran d'accueil » avec le pictogramme de partage. Puis `navigator.storage.persist()` et une ligne : « Exporte de temps en temps : tes données vivent sur cet iPhone. »

**Les 5 moments « waouh »**
1. **La pièce change de couleur.** Faire défiler les livres en cours sur l'accueil teinte toute la pièce, barre d'état comprise, en 450 ms.
2. **L'ouverture de la couverture.** La couverture touchée devient la fiche, sans coupure, avec la teinte qui glisse.
3. **Le ruban qui se remplit.** À l'enregistrement, la feuille descend, le ruban s'allonge, le chiffre défile, un tick ; à 100%, le reflet de satin traverse le ruban.
4. **De la photo à la page.** Pour une citation photographiée, les lignes reconnues glissent de la photo vers la composition en New York, avec la page à droite.
5. **Le livre rejoint le mur.** À « Terminé », la couverture traverse l'écran vers son emplacement vide du mur, les voisines bougent de 2 pt.

## 7. Bannis

- Indigo, cobalt, pastel menthe, lilas ou beurre ; halos radiaux ; grain.
- Fraunces, Inter, toute police à charger ; italique d'emphase ; mot de titre surligné ou en couleur.
- Boutons biseautés, dégradés de bouton, ombres colorées de plus de 12% d'opacité sur des éléments d'interface.
- Cartes empilées, tuiles pastel à icône, portrait illustré, emoji, illustrations de lune, de collines ou d'étoiles.
- Anneau de progression, séries, badges, confettis, mascotte, minuteur imposé, estimation de date de fin.
- Tout rayon non concentrique.
- Animation de plus de 450 ms, rebond de plus de 12%, flou animé, parallaxe qui bouge sans geste.
- Texte coloré par la teinte du livre, rouge Signet en aplat de fond, rouge utilisé pour une erreur.
