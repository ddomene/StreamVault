<div align="center">

# 🎬 StreamVault

**Gestionnaire local de films et séries à voir avec une esthétique de plateforme de streaming**

<p align="center">
  <a href="README.md"><img src="assets/badges/lang-es.svg" alt="Español"></a>
  <a href="README.en.md"><img src="assets/badges/lang-en.svg" alt="English"></a>
  <a href="README.fr.md"><img src="assets/badges/lang-fr.svg" alt="Français"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.8%2B-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python 3.8+">
  <img src="https://img.shields.io/badge/FastAPI-0.110%2B-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI">
  <img src="https://img.shields.io/badge/Uvicorn-ASGI-499848?style=flat-square&logo=gunicorn&logoColor=white" alt="Uvicorn">
  <img src="https://img.shields.io/badge/BeautifulSoup4-Wikipedia_Parser-2B5B84?style=flat-square" alt="BeautifulSoup4">
  <img src="https://img.shields.io/badge/Stockage-100%25_Local-6366F1?style=flat-square" alt="100% Local">
  <a href="LICENSE"><img src="https://img.shields.io/badge/Licence-MIT-F59E0B?style=flat-square" alt="Licence MIT"></a>
</p>

</div>

---

## 📖 Présentation

**StreamVault** est une application web locale au design moderne inspiré des plateformes de streaming (Netflix, Prime Video, Disney+, Max), construite avec **FastAPI**, **Uvicorn** et **JavaScript natif**. Elle vous permet d'organiser votre liste de films et de séries à voir, de suivre précisément chaque saison et épisode visionné, d'importer des affiches locales et de récupérer automatiquement des listes complètes d'épisodes depuis **Wikipédia** — le tout stocké localement sur votre ordinateur, sans base de données externe ni compte cloud.

---

## ✨ Fonctionnalités principales

- **🖥️ Tableau de bord divisé en deux sections** :
  - **6 dernières séries ajoutées** avec compteur de saisons, d'épisodes vus et barre de progression automatique.
  - **6 derniers films ajoutés** avec bascule *À voir / Vu* en un seul clic.
- **📺 Gestion avancée des séries** :
  - Constructeur dynamique de saisons et d'épisodes lors de la création ou de la modification d'une série.
  - Vue détaillée avec suivi instantané des épisodes vus, édition rapide des titres en ligne, ajout rapide de saisons/épisodes et éditeur complet conservant l'état de visionnage.
- **🌐 Importateur automatique depuis Wikipédia** :
  - Collez un lien Wikipédia en **espagnol, anglais ou français** (page principale de la série ou page de la liste des épisodes).
  - Détecte et suit automatiquement les pages d'épisodes (*Anexo:Episodios de...* / *List of ... episodes* / *Liste des épisodes de...*), nettoie les guillemets et les notes de bas de page, et vous permet de sélectionner précisément les saisons ou épisodes à importer (en remplaçant ou en ajoutant aux existants).
- **🎞️ Catalogue de films** :
  - Ajout par titre, année de sortie, plateforme (`Netflix`, `Prime Video`, `Disney+`, `Max`, `Apple TV+`, `SkyShowtime`, `Filmin`, `Movistar Plus+`, etc.) et téléversement d'affiche locale avec aperçu immédiat (ou image par défaut si laissé vide).
- **🔎 Recherche globale et filtres par plateforme** :
  - Recherche en temps réel par titre, année ou plateforme et filtres rapides dans les vues *Séries* et *Films*.
- **💾 Persistance 100 % locale** :
  - Catalogue enregistré automatiquement dans `data/db.json` et affiches téléversées dans `static/uploads/`.
- **⚡ Démarrage en 1 clic** :
  - Script lanceur qui détecte et installe automatiquement les bibliothèques requises depuis `requirements.txt`, démarre le serveur local et ouvre l'application dans votre navigateur.

---

## 🚀 Démarrage en 1 clic (Recommandé)

Inutile d'installer les dépendances manuellement ou de saisir des commandes serveur.

### Windows
Double-cliquez sur **`start.bat`** à la racine du projet.

### Linux / macOS
Accordez les droits d'exécution la première fois, puis lancez le script :

```bash
chmod +x start.sh
./start.sh
```

### Multiplateforme (depuis le terminal)
```bash
python run.py
```

