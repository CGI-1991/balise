# Balise

Carte de découverte de parcours balisés, sans compte propre à l’application, sans API payante et sans serveur applicatif. Interface en français, adaptée aux téléphones.

**Site : https://cgi-1991.github.io/balise/**  
**Code : https://github.com/CGI-1991/balise**

## Modifier et publier

Le code du site est dans `dist/` : `index.html` pour la page, `app.js` pour les interactions, `core.js` pour les calculs et les données, `compat.js` pour la compatibilité et le cache, et les fichiers CSS pour la présentation. `vendor/` contient Leaflet avec sa licence. `tests/` contient les tests automatiques.

Pour une petite modification, ouvrir un fichier sur GitHub, cliquer sur le crayon, modifier puis enregistrer sur `main`. Le workflow `.github/workflows/pages.yml` vérifie le JavaScript et les tests, puis publie uniquement `dist/` sur GitHub Pages. L'onglet **Actions** permet de suivre le résultat. Une publication qui échoue laisse la dernière version réussie en ligne.

Pour travailler localement :

```bash
git clone https://github.com/CGI-1991/balise.git
cd balise
npm run check
python3 -m http.server 8000 --directory dist
```

Ouvrir http://localhost:8000. Node.js 22 ou plus récent sert aux contrôles ; Python 3 sert ici uniquement au serveur local. Aucun `npm install` n'est nécessaire. Dans Codex, sélectionner ce dépôt et demander les changements ; le déploiement suit les commits intégrés à `main`.

Cette copie est indépendante de l'ancien hébergement ChatGPT Sites : ses modifications ne se synchronisent pas avec celui-ci. La première visite sur le nouveau domaine utilise un nouveau cache de navigateur ; l'ancien cache n'est pas transféré. Les anciens liens de parcours peuvent être repris en gardant leur partie après `#` derrière la nouvelle adresse du site.

## Utilisation

Ouvrir le site, cliquer sur un lieu ou utiliser la recherche, choisir un rayon et une activité. Les filtres portent sur la distance totale, le dénivelé connu, les boucles et la présence d’une indication de balisage. Cliquer sur un tracé ou une fiche. Les fiches HTML téléchargées se consultent sans Internet ; leur tracé est schématique, sans fond de carte. L’export GPX est facultatif.

## Hébergement

Le dossier `dist/` contient un site statique sans compilation ni dépendance npm. Il fonctionne sur tout hébergement statique HTTPS, notamment GitHub Pages. Un accès via `file://` ne permet pas de charger les modules JavaScript : utiliser un hébergement HTTP.

L’application dépend de services publics gratuits : fond OpenStreetMap, API Waymarked Trails et recherche de lieux Open-Meteo / GeoNames. Pas de clé ni compte supplémentaire. Une disponibilité permanente n’est pas garantie par ces services. Le lien facultatif pour rejoindre un accès ouvre Google Maps, sans l’intégrer dans l’application.

## Données et limites

- Itinéraires, longueurs, balisages et profils : OpenStreetMap via Waymarked Trails. Réutilisation des données sous ODbL 1.0. Attribution et liens présents dans l’interface, les exports GPX et les fiches.
- Le jeu initial `dist/data/genappe.json` est un petit extrait daté obtenu de la même API pour une ouverture immédiate. Il sert uniquement au voisinage exact du centre de Genappe et pour un rayon de 10 km maximum, pendant sept jours ; ensuite la source en ligne est interrogée. Les autres zones sont interrogées à la demande.
- « Balisage renseigné » signifie un symbole, une description ou une indication explicite de signalisation dans OSM. Cela ne garantit ni entretien ni contrôle récent. Un simple numéro de référence ne suffit pas. Les parcours proposés ou explicitement non balisés sont exclus du filtre par défaut.
- La sélection de la zone utilise une boîte englobante, puis la distance réelle au segment de parcours pour filtrer le rayon. Les fiches indiquent la distance au tracé, pas au départ officiel. L’accès proposé n’est ni un parking ni une garantie d’accès routier.
- Au plus 100 itinéraires sont renvoyés par requête Waymarked Trails. L’interface l’indique quand la limite est atteinte. Quarante fiches sont chargées à la fois, puis les suivantes à la demande. Les grandes traversées sont masquées par défaut.
- Les profils suivent l’ordre des tronçons du parcours. Ils sont masqués si la géométrie n’est pas continue ou si moins de 98 % de sa longueur est couverte. Le D+ est une estimation issue du modèle de terrain de Waymarked Trails, avec seuil de 3 m et arrondi à 10 m. Les données manquantes ne deviennent pas zéro.
- Les profils des 16 parcours les plus proches sont chargés progressivement ; un filtre D+ ou un tri D+ déclenche le chargement des profils des autres fiches chargées. Les profils de plus de 150 km ne sont pas calculés.
- « Course » utilise les itinéraires pédestres : ce n’est pas une certification trail. Les liaisons points-nœuds cyclables sont identifiées comme liaisons et ne sont pas présentées comme boucles complètes.
- Les données consultées sont mises en cache dans IndexedDB pendant sept jours. Aucun compte, publicité ou outil de mesure d’audience. La géolocalisation n’est demandée qu’après action de l’utilisateur.

## Services et règles d’usage

- Tuiles OpenStreetMap : affichage normal, attribution visible, cache HTTP du navigateur, aucune prélecture ni téléchargement de zone. Politique : https://operations.osmfoundation.org/policies/tiles/
- Open-Meteo / GeoNames : recherche uniquement sur soumission explicite, résultats mis en cache et cinq résultats au maximum. Usage personnel non commercial, sans clé : https://open-meteo.com/en/docs/geocoding-api
- API : https://github.com/waymarkedtrails/waymarkedtrails-api
- Leaflet 1.9.4, BSD 2-Clause, distribué localement dans `dist/vendor/` avec sa licence.

## Vérification

`npm run check` : syntaxe JavaScript et tests de projection, géométrie, rayon, balisage, valeurs manquantes, profil et export GPX. Aucun paquet à installer. Les contrôles navigateur portent sur les recherches, filtres, fiches, profils et exports. Les observations détaillées sont conservées dans `VALIDATION.md`.

Le script `scripts/fetch-seed.py` permet de renouveler volontairement le petit extrait initial. Ce n’est pas une collecte automatique récurrente.


## Utilisation sur smartphone

En écran étroit, faites défiler la page à un doigt ; utilisez deux doigts pour zoomer/déplacer la carte ou les boutons de zoom. « Voir les parcours » rejoint la liste, et « Carte » revient au tracé. Les fiches s’ouvrent au-dessus de la page, avec défilement interne ; leur fermeture restitue votre position. Les champs sont dimensionnés pour éviter le zoom automatique des navigateurs iOS. La consultation continue de fonctionner si le stockage local est refusé, sous réserve de l’accès aux données en ligne.


## Carte et fiche simultanées

Sur téléphone, sélectionner un parcours affiche sa fiche courte sous la carte. « Afficher les détails » ouvre les informations, « Réduire la fiche » rend davantage de place à la carte, et la croix restitue la liste. La carte peut être déplacée à un doigt pendant la consultation d’un parcours ; un toucher sur une zone vide n’y modifie pas la zone de recherche. Hors sélection, le défilement de page reste à un doigt et le déplacement de la carte à deux doigts.

Sur PC, les réglages sont regroupés sur trois lignes. Les filtres détaillés s’ouvrent en panneau flottant et n’enlèvent pas de hauteur à la liste.
