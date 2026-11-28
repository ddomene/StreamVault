import os
import json
import uuid
import logging
import threading
from datetime import datetime
from typing import List, Optional
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, TypeAdapter, ValidationError, field_validator
from wiki_parser import parse_wikipedia_url, validate_wikipedia_url

logger = logging.getLogger("streamvault")

MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
DEFAULT_MOVIE_THUMB = (
    "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=600&q=80"
)
DEFAULT_SERIES_THUMB = (
    "https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?auto=format&fit=crop&w=600&q=80"
)


class EpisodeItem(BaseModel):
    title: str = Field(..., min_length=1, max_length=300)
    watched: Optional[bool] = False

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("El título del capítulo no puede estar vacío")
        return cleaned


class SeasonItem(BaseModel):
    season_number: int = Field(..., ge=1, le=999)
    episodes: List[EpisodeItem] = Field(default_factory=list)


class SeasonsUpdateRequest(BaseModel):
    seasons: List[SeasonItem] = Field(..., min_length=1)


class AddSeasonRequest(BaseModel):
    season_number: int = Field(..., ge=1, le=999)
    episodes: Optional[List[EpisodeItem]] = None


class EpisodeUpdateRequest(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=300)
    watched: Optional[bool] = None

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("El título del capítulo no puede estar vacío")
        return cleaned


class WikiImportRequest(BaseModel):
    url: str = Field(..., min_length=1, max_length=2048)


SEASONS_LIST_ADAPTER = TypeAdapter(List[SeasonItem])

app = FastAPI(
    title="StreamVault - Gestor de Películas y Series",
    description="Plataforma local estilo streaming para gestionar tu lista de seguimiento",
    version="1.0.0",
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(BASE_DIR, "data", "db.json")
UPLOADS_DIR = os.path.join(BASE_DIR, "static", "uploads")
STATIC_DIR = os.path.join(BASE_DIR, "static")

os.makedirs(UPLOADS_DIR, exist_ok=True)
os.makedirs(os.path.dirname(DATA_FILE), exist_ok=True)

DB_LOCK = threading.Lock()


def _save_db_unlocked(data: dict) -> None:
    """Escritura atómica de db.json usando fichero temporal + os.replace."""
    os.makedirs(os.path.dirname(DATA_FILE), exist_ok=True)
    tmp_path = f"{DATA_FILE}.{uuid.uuid4().hex}.tmp"
    try:
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_path, DATA_FILE)
    finally:
        if os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass


def _load_db_unlocked() -> dict:
    if not os.path.exists(DATA_FILE):
        default_db = {"movies": [], "series": []}
        _save_db_unlocked(default_db)
        return default_db
    try:
        with open(DATA_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data, dict):
            raise ValueError("Formato raíz inválido")
        data.setdefault("movies", [])
        data.setdefault("series", [])
        return data
    except (json.JSONDecodeError, ValueError) as exc:
        logger.error("Archivo db.json corrupto (%s). Creando respaldo y reinicializando.", exc)
        backup = f"{DATA_FILE}.corrupt.{datetime.now().strftime('%Y%m%d%H%M%S')}"
        try:
            os.replace(DATA_FILE, backup)
        except OSError:
            pass
        default_db = {"movies": [], "series": []}
        _save_db_unlocked(default_db)
        return default_db


def load_db() -> dict:
    with DB_LOCK:
        return _load_db_unlocked()


def save_db(data: dict) -> None:
    with DB_LOCK:
        _save_db_unlocked(data)


def _detect_image_extension(header_bytes: bytes) -> Optional[str]:
    """Detecta el formato real de imagen a partir de sus magic bytes (sin confiar en la extensión del cliente)."""
    if header_bytes.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if header_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if header_bytes.startswith((b"GIF87a", b"GIF89a")):
        return ".gif"
    if len(header_bytes) >= 12 and header_bytes[:4] == b"RIFF" and header_bytes[8:12] == b"WEBP":
        return ".webp"
    return None


