<div align="center">

# 🎬 StreamVault

**Gestor local de películas y series pendientes con estética de plataforma de streaming**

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
  <img src="https://img.shields.io/badge/Almacenamiento-100%25_Local-6366F1?style=flat-square" alt="100% Local">
  <a href="LICENSE"><img src="https://img.shields.io/badge/Licencia-MIT-F59E0B?style=flat-square" alt="Licencia MIT"></a>
</p>

</div>

---

## 📖 Descripción

**StreamVault** es una aplicación web local con diseño moderno inspirado en plataformas de streaming (Netflix, Prime Video, Disney+, Max) construida con **FastAPI**, **Uvicorn** y **JavaScript nativo**. Permite organizar tus películas y series pendientes, llevar el seguimiento exacto de cada temporada y capítulo visto, subir carátulas locales e importar listas completas de episodios directamente desde **Wikipedia**, todo almacenado en tu equipo sin bases de datos externas ni cuentas en la nube.

---

## ✨ Características principales

- **🖥️ Dashboard dividido en dos secciones**:
  - **Últimas 6 series añadidas** con indicador de temporadas, capítulos vistos y barra de progreso automática.
  - **Últimas 6 películas añadidas** con estado *Pendiente / Vista* modificable en un clic.
- **📺 Gestión avanzada de series**:
  - Constructor dinámico de temporadas y capítulos al crear o editar una serie.
  - Vista de detalle con marcado rápido de capítulos vistos, edición de títulos en línea, adición rápida de temporadas/capítulos y editor masivo que conserva el estado de visualización.
- **🌐 Importador automático desde Wikipedia**:
  - Introduce un enlace de Wikipedia en **español, inglés o francés** (artículo principal de la serie o página de listado de episodios).
  - Detecta automáticamente anexos de episodios (*Anexo:Episodios de...* / *List of ... episodes* / *Liste des épisodes de...*), limpia comillas y referencias, y te permite elegir qué temporadas o capítulos importar (reemplazando o añadiendo a los existentes).
- **🎞️ Catálogo de películas**:
  - Registro por título, año de lanzamiento, plataforma (`Netflix`, `Prime Video`, `Disney+`, `Max`, `Apple TV+`, `SkyShowtime`, `Filmin`, `Movistar Plus+`, etc.) y subida de póster local con vista previa (o imagen por defecto si se deja vacío).
- **🔎 Búsqueda global y filtros por plataforma**:
  - Búsqueda instantánea por título, año o plataforma y filtros rápidos en las vistas de *Series* y *Películas*.
- **💾 Persistencia 100% local**:
  - Catálogo guardado automáticamente en `data/db.json` y carátulas subidas en `static/uploads/`.
- **⚡ Inicio en 1 clic**:
  - Script lanzador que detecta e instala automáticamente las librerías necesarias de `requirements.txt`, levanta el servidor local y abre la aplicación web en tu navegador.

---

## 🚀 Inicio en 1 clic (Recomendado)

No necesitas instalar dependencias manualmente ni escribir comandos de servidor.

### Windows
Haz doble clic sobre **`start.bat`** en la carpeta raíz del proyecto.

### Linux / macOS
Concede permisos de ejecución la primera vez y lánzalo:

```bash
chmod +x start.sh
./start.sh
```

### Multiplataforma (desde terminal)
```bash
python run.py
```

### ¿Qué hace el iniciador automáticamente?
1. Detecta una instalación válida de **Python 3.8+** (priorizando un entorno virtual `.venv` o `venv` si ya existe).
2. Comprueba cada librería declarada en `requirements.txt` y muestra su estado (`[OK]`, `[FALTA]` o `[UPDATE]`).
3. Si falta alguna dependencia, la instala automáticamente con `pip` (y si el Python del sistema está restringido, crea un entorno virtual local `.venv` de forma automática).
4. Comprueba si StreamVault ya está ejecutándose en el puerto `8000` (o selecciona el siguiente puerto libre si está ocupado por otra aplicación).
5. Arranca **Uvicorn** y abre automáticamente **`http://127.0.0.1:8000`** en tu navegador predeterminado en cuanto el servidor esté listo.

> **Opciones útiles de `run.py`**:
> - `python run.py --port 8080` — Inicia la aplicación en un puerto personalizado.
> - `python run.py --no-browser` — Arranca el servidor sin abrir el navegador automáticamente.
> - `python run.py --check-only` — Solo comprueba e instala las dependencias faltantes y finaliza.

---

## 🛠️ Instalación manual

Si prefieres configurar y arrancar el servidor manualmente:

1. **Clona el repositorio** y entra en la carpeta del proyecto:
   ```bash
   git clone https://github.com/ddomene/StreamVault.git
   cd StreamVault
   ```

2. **(Opcional) Crea y activa un entorno virtual**:
   ```bash
   python -m venv .venv
   # Windows:
   .venv\Scripts\activate
   # Linux / macOS:
   source .venv/bin/activate
   ```

