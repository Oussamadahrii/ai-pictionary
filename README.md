# AI Pictionary

Un jeu éducatif pour enfants : on dessine un mot imposé, et une IA essaie de deviner le dessin en
temps réel. Le modèle tourne entièrement dans l'application, sans serveur.

> Projet en cours de construction. Les données, l'entraînement et l'export web du modèle
> (Phases 1 à 3) sont terminés ; l'application arrive ensuite.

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
