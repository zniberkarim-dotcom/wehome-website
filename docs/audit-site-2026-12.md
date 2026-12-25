# Audit du site wehome.ma — décembre 2026

Audit en lecture seule, fait le 25 décembre 2026 sur le site en production (`https://www.wehome.ma`) et sur son code (commit `fa9c813`).
Aucun code, aucune base de données, aucun déploiement n'a été touché. Aucun formulaire n'a été envoyé : mon navigateur de test refusait toute requête d'écriture (POST, PATCH…), et les compteurs de vues ignorent les robots.

## Comment lire ce document

- **Mesuré** : un chiffre que j'ai relevé moi-même (Lighthouse, navigateur automatisé, API publique, `curl`). Je donne la preuve.
- **Ma lecture** : mon avis, une hypothèse ou une estimation. Marqué « *Ma lecture* ». À discuter, pas à prendre pour un fait.
- **Non vérifié** : ce que je n'ai pas pu contrôler. Listé à la fin (section 8).
- Écran de test mobile : **380 px de large**. Lighthouse : profil « Moto G Power », réseau lent simulé (1,6 Mbit/s, latence 150 ms), processeur ralenti 4 fois.
- Captures : `docs/screenshots/audit-2026-12/`.

## Le constat en 6 lignes

1. Le site marche : **0 erreur dans la console** sur les 23 pages testées, aucun lien interne cassé, formulaires clairs.
2. Il est **lent sur téléphone** : page d'accueil à 41/100, première image utile (LCP) à **10,8 s**.
3. **Un lien de fiche partagé sur WhatsApp montre la carte générique du site, pas le bien** (toutes les pages envoient le même titre et la même image aux robots), et il n'y a ni sitemap ni robots.txt valable pour aider Google.
4. Sur la fiche d'un bien, **les boutons « Appeler / WhatsApp / RDV » sont à 1 340 px du haut** d'une page de 3 552 px, sans barre collée en bas de l'écran.
5. Le catalogue est **petit : 29 annonces, 28 à Casablanca**. Mais l'accueil propose Rabat, Marrakech, Tanger, Agadir, Fès : **0 résultat** pour les cinq.
6. Plusieurs promesses du texte ne sont pas tenues par les données (« visité, vérifié, mandaté », « distribution nationale »).

---

## 1. Les 10 changements qui apporteraient le plus de demandes de visite

Classés par ordre de priorité. Effort : **S** = moins d'une journée, **M** = 1 à 3 jours, **L** = plus. L'effort est mon estimation (*ma lecture*), jamais mesuré.
Impact : je n'ai **aucune donnée de conversion** (le site n'a pas d'outil de mesure, voir n° 5), donc l'impact est un jugement, pas un chiffre.