def _save_uploaded_thumbnail(thumbnail: UploadFile, prefix: str) -> str:
    """Valida tipo real (magic bytes), extensión permitida y tamaño máximo antes de guardar."""
    orig_ext = os.path.splitext(thumbnail.filename or "")[1].lower()
    if orig_ext and orig_ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Formato de imagen no permitido. Usa JPG, PNG, WEBP o GIF.",
        )

    chunks: List[bytes] = []
    total = 0
    while True:
        chunk = thumbnail.file.read(65536)
        if not chunk:
            break
        total += len(chunk)
        if total > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail="La imagen supera el tamaño máximo permitido (5 MB).",
            )
        chunks.append(chunk)

    content = b"".join(chunks)
    if not content:
        raise HTTPException(status_code=400, detail="El archivo de imagen está vacío.")

    detected_ext = _detect_image_extension(content[:16])
    if not detected_ext:
        raise HTTPException(
            status_code=400,
            detail="El archivo subido no es una imagen válida (JPG, PNG, WEBP o GIF).",
        )

    filename = f"{prefix}_{uuid.uuid4().hex}{detected_ext}"
    filepath = os.path.join(UPLOADS_DIR, filename)
    with open(filepath, "wb") as out:
        out.write(content)
    return f"/static/uploads/{filename}"


def _cleanup_unused_upload(thumb_url: Optional[str], db: dict) -> None:
    """Elimina del disco una miniatura local si ya no la referencia ninguna película ni serie."""
    if not thumb_url or not thumb_url.startswith("/static/uploads/"):
        return

    still_used = any(
        item.get("thumbnail") == thumb_url
        for item in (db.get("movies", []) + db.get("series", []))
    )
    if still_used:
        return

    basename = os.path.basename(thumb_url)
    candidate = os.path.abspath(os.path.join(UPLOADS_DIR, basename))
    uploads_abs = os.path.abspath(UPLOADS_DIR)
    if os.path.commonpath([candidate, uploads_abs]) != uploads_abs:
        return

    if os.path.isfile(candidate):
        try:
            os.remove(candidate)
        except OSError:
            logger.warning("No se pudo eliminar la miniatura huérfana: %s", candidate)


def _validate_media_fields(title: str, year: int, platform: str) -> tuple[str, int, str]:
    clean_title = title.strip()
    clean_platform = platform.strip()
    if not clean_title or len(clean_title) > 200:
        raise HTTPException(status_code=400, detail="El título debe tener entre 1 y 200 caracteres.")
    if year < 1888 or year > 2100:
        raise HTTPException(status_code=400, detail="El año debe estar comprendido entre 1888 y 2100.")
    if not clean_platform or len(clean_platform) > 80:
        raise HTTPException(status_code=400, detail="La plataforma debe tener entre 1 y 80 caracteres.")
    return clean_title, year, clean_platform


def _validate_index(idx: int, length: int, label: str) -> None:
    if idx < 0 or idx >= length:
        raise HTTPException(status_code=400, detail=f"Índice de {label} fuera de rango")


@app.middleware("http")
async def add_security_and_cache_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["Referrer-Policy"] = "no-referrer"

    if request.url.path.startswith("/static/uploads"):
        response.headers["Content-Security-Policy"] = "default-src 'none'; img-src 'self'; sandbox"

    if request.url.path.startswith("/static") or request.url.path == "/":
        response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
    return response


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/")
async def serve_spa():
    return FileResponse(os.path.join(STATIC_DIR, "index.html"))


@app.get("/api/dashboard")
def get_dashboard():
    db = load_db()
    series_sorted = sorted(db.get("series", []), key=lambda x: x.get("created_at", ""), reverse=True)[:6]
    movies_sorted = sorted(db.get("movies", []), key=lambda x: x.get("created_at", ""), reverse=True)[:6]
    return {
        "latest_series": series_sorted,
        "latest_movies": movies_sorted,
        "stats": {
            "total_series": len(db.get("series", [])),
            "total_movies": len(db.get("movies", [])),
        },
    }


@app.get("/api/movies")
def get_movies():
    db = load_db()
    return sorted(db.get("movies", []), key=lambda x: x.get("created_at", ""), reverse=True)


