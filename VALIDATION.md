# Validation — 9 décembre 2026

## Réalisé et vérifié

- JavaScript : syntaxe valide, 12 tests de calcul et de transformation réussis.
- Ouverture de Genappe : parcours réels, tracés, symboles et distances. Le jeu initial renouvelé contient 67 fiches dans la boîte de recherche ; le filtre de rayon conserve celles qui passent réellement à moins de 10 km.
- Recherche en ligne autour de Namur : 32 parcours pédestres affichés avec le réglage de rayon de 10 km pendant l’essai.
- Vélo autour de Namur : 20 itinéraires et liaisons affichés ; la liaison « 32-36 » est explicitement distinguée d’une boucle complète.
- VTT autour de Namur : quatre parcours affichés, dont les parcours bleu et vert d’Erpent.
- Filtres : 5 à 10 km, boucles uniquement, réinitialisation. Comptage et tracés mis à jour.
- Fiche « Promenade Louis XI » : longueur 6,6 km, profil, D+ estimé à 60 m, rectangle vert sur fond blanc, accès proposé. Les chiffres proviennent du tracé et du modèle de terrain ; ils ne sont pas certifiés sur place.
- Contrôle visuel dans un cadre de largeur 390 px : navigation et fiche mobile lisibles, sans débordement horizontal constaté.
- Exports réellement téléchargés depuis la fiche vélo : GPX analysé comme XML, 43 points en coordonnées géographiques valides. Fiche HTML autonome contrôlée : SVG du tracé, aucun script ou ressource nécessaire à son affichage hors connexion.
- Recherche du lieu « Dinant » par Open-Meteo / GeoNames : résultats visibles avec pays et région ; sélection du résultat belge et recentrage confirmés.
- Clic direct sur la carte : zone mise à jour et recherche relancée autour du point choisi.
- Aucune erreur JavaScript attribuable à l’application observée dans la console pendant les contrôles.

## Limites de vérification

- La présentation mobile a été contrôlée dans une fenêtre embarquée de 390 × 844 px ; aucun iPhone physique n’a été utilisé.
- La géolocalisation précise dépend du navigateur et de son autorisation ; elle n’a pas été déclenchée dans l’environnement de contrôle.
- Le balisage, l’entretien des sentiers, les restrictions d’accès et les fermetures ne sont pas vérifiés sur le terrain.
- La couverture et la disponibilité des sources publiques restent variables. Les messages d’erreur et données absentes sont traités dans l’interface.

Les parcours et comptes observés sont datés et peuvent changer avec les sources.


# Mise à jour mobile — version 1.1

Corrections apportées :
- Carte et cartes de résultats conservées lorsque seuls les profils/D+ changent, au lieu de reconstruire les éléments interactifs à chaque réponse réseau.
- Fiche mobile modale avec verrouillage du fond, restitution du défilement et du focus à la fermeture, fond masqué aux lecteurs d’écran et parcours clavier contenu dans la fiche.
- Carte de hauteur stable `svh`, fiche adaptée à la hauteur dynamique `dvh`, valeurs de repli `vh` et prise en compte des zones sûres iPhone.
- Champs à 16 px sur mobile, commandes tactiles principales d’au moins 44 px, profils et titres sans débordement.
- Défilement à un doigt sur la carte mobile ; le zoom/déplacement de la carte utilise le geste à deux doigts de Leaflet. Le zoom par boutons reste disponible.
- Boutons pour rejoindre les résultats et retourner à la carte.
- Cache local facultatif : absence, refus, blocage ou absence de réponse ne bloquent plus l’application. Repli en mémoire puis vers le réseau.
- Fermeture du clavier après choix d’un lieu ; téléchargements laissés disponibles plus longtemps pour les navigateurs mobiles.

Vérifications effectuées :
- 20 tests automatiques réussis, dont huit sur le cache indisponible/bloqué et le cadrage mobile ; syntaxe des trois modules vérifiée.
- Contrôle dans le navigateur à des dimensions de 320 × 568, 375 × 667, 390 × 844, 844 × 390 et 1280 × 800.
- Aucune largeur excédentaire du document ou de la fiche constatée dans ces dimensions.
- Ouverture de fiche, hauteur visible, défilement interne, focus du bouton de fermeture, masquage du fond, restitution du focus et déverrouillage contrôlés.
- Filtres 5–10 km et boucles testés, résultat observé de 39 parcours autour de Genappe.
- Aucun message d’erreur attribuable à l’application observé pendant ces contrôles.

Limite : ces contrôles utilisent Chromium et des fenêtres embarquées de dimensions mobiles. Aucun essai sur iPhone physique, Safari natif, clavier iOS ou geste tactile réel n’a été réalisé. Les ajustements Safari/iOS ont été conçus avec des valeurs de repli ; ils ne constituent pas une certification sur tous les téléphones.


