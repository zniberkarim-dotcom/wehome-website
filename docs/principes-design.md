# Principes de design du site WeHome

Six règles. Elles valent pour toute page du site public, et pour toute modification de page existante. Quand une règle gêne, on change la page, pas la règle.

## 1. Une chose à faire par écran

Chaque écran pose une seule question ou propose une seule action. Tout le reste est à un geste de distance, jamais en concurrence.

- La page d'accueil pose une question : « Où voulez-vous vivre ? ».
- Un écran de résultats montre un bien à la fois. La liste est un choix, pas un défaut.
- Un bouton principal par écran. Les autres actions sont des liens discrets.

## 2. On n'ajoute rien sans retirer quelque chose

Une page a un budget. Ce qui entre sort de la même page, ou d'une autre.

Budget de la page d'accueil, mesuré dans un vrai navigateur :

| Mesure                                  | Plafond   |
| --------------------------------------- | --------- |
| Mots visibles                           | moins de 120 |
| Éléments sur lesquels on peut cliquer   | moins de 30  |
| Hauteur de la page                      | moins de 3 écrans |

Toute page nouvelle ou modifiée est mesurée avant et après. Le rapport donne les deux chiffres. Un dépassement se justifie par écrit ou se corrige.

## 3. Le site s'adapte à la personne

La personne écrit comme elle parle ; le site comprend, et montre ce qu'il a compris.

- Un champ libre vaut mieux que six filtres. Ce qui a été compris est affiché, chaque élément se retire d'un geste.
- Ce qui n'a pas été compris est dit, mot par mot. On n'invente pas, on ne devine pas en silence.
- La langue, la taille de l'écran, le clavier, le doigt : tout fonctionne sans réglage. Les flèches du clavier et le balayage font défiler les biens.
- Lumière réduite, mouvement réduit, texte agrandi : respectés.

## 4. Des faits, pas de promesse, pas de superlatif

Le site dit ce qui est : un lieu, un prix, une surface, un nombre de chambres, une date.

- Pas de « meilleur », « exceptionnel », « unique », « idéal », « garanti ».
- Pas de verdict sur un prix. On donne le chiffre du bien, le chiffre du marché, le nombre d'annonces et la date ; la personne conclut.
- Un chiffre sans source fiable n'est pas affiché. La question qui le demande n'est pas posée non plus.

## 5. On montre des biens, pas nous-mêmes

La photo d'une page est la photo d'un bien en ligne, avec son lieu et un lien vers lui. Pas de photo d'illustration prise ailleurs, pas de vitrine de l'agence, pas de slogan.

- Si le bien de la photo n'est plus en ligne, on prend le suivant. S'il n'y en a plus, le fond est uni.
- Les lieux sont réels : trois biens en ligne aujourd'hui, pas une sélection figée.
- Les textes qui parlent de nous (mission, équipe, histoire) vivent sur leur page, à un clic, pas sur la page d'accueil.

## 6. Une page se termine, et rien ne s'ouvre tout seul

- Aucune fenêtre, aucun bandeau, aucun son, aucune vidéo ne démarre sans un geste de la personne.
- Le défilement a une fin : un pied de page calme, sur une ligne.
- Échap ferme ce qui s'est ouvert. Le bouton retour du navigateur revient à l'écran d'avant.
- Aucun formulaire n'est envoyé sans un bouton explicite et, quand la loi le demande, un consentement coché par la personne.

## Vérification avant de publier

1. Les quatre tailles d'écran : 1915 × 832, 1536 × 665, 390 × 844, 375 × 667. Le champ principal est visible sans défiler.
2. Mots, éléments cliquables, hauteur en écrans : avant et après.
3. Poids de la page et LCP sur téléphone (Lighthouse, profil mobile).
4. Contraste (texte normal 4,5 : 1 au moins), navigation au clavier, mouvement réduit.
5. Les trois langues : fr, en, zh.
6. Tests, contrôle de types et build au vert.
