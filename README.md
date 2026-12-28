# Balise — version 2.1

Carte de découverte de parcours balisés, application statique en français, sans compte applicatif et sans API payante pour l’usage personnel non commercial.

**Site : https://cgi-1991.github.io/balise/**  
**Code : https://github.com/CGI-1991/balise**

## Explorer

Le **rayon de recherche** se règle de **1 à 50 km, par pas de 1 km**, avec un curseur. La valeur et le cercle changent pendant le glissement ; la recherche des parcours se déclenche au relâchement. Le rayon exact est conservé dans le lien de la page.

Rechercher un lieu ou déplacer la carte puis choisir **Rechercher ici**. Les déplacements et touchers sur une zone vide ne relancent plus la recherche. Un toucher sur un tronçon partagé ouvre le choix des parcours proches ; les vignettes de balisage s’espacent selon le zoom. Sélectionner une fiche pour consulter le tracé et le relief. Sur téléphone, la carte reste visible au-dessus de la fiche courte ou détaillée ; fermer la fiche restitue la liste et sa position.

- **Rando / trail** utilise les parcours pédestres d’OpenStreetMap : cela ne certifie pas leur praticabilité en trail.
- **Raquettes** utilise la couche hivernale Waymarked Trails, en conservant les relations `piste:type=hike` et l’ancienne valeur `snowshoe`. Aucun itinéraire n’est inventé lorsque la zone est peu renseignée. Les fermetures, l’enneigement et les risques locaux ne sont pas contrôlés.
- Vélo et VTT conservent leurs sources dédiées. Une liaison points-nœuds reste identifiée comme telle.
- Les filtres distance et D+ ont deux curseurs et des champs numériques. Le maximum est inclusif. Les extrémités « 200 + km » et « 6 000 + m » signifient l’absence de plafond pour l’exploration. Les D+ inconnus peuvent être conservés ou exclus explicitement.
- Forme, continuité, réseau, revêtement dominant connu, difficulté renseignée, gestionnaire et recherche par nom/référence complètent les filtres. Une information manquante reste « non renseignée », sans déduction de facilité ou d’accessibilité.

## Navigation sur smartphone

Trois destinations restent accessibles au pouce en bas de l’écran : **Carte**, **Parcours** et **Ma boucle**. La carte et la liste gardent leur état, sans recharger les données à chaque bascule. La liste retrouve sa position après la consultation d’une fiche ou un changement d’onglet. Le lieu courant reste visible dans l’en-tête.

La fiche s’ouvre en format court au-dessus de la barre de navigation : tracé complet, distance, D+, ajout à la sélection et GPX restent accessibles. Toucher **Détails et roadbook** ou glisser la poignée vers le haut ouvre les informations. Un glissement vers le bas réduit la fiche, puis la ferme. Les glissements latéraux et les petits mouvements sont ignorés. Le bouton **Retour** du navigateur ferme la fiche ou les filtres avant de quitter la vue. Le panneau des filtres possède sa fermeture, son compteur de résultats et une action de validation persistante ; le focus clavier y reste contenu.

Le mode paysage partage la carte et la fiche sur deux colonnes. Les tailles tiennent compte des zones réservées du téléphone et des préférences de réduction des animations. La recherche d’un lieu masque temporairement les commandes secondaires lorsqu’elle a le focus pour laisser de la place au clavier. Ces dispositions ont été contrôlées dans Chromium ; un essai Safari/iPhone physique reste nécessaire.

## Composer une boucle

1. Dans **Explorer**, utiliser le bouton **+** de deux ou trois parcours partageant réellement des tronçons.
2. Ouvrir **Ma boucle** et, si souhaité, choisir le départ sur la carte.
3. Choisir **Proposer mes boucles**. L’app propose jusqu’à trois variantes, dans l’intervalle de distance choisi. Les profils sont calculés puis le filtre D+ est appliqué aux variantes calculées.
4. Sélectionner une variante pour voir le tracé complet, coloré par balisage, et les repères numérotés des changements. Toucher une ligne du roadbook cadre le morceau correspondant.
5. Exporter le GPX et le roadbook HTML ou enregistrer la boucle sur cet appareil.