# Carte visible et réglages compacts — version 1.2, 10 décembre 2026

- PC : réglages sur trois lignes, titre d’introduction masqué visuellement, bouton de localisation compact avec nom accessible ; filtres détaillés en panneau flottant, fermable par bouton, clic extérieur ou Échap. À 1280 × 800, hauteur mesurée des réglages : 167 px ; hauteur de liste : environ 404 px. L’ouverture des filtres ne réduit pas la hauteur de la liste.
- Téléphone : sélection d’un parcours en fiche courte sous une carte fixée dans la partie supérieure. La carte reste interactive ; le défilement de la page sous-jacente reste verrouillé. La fiche est une région complémentaire à la carte, et non une boîte modale masquant celle-ci aux technologies d’assistance.
- Le bouton « Afficher les détails » ouvre les informations complètes dans une fiche de hauteur plafonnée à 65 % de l’écran, laissant au moins 120 px pour la carte. « Réduire la fiche » restaure le résumé. La caméra s’adapte à la zone réellement disponible et le bouton de recentrage porte sur le parcours sélectionné.
- Un clic sur une zone vide de la carte pendant la consultation mobile ne lance pas une nouvelle recherche par accident. La fermeture restitue la liste et sa position.
- Contrôles Chromium en fenêtres de 320 × 568, 375 × 667, 390 × 844 et 844 × 390, plus 1280 × 800 et 1280 × 600. Aucun débordement horizontal constaté.
- À 375 × 667 : environ 449 px de carte en mode résumé ; environ 233 px après ouverture des détails. À 320 × 568 : environ 198 px de carte avec les détails ouverts. En paysage 844 × 390 : environ 256 px de carte avec la fiche courte et 136 px en mode détaillé.
- Ouverture, réduction, zoom, recentrage et fermeture testés ; les informations de parcours restent présentes. Filtres 5–10 km et boucles testés, résultat observé de 39 parcours autour de Genappe. Aucun message d’erreur attribuable à l’application observé.
- Les 20 tests automatiques précédents passent. Les changements de disposition sont contrôlés par les interactions et mesures de navigateur décrites ci-dessus.

Limite inchangée : aucun essai sur iPhone physique ou Safari natif. Ces contrôles confirment les dispositions aux tailles testées, pas une certification sur tous les appareils.

# Version 2 — 28 décembre 2026

- Régression reproduite avant correction : des tronçons connectés présentés dans l’ordre A,C,B donnaient trois morceaux. Le nouveau moteur restitue un seul tracé sans arête ajoutée. Les vraies coupures restent séparées, y compris des coupures de 10 m. Un aller-retour déjà continu conserve ses deux passages.
- 43 tests automatisés réussis : projection, rayon, ordre des tronçons, embranchements, doublons, départ sur boucle, fermeture sur chemins existants, composition sans raccourci, absence de fausse intersection, bornes de calcul, couverture altimétrique, absence de montée entre morceaux indépendants, interpolation des altitudes, GPX séparés et symboles composites.
- Contrôle dans Chromium sur la prévisualisation : carte, pictogrammes agrandis, filtre 5–10 km avec boucles, ouverture/fermeture de fiche, calcul et choix de variantes, modèle de terrain de secours et sauvegarde locale de boucle.
- Composition réelle La Falise + Les Marais de la Dyle : trois variantes affichées d’environ 3,4 / 4,9 / 7,7 km, avec D+ estimés de 50 / 80 / 120 m lors du contrôle. Ces valeurs sont des observations datées des sources, pas des valeurs codées dans l’app.
- GPX de la variante d’environ 7,7 km réellement téléchargé depuis le navigateur, puis lu comme XML : un segment, 244 points, 244 altitudes et trois repères de jonction. Roadbook HTML également téléchargé.
- Couche Raquettes : 24 circuits affichés dans un rayon de 10 km autour du point d’essai public des Vosges (48, 6,9), dont Circuit du Brabant, L’Escargot Blanc et Les Balcons de La Bresse. Les autres disciplines hivernales sont filtrées. Le plafond de 100 résultats de la source reste signalé.
- Contrôles de disposition dans des iframes à 390 × 844 et 320 × 568 : absence de débordement horizontal constatée. En détail développé, environ 303 px de carte à 390 × 844 et 204 px à 320 × 568. La carte et la fiche restent accessibles simultanément.
- Le bouton de localisation affiche une position à la demande et une précision ; aucun suivi permanent n’est lancé.

