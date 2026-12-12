# Traîneau Live

Suivi en direct du traîneau du Père Noël autour du monde, comme le suivi d'un livreur. On choisit sa ville, le jour et l'heure de son passage, et la carte montre où il se trouve, son prochain arrêt et le temps avant son arrivée.

Site 100 % statique : pas de build, pas de serveur, pas de Docker.

## Les fichiers

| Fichier                | Rôle                                                                               |
| ---------------------- | ---------------------------------------------------------------------------------- |
| `index.html`           | La page : en-tête, carte, carte de suivi, coin des parents, fenêtre de réglages    |
| `css/style.css`        | Tout le style (bleu nuit et or, version mobile sous 900 px)                        |
| `js/app.js`            | La carte (Leaflet), le calcul de la tournée, le suivi, la simulation, la neige     |
| `js/cities.js`         | Les villes : nom, pays, coordonnées, décalage horaire le 25 décembre, arrêt ou non |
| `data/world-110m.json` | Les contours des pays (Natural Earth, via le paquet `world-atlas`)                 |
| `favicon.svg`          | L'icône de l'onglet                                                                |

Leaflet, topojson-client et les polices sont chargés depuis des CDN publics (cdnjs, jsdelivr, Google Fonts).

## Lancer en local

Le site utilise des modules JavaScript et charge `data/world-110m.json`, il faut donc l'ouvrir via un petit serveur (un double-clic sur `index.html` ne suffit pas).

```bash
cd ~/Documents/traineau-live
```

```bash
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000. `Ctrl + C` pour arrêter.

## Mettre en ligne sur Vercel

### Option 1 : depuis le site de Vercel (sans terminal)

1. Créer un dépôt sur GitHub (ou GitLab) et y pousser ce dossier :

   ```bash
   cd ~/Documents/traineau-live
   git init
   git add .
   git commit -m "Traîneau Live"
   git branch -M main
   git remote add origin https://github.com/<ton-compte>/traineau-live.git
   git push -u origin main
   ```

2. Sur [vercel.com](https://vercel.com), « Add New… » → « Project », importer le dépôt.
3. Laisser **Framework Preset : Other**, aucune commande de build, dossier de sortie vide (la racine).
4. « Deploy ». Vercel donne une adresse en `https://traineau-live-xxx.vercel.app`. Chaque `git push` remet le site à jour.

### Option 2 : en ligne de commande

```bash
cd ~/Documents/traineau-live
```

```bash
npx vercel
```

Répondre aux questions (se connecter, nom du projet, garder les réglages proposés). Cela crée une version de prévisualisation. Pour la version publique :

```bash
npx vercel --prod
```

## Comment la tournée est calculée

- Le Père Noël suit la nuit d'est en ouest : il part des îles du Pacifique (Fidji), puis l'Asie, l'Europe, l'Afrique, les Amériques et Hawaï.
- Le monde est découpé en 24 tranches de 15° de longitude (une heure chacune). Dans chaque tranche, il fait ses arrêts en zigzag du nord au sud.
- Tout l'horaire est décalé pour qu'il arrive chez toi exactement à l'heure choisie. Il passe donc partout vers la même heure de la nuit.
- Il décolle du Pôle Nord 50 minutes avant le premier arrêt et y revient 50 minutes après le dernier.

Ajouter une ville : une ligne dans `js/cities.js`. Mettre `1` en dernière valeur pour qu'elle devienne aussi un arrêt de la tournée.

Les réglages (ville, jour, heure) sont gardés dans le navigateur de chaque visiteur (`localStorage`), rien n'est envoyé à un serveur.

## Crédits

Fond de carte : [Natural Earth](https://www.naturalearthdata.com/) via [world-atlas](https://github.com/topojson/world-atlas). Carte : [Leaflet](https://leafletjs.com/).
