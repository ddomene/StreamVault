<div align="center">

# 🎬 StreamVault

**Local movies & TV series watchlist manager with a streaming-platform aesthetic**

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
  <img src="https://img.shields.io/badge/Storage-100%25_Local-6366F1?style=flat-square" alt="100% Local">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square" alt="MIT License"></a>
</p>

</div>

---

## 📖 Overview

**StreamVault** is a local web application with a sleek streaming-platform interface (inspired by Netflix, Prime Video, Disney+, and Max) built with **FastAPI**, **Uvicorn**, and **Vanilla JavaScript**. It lets you organize your movies and TV series watchlist, track every watched season and episode, upload local cover posters, and import complete episode lists directly from **Wikipedia** — all stored locally on your machine with no external databases or cloud accounts.

---

## ✨ Key Features

- **🖥️ Split Two-Section Dashboard**:
  - **Latest 6 added series** displaying season count, watched episode tally, and an automatic progress bar.
  - **Latest 6 added movies** with one-click *Pending / Watched* status toggling.
- **📺 Advanced Series Management**:
  - Dynamic season and episode builder when creating or editing a series.
  - Detail view with instant episode completion toggles, inline title editing, quick season/episode creation, and a bulk season editor that preserves each episode's watched status.
- **🌐 Automatic Wikipedia Episode Importer**:
  - Paste any **Spanish, English, or French Wikipedia** link (either the main series page or its list of episodes).
  - Automatically follows episode list sub-pages (*Anexo:Episodios de...* / *List of ... episodes* / *Liste des épisodes de...*), cleans quotes and footnote citations, and lets you select individual seasons or episodes to import (either replacing or appending to existing ones).
- **🎞️ Movies Catalog**:
  - Add movies with title, release year, streaming platform (`Netflix`, `Prime Video`, `Disney+`, `Max`, `Apple TV+`, `SkyShowtime`, `Filmin`, `Movistar Plus+`, etc.), and local poster upload with live preview (or an automatic fallback poster if left blank).
- **🔎 Global Search & Platform Filters**:
  - Real-time search by title, year, or platform, plus quick platform filter pills in both *Series* and *Movies* views.
- **💾 100% Local Persistence**:
  - Data is automatically saved to `data/db.json` and uploaded cover images are stored in `static/uploads/`.
- **⚡ 1-Click Startup**:
  - Built-in launcher script that detects and installs any missing libraries from `requirements.txt`, starts the local server, and opens the web app in your browser automatically.

---

## 🚀 1-Click Quick Start (Recommended)

No need to manually install dependencies or type server commands.

### Windows
Double-click **`start.bat`** in the project root folder.

### Linux / macOS
Grant execute permission the first time and run it:

```bash
chmod +x start.sh
./start.sh
```

### Cross-Platform (from terminal)
```bash
python run.py
```

### What does the launcher do automatically?
1. Detects a valid **Python 3.8+** installation (prioritizing a local `.venv` or `venv` if present).
2. Inspects every package listed in `requirements.txt` and displays its status (`[OK]`, `[FALTA]`, or `[UPDATE]`).
3. Installs any missing dependencies automatically via `pip` (and automatically creates a local `.venv` fallback if system Python is restricted).
4. Checks whether StreamVault is already running on port `8000` (or selects the next available port if occupied by another application).
5. Starts **Uvicorn** and automatically opens **`http://127.0.0.1:8000`** in your default browser as soon as the server is ready.

> **Useful `run.py` options**:
> - `python run.py --port 8080` — Start the application on a custom port.
> - `python run.py --no-browser` — Start the server without opening the browser automatically.
> - `python run.py --check-only` — Only verify/install missing dependencies and exit.

---

## 🛠️ Manual Installation

If you prefer setting up and running the server manually:

1. **Clone the repository** and enter the project folder:
   ```bash
   git clone https://github.com/ddomene/StreamVault.git
   cd StreamVault
   ```

2. **(Optional) Create and activate a virtual environment**:
   ```bash
   python -m venv .venv
   # Windows:
   .venv\Scripts\activate
   # Linux / macOS:
   source .venv/bin/activate
   ```

3. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Start the local Uvicorn server**:
   ```bash
   uvicorn main:app --reload --host 127.0.0.1 --port 8000
   ```