Limites : pas d’essai sur iPhone physique, Safari natif, GPS de terrain ou à l’intérieur de Komoot. Le fichier GPX et ses altitudes ont été contrôlés ; le comportement d’un recalcul dans Komoot dépend de cette application. Les pictogrammes spécialisés absents d’OSM ou non reproductibles conservent leur description/référence. Aucune vérification de balisage, enneigement, accès ou ouverture sur le terrain.

- Contrôle final : une relation déclarée `roundtrip=yes` mais géométriquement ouverte n’est pas allongée par un retour automatique. L’écart est signalé, sa distance réelle conservée et elle ne passe pas le filtre des boucles fermées. Les compositions restent des cycles fermés.


## Navigation smartphone — version 2.1

- Contrôle dans Chromium via des cadres de 390 × 844, 320 × 568 et 844 × 390. Aucun débordement horizontal constaté pour la page et le panneau des filtres. Sur 390 × 844, la fiche courte laisse environ 509 px de carte (501 px pour une composition à plusieurs balises).
- Carte, liste et composition accessibles par une barre inférieure fixe. Ouverture/réduction de fiche, glissement réel vers le haut, fermeture explicite et Retour de l’historique contrôlés. Une consultation de Le Bois de Bérines restitue la liste à son défilement (911 px observés).
- Filtres 5–10 km + boucle appliqués : 21 résultats dans les données de contrôle. Fermeture par le Retour du navigateur testée ; clavier Tab et focus de fermeture disponibles. La disposition des filtres a été corrigée en une colonne sur téléphone.
- Sélection de La Falise et Les Marais de la Dyle, choix d’un départ sur la carte, retour au composeur, calcul des trois variantes et ouverture du tracé coloré contrôlés dans l’interface mobile. Les filtres restent accessibles depuis le composeur.
- Vérification sur ordinateur : liste, ouverture de fiche et commandes GPX/roadbook présentes. Aucun changement de source cartographique ou du moteur de GPX.
- Tests : les 43 régressions existantes et cinq cas supplémentaires pour distinguer tap/glissement, ignorer une diagonale horizontale et restaurer des états d’historique valides.

Limite : les cadres reproduisent les dimensions CSS, pas un appareil iOS physique. Le clavier virtuel, les barres natives de Safari et les performances d’un téléphone sur le terrain ne sont pas mesurés.


## Rayon réglable — version 2.1.1

- Le rayon est un curseur natif de 1 à 50 km, pas de 1 km. L’événement `input` actualise uniquement la valeur et le cercle ; `change` déclenche une recherche si le rayon a réellement changé. L’annulation du pointeur restitue le rayon actif.
- Contrôle dans Chromium sur cadre 320 × 568 : zone tactile du curseur haute de 44 px, largeur de page 320 px sans débordement. Ouverture d’un lien à 17 km correctement restaurée, glissement réel à 37 km puis flèche clavier à 36 km, valeur et paramètre `r` synchronisés. Affichage également contrôlé sur ordinateur.
- Les 48 tests existants passent. Aucun essai supplémentaire sur iPhone physique.

## Balise 2.2.0 — formes, export et combinaison tactile

- `npm run check` valide les modules et 67 tests. Les géométries d’essai couvrent un même trajet découpé différemment au retour, une boucle parcourue deux fois dans le même sens, des retours déjà fournis mais désordonnés, une boucle à accès commun, de vraies coupures, les sens uniques et les filtres.
- Les Balcons de La Bresse (VTT, OSM 13964440) passent de trois parties sur un seul réseau à une boucle de 12 835,62 m. Le calcul reprend 425,19 m d’arêtes existantes. Le contrôle avant déplacement du départ compare chaque arête au réseau de la source. Le GPX téléchargé lors de la mise au point contient une trace fermée, un segment, 604 points et 604 altitudes. La fiche indique 630 m de D+ estimé.
- Extrait de Genappe. Monument Prussien reprend 5,98 m réellement disponibles. La Mazerine, Messager de Bruxelles et Promenade 1815 restent ouverts de 1,98 m à 4,43 m avec mention de l’écart. Les tests de données reposent sur l’extrait du dépôt.
- Chromium, cadre de 390 × 844. La Falise puis Les Marais de la Dyle depuis la carte donnent trois choix de 3,4, 4,9 et 7,7 km. La fiche courte laisse 451 px de hauteur de carte. L’affichage de la variante de 7,7 km indique les changements aux km 2,3 et 5,4. Contrôle du retour à la sélection, du filtrage sans résultat compatible, de la réinitialisation puis du recalcul. Vignettes mesurées à 27 px sur 44 px tactiles.
- Réouverture locale sans paramètres après réglage à 9 km et sélection « Boucle avec aller-retour ». Les deux valeurs sont restaurées. Les liens directs précisent le lieu et l’activité.
- Limites des vérifications. Aucune importation dans Komoot ni sortie sur le terrain. Le cadre Chromium ne reproduit pas Safari sur un téléphone physique.