3. **Instala las dependencias**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Ejecuta el servidor local con Uvicorn**:
   ```bash
   uvicorn main:app --reload --host 127.0.0.1 --port 8000
   ```

5. **Abre tu navegador** en 👉 **http://127.0.0.1:8000**

---

## 📚 Cómo usar el importador de Wikipedia

1. Abre el modal **Añadir Serie** (o **Editar Temporadas y Capítulos** en una serie ya existente).
2. Pulsa el botón **Importar de Wikipedia**.
3. Pega el enlace de Wikipedia en español, inglés o francés (por ejemplo, la página principal de la serie o su anexo de episodios) y pulsa **Obtener Capítulos**.
4. Marca las temporadas y capítulos que desees, elige si quieres **Reemplazar actuales** o **Añadir a las existentes**, y pulsa **Importar Capítulos Seleccionados**.

---

## 📁 Estructura del proyecto

```text
StreamVault/
├── assets/
│   └── badges/
│       ├── lang-es.svg         # Badge de idioma Español (bandera + texto)
│       ├── lang-en.svg         # Badge de idioma Inglés (bandera + texto)
│       └── lang-fr.svg         # Badge de idioma Francés (bandera + texto)
├── data/
│   └── db.example.json         # Plantilla de ejemplo (db.json se crea automáticamente en local)
├── static/
│   ├── css/
│   │   └── styles.css          # Estilos oscuros y responsive tipo plataforma de streaming
│   ├── js/
│   │   └── app.js              # Lógica SPA, modales, búsqueda, Drag & Drop e importador Wiki
│   ├── uploads/                # Pósters y carátulas locales (excluidos del repositorio público)
│   └── index.html              # Interfaz web principal
├── main.py                     # Servidor FastAPI y endpoints REST
├── wiki_parser.py              # Extractor seguro de temporadas y capítulos desde Wikipedia
├── run.py                      # Lanzador multiplataforma con auto-instalador
├── start.bat                   # Iniciador 1-clic para Windows
├── start.sh                    # Iniciador 1-clic para Linux / macOS
├── requirements.txt            # Dependencias de Python
├── LICENSE                     # Licencia MIT
├── README.md                   # Documentación en español
├── README.en.md                # Documentación en inglés
└── README.fr.md                # Documentación en francés
```

---

## 🔌 API REST

FastAPI genera documentación interactiva (Swagger UI) disponible en **`http://127.0.0.1:8000/docs`** mientras el servidor está activo.

| Método | Endpoint | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/dashboard` | Últimas 6 series, últimas 6 películas y estadísticas totales |
| `GET` | `/api/movies` | Lista completa de películas ordenadas por fecha de creación |
| `POST` | `/api/movies` | Crea una nueva película con subida opcional de carátula |
| `PATCH` | `/api/movies/{movie_id}/toggle` | Alterna el estado *Vista / Pendiente* de una película |
| `DELETE` | `/api/movies/{movie_id}` | Elimina una película del catálogo |
| `GET` | `/api/series` | Lista completa de series con temporadas y capítulos |
| `POST` | `/api/series` | Crea una nueva serie con temporadas, capítulos y póster opcional |
| `PATCH` | `/api/series/{series_id}/episode` | Alterna el estado visto de un capítulo específico |
| `PUT` | `/api/series/{series_id}/seasons` | Actualiza la estructura completa de temporadas y capítulos |
| `POST` | `/api/series/{series_id}/seasons` | Añade una nueva temporada a una serie |
| `DELETE` | `/api/series/{series_id}/seasons/{season_idx}` | Elimina una temporada completa |
| `POST` | `/api/series/{series_id}/seasons/{season_idx}/episodes` | Añade un capítulo a una temporada |
| `PUT` | `/api/series/{series_id}/seasons/{season_idx}/episodes/{episode_idx}` | Modifica el título o estado de un capítulo |
| `DELETE` | `/api/series/{series_id}/seasons/{season_idx}/episodes/{episode_idx}` | Elimina un capítulo específico |
| `DELETE` | `/api/series/{series_id}` | Elimina una serie completa |
| `POST` | `/api/wikipedia/episodes` | Extrae temporadas y capítulos desde una URL de Wikipedia |

---

## 🧰 Stack tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Backend** | Python 3.8+, FastAPI, Uvicorn, Pydantic, python-multipart |
| **Extractor Wikipedia** | Requests, BeautifulSoup4 |
| **Frontend** | HTML5, CSS3, JavaScript (Vanilla), Font Awesome 6, Google Fonts (Inter & Outfit) |
| **Almacenamiento** | Archivo JSON local (`data/db.json`) y archivos estáticos (`static/uploads/`) |

---

## 📋 Requisitos

- **Python 3.8 o superior** instalado en el sistema.
- Un navegador web moderno (Chrome, Edge, Firefox, Safari, Brave, etc.).
- Conexión a internet únicamente para la primera instalación de dependencias y al importar capítulos desde Wikipedia.

---

## 📄 Licencia

Este proyecto se distribuye bajo la **[Licencia MIT](LICENSE)**.