| # | Changement | Impact | Effort | Preuve |
|---|---|---|---|---|
| 1 | **Barre de contact collée en bas de la fiche, sur téléphone** : Appeler, WhatsApp, Demander une visite, toujours visibles | Fort | S | Mesuré : sur la fiche testée à 380 px, les boutons Appeler/WhatsApp/RDV sont à 1 340–1 392 px du haut, la page fait 3 552 px, le seul élément fixe est l'en-tête. Capture 04. Code : `pages/bien.tsx`, le bloc contact est dans la colonne de droite, placée **après** la description, la carte et le simulateur de crédit |
| 2 | **Aperçus WhatsApp / Facebook / Google propres à chaque annonce** : titre, photo (adresse complète), prix, description, données structurées. Choisir l'option B (ou C) de `docs/seo-prerendering-scoping.md` | Fort | M | Mesuré : `curl` avec les signatures de WhatsApp, Facebook et Googlebot sur `/bien/<id>` renvoie toujours le titre « WeHome - Agence Immobilière Hybride au Maroc ». `og:image` est un chemin relatif (`/og-image.png`). Aucun JSON-LD, aucun `canonical` |
| 3 | **Rendre le site rapide sur téléphone** : découper le code, réduire les images, mettre en cache les fichiers | Fort | M | Mesuré (Lighthouse mobile) : accueil perf **41**, LCP **10,8 s**, blocage du thread 2 090 ms, 4 242 Ko ; liste des biens perf 41, LCP 6,8 s ; fiche perf 64, LCP 5,8 s. Détail section 2 |
| 4 | **Supprimer les impasses de recherche** : n'afficher que les villes qui ont des biens (avec le nombre), et sur « 0 résultat » proposer « Être prévenu » + WhatsApp au lieu de seulement « Réinitialiser » | Fort | S | Mesuré : l'API publique renvoie 0 bien pour rabat, marrakech, tanger, agadir, fes. Cliquer « Rabat » puis « Rechercher » mène à `/acheter/rabat` : « 0 bien trouvé » (capture 06). Le champ de recherche suggère « Maârif » en exemple : 0 bien dans ce quartier |
| 5 | **Mesurer le site** : compter les clics WhatsApp/téléphone, les demandes de visite, les estimations, par page et par source | Fort (permet tout le reste) | S | Mesuré : aucun outil d'analyse dans le code ni dans le bundle (ni gtag, ni Plausible, ni équivalent). Seul le compteur de vues par bien existe |
| 6 | **Porte de qualité avant publication** : minimum de photos, photo de couverture choisie, vraie description, coordonnées GPS | Moyen à fort | M | Mesuré sur les 29 annonces publiques : 1 sans aucune photo (un commerce à 80 000 000 MAD, capture 09), 26 sans coordonnées (la carte montre « 3 biens sur la carte », capture 08), 28 sans équipements, 1 description générique (« Decouvrez ce magnifique bien… »), 17 annonces datées exactement du 2026-01-01. Sur la fiche testée, la première photo est une salle de bains (capture 03) |
| 7 | **Aligner les promesses sur la réalité** (liste section 4) | Moyen (confiance) | S | Mesuré : voir section 4 |
| 8 | **Sitemap, robots.txt, vraie page 404, titres par page** | Moyen | S | Mesuré : `/sitemap.xml` et `/robots.txt` renvoient la page d'accueil (HTML, statut 200). Lighthouse : « robots.txt invalide, 53 erreurs ». `/page-inexistante` et `/bien/0000…` répondent 200. 15 pages sur 17 testées (hors accueil et pages de résultats) gardent le titre générique de l'accueil |
| 9 | **Corriger l'accessibilité de base** : autoriser le zoom, nommer les boutons, agrandir les points du carrousel | Moyen | S | Mesuré : `maximum-scale=1` empêche le zoom (échec Lighthouse « meta-viewport » sur les 4 pages testées en détail). 32 boutons sans nom sur l'accueil (flèches et points des carrousels, points de 10 × 10 px). Scores accessibilité 74 à 86 |
| 10 | **Formulaires : retirer les exemples au nom du fondateur, dire ce qui se passe après l'envoi, vérifier le plafond global** | Moyen | S | Mesuré : placeholders « Karim » / « Zniber » / « Karim Zniber » sur `/publier`, `/contact`, `/estimer`, et le numéro de WeHome en exemple de numéro du visiteur. Code `lib/formLimit.ts` : la base limite le total des formulaires publics par heure, tous visiteurs confondus |

*Ma lecture* sur l'ordre : au Maroc, WhatsApp est le canal de partage et de contact principal ; les n° 1, 2, 4 touchent directement le moment où un visiteur décide d'écrire. Le n° 3 pèse sur tout le trafic mobile. Le n° 5 n'apporte rien tout seul mais sans lui on ne saura jamais lequel des autres a servi.

### Autres corrections à faire (hors top 10)