## Balise 2.3.0 — départ personnalisé, sens, favoris et GPS

- Vérification syntaxique et 79 tests. Couverture du déplacement du départ en milieu de segment ou à une jonction, de l’inversion, des altitudes, des restrictions, de la continuité, des repères colorés et des favoris. Tests des positions GPS ambiguës, éloignées et imprécises, du refus de permission, des retours tardifs et de l’arrêt.
- Chromium, cadre 390 × 844. Les Balcons de La Bresse, VTT 01. Départ déplacé depuis la fiche et par clic droit. L’inversion puis la modification du départ sont retrouvées après réouverture du favori. Le fichier téléchargé depuis la fiche restaurée a été analysé en XML. Une trace, un segment, 605 points avec 605 altitudes. Le premier et le dernier point sont identiques au nouveau départ. Un point a été inséré sur le segment retenu. Retrait du favori contrôlé.
- Deux positions GPS **simulées** sur la boucle permettent de contrôler le déplacement du point, la mise à jour des distances, la carte plein écran, la suspension du recentrage par glissement, le bouton Recentrer et la sortie par Arrêter. Le simulateur est exclu de la publication.
- Aucun test de position réelle, de réception en forêt, d’appui long sur iPhone physique ou d’import dans une application tierce. Les résultats d’un GPS réel dépendent du navigateur, de l’appareil et de la réception.

## Version 2.4.0 — 29 décembre 2026

- `npm run check` réussit avec 91 tests, dont 12 nouveaux sur les parcours linéaires, les raccords et la composition.
- Sur Chromium, fiche de la liaison Abbaye – Centre Sportif (VLV6) dans une fenêtre de 390 × 844 px. L’aller affiche 4 km, l’aller-retour 7,9 km, le retour 4 km. Aucune largeur excédentaire.
- Sur les données de Genappe du dépôt, VLV6 et Autour de l’Abbaye donnent une boucle de 9 225 m avec 3 252 m d’accès emprunté dans chaque sens. À Bousval, La Falise, Les Marais de la Dyle, Arichot, Le Point du Jour et Le Tour de Bousval donnent trois circuits de 9,4, 15,1 et 24,2 km. Chaque circuit utilise les cinq tracés et produit un seul segment GPX.
- Les essais synthétiques distinguent les carrefours des croisements sans sommet commun. Une coupure de 36 m reste bloquée sans raccord utilisable. Quand le chemin de liaison est disponible, son point intermédiaire est conservé.
- Ces essais ne couvrent ni un téléphone physique, ni un import dans Komoot, ni le balisage sur le terrain.

## Version 2.4.1 — 29 décembre 2026

- 94 tests automatisés réussis. Les essais de suivi couvrent le pictogramme d’un parcours simple, les changements de section, le sens inversé, les liaisons et la position incertaine.
- Dans Chromium, simulation GPS du passage du losange vert à l’anneau bleu et d’une précision dégradée. Sur des largeurs de 320, 375 et 390 px, les pictogrammes SVG mesurent 50 px dans un cadre de 56 px et le bandeau ne déborde pas. Essais sans téléphone physique.

## Version 2.5.0 — 30 décembre 2026

- `npm run check` réussit avec 109 tests dont 15 nouveaux. Les cas couvrent les sentiers parallèles, croisements, sens inversé, balisages superposés, données manquantes, repères GPS, altitude partielle et anciennes sauvegardes.
- Sur la boucle de 9,39 km de Bousval reconstruite depuis les données du dépôt, les cinq balisages sont retrouvés, y compris un passage de 63 m partagé entre trois parcours. Inverser l’ordre de réception des sources donne le même résultat.
- Douze contrôles complémentaires dans Chromium sur le lecteur XML et IndexedDB. Les essais incluent le GPX 1.0 avec préfixe, le GPX 1.1, le rejet des entrées invalides, la migration locale, le réexport et la suppression ciblée après 13 enregistrements.
- Essai de la fiche sur 375 px de large. Import du parcours VLV6 puis renommage et rechargement. Import VTT des Balcons de La Bresse sur une carte centrée sur Genappe. Le n° 01 est reconnu sur les 12,8 km. Après inversion, rechargement et export, les 604 coordonnées et leurs 604 altitudes concordent avec la source inversée dans un unique segment. Refus explicite d’un GPX à deux segments disjoints.
- Ces tracés de référence proviennent des mêmes données OSM que la recherche. Les taux de correspondance ne permettent pas de prédire le résultat d’un enregistrement GPS bruité. Aucun essai en randonnée ou sur iPhone physique.