@app.post("/api/movies")
def create_movie(
    title: str = Form(...),
    year: int = Form(...),
    platform: str = Form(...),
    thumbnail: Optional[UploadFile] = File(None),
):
    clean_title, valid_year, clean_platform = _validate_media_fields(title, year, platform)
    thumb_url = DEFAULT_MOVIE_THUMB

    if thumbnail and thumbnail.filename:
        thumb_url = _save_uploaded_thumbnail(thumbnail, "movie")

    new_movie = {
        "id": f"m_{uuid.uuid4().hex[:8]}",
        "title": clean_title,
        "year": valid_year,
        "platform": clean_platform,
        "thumbnail": thumb_url,
        "watched": False,
        "created_at": datetime.now().isoformat(),
    }

    with DB_LOCK:
        db = _load_db_unlocked()
        db.setdefault("movies", []).append(new_movie)
        _save_db_unlocked(db)

    return new_movie


@app.patch("/api/movies/{movie_id}/toggle")
def toggle_movie(movie_id: str):
    with DB_LOCK:
        db = _load_db_unlocked()
        for m in db.get("movies", []):
            if m["id"] == movie_id:
                m["watched"] = not m.get("watched", False)
                _save_db_unlocked(db)
                return m
    raise HTTPException(status_code=404, detail="Película no encontrada")


@app.delete("/api/movies/{movie_id}")
def delete_movie(movie_id: str):
    with DB_LOCK:
        db = _load_db_unlocked()
        movies = db.get("movies", [])
        target = next((m for m in movies if m["id"] == movie_id), None)
        if not target:
            raise HTTPException(status_code=404, detail="Película no encontrada")
        db["movies"] = [m for m in movies if m["id"] != movie_id]
        _save_db_unlocked(db)
        _cleanup_unused_upload(target.get("thumbnail"), db)
    return {"status": "ok"}


@app.get("/api/series")
def get_series():
    db = load_db()
    return sorted(db.get("series", []), key=lambda x: x.get("created_at", ""), reverse=True)


@app.post("/api/series")
def create_series(
    title: str = Form(...),
    year: int = Form(...),
    platform: str = Form("Netflix"),
    seasons_json: str = Form(...),
    thumbnail: Optional[UploadFile] = File(None),
):
    clean_title, valid_year, clean_platform = _validate_media_fields(title, year, platform)

    try:
        raw_seasons = json.loads(seasons_json)
        validated_seasons = SEASONS_LIST_ADAPTER.validate_python(raw_seasons)
    except (json.JSONDecodeError, ValidationError):
        raise HTTPException(status_code=400, detail="Formato de temporadas o capítulos inválido")

    if not validated_seasons:
        raise HTTPException(status_code=400, detail="Debes incluir al menos una temporada")

    thumb_url = DEFAULT_SERIES_THUMB
    if thumbnail and thumbnail.filename:
        thumb_url = _save_uploaded_thumbnail(thumbnail, "series")

    new_series = {
        "id": f"s_{uuid.uuid4().hex[:8]}",
        "title": clean_title,
        "year": valid_year,
        "platform": clean_platform,
        "thumbnail": thumb_url,
        "seasons": [season.model_dump() for season in validated_seasons],
        "created_at": datetime.now().isoformat(),
    }

    with DB_LOCK:
        db = _load_db_unlocked()
        db.setdefault("series", []).append(new_series)
        _save_db_unlocked(db)

    return new_series


@app.patch("/api/series/{series_id}/episode")
def toggle_episode(series_id: str, season_idx: int, episode_idx: int):
    with DB_LOCK:
        db = _load_db_unlocked()
        for s in db.get("series", []):
            if s["id"] == series_id:
                seasons = s.get("seasons", [])
                _validate_index(season_idx, len(seasons), "temporada")
                episodes = seasons[season_idx].get("episodes", [])
                _validate_index(episode_idx, len(episodes), "capítulo")
                ep = episodes[episode_idx]
                ep["watched"] = not ep.get("watched", False)
                _save_db_unlocked(db)
                return s
    raise HTTPException(status_code=404, detail="Serie no encontrada")


@app.put("/api/series/{series_id}/seasons")
def update_series_seasons(series_id: str, payload: SeasonsUpdateRequest):
    with DB_LOCK:
        db = _load_db_unlocked()
        for s in db.get("series", []):
            if s["id"] == series_id:
                s["seasons"] = [season.model_dump() for season in payload.seasons]
                _save_db_unlocked(db)
                return s
    raise HTTPException(status_code=404, detail="Serie no encontrada")