- **Deux liens de l'accueil mènent nulle part** : `weoffice.ma` et `wedesignagency.ma` ne se résolvent chez aucun DNS public (testé sur Google 8.8.8.8 et Cloudflare 1.1.1.1 ; `mubawab.ma` se résout, donc le test est valide). Ces liens sont dans les cartes « Trois pôles » de l'accueil et la page WeOffice.
- Deux liens du pied de page (`LinkedIn` et un second réseau) pointent sur `#` (`components/layout/Footer.tsx`, lignes 28 et 34).
- « Trouver un agent » (pied de page) mène à `/agents`, qui est une page de recrutement (« Devenez l'agent immobilier que les vendeurs cherchent »).
- `wehome.ma` redirige vers `www.wehome.ma` en **307 (temporaire)** ; une redirection 308 (permanente) est préférable pour Google.
- Les fichiers `/assets/*.js` et `.css` (noms avec empreinte) sont servis avec `Cache-Control: public, max-age=0, must-revalidate` : le navigateur les revérifie à chaque visite alors qu'ils ne changent jamais.
- Sur `/acheter/<ville>` et `/louer/<ville>`, le sélecteur de tri dépasse de l'écran à 380 px et élargit la page de 18 à 24 px (section 2.5).
- La carte n'est pas proposée sur téléphone : le bouton liste/carte est `hidden sm:flex` dans `pages/biens.tsx` (il disparaît sous 640 px).
- Quartiers en double dans les données : « Ferme Bretonne » et « Ferme bretonne ».
- Un créneau de visite proposé le « Vendredi 1 Janvier » (jour férié), capture 05.

---

## 2. Vitesse, poids, erreurs, accessibilité (mesuré)

### 2.1 Lighthouse mobile, sur le site en production

| Page | Perf | Accessibilité | 1er affichage (FCP) | Image principale (LCP) | Blocage (TBT) | Décalage (CLS) | Poids total |
|---|---|---|---|---|---|---|---|
| Accueil `/` | **41** | 74 | 2,1 s | **10,8 s** | 2 090 ms | 0,007 | 4 242 Ko |
| Liste `/biens` | **41** | 79 | 4,8 s | 6,8 s | 1 000 ms | 0 | 744 Ko |
| Fiche `/bien/<id>` | 64 | 79 | 2,1 s | 5,8 s | 480 ms | 0 | 733 Ko |
| `/estimer` | 71 | 86 | 2,1 s | 7,7 s | 140 ms | 0 | 1 145 Ko |
| `/publier` | 83 | 76 | 2,1 s | 2,1 s | 450 ms | 0,1 | 780 Ko |
| `/network` | 52 | 82 | 2,1 s | 7,2 s | 910 ms | 0 | 1 215 Ko |
| `/contact` | 91 | 82 | 2,3 s | 2,3 s | 230 ms | 0 | 731 Ko |

Seuils usuels de Google pour une expérience « bonne » : LCP ≤ 2,5 s, TBT ≤ 200 ms, CLS ≤ 0,1. **Le LCP n'est bon que sur `/publier` et `/contact` ; le TBT n'est bon que sur `/estimer` ; le CLS de `/publier` (0,1) est à la limite.** Aucune page ne passe les trois. Ce sont des mesures de laboratoire ; je n'ai pas de données de vrais visiteurs (Search Console / CrUX).

Bonnes pratiques : 100 partout. SEO Lighthouse : 92 partout (le seul échec est le robots.txt invalide).

### 2.2 D'où vient le poids

- **Un seul fichier JavaScript** : `index-CcgT9Gau.js`, **1,83 Mo** décompressé, **504 Ko** transmis. Il contient tout : le site public, mais aussi le tableau de bord (`/dashboard`), l'ancien portail agent (`/portail-legacy`) et l'éditeur d'annonces. Aucun chargement à la demande (`lazy` absent de `App.tsx`). Lighthouse estime **324 Ko de JavaScript inutilisé** sur l'accueil (2,3 s de gain théorique).
- **Images de l'accueil** (Lighthouse) : `weoffice-logo.png` **522 Ko** (c'est un logo), photo Unsplash du haut de page 363 Ko en 1 920 px de large, `wedesign-logo.png` 166 Ko, deux photos de biens de 238 et 203 Ko.
- **Photos de biens non redimensionnées** : sur la liste à 380 px, des images de 960 à 1 280 px de large sont affichées dans un cadre de 346 px (navigateur automatisé, `naturalWidth` contre largeur affichée). Les photos viennent du stockage Supabase sans redimensionnement.
- Mesure complémentaire (navigateur automatisé, cache vide, accueil seule) : 34 requêtes, 2 164 Ko dont 504 Ko de script, 1 347 Ko d'images, 219 Ko de polices.
- Polices : DM Sans, Playfair Display et Noto Sans SC chargées depuis Google Fonts (3 feuilles de style bloquantes dans `<head>`).

### 2.3 Console et liens

- **Erreurs de console : 0** sur les 23 pages testées en français à 380 px, et sur 28 chargements en anglais et en chinois. Seule trace : un `net::ERR_FAILED` sur le test de la carte en bureau (une ressource de la carte, voir section 7).
- **Liens internes** : 49 liens différents relevés, **aucun ne pointe vers une page inexistante**.
- **Liens externes** : `crm.wehome.ma` répond 200 (redirige vers la connexion), `cndp.ma` 200, Instagram 200 ; `weoffice.ma` et `wedesignagency.ma` ne se résolvent pas (voir plus haut). Aucune vérification du lien WhatsApp lui-même au-delà du numéro : `wa.me/212653535156`, identique partout au numéro affiché.

### 2.4 Accessibilité (Lighthouse + navigateur automatisé)

- Zoom bloqué : `maximum-scale=1` dans `index.html`.
- Boutons sans nom accessible : 32 sur l'accueil (flèches `left-3` / `right-3` des carrousels, points de pagination), 3 liens sociaux du pied de page.
- Cibles tactiles trop petites : points de carrousel de **10 × 10 px** (fiche) et 8 × 8 px (accueil) ; plus largement, sur la liste à 380 px, 142 éléments cliquables sur 155 font moins de 44 px de côté (la norme WCAG 2.2 AA exige 24 px minimum, 44 px est la recommandation courante : à lire comme un indicateur, pas comme 142 défauts).
- 2 `<select>` sans nom sur l'accueil ; un titre `h4` sans `h3` avant (pied de page) ; 2 contrastes insuffisants (lien Instagram du pied de page et un paragraphe).
- Pas de titre `h1` sur la liste des biens et les pages de résultats (`/biens`, `/acheter/...`).

### 2.5 Aspect à 380 px de large

