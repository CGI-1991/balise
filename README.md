# Balise — version 2.5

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

### Forme du parcours

Balise mesure la part de la distance parcourue dans les deux sens avant de déplacer le départ. Ce sont des seuils de classement propres à l’application.

- **Boucle** en dessous de 25 %, **boucle avec aller-retour** de 25 % à moins de 70 %, **aller-retour** à partir de 70 %. Les deux passages comptent dans le pourcentage. Deux chemins parallèles très proches peuvent être confondus. Cette approximation ne change aucun point du GPX.
- Pour une trace continue d’au moins 300 m, un écart final limité à 20 m et à 1 % de la distance permet de reconnaître la forme avec une mention de l’écart. Le fichier reste ouvert à cet endroit.
- **Tracé à vérifier** pour une coupure, des coordonnées invalides, une boucle annoncée et restée ouverte ou une arrivée proche mais incertaine (au moins 500 m de parcours, écart de 250 m et de 5 % maximum). Les autres trajets ouverts sont **linéaires**.

La dernière zone recherchée, le rayon, l’activité, le tri et les filtres permanents sont mémorisés dans le navigateur. Les paramètres du lien sont prioritaires. Le gestionnaire local, le texte libre et la sélection temporaire sont exclus. Un point GPS affiché ponctuellement ne remplace pas la recherche. Une recherche « Autour de moi » est mémorisée à trois décimales dans les préférences. La navigation reste utilisable quand le stockage est bloqué.

## Navigation sur smartphone

Trois destinations restent accessibles au pouce en bas de l’écran : **Carte**, **Parcours** et **Ma boucle**. La carte et la liste gardent leur état, sans recharger les données à chaque bascule. La liste retrouve sa position après la consultation d’une fiche ou un changement d’onglet. Le lieu courant reste visible dans l’en-tête.

La fiche s’ouvre en format court au-dessus de la barre de navigation : tracé complet, distance, D+, combinaison, suivi GPS et export restent accessibles. Toucher **Détails du parcours** ou glisser la poignée vers le haut ouvre les informations. Un glissement vers le bas réduit la fiche, puis la ferme. Les glissements latéraux et les petits mouvements sont ignorés. Le bouton **Retour** du navigateur ferme la fiche ou les filtres avant de quitter la vue. Le panneau des filtres possède sa fermeture, son compteur de résultats et une action de validation persistante ; le focus clavier y reste contenu.

Le mode paysage partage la carte et la fiche sur deux colonnes. Les tailles tiennent compte des zones réservées du téléphone et des préférences de réduction des animations. La recherche d’un lieu masque temporairement les commandes secondaires lorsqu’elle a le focus pour laisser de la place au clavier. Ces dispositions ont été contrôlées dans Chromium ; un essai Safari/iPhone physique reste nécessaire.

## Composer une boucle

1. Choisir un parcours puis **Combiner sur la carte**. La carte montre en transparence les parcours chargés et filtrés qui rejoignent la sélection à un point commun ou par une courte liaison. On peut aussi commencer par **Ma boucle → Choisir sur la carte**.
2. Toucher une ligne ou sa vignette. En cas de superposition, préciser le parcours dans la liste. Une variante s’ouvre directement si le calcul aboutit. Les distances permettent de basculer entre les variantes. Fermer la fiche pour ajouter un parcours supplémentaire, jusqu’à cinq ou annuler le dernier ajout.
3. **Ma boucle** conserve le réglage du départ et la sélection par **+**. Les intervalles de distance et de D+ s’appliquent aux variantes. Une sélection encore ouverte est conservée pour ajouter les parcours manquants. Chaque variante utilise une portion de chacun des deux à cinq parcours choisis.
4. **Détails du parcours** affiche les changements de balisage. Toucher un repère de la fiche pour cadrer la section correspondante. Le GPX reste accessible directement. **Informations et fiche hors ligne** contient le téléchargement du récapitulatif HTML.

