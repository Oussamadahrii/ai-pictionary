# AI Pictionary

Un jeu éducatif pour enfants : on dessine un mot imposé, et une IA essaie de deviner le dessin en
temps réel. Le modèle tourne entièrement dans l'application, sans serveur.

> Projet en cours de construction. Le pipeline de données (Phase 1) est terminé ; l'entraînement et
> l'application arrivent ensuite.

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

### Reproduire le dataset

Prérequis : Python 3.11 et environ 6 Go d'espace disque. Depuis la racine du repo, sous Windows :

```powershell
python -m venv ml\.venv
ml\.venv\Scripts\Activate.ps1
pip install -r ml\requirements.txt

python ml\src\download_data.py     # idempotent : ignore les fichiers déjà présents
python ml\src\preprocessing.py     # écrit ml\data\processed\quickdraw_50.npz
```

Lancer les tests :

```powershell
cd ml
pytest
```