@app.post("/api/series/{series_id}/seasons")
def add_series_season(series_id: str, payload: AddSeasonRequest):
    with DB_LOCK:
        db = _load_db_unlocked()
        for s in db.get("series", []):
            if s["id"] == series_id:
                episodes = (
                    [ep.model_dump() for ep in payload.episodes]
                    if payload.episodes
                    else [{"title": "Capítulo 1", "watched": False}]
                )
                new_season = {
                    "season_number": payload.season_number,
                    "episodes": episodes,
                }
                s.setdefault("seasons", []).append(new_season)
                _save_db_unlocked(db)
                return s
    raise HTTPException(status_code=404, detail="Serie no encontrada")


@app.delete("/api/series/{series_id}/seasons/{season_idx}")
def delete_series_season(series_id: str, season_idx: int):
    with DB_LOCK:
        db = _load_db_unlocked()
        for s in db.get("series", []):
            if s["id"] == series_id:
                seasons = s.get("seasons", [])
                _validate_index(season_idx, len(seasons), "temporada")
                seasons.pop(season_idx)
                _save_db_unlocked(db)
                return s
    raise HTTPException(status_code=404, detail="Serie no encontrada")


@app.post("/api/series/{series_id}/seasons/{season_idx}/episodes")
def add_series_episode(series_id: str, season_idx: int, payload: EpisodeItem):
    with DB_LOCK:
        db = _load_db_unlocked()
        for s in db.get("series", []):
            if s["id"] == series_id:
                seasons = s.get("seasons", [])
                _validate_index(season_idx, len(seasons), "temporada")
                episodes = seasons[season_idx].setdefault("episodes", [])
                episodes.append(payload.model_dump())
                _save_db_unlocked(db)
                return s
    raise HTTPException(status_code=404, detail="Serie no encontrada")


@app.put("/api/series/{series_id}/seasons/{season_idx}/episodes/{episode_idx}")
def update_series_episode(
    series_id: str, season_idx: int, episode_idx: int, payload: EpisodeUpdateRequest
):
    with DB_LOCK:
        db = _load_db_unlocked()
        for s in db.get("series", []):
            if s["id"] == series_id:
                seasons = s.get("seasons", [])
                _validate_index(season_idx, len(seasons), "temporada")
                episodes = seasons[season_idx].get("episodes", [])
                _validate_index(episode_idx, len(episodes), "capítulo")
                ep = episodes[episode_idx]
                if payload.title is not None:
                    ep["title"] = payload.title
                if payload.watched is not None:
                    ep["watched"] = payload.watched
                _save_db_unlocked(db)
                return s
    raise HTTPException(status_code=404, detail="Serie no encontrada")


@app.delete("/api/series/{series_id}/seasons/{season_idx}/episodes/{episode_idx}")
def delete_series_episode(series_id: str, season_idx: int, episode_idx: int):
    with DB_LOCK:
        db = _load_db_unlocked()
        for s in db.get("series", []):
            if s["id"] == series_id:
                seasons = s.get("seasons", [])
                _validate_index(season_idx, len(seasons), "temporada")
                episodes = seasons[season_idx].get("episodes", [])
                _validate_index(episode_idx, len(episodes), "capítulo")
                episodes.pop(episode_idx)
                _save_db_unlocked(db)
                return s
    raise HTTPException(status_code=404, detail="Serie no encontrada")


@app.delete("/api/series/{series_id}")
def delete_series(series_id: str):
    with DB_LOCK:
        db = _load_db_unlocked()
        series = db.get("series", [])
        target = next((s for s in series if s["id"] == series_id), None)
        if not target:
            raise HTTPException(status_code=404, detail="Serie no encontrada")
        db["series"] = [s for s in series if s["id"] != series_id]
        _save_db_unlocked(db)
        _cleanup_unused_upload(target.get("thumbnail"), db)
    return {"status": "ok"}


@app.post("/api/wikipedia/episodes")
def import_wikipedia_episodes(payload: WikiImportRequest):
    try:
        safe_url = validate_wikipedia_url(payload.url)
        data = parse_wikipedia_url(safe_url)
        if not data.get("seasons"):
            raise HTTPException(
                status_code=404,
                detail="No se encontraron temporadas ni capítulos en la página",
            )
        return data
    except HTTPException:
        raise
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception:
        logger.exception("Error inesperado analizando Wikipedia")
        raise HTTPException(
            status_code=500,
            detail="Error interno al analizar la página de Wikipedia.",
        )