Les variantes sont des cycles du graphe des chemins sélectionnés, et non une fusion des fichiers bout à bout. Les seules intersections visuelles des lignes ne créent pas de jonction. La recherche est bornée (60 000 arêtes source, 14 000 visites de recherche de cycles, jusqu’à trois résultats et 200 km) et n’est pas exhaustive. Un accès à la boucle peut être repris à l’aller et au retour, exclusivement sur les chemins des sources ; sa distance est incluse et indiquée. Les contraintes de sens sont contrôlées selon l’activité. Pour la marche, le sens automobile seul sur les rues ordinaires est distingué des [restrictions piétonnes](https://wiki.openstreetmap.org/wiki/Key:oneway:foot). Une restriction explicite reconnue empêche la combinaison.

Les jonctions reposent sur les coordonnées des données cartographiques ; elles ne certifient ni les restrictions d’accès ni la praticabilité sur place. Les sens non renseignés ne sont pas inférés. Les boucles enregistrées restent dans le navigateur, sans compte ni synchronisation entre appareils. Pour partager une composition, transmettre son GPX et son roadbook. Le hash de la page ne contient pas la géométrie des compositions.

## GPX et continuité

Sur un parcours linéaire continu, **Aller**, **Retour** et **Aller-retour** changent ensemble la carte, le départ, le relief, le suivi et le fichier GPX. Le demi-tour apparaît une seule fois dans le segment unique. En présence d’une restriction de sens reconnue, seul le sens source est proposé.

- Si de petites branches empêchent une chaîne continue, Balise cherche le plus long des plus courts chemins entre extrémités. L’axe retenu doit couvrir au moins 75 % du réseau. Les branches omises sont limitées à 500 m par arête du graphe compact et 1 500 m au total. La fiche signale ces omissions. Cette sélection géométrique ne garantit pas la variante officielle.
- Pour réparer une coupure ou composer avec un linéaire, Balise peut emprunter jusqu’à **150 m par raccord**, mesurés sur un autre itinéraire chargé de la même activité, entre des points partagés. Ces liaisons sont en tirets gris sur la carte et incluses dans le GPX. Leur cumul est limité à 500 m et à 20 % de la longueur initiale pour une réparation, ou de la longueur finale pour une composition. Aucun nouveau service de routage n’est nécessaire.
- Une simple proximité ou un croisement visuel ne suffit pas. Si la chaîne reste discontinue, le téléchargement est bloqué.


Le moteur conserve une séquence source déjà continue, y compris les aller-retours. Sinon, il remet les tronçons en ordre et dans le bon sens par connectivité réelle. Pour une boucle déclarée dans OSM dont les chemins forment déjà un réseau connecté contenant un cycle, il reprend les petites portions nécessaires aux retours et passages communs. Les jonctions impaires sont appariées par les plus courts chemins de la source, puis parcourues en une boucle unique. Aucun raccord à vol d’oiseau n’est ajouté. La carte, la distance, le relief et le GPX utilisent tous cette même géométrie corrigée.

Les reprises automatiques sont limitées à 20 % de la longueur et 1 500 m, avec au plus 12 jonctions impaires et 20 000 arêtes. Les relations à sens unique explicite et les réseaux points-nœuds ne sont pas corrigés par reprise en sens inverse. Lorsque la source énumère déjà les deux passages en désordre, le moteur teste leur remise en ordre avant de proposer des reprises supplémentaires. En l’absence de déclaration de boucle, la reprise est limitée à une impasse courte sur un circuit comportant deux jonctions impaires (maximum 8 % et 400 m), hors grands itinéraires et liaisons identifiées. Une simple ligne ouverte n’est pas refermée artificiellement. Les composants réellement séparés restent signalés : le GPX unique est indisponible si un enchaînement fiable ne peut pas être reconstitué. L’interface ne propose plus d’export par morceaux.

Exemple de régression : **Les Balcons de La Bresse**, relation OSM **13964440**. Trois morceaux issus d’un même composant deviennent une boucle de **12,836 km**, avec **425 m** de passages repris sur les chemins existants. La longueur officielle annoncée est 13 km. Cette reconstruction géométrique ne certifie pas le sens de balisage ou l’état du terrain.

Les GPX continus contiennent **une trace avec un seul segment**, les altitudes disponibles et, pour une composition, des points de repère de changement de balisage. Dans Komoot, privilégier l’import du **tracé d’origine** : un recalcul par Komoot peut modifier l’itinéraire. L’intégrité du fichier ne garantit pas le comportement de tous les modes d’import des autres applications.

## Relief

Le profil est échantillonné dans l’ordre du tracé réparé, séparément pour chaque morceau. Source prioritaire : les échantillons de terrain de Waymarked Trails. Sur sélection ou export, le secours automatique utilise **Copernicus GLO-90 / Open-Meteo**, par lots d’au plus 100 coordonnées, avec au plus environ 800 intervalles par tracé et mise en cache des réponses. Sa résolution de 90 m limite la précision des petites variations de terrain.

Les profils partiels restent visibles avec leur couverture. Le D+ global reste absent si moins de 98 % de la longueur est couverte. Les cumuls utilisent un seuil de 5 m et un arrondi à 10 m ; les morceaux ne créent pas de montée artificielle entre leurs altitudes respectives. Aucune valeur manquante n’est remplacée par zéro. Le modèle de secours dépend du réseau et de sa disponibilité.

## Mes parcours et import GPX

Le cœur de l’en-tête ouvre **Mes parcours**. Choisir l’activité puis **Importer un GPX**. La trace est enregistrée automatiquement sur cet appareil si le stockage est disponible. Les favoris et boucles combinées s’ajoutent avec le cœur de la fiche. Le menu **•••** permet de renommer ou supprimer une entrée.

- Le lecteur reconnaît les traces GPX (trk) et itinéraires (rte) XML, y compris les espaces de noms GPX 1.0 et 1.1. Limites de 15 Mo et 60 000 points. Les segments successifs doivent partager leur extrémité. Les points isolés, déclarations d’entités et fichiers discontinus sont refusés. Les points successifs identiques sont dédoublonnés. Le GPX réexporté conserve le chemin et ses altitudes exploitables. Les heures, extensions, capteurs, métadonnées et repères personnels du fichier ne sont pas archivés.
- La recherche utilise l’activité sélectionnée et les zones traversées par le GPX, indépendamment de la carte courante. Elle sollicite Waymarked Trails sur un maximum de huit emprises et de 60 fiches supplémentaires, en plus des données déjà chargées. Le fichier reste dans le navigateur. Les cartes et pictogrammes utilisent les sources habituelles. Pour un GPX dépourvu de profil, **Estimer le relief** permet d’envoyer des points échantillonnés à Open-Meteo.
- La détection compare les directions et les distances le long du chemin. Elle privilégie les portions communes continues. Le seuil usuel de 80 m descend à 40 m sur des segments très proches avec au moins trois arêtes consécutives et s’adapte aux tracés très courts. Un même chemin peut porter plusieurs balisages. Un seul est affiché par section. Les correspondances restent des estimations et ne garantissent pas la présence des panneaux ni leur sens de lecture.
- Le pourcentage indique la longueur du GPX associée à un balisage connu. Les sections sans correspondance sont en pointillés gris et portent la mention « Suivre le GPX ». En cas d’indisponibilité, de limite atteinte ou si on choisit **Ouvrir sans attendre**, le résultat peut être partiel. Le tracé reste utilisable même sans balisage identifié.
- Les données sont stockées dans IndexedDB, séparément du cache temporaire. La première ouverture reprend les anciens favoris et boucles, puis retire l’ancienne collection seulement après copie complète. Il n’y a plus de plafond applicatif de dix boucles. L’espace disponible dépend du navigateur. Effacer les données du site peut supprimer les parcours. Garder les fichiers originaux et exporter les tracés importants.

## Départ, sens et favoris

- Ouvrir un parcours, puis **Détails du parcours → Déplacer le départ** et toucher le tracé. Un appui long sur la carte, si le navigateur le reconnaît, ou un clic droit effectue aussi cette opération. Elle est réservée aux circuits fermés. Le point est projeté sur le segment choisi. Un toucher éloigné est refusé. La lettre **D** indique le départ.
- **Inverser le sens** retourne une trace continue, sauf restriction de sens reconnue. Les flèches représentent l’ordre de la trace. Les panneaux et restrictions sur le terrain restent prioritaires. Le profil, les changements de balisage et le GPX suivent le nouvel ordre. **Rétablir** revient à la version ouverte initialement.
- Toucher le cœur dans la fiche pour conserver le parcours, et le cœur dans l’en-tête pour retrouver les favoris, y compris les boucles déjà enregistrées. Les changements de départ et de sens d’un favori sont conservés dans le navigateur. Les tracés mémorisés restent un instantané. Un profil manquant peut être recalculé à la réouverture d’un favori selon les données disponibles. Les favoris dépendent du stockage local, sans synchronisation entre appareils. Ils ne constituent pas une carte hors ligne.
- Le lien de recherche ne contient ni le nouveau départ ni l’inversion. Pour transmettre le parcours modifié, exporter son GPX.

## GPS et fiche de parcours

**Ma position GPS** affiche une position ponctuelle. **Suivre** dans la fiche d’un tracé continu lance le suivi GPS sur une carte en plein écran. Le navigateur doit autoriser la localisation. Le point bleu indique la position reçue et le cercle sa précision. Un déplacement manuel suspend le recentrage. Toucher **Recentrer** pour le réactiver ou **Arrêter** pour quitter.

Le bandeau de suivi affiche le pictogramme de la fiche. Pour une composition, il suit la section en cours. Avant la première position fiable, « Départ » indique la première balise. En cas de doute, « Dernière » désigne la dernière balise repérée. Un tireté signale une liaison cartographiée.

La progression est projetée sur le tracé. La distance restante et le prochain changement de balisage d’une composition sont masqués si la position est trop imprécise, éloignée ou ambiguë. Le bandeau indique l’écart quand la position est suffisamment précise. Une position vieille de 30 secondes est retirée. Le suivi est suspendu quand le document est masqué et reprend à son retour. Garder la page visible et l’écran allumé. Le suivi ne fournit ni guidage virage par virage, ni alerte sonore, ni enregistrement de l’historique GPS. L’affichage du fond de carte demande les tuiles de la zone visible.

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
| `dist/app.js` | Carte, recherche, navigation, filtres et cache |
| `dist/outing.js`, `dist/follow.js` | Départ, sens, profil, repères et suivi GPS |
| `dist/library.js`, `dist/favorites.js` | Bibliothèque locale et reprise des anciens favoris |
| `dist/gpx.js` | Lecture des imports et reconnaissance des balisages |
| `dist/core.js` | Données des parcours, filtres de base et export GPX |
| `dist/linear.js`, `dist/links.js` | Sens des linéaires, micro-variantes et liaisons cartographiées |
| `dist/geometry.js` | Réparation, connectivité et reprise minimale des passages communs |
| `dist/composer.js` | Cycles, variantes et changements de balisage |
| `dist/elevation.js` | Échantillonnage, profils, altitudes et cumuls |
| `dist/symbols.js` | Lecture et représentation des symboles OSM |
| `dist/panels.js` | Fiches, graphiques et roadbooks HTML |
| `dist/v2.css` | Présentation des commandes et pictogrammes |
| `dist/navigation.js`, `dist/smartphone.css` | Vues mobiles, historique, gestes et disposition au pouce |
| `tests/` | Régressions sur continuité, composition, relief et exports |

Une modification intégrée à `main` déclenche le workflow `.github/workflows/pages.yml` : vérifications, tests, puis publication de `dist/` sur GitHub Pages. Les tâches sont bornées à cinq minutes et l’artefact de publication conservé un jour. Une publication en échec laisse la dernière version réussie en ligne. Cette copie GitHub est indépendante de l’ancien hébergement ChatGPT Sites.

La fixture `tests/fixtures/la-bresse-mtb-13964440.json` provient de [Waymarked Trails](https://mtb.waymarkedtrails.org/api/v1/details/relation/13964440?locale=fr), données © contributeurs OpenStreetMap, ODbL 1.0.

Les observations de contrôle et les limites de vérification figurent dans `VALIDATION.md`.