Les variantes sont des cycles du graphe des chemins sélectionnés, et non une fusion des fichiers bout à bout. Les seules intersections visuelles des lignes ne créent pas de jonction. La recherche est bornée (60 000 arêtes source, 7 000 visites de recherche de cycles, jusqu’à trois résultats et 200 km) et n’est pas exhaustive. Un accès à la boucle peut être repris à l’aller et au retour, exclusivement sur les chemins des sources ; sa distance est incluse et indiquée. Les parcours imposant explicitement un sens unique ne sont pas combinés par cette version.

Les jonctions reposent sur les coordonnées des données cartographiques ; elles ne certifient ni les restrictions d’accès ni la praticabilité sur place. Les sens non renseignés ne sont pas inférés. Les boucles enregistrées (10 au maximum) restent dans le stockage de ce navigateur : ni compte ni synchronisation entre appareils. Pour partager une composition, transmettre son GPX et son roadbook. Le hash de la page ne contient pas la géométrie des compositions.

## GPX et continuité

Le moteur conserve une séquence source déjà continue, y compris les aller-retours. Sinon, il remet les tronçons en ordre et dans le bon sens par connectivité réelle. Il ne relie pas deux extrémités par une ligne droite pour masquer une coupure. Une boucle annoncée dans OSM dont la géométrie reste ouverte est signalée ; aucun retour supplémentaire n’est imposé. Les variantes proposées par le composeur sont toujours des boucles fermées.

Lorsqu’un parcours reste constitué de plusieurs morceaux, l’export global est refusé et chaque morceau peut être téléchargé séparément. Cela évite de transmettre à une application qui concatène les segments un GPX donnant des diagonales entre des composants indépendants.

Les GPX continus contiennent **une trace avec un seul segment**, les altitudes disponibles et, pour une composition, des points de repère de changement de balisage. Dans Komoot, privilégier l’import du **tracé d’origine** : un recalcul par Komoot peut modifier l’itinéraire. L’intégrité du fichier ne garantit pas le comportement de tous les modes d’import des autres applications.

## Relief

Le profil est échantillonné dans l’ordre du tracé réparé, séparément pour chaque morceau. Source prioritaire : les échantillons de terrain de Waymarked Trails. Sur sélection, export ou demande explicite, un secours utilise **Copernicus GLO-90 / Open-Meteo**, par lots d’au plus 100 coordonnées, avec au plus environ 800 intervalles par tracé et mise en cache des réponses. Sa résolution de 90 m limite la précision des petites variations de terrain.

Les profils partiels restent visibles avec leur couverture. Le D+ global reste absent si moins de 98 % de la longueur est couverte. Les cumuls utilisent un seuil de 5 m et un arrondi à 10 m ; les morceaux ne créent pas de montée artificielle entre leurs altitudes respectives. Aucune valeur manquante n’est remplacée par zéro. Le modèle de secours dépend du réseau et de sa disponibilité.

## GPS et roadbook

**Ma position GPS** ajoute la position et un cercle de précision sans remplacer la zone de recherche ni le parcours sélectionné. La position est datée et s’actualise uniquement sur nouvelle demande. L’autorisation du navigateur est nécessaire. Cette version ne propose ni suivi permanent, ni alerte de sortie, ni instructions virage par virage.

Le roadbook HTML garde le schéma du parcours complet, les couleurs des morceaux, les kilomètres et les changements de balisage, ainsi que le relief disponible. Il fonctionne sans fond de carte et sans connexion ; les symboles OSM standards sont intégrés en SVG. Un pictogramme spécialisé ne disposant pas de rendu local peut dépendre de l’image Waymarked Trails ; sa référence et sa description textuelle restent présentes.