5. **Open your browser** at 👉 **http://127.0.0.1:8000**

---

## 📚 How to Use the Wikipedia Importer

1. Open the **Add Series** modal (or **Edit Seasons and Episodes** on an existing series).
2. Click the **Import from Wikipedia** button.
3. Paste a Spanish, English, or French Wikipedia link (either the main TV show page or its list of episodes) and click **Fetch Episodes**.
4. Select the desired seasons and episodes, choose whether to **Replace current** or **Append to existing**, and click **Import Selected Episodes**.

---

## 📁 Project Structure

```text
StreamVault/
├── assets/
│   └── badges/
│       ├── lang-es.svg         # Spanish language badge (flag + label)
│       ├── lang-en.svg         # English language badge (flag + label)
│       └── lang-fr.svg         # French language badge (flag + label)
├── data/
│   └── db.example.json         # Example template (db.json is created automatically locally)
├── static/
│   ├── css/
│   │   └── styles.css          # Responsive dark streaming-platform stylesheet
│   ├── js/
│   │   └── app.js              # SPA logic, modals, search, Drag & Drop & Wiki importer
│   ├── uploads/                # Local user posters & covers (excluded from public repo)
│   └── index.html              # Main web interface
├── main.py                     # FastAPI server and REST endpoints
├── wiki_parser.py              # Hardened Wikipedia season and episode scraper
├── run.py                      # Cross-platform launcher with auto-installer
├── start.bat                   # 1-click Windows launcher
├── start.sh                    # 1-click Linux / macOS launcher
├── requirements.txt            # Python dependencies
├── LICENSE                     # MIT License
├── README.md                   # Spanish documentation
├── README.en.md                # English documentation
└── README.fr.md                # French documentation
```

---

## 🔌 REST API

FastAPI automatically generates interactive documentation (Swagger UI) available at **`http://127.0.0.1:8000/docs`** while the server is running.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/dashboard` | Latest 6 series, latest 6 movies, and total counts |
| `GET` | `/api/movies` | Full list of movies sorted by creation date |
| `POST` | `/api/movies` | Creates a new movie with optional poster upload |
| `PATCH` | `/api/movies/{movie_id}/toggle` | Toggles a movie's *Watched / Pending* status |
| `DELETE` | `/api/movies/{movie_id}` | Deletes a movie from the catalog |
| `GET` | `/api/series` | Full list of series with seasons and episodes |
| `POST` | `/api/series` | Creates a new series with seasons, episodes, and optional poster |
| `PATCH` | `/api/series/{series_id}/episode` | Toggles the watched status of a specific episode |
| `PUT` | `/api/series/{series_id}/seasons` | Updates the full seasons and episodes structure |
| `POST` | `/api/series/{series_id}/seasons` | Adds a new season to a series |
| `DELETE` | `/api/series/{series_id}/seasons/{season_idx}` | Deletes an entire season |
| `POST` | `/api/series/{series_id}/seasons/{season_idx}/episodes` | Adds an episode to a season |
| `PUT` | `/api/series/{series_id}/seasons/{season_idx}/episodes/{episode_idx}` | Updates an episode's title or watched status |
| `DELETE` | `/api/series/{series_id}/seasons/{season_idx}/episodes/{episode_idx}` | Deletes a specific episode |
| `DELETE` | `/api/series/{series_id}` | Deletes an entire series |
| `POST` | `/api/wikipedia/episodes` | Extracts seasons and episodes from a Wikipedia URL |

---

## 🧰 Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python 3.8+, FastAPI, Uvicorn, Pydantic, python-multipart |
| **Wikipedia Parser** | Requests, BeautifulSoup4 |
| **Frontend** | HTML5, CSS3, JavaScript (Vanilla), Font Awesome 6, Google Fonts (Inter & Outfit) |
| **Storage** | Local JSON file (`data/db.json`) & static files (`static/uploads/`) |

---

## 📋 Requirements

- **Python 3.8 or higher** installed on your system.
- A modern web browser (Chrome, Edge, Firefox, Safari, Brave, etc.).
- Internet connection only required for initial dependency installation and importing episodes from Wikipedia.

---

## 📄 License

This project is distributed under the **[MIT License](LICENSE)**.