Capture de chaque page (`docs/screenshots/audit-2026-12/`, fichiers 01 à 09 ; les 23 captures complètes restent sur ma machine, je peux les ajouter).
- **Pas de débordement** sur 21 pages sur 23 (largeur du document = 380 px).
- **Défaut reproduit sur `/acheter/casablanca` et `/louer/casablanca`** (et donc sur toute page de résultats filtrée par ville) : la page fait **398 à 404 px de large** au lieu de 380 (4 passages sur 4). Cause : dans la barre du haut, le sélecteur de tri « Plus récent » (160 px) dépasse du bord droit quand le bouton « Filtres 2 » et le texte « 12 biens trouvés · Casablanca » sont affichés ; le téléphone élargit alors la page. Effet : la page se décale de 18 à 24 px sur le côté. Les pages `/biens` sans filtre ne sont pas touchées.
- Sur `/financement` et la fiche sans photo, un champ de saisie de montant dépasse légèrement de son cadre (`INPUT.flex-1 bg-transparent`).
- Le haut de l'accueil est lisible et soigné (capture 01) ; le formulaire de recherche prend **plus d'un écran** avant le bouton « Rechercher » (villes, type, budget, filtres avancés).
- Une carte de bien occupe presque **un écran entier** à 380 px (capture 02) : avec 12 biens par page, il faut beaucoup défiler pour comparer.

---

## 3. Les parcours : étapes et frictions

Comptage des gestes **sur téléphone**, par moi, d'après le site réel et le code.

### 3.1 Trouver un appartement dans un quartier

1. Accueil : taper dans « Ville, quartier ou adresse » (ou toucher une ville populaire) → 2. choisir le quartier dans la liste proposée → 3. (facultatif) type de bien, budget → 4. « Rechercher ». **3 à 4 gestes**, puis la liste.

Frictions :
- Les 5 villes populaires sur 6 n'ont aucun bien (impasse, capture 06).
- Le quartier a un nom d'adresse long : « Anfa » est `anfa-anfa-superieur` (« Ain Diab » est `ain-diab-corniche`). Quand quelqu'un tape `/acheter/casablanca/anfa` à la main, il voit « 0 bien trouvé » alors que 2 appartements à vendre sont à Anfa (capture 07). Pas de redirection ni de suggestion. *Ma lecture* : peu de visiteurs tapent l'adresse, mais un lien partagé ou une publicité avec un nom simple tombe dans ce piège.
- Aucune explication quand les filtres donnent 0 : seulement « Réinitialiser les filtres ». Pas d'alerte, pas de WhatsApp (l'alerte e-mail n'existe que dans la fenêtre de demande de visite et sur le formulaire de recherche de `/contact`).

### 3.2 Filtrer

Sur téléphone : bouton « Filtres » → panneau latéral → choisir → fermer. Chaque changement de filtre **change l'adresse de la page et remonte en haut avec un défilement animé**. Le prix est filtré dans le navigateur (le catalogue entier est téléchargé : 62 Ko de réponse, 1,6 s mesuré), ce qui est correct pour 29 biens mais ne tiendra pas à 500. Tri : récent, prix, surface. **Le tri « Plus récent » est trompeur** : 17 annonces sur 29 portent la même date (1er janvier 2026).

### 3.3 Ouvrir une fiche

1 geste depuis la liste. À l'ouverture (capture 03) : photo, titre, quartier, prix. Contact à plus d'un écran plus bas (capture 04). Le code de la page (`bien.tsx`) affiche aussi un simulateur de crédit et une carte avant le contact.

### 3.4 Demander une visite

Sur la fiche : toucher « RDV » (ou « Prendre rendez-vous » quand le profil de l'agent est chargé) → la fenêtre « Demander une visite » (capture 05) → choisir **au moins un créneau** parmi 21 (7 jours × 10 h/14 h/17 h) → nom → téléphone → (e-mail facultatif, case d'alertes facultative) → « Envoyer la demande ». **4 gestes obligatoires après l'ouverture, 5 depuis la fiche.** C'est léger et clair. Depuis la page d'accueil : environ 4 (recherche) + 1 (fiche) + 2 défilements + 5 = **12 actions**.

Frictions : le bouton RDV est petit (une demi-colonne) et loin ; le texte de la case d'alertes est en partie masqué par la barre du bouton (capture 05) ; les créneaux affichent un jour férié.

### 3.5 « Publier mon bien » (`/publier`)

Une seule page de **4 511 px** de haut sur téléphone, 14 champs visibles (ville, quartier, prix, surface, pièces, description, prénom, nom, e-mail, téléphone, note…) plus l'envoi de photos (jusqu'à 15 emplacements d'après le code). Un seul bouton à la fin : « Publier mon annonce ». Promesse : « Publiez votre bien en 3 minutes ». *Ma lecture* : 3 minutes est optimiste pour 14 champs + photos sur téléphone ; l'e-mail est obligatoire alors que l'équipe rappelle par téléphone.

### 3.6 Estimer (`/estimer`)