### Que fait le lanceur automatiquement ?
1. Détecte une installation valide de **Python 3.8+** (en privilégiant un environnement virtuel `.venv` ou `venv` s'il existe déjà).
2. Vérifie chaque bibliothèque listée dans `requirements.txt` et affiche son état (`[OK]`, `[FALTA]` ou `[UPDATE]`).
3. Installe automatiquement toute dépendance manquante via `pip` (et crée automatiquement un environnement virtuel local `.venv` si le Python du système est restreint).
4. Vérifie si StreamVault tourne déjà sur le port `8000` (ou choisit le prochain port libre s'il est occupé par une autre application).
5. Démarre **Uvicorn** et ouvre automatiquement **`http://127.0.0.1:8000`** dans votre navigateur par défaut dès que le serveur est prêt.

> **Options utiles de `run.py`** :
> - `python run.py --port 8080` — Lance l'application sur un port personnalisé.
> - `python run.py --no-browser` — Démarre le serveur sans ouvrir automatiquement le navigateur.
> - `python run.py --check-only` — Vérifie et installe uniquement les dépendances manquantes puis quitte.

---

## 🛠️ Installation manuelle

Si vous préférez configurer et démarrer le serveur manuellement :

1. **Clonez le dépôt** et accédez au dossier du projet :
   ```bash
   git clone https://github.com/ddomene/StreamVault.git
   cd StreamVault
   ```

2. **(Optionnel) Créez et activez un environnement virtuel** :
   ```bash
   python -m venv .venv
   # Windows :
   .venv\Scripts\activate
   # Linux / macOS :
   source .venv/bin/activate
   ```

3. **Installez les dépendances** :
   ```bash
   pip install -r requirements.txt
   ```

4. **Démarrez le serveur local avec Uvicorn** :
   ```bash
   uvicorn main:app --reload --host 127.0.0.1 --port 8000
   ```

5. **Ouvrez votre navigateur** sur 👉 **http://127.0.0.1:8000**

---

## 📚 Comment utiliser l'importateur Wikipédia

1. Ouvrez la fenêtre **Ajouter une série** (ou **Modifier les saisons et épisodes** sur une série existante).
2. Cliquez sur le bouton **Importer depuis Wikipédia**.
3. Collez le lien Wikipédia en espagnol, anglais ou français (page principale de la série ou liste des épisodes) et cliquez sur **Récupérer les épisodes**.
4. Cochez les saisons et épisodes souhaités, choisissez **Remplacer les actuels** ou **Ajouter aux existants**, puis cliquez sur **Importer les épisodes sélectionnés**.

---

## 📁 Structure du projet

```text
StreamVault/
├── assets/
│   └── badges/
│       ├── lang-es.svg         # Badge de langue Espagnol (drapeau + texte)
│       ├── lang-en.svg         # Badge de langue Anglais (drapeau + texte)
│       └── lang-fr.svg         # Badge de langue Français (drapeau + texte)
├── data/
│   └── db.example.json         # Modèle d'exemple (db.json est créé automatiquement en local)
├── static/
│   ├── css/
│   │   └── styles.css          # Feuille de style sombre et responsive de type streaming
│   ├── js/
│   │   └── app.js              # Logique SPA, modales, recherche, Drag & Drop et importateur Wiki
│   ├── uploads/                # Affiches locales de l'utilisateur (exclues du dépôt public)
│   └── index.html              # Interface web principale
├── main.py                     # Serveur FastAPI et endpoints REST
├── wiki_parser.py              # Extracteur sécurisé de saisons et d'épisodes depuis Wikipédia
├── run.py                      # Lanceur multiplateforme avec auto-installateur
├── start.bat                   # Lanceur 1-clic pour Windows
├── start.sh                    # Lanceur 1-clic pour Linux / macOS
├── requirements.txt            # Dépendances Python
├── LICENSE                     # Licence MIT
├── README.md                   # Documentation en espagnol
├── README.en.md                # Documentation en anglais
└── README.fr.md                # Documentation en français
```

---

## 🔌 API REST

FastAPI génère automatiquement une documentation interactive (Swagger UI) accessible à l'adresse **`http://127.0.0.1:8000/docs`** lorsque le serveur est actif.

| Méthode | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/dashboard` | 6 dernières séries, 6 derniers films et statistiques globales |
| `GET` | `/api/movies` | Liste complète des films triés par date de création |
| `POST` | `/api/movies` | Crée un nouveau film avec téléversement d'affiche optionnel |
| `PATCH` | `/api/movies/{movie_id}/toggle` | Bascule l'état *Vu / À voir* d'un film |
| `DELETE` | `/api/movies/{movie_id}` | Supprime un film du catalogue |
| `GET` | `/api/series` | Liste complète des séries avec saisons et épisodes |
| `POST` | `/api/series` | Crée une nouvelle série avec saisons, épisodes et affiche optionnelle |
| `PATCH` | `/api/series/{series_id}/episode` | Bascule l'état visionné d'un épisode précis |
| `PUT` | `/api/series/{series_id}/seasons` | Met à jour la structure complète des saisons et épisodes |
| `POST` | `/api/series/{series_id}/seasons` | Ajoute une nouvelle saison à une série |
| `DELETE` | `/api/series/{series_id}/seasons/{season_idx}` | Supprime une saison entière |
| `POST` | `/api/series/{series_id}/seasons/{season_idx}/episodes` | Ajoute un épisode à une saison |
| `PUT` | `/api/series/{series_id}/seasons/{season_idx}/episodes/{episode_idx}` | Modifie le titre ou l'état d'un épisode |
| `DELETE` | `/api/series/{series_id}/seasons/{season_idx}/episodes/{episode_idx}` | Supprime un épisode spécifique |
| `DELETE` | `/api/series/{series_id}` | Supprime une série complète |
| `POST` | `/api/wikipedia/episodes` | Extrait les saisons et épisodes depuis une URL Wikipédia |

---

## 🧰 Pile technologique

| Couche | Technologies |
| :--- | :--- |
| **Backend** | Python 3.8+, FastAPI, Uvicorn, Pydantic, python-multipart |
| **Extracteur Wikipédia** | Requests, BeautifulSoup4 |
| **Frontend** | HTML5, CSS3, JavaScript (Vanilla), Font Awesome 6, Google Fonts (Inter & Outfit) |
| **Stockage** | Fichier JSON local (`data/db.json`) et fichiers statiques (`static/uploads/`) |

---

## 📋 Prérequis

- **Python 3.8 ou supérieur** installé sur votre système.
- Un navigateur web moderne (Chrome, Edge, Firefox, Safari, Brave, etc.).
- Une connexion Internet est uniquement requise lors de la première installation des dépendances et pour importer des épisodes depuis Wikipédia.

---

## 📄 Licence

Ce projet est distribué sous **[Licence MIT](LICENSE)**.
