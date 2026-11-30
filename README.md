# AI Pictionary

Une petite plateforme éducative pour enfants : on dessine, et une IA devine le dessin en temps
réel. Le modèle tourne entièrement dans l'application, sans serveur.

> Projet en cours de construction. Le pipeline ML, l'application et ses activités (Phases 1 à 5)
> sont terminés ; la CI, le déploiement web et l'APK Android arrivent ensuite.

<p align="center">
  <img src="docs/accueil.png" alt="Accueil : une tuile par activité" width="260" />
  &nbsp;&nbsp;
  <img src="docs/dessin-libre.png" alt="Dessin libre : l'IA reconnaît une maison à 100 %" width="260" />
</p>

## Pipeline de données

Le modèle apprend sur [Quick, Draw!](https://github.com/googlecreativelab/quickdraw-dataset), un
dataset Google de dessins 28×28 en niveaux de gris. Le projet retient **50 catégories** faciles à
dessiner, listées avec leur nom français dans [ml/categories.txt](ml/categories.txt).

| Jeu | Images | Par classe |
|---|---:|---:|
| Entraînement | 400 000 | 8 000 |
| Validation | 50 000 | 1 000 |
| Test | 50 000 | 1 000 |

Chaque classe contribue autant que les autres, malgré des fichiers bruts allant de 118 000 à
340 000 dessins. Le tirage utilise une seed fixe : relancer le pipeline redonne le même dataset.

![Exemples de dessins par catégorie](ml/reports/examples.png)

L'[exploration](ml/notebooks/01_exploration.ipynb) mesure aussi le format exact des images (dessin
mis à l'échelle sur 26 px, centré sur sa boîte englobante, bords anticrénelés). L'application devra
reproduire ce format pour que ses prédictions restent fiables.

## Modèle

Un petit CNN Keras ([ml/src/model.py](ml/src/model.py)), pensé pour tourner dans un navigateur ou
sur un téléphone :

- 3 blocs convolutifs (2 × Conv 3×3 → BatchNorm → ReLU, puis MaxPooling), 32 → 64 → 128 filtres ;
- GlobalAveragePooling, Dropout 0,3, Dense softmax sur 50 classes ;
- **294 000 paramètres** (environ 1,1 Mo en float32).

L'augmentation (rotation ±11°, translation ±1,4 px, léger dézoom) est appliquée dans le pipeline
`tf.data` et non dans le modèle : le modèle exporté reste simple à convertir pour TensorFlow.js.

| Jeu de test (50 000 dessins) | Score |
|---|---:|
| Accuracy top-1 | **93,0 %** |
| Accuracy top-3 | **97,3 %** |

![Courbes d'apprentissage](ml/reports/learning_curves.png)

Les courbes d'entraînement et de validation restent proches : pas de surapprentissage. L'arrêt
anticipé garde le meilleur epoch (18 sur 23). Les erreurs les plus fréquentes sont des formes
réellement ambiguës, souvent par paires symétriques :

![Confusions les plus fréquentes](ml/reports/most_confused.png)

L'[analyse du modèle](ml/notebooks/02_training.ipynb) détaille la matrice de confusion, les
dessins mal classés et la confiance du modèle. Avec la règle du jeu (mot cible en top-1 avec une
confiance ≥ 0,6), environ 90 % des dessins du test seraient validés.

<details>
<summary>Matrice de confusion complète</summary>

![Matrice de confusion](ml/reports/confusion_matrix.png)

</details>

## Export web (TensorFlow.js)

[ml/src/export.py](ml/src/export.py) convertit le modèle en *graph model* TensorFlow.js : un
graphe d'inférence figé, où chaque Conv + BatchNorm + ReLU est fusionné en une seule opération.
Trois précisions de poids sont comparées. Elles sont exécutées par le vrai moteur TF.js
([benchmark Node](ml/benchmark/benchmark.mjs)) sur 5 000 dessins du jeu de test :

| Variante | Taille | Top-1 | Top-3 | Même top-1 que Keras | Latence |
|---|---:|---:|---:|---:|---:|
| float32 | 1 159 Ko | 92,50 % | 96,98 % | 100 % | 1,9 ms |
| float16 | 587 Ko | 92,52 % | 96,98 % | 99,94 % | 1,8 ms |
| **uint8** | **302 Ko** | 92,58 % | 96,94 % | 99,62 % | 1,8 ms |

<sub>Latence : médiane d'une prédiction sur un dessin, backend WASM sous Node 22. Les écarts
d'accuracy entre variantes sont du bruit à l'échelle de 5 000 images.</sub>

La quantification uint8 divise la taille par 4 sans perte mesurable : **c'est la version retenue
pour l'application**. La concordance de 100 % en float32 confirme que la conversion reproduit
exactement le modèle Keras. Les modèles et [labels.json](ml/models/tfjs/labels.json) (ordre des
classes, noms anglais et français, article) sont dans [ml/models/tfjs/](ml/models/tfjs/).

## Application

Ionic React + TypeScript (strict) + Vite, avec Capacitor pour Android. L'enfant dessine au doigt
ou à la souris, et une mascotte commente en direct à partir du top-3 du modèle (« Je vois… un chat ?
Ou peut-être une pomme ? », puis « Je sais ! C'est un chat ! »).

```
traits (Pointer Events) → preprocess.ts → image 28×28 → TF.js (WebGL) → top-3 → phrase de l'IA
```

- **Dessin** ([DrawingCanvas.tsx](app/src/components/DrawingCanvas.tsx)) : Pointer Events (souris,
  doigt et stylet avec une seule API), points intermédiaires récupérés via `getCoalescedEvents()`.
  Le dessin est stocké comme une liste de traits dans un reducer pur, ce qui rend « Annuler » trivial.
- **Inférence en direct** ([liveGuesser.ts](app/src/ml/liveGuesser.ts)) : au plus une prédiction
  toutes les 300 ms pendant le dessin, tenseurs libérés avec `tf.tidy()`, réponses périmées ignorées.
- **Chargement léger** : seuls les modules TF.js nécessaires à l'inférence sont importés
  (core, converter, backends WebGL et CPU).

### Les activités

| Activité | Principe |
|---|---|
| 🎨 **Dessin libre** | On dessine ce qu'on veut ; l'IA commente en direct. |
| ⏱️ **Devine mon dessin** | 6 mots imposés, 20 secondes chacun. Manche gagnée si l'IA place le mot en premier avec au moins 60 % de confiance ; 10 points par seconde restante. Récapitulatif des 6 dessins et de ce que l'IA a cru voir, meilleur score sauvegardé. |
| 📚 **Apprends les mots** | Un mot avec son article (« une pomme »), lu à voix haute, à dessiner sans chrono. Indices pour les mots que le modèle confond le plus. |
| 🌍 **Dessine en anglais** | Le mot est donné et prononcé en anglais ; la traduction est révélée quand l'IA reconnaît le dessin. |
| ⭐ **Ma progression** | Mots appris en français et en anglais, meilleur score, badges. |

<p align="center">
  <img src="docs/jeu.png" alt="Devine mon dessin : une manche perdue, l'IA a cru voir une carotte" width="220" />
  &nbsp;
  <img src="docs/anglais.png" alt="Dessine en anglais : lightning, en français un éclair" width="220" />
  &nbsp;
  <img src="docs/progression.png" alt="Ma progression : compteurs et badges" width="220" />
</p>

Chaque activité a sa logique dans un **reducer pur** ([game.ts](app/src/game/game.ts),
[practice.ts](app/src/words/practice.ts), [progress.ts](app/src/progress/progress.ts)). Le temps
n'y est jamais lu : la page envoie des actions `tick`, ce qui permet de tester une partie entière
en quelques millisecondes. La progression est partagée entre les écrans par un Context React et
sauvegardée avec Capacitor Preferences (stockage natif sur Android, `localStorage` sur le web).
La vibration de victoire (Capacitor Haptics) n'est active que dans l'app mobile.

### Un prétraitement vérifié contre le dataset

Le point critique d'un tel projet : l'image envoyée au modèle doit ressembler exactement à celles de
l'entraînement. [preprocess.ts](app/src/ml/preprocess.ts) redessine donc les **traits vectoriels**
en 28×28 (et non les pixels de l'écran), comme Google l'a fait pour produire le dataset.

Pour le vérifier, on rastérise avec ce code TypeScript 10 000 tracés Quick, Draw! dont on connaît
l'image officielle, puis on les compare pixel par pixel et on mesure l'accuracy du modèle sur les
**9 349 dessins jamais vus à l'entraînement** ([check-preprocess.ts](app/scripts/check-preprocess.ts)) :

| Rendu | Corrélation avec l'image officielle | Top-1 | Top-3 |
|---|---:|---:|---:|
| Images officielles du dataset | — | 92,95 % | 97,29 % |
| Trait 1 px, dessin 26 px | 0,799 | 73,73 % | 89,15 % |
| Trait 2 px, dessin 26 px | 0,943 | 86,19 % | 95,33 % |
| Trait 3 px, dessin 26 px | 0,816 | 62,37 % | 84,37 % |
| **Trait 1,4 px, dessin 25 px (retenu)** | **0,995** | **92,50 %** | **97,04 %** |

Un mauvais réglage du trait fait perdre jusqu'à 30 points d'accuracy sans aucune erreur visible :
l'app « marcherait », mais mal. Le réglage retenu reproduit le rendu officiel presque pixel pour
pixel, et le modèle s'y comporte comme sur les vraies images du dataset.

### Une partie entière testée de bout en bout

Le test Playwright [game.spec.ts](app/e2e/game.spec.ts) joue et **gagne** une vraie partie de
« Devine mon dessin » dans Chrome (format téléphone). À chaque manche, il lit le mot imposé et
rejoue à la souris un vrai dessin Quick, Draw! de ce mot. Toute la chaîne est donc vérifiée :
Pointer Events, canvas, prétraitement, modèle TF.js, règles du jeu, écran de fin et record
enregistré dans la progression.

Les 50 dessins rejoués ([drawings.json](app/e2e/fixtures/drawings.json), 15 Ko) sont choisis par
[build-e2e-drawings.ts](app/scripts/build-e2e-drawings.ts) parmi les dessins **jamais vus à
l'entraînement**, et reconnus par l'app avec au moins 90 % de confiance : le test reste fiable
quel que soit le tirage des mots.

### Lancer l'application

Prérequis : Node 22.22 ou plus récent.

```powershell
cd app
npm install
npm run dev                # http://localhost:5173

npm run test:unit          # Vitest : prétraitement, règles du jeu, progression, phrases de l'IA…
npm run test:e2e           # Playwright (npx playwright install chromium la première fois)
npm run lint
npm run build
```

Après un nouvel export du modèle, `npm run sync-model` recopie le modèle uint8 et `labels.json` dans
`app/public/model/` (un test vérifie que les deux copies restent identiques). Pour rejouer la
vérification du prétraitement : `python ml/src/download_strokes.py`, puis
`npm run check:preprocess` dans `app/`.

## Reproduire le pipeline ML

Prérequis : Python 3.11 et environ 6 Go d'espace disque. Depuis la racine du repo, sous Windows :

```powershell
python -m venv ml\.venv
ml\.venv\Scripts\Activate.ps1
pip install -r ml\requirements.txt

python ml\src\download_data.py     # idempotent : ignore les fichiers déjà présents
python ml\src\preprocessing.py     # écrit ml\data\processed\quickdraw_50.npz
python ml\src\train.py             # ~1 h 30 sur CPU, écrit ml\models\quickdraw_cnn.keras
python ml\src\evaluate.py          # métriques et figures dans ml\reports\
```

`python ml\src\train.py --limit 20000 --epochs 2` lance un entraînement rapide pour vérifier
l'installation.

Export TensorFlow.js et benchmark (Node 22 requis) :

```powershell
# tensorflowjs s'installe sans ses dépendances : l'une d'elles n'existe pas sous Windows
pip install -r ml\requirements-export.txt
pip install --no-deps tensorflowjs==4.17.0

python ml\src\export.py            # ml\models\tfjs\ + échantillon de test pour le benchmark
cd ml\benchmark
npm install
npm run benchmark                  # écrit ml\reports\export_benchmark.json
```

Lancer les tests :

```powershell
cd ml
pytest
```