3 étapes (barre de progression) : (1) type, quartier, surface, chambres ; (2) état, motivation, etc. ; (3) nom, téléphone, e-mail. **9 champs obligatoires** au total (code `estimer.tsx`). Le titre « Combien vaut vraiment votre bien ? » et le bouton « Estimer mon bien maintenant » laissent croire à un résultat immédiat ; c'est en fait un rappel par un agent (« Nous vous recontactons rapidement », page de confirmation : « avec une estimation détaillée »). L'e-mail est obligatoire.

### 3.7 Rejoindre le réseau (`/network`)

Page de **6 681 px**, formulaire de 9 champs (prénom, nom, téléphone, e-mail, type, ville, deux listes, message). Le parcours est cohérent avec les formules affichées. Mais deux messages se contredisent : voir section 4.

### 3.8 Contact (`/contact`)

6 champs, 4 obligatoires (nom, e-mail, sujet, message). Le numéro WhatsApp est en bas de page. Pas de téléphone obligatoire : bien. Le formulaire exige un e-mail, alors que le contact principal de l'agence est WhatsApp.

---

## 4. SEO : ce que Google et WhatsApp voient vraiment

Point de départ : `docs/seo-prerendering-scoping.md`.

### 4.1 Mesuré

- **Une fiche vue sans JavaScript** (signature WhatsApp, Facebook, Googlebot) : titre « WeHome - Agence Immobilière Hybride au Maroc », description générique, `og:image=/og-image.png`. Rien du bien. Ce que dit la note de cadrage est **confirmé**.
- **Une fiche vue par un navigateur** (donc par Google après son deuxième passage) : le titre devient « Appartement Princesses — Princesses, Casablanca | WeHome », la description « … À louer sur WeHome. ». **Mais** `og:image`, `twitter:image`, `canonical`, JSON-LD ne sont **jamais** posés (voir `lib/pageMeta.ts` : il ne change que titre, description, `og:title`, `og:description`). Donc même après exécution du JavaScript, la carte de partage garderait l'image générique.
- `og:image` est un **chemin relatif** (`/og-image.png`). Le fichier existe (1 200 × 630, 134 Ko, bonne taille). *Ma lecture* : plusieurs lecteurs d'aperçu exigent une adresse complète ; à tester avec l'outil de débogage de Facebook avant de s'en remettre à cette image.
- **Titres** : seules la liste, les pages `/acheter` et `/louer` et la fiche ont un titre propre (l'accueil a le titre général, normal). Les **15 autres pages testées** (`/estimer`, `/publier`, `/network`, `/contact`, `/a-propos`, `/financement`, `/favoris`, `/agents`, `/partenaires`, `/services-pro`, `/weoffice`, les 4 pages légales) gardent ce même titre général, ainsi que les adresses inexistantes.
- **Sitemap** : `/sitemap.xml` renvoie `index.html` (statut 200, type `text/html`). **robots.txt** : idem. Lighthouse : « robots.txt invalide, 53 erreurs ».
- **Pages inexistantes** : toutes répondent **200** (jamais 404) avec le titre de l'accueil (« soft 404 »).
- **Langues** : les pages en anglais/chinois partagent la même adresse (`?lang=` ou choix mémorisé) ; aucun `hreflang`. L'attribut `lang` de la page change bien avec la langue choisie.
- **Pages de lieux** `/acheter/:ville/:quartier` : elles existent (le code dit « prêt pour le SEO »), mais ont le même défaut : titre mis à jour par JavaScript seulement, aucun texte propre, `h1` absent.
- La vérification Google Search Console est en place (`/google1f811b8017509b91.html`).

### 4.2 Ce que la note de cadrage ne dit pas encore

- La note parle de « **152 annonces aujourd'hui** ». L'API publique n'en sert que **29** (152 est le numéro de série le plus élevé, `WEH-…-0152`). *Ma lecture* : avec 29 pages, l'option **C (préparer les pages à la construction du site)** devient très peu coûteuse en temps de build ; l'option B (fonction à la volée) reste plus simple à tenir à jour. Dans les deux cas, l'effort de « 1 à 4 jours » semble réaliste.
- La note est datée du 29 décembre 2026, soit après la date de cet audit : à corriger.
- Il manque à la note : le sitemap est inexistant (pas seulement « à ajouter »), `og:image` relatif, pas de 404 réelle, titres génériques sur 12 pages.
- **Indexation réelle de wehome.ma dans Google** : je n'ai pas pu la mesurer (la recherche `site:` de mon outil n'a rien rendu d'utile). À lire dans Search Console, rubrique Pages.

### 4.3 Données structurées

Aucune sur le site (0 bloc JSON-LD sur toutes les pages testées). Concurrents : Sarouty (`RealEstateListing`, `BreadcrumbList`, `FAQPage`), Agenz (`RealEstateListing`, `ItemList`, `FAQPage`, `VideoObject`), Mubawab (`RealEstateListing` sur les fiches). Le prix, la surface et l'adresse de la fiche WeHome sont déjà dans l'API publique : rien à inventer côté données.

---

## 5. Contenu

### 5.1 Annonces : les comptes (API publique, 29 annonces)

| Défaut | Nombre sur 29 |
|---|---|
| Sans aucune photo | **1** (commerce de Tétouan, 80 000 000 MAD, 2 008 m², sans quartier, capture 09) |
| Moins de 5 photos | 2 (3 et 4 photos) |
| Photo hébergée sur `canva.com` (lien externe, peut disparaître) | 1 (`WEH-CASA-VENTE-VIL-0031`) |
| Sans prix | 0 |
| Surface principale à 0 (la surface construite est utilisée à la place) | 4 |
| Sans aucune surface | 0 |
| Sans nombre de salles de bains | 4 |
| Sans coordonnées GPS (donc absentes de la carte) | **26** |
| Sans quartier | 1 |
| Sans équipements (`features` vide) | 28 |
| Sans titre saisi (titre fabriqué : « Studio à Ferme Bretonne ») | 27 |
| Description de moins de 200 caractères | 4 (dont une phrase générique avec faute : « Decouvrez ce magnifique bien dans le quartier des princesses. ») |
| Date de création : exactement le 2026-01-01 | **17** |
| Répartition | 28 à Casablanca, 1 à Tétouan ; 16 locations, 13 ventes ; 1 seul agent (« Karim ») |

### 5.2 Textes faux, non traduits ou à corriger

**Traduction** (fichiers `fr.json` 760 clés, `en.json` 760, `zh.json` 650) :
- **110 clés absentes en chinois** (recherche de lieu, filtres avancés, formulaire « vendre » de l'accueil…) : le texte français s'affiche à la place.
- Pages **entièrement ou presque en français** quand on choisit l'anglais ou le chinois : `/services-pro` (42 lignes sur 115), `/weoffice` (21 sur 64), `/agents` (21 sur 52), une partie de l'accueil (« Extérieur sublimé », « Biens premium sélectionnés »…), `/contact` (le formulaire), `/financement` (boutons « Valider ma capacité… »).
- La fiche d'un bien contient du français en dur en anglais et en chinois : « Demander une visite », « Envoi en cours… », « Prendre rendez-vous », « Estimer votre financement », « Intéressé par ce bien ? ». `contact.tsx`, `services-pro.tsx`, `home.tsx` n'utilisent pas du tout le système de traduction.
- Les descriptions des annonces sont en français (normal : ce sont des données).

**Exemples de remplissage** : « Karim », « Zniber », « Karim Zniber » dans les champs de `/publier`, `/contact`, `/estimer` ; le numéro de WeHome (+212 6 53 53 51 56) comme exemple de numéro du visiteur sur `/publier` et `/contact`. Un visiteur peut croire que le champ est déjà rempli, ou saisir le numéro de l'agence.

**Incohérences** :
- L'accueil dit « Rejoignez la **liste d'attente** des agences partenaires », la page `/partenaires` dit « **Bientôt disponible** », et la page `/network` vend déjà des abonnements (Network Pro 149 MAD/mois au lieu de 299, Elite 299 au lieu de 599, « -50 % pour les 20 premiers membres »).
- « Réseau d'agents » : 1 seul agent publie.

### 5.3 Promesses que le produit ne tient pas (ou pas encore)

| Texte du site | Ce que j'ai mesuré |
|---|---|
| « Chaque bien… a été visité et mandaté par un agent. **Zéro annonce fantôme. Zéro doublon.** » (accueil) ; « Tous nos biens sont vérifiés, visités… » | Je n'ai trouvé **aucun doublon** (même type, quartier, prix, surface). Mais une annonce publiée n'a pas de photo, et 26 n'ont pas de coordonnées. *Ma lecture* : « visité » ne peut pas se prouver depuis le site ; un bien à 80 M MAD sans photo ni quartier contredit « vérifié avant publication ». |
| « **Distribution nationale** », « Tout le Maroc », « acheteurs… dans tout le Maroc » | 28 annonces sur 29 à Casablanca, 1 à Tétouan. |
| « Villes populaires : Rabat, Marrakech, Tanger, Agadir, Fès » | 0 bien dans chacune. |
| « Le **premier** réseau immobilier partagé du Maroc », « Le premier MLS privé », « Le MLS marocain se construit maintenant » | Un seul agent. Je n'ai pas pu comparer à d'autres acteurs ; *ma lecture* : « premier » est une affirmation à prouver ou à retirer. |
| « notre approche hybride **garantit des résultats** » (bandeau de fin d'accueil) | Une garantie de résultat que personne ne peut tenir. |
| « **Biens certifiés WeHome** » | « Certifié » n'est défini nulle part sur le site. |
| « Estimer mon bien **maintenant** » | C'est un rappel par un agent, pas un résultat immédiat. |
| « Network Pro : **l'agent IA** qui trouve des biens pour vos acheteurs » ; « Elite : badge agent vérifié, priorité sur les demandes » | Je n'ai pas pu vérifier ces fonctions (derrière une connexion). Non vérifié. |
| « Publiez votre bien **en 3 minutes** » | 14 champs + photos : voir 3.5. |

À noter, en bien : `docs/website-copy-changes.md` montre que les promesses chiffrées les plus risquées (« +500 leads/mois », « validation sous 48 h », « 3× plus attractives », « premiers leads dans la semaine ») ont déjà été retirées de la page agents. Il reste celles ci-dessus.

---

## 6. Comparaison avec Mubawab, Avito, Yakeey, Agenz, Sarouty

**Méthode et limites.** Pages publiques seulement, récupérées une fois avec `curl` (accueil, page de résultats « appartements à vendre à Casablanca », une fiche), avec un nom de client honnête (`WehomeAudit/1.0`), sans contourner rien. **Aucun site ne m'a bloqué.** Avito a répondu 500 à ma première adresse (une lettre accentuée mal codée de mon côté) ; la même adresse correctement codée a répondu 200. Je lis du HTML brut : je n'ai pas exécuté leur JavaScript, donc je ne peux pas juger la fluidité de leurs filtres ni de leur carte. Fiche Yakeey : non examinée (pas de lien lisible dans le HTML brut, la page est construite par JavaScript). Aucune mesure de vitesse chez eux.

| | Mubawab | Avito | Yakeey | Agenz | Sarouty | **WeHome** |
|---|---|---|---|---|---|---|
| Volume visible | « plus de 120 000 annonces » | 47 901 appartements à vendre | 1 530 appartements à vendre | 1 828 appartements à vendre à Casablanca | n/d | **29 (28 à Casablanca)** |
| Pages de résultats par ville/quartier | oui (`/fr/st/casablanca/appartements-a-vendre`) | par région | par type | oui, avec la ville et le nombre dans le titre | oui (`/acheter/casablanca/proprietes-a-vendre/`) | oui (`/acheter/casablanca/…`) mais titre posé par JavaScript |
| HTML lisible sans JavaScript | oui | oui | oui | oui | oui | **non** (page vide, titre générique) |
| Sitemap déclaré dans robots.txt | oui | oui | oui | oui | oui | **non** |
| Données structurées sur la fiche | `RealEstateListing` | aucune | (non examiné) | `RealEstateListing` + `VideoObject` + `BreadcrumbList` | `RealEstateListing` + `BreadcrumbList` | **aucune** |
| Image de partage propre à la fiche | oui | oui | n/d | oui (largeur 1 080) | oui | **non** (image générique relative) |
| Alerte / recherche sauvegardée | « Créer une alerte » | « Sauvegarder la recherche » | non repéré | « Créer une alerte » | non repérée | formulaire d'alerte seulement dans la demande de visite et `/contact` |
| Contact | WhatsApp sur chaque carte (128 mentions de WhatsApp dans la page de résultats) | « Afficher le numéro », WhatsApp | WhatsApp (81 mentions) | Appeler, WhatsApp, demander une visite, simuler un crédit | formulaire + téléphone | téléphone, WhatsApp, e-mail, RDV (sur la fiche, mais loin du haut) |
| Signes de confiance | « 1er site immobilier », nombre d'annonces | « numéro 1 » | « annonces vérifiées », conseillers | « annonces vérifiées » dans le titre avec le nombre | « annonces vérifiées avec photos HD », « n°1 » | « vérifiées avant publication », estimation par un agent, **mais sans preuve visible** (pas de n° de mandat, pas de date de vérification, pas d'avis) |

**Ma lecture** :
- WeHome ne peut pas gagner sur le volume (29 contre des milliers). Ce qu'il peut mieux faire que les cinq : une **fiche courte, vérifiée, avec un contact immédiat sur téléphone**, et la preuve de la vérification (date, photo du bien visité). Les cinq concurrents n'affichent pas ce niveau de preuve dans le HTML que j'ai lu.
- Ce qui manque à WeHome et que **tous les cinq ont** : pages lisibles par WhatsApp et Google, sitemap, et (pour quatre d'entre eux) des données structurées sur la fiche.
- Mubawab et Agenz affichent le nombre d'annonces dans le titre et la description des pages de résultats (« 1 828 annonces vérifiées »). WeHome pourrait faire de même (« 12 biens à vendre à Casablanca »).

---

## 7. Clés visibles dans le bundle public

Méthode : analyse du fichier `index-CcgT9Gau.js` servi par le site (décompressé), recherche de formats de clés connus et de noms de variables. **Aucune valeur n'est reproduite ici.**

| Nom (variable de build) | Usage | Visible dans le bundle | À restreindre ? |
|---|---|---|---|
| `VITE_SUPABASE_URL` | Adresse du projet Supabase (nvzpcyxmuzfycobppnfi…) : lecture des agents publics, envoi des demandes, photos, fonctions | oui (adresse, pas un secret) | non |
| `VITE_SUPABASE_ANON_KEY` (format « publishable » de Supabase, préfixe `sb_publishable_`) | Clé publique du navigateur pour : insérer des demandes (`leads`, `estimation_leads`, `partenaires_waitlist`), appeler 4 fonctions (`submit_search_need`, `record_buyer_alert_consent`, `request_visit`, `record_property_view`), lire `agents_public`, `agents`, `properties`, envoyer des photos (4 espaces de stockage : `agent-photos`, `agent-logos`, `property-photos`, `submission-photos`), appeler 2 fonctions d'IA (`generate-property-description`, `enhance-property-photo`) | oui | **La clé est faite pour être publique ; ce qui compte, ce sont les règles d'accès (RLS) de chaque table, espace de stockage et fonction.** À contrôler en priorité : (1) les 2 fonctions d'IA **exigent-elles une connexion ?** Sinon n'importe qui peut déclencher des appels payants ; (2) la table `agents` (le code fait `select("*")` sur `agents`) : colonnes privées exposées ? (3) `properties` : insertion/modification interdites aux anonymes ? (4) espaces de stockage : taille et type de fichier limités ? Je n'ai **pas** testé ces règles (voir section 8) |
| `VITE_GOOGLE_MAPS_API_KEY` (chaîne `AIza…`, 39 caractères) | Carte Google, recherche de lieux (liste des biens, éditeur d'annonce du tableau de bord) | oui | **Oui** : à limiter aux adresses `wehome.ma` et `www.wehome.ma` (restriction « référent HTTP ») et aux seules interfaces utilisées (Maps JavaScript, Places). Non testé de mon côté |
| `VITE_WEHOME_API_URL` | Adresse de l'API publique du CRM (`https://crm.wehome.ma`), valeur par défaut codée en dur | oui (adresse, pas un secret) | non |

**Aucune** clé secrète repérée : pas de `service_role`, ni de clé Stripe, AWS, GitHub, OpenAI, Anthropic, Sentry, Mapbox, Resend, ni d'identifiant Google OAuth. Aucune clé d'analyse.

Remarque de conception : le fichier `lib/wehome-api.ts` explique que les lectures de biens passent désormais par l'API du CRM (qui ne renvoie que des champs publics), mais que **les demandes, agents, estimations et le portail agent utilisent encore Supabase directement** depuis le navigateur. La clé restera donc dans le bundle tant que cette migration n'est pas terminée.

Par ailleurs, le plafond « un total par heure sur tous les formulaires publics » (`lib/formLimit.ts`) est une protection contre l'abus, mais permet aussi à un seul robot de **bloquer toutes les demandes réelles pendant une heure**. Il n'y a aucun contrôle anti-robot visible (pas de captcha) en dehors d'un champ piège caché.

---

## 8. Ce que je n'ai pas pu vérifier

- **Données de visiteurs réels** (vitesse vécue, taux de conversion, sources de trafic, indexation Google) : aucune donnée à lire. Les chiffres de vitesse sont de laboratoire.
- **Aperçu WhatsApp réel** : je lis le HTML que reçoit un robot, je n'ai pas envoyé de lien dans WhatsApp.
- **Règles d'accès Supabase (RLS), fonctions d'IA, restrictions de la clé Google** : pas testées, pour rester en lecture seule et ne pas dépenser de quota ni sonder des accès. À vérifier par la personne qui administre Supabase et Google Cloud.
- **La carte** : dans mon navigateur de test (sans carte graphique), les tuiles de la carte sont restées grises et une ressource a échoué (`net::ERR_FAILED`). Je **ne conclus rien** sur la clé Google à partir de cela. La mesure « 3 biens sur la carte sur 29 » est fiable.
- Les pages après connexion (espace agent, CRM, tableau de bord), l'envoi des formulaires, les e-mails de confirmation et d'alerte.
- Fiche Yakeey ; vitesse et comportement réel des cinq concurrents.
- Test avec de vrais téléphones (j'ai simulé un Pixel 7 à 380 px et un Moto G Power dans Lighthouse).

## Annexe : comment reproduire

- Lighthouse : `lighthouse <url> --form-factor=mobile` (version 13.9.1), 7 pages.
- Navigateur automatisé : Chrome 159 sans interface, écran 380 × 800 à densité ×2, requêtes d'écriture refusées.
- API publique relue : `GET https://crm.wehome.ma/api/v1/properties?limit=500` (29 annonces au 25/12/2026) et `GET /api/v1/geo/places` (lecture seule).
- Bundle : `https://www.wehome.ma/assets/index-CcgT9Gau.js` (peut changer au prochain déploiement).