## Sources et limites

- Itinéraires et balisages : **© contributeurs OpenStreetMap, ODbL 1.0**, via [Waymarked Trails](https://waymarkedtrails.org). Les symboles standards sont générés depuis [`osmc:symbol`](https://wiki.openstreetmap.org/wiki/Key:osmc:symbol), avec formes superposées et texte. Les autres symboles peuvent utiliser le rendu de la source. Une forme non reconnue n’est pas remplacée par une autre balise supposée.
- Fond de carte : tuiles OpenStreetMap, affichage normal, attribution visible, cache HTTP, aucune prélecture ni téléchargement de zone. [Politique des tuiles](https://operations.osmfoundation.org/policies/tiles/).
- Recherche de lieux : [Open-Meteo / GeoNames](https://open-meteo.com/en/docs/geocoding-api), uniquement sur soumission, au plus cinq résultats, réponses mises en cache.
- Relief de secours : [Copernicus GLO-90 / Open-Meteo](https://open-meteo.com/en/docs/elevation-api), usage personnel non commercial sans clé.
- Leaflet 1.9.4, BSD 2-Clause, distribué dans `dist/vendor/` avec sa licence.

Cent itinéraires au maximum sont renvoyés par requête Waymarked Trails ; les grandes zones ne sont donc pas exhaustives. Les détails sont chargés quarante par quarante. Pour les raquettes, la limite de la couche hivernale peut inclure d’autres sports qui sont ensuite exclus. Les distances affichées correspondent à la géométrie reconstruite ; la longueur annoncée par la source reste dans les détails. Distance jusqu’au tracé et accès proposé ne désignent pas nécessairement un parking ou le départ officiel.

Les réponses sont mises en cache dans IndexedDB pendant sept jours ; le refus du stockage n’empêche pas l’exploration en ligne. L’extrait `dist/data/genappe.json` n’est utilisé qu’à proximité immédiate de son centre, dans un rayon de 10 km et pendant sept jours. Un extrait périmé n’alimente plus le cache des détails. Le renouvellement par `scripts/fetch-seed.py` est une action volontaire, pas une collecte planifiée.

## Développer et publier

Le site est dans `dist/`, sans compilation ni dépendance npm. Node.js **22 ou plus récent** suffit aux contrôles et au serveur local :

```bash
git clone https://github.com/CGI-1991/balise.git
cd balise
npm run check
npm run dev
```

Ouvrir http://127.0.0.1:5173. Aucun `npm install` n’est nécessaire. Un accès `file://` ne charge pas les modules JavaScript : utiliser HTTP ou HTTPS.

| Fichier | Rôle |
| --- | --- |
| `dist/app.js` | Carte, recherche, navigation, filtres, cache et GPS |
| `dist/core.js` | Données des parcours, filtres de base et export GPX |
| `dist/geometry.js` | Réparation, connectivité, parcours de graphe |
| `dist/composer.js` | Cycles, variantes et changements de balisage |
| `dist/elevation.js` | Échantillonnage, profils, altitudes et cumuls |
| `dist/symbols.js` | Lecture et représentation des symboles OSM |
| `dist/panels.js` | Fiches, graphiques et roadbooks HTML |
| `dist/v2.css` | Présentation des commandes et pictogrammes |
| `dist/navigation.js`, `dist/smartphone.css` | Vues mobiles, historique, gestes et disposition au pouce |
| `tests/` | Régressions sur continuité, composition, relief et exports |

Une modification intégrée à `main` déclenche le workflow `.github/workflows/pages.yml` : vérifications, tests, puis publication de `dist/` sur GitHub Pages. Les tâches sont bornées à cinq minutes et l’artefact de publication conservé un jour. Une publication en échec laisse la dernière version réussie en ligne. Cette copie GitHub est indépendante de l’ancien hébergement ChatGPT Sites.

Les observations de contrôle et les limites de vérification figurent dans `VALIDATION.md`.
