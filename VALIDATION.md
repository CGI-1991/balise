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
