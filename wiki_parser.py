import re
import urllib.parse
from typing import List, Dict, Any, Tuple
import requests
from bs4 import BeautifulSoup

MAX_RESPONSE_BYTES = 5 * 1024 * 1024  # 5 MB máximo por página
MAX_REDIRECTS = 5
WIKIPEDIA_HOST_RE = re.compile(r"^(?:[a-z0-9-]+\.)*wikipedia\.org$", re.IGNORECASE)

USER_AGENT = (
    "StreamVault/1.0 (+https://github.com/ddomene/StreamVault) "
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
)


def validate_wikipedia_url(url: str) -> str:
    """
    Valida estrictamente que la URL pertenezca a *.wikipedia.org sobre HTTPS,
    sin credenciales embebidas ni puertos no estándar, previniendo SSRF.
    """
    clean_url = (url or "").strip()
    if not clean_url:
        raise ValueError("Debes proporcionar una URL de Wikipedia.")

    if not re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", clean_url):
        clean_url = "https://" + clean_url

    parsed = urllib.parse.urlparse(clean_url)

    if parsed.scheme.lower() not in ("https", "http"):
        raise ValueError("La URL debe usar protocolo HTTPS.")

    if parsed.username or parsed.password:
        raise ValueError("La URL de Wikipedia no puede contener credenciales.")

    hostname = (parsed.hostname or "").lower().rstrip(".")
    if not hostname or not WIKIPEDIA_HOST_RE.match(hostname):
        raise ValueError(
            "El enlace debe pertenecer al dominio oficial wikipedia.org "
            "(ej: https://es.wikipedia.org/wiki/...)."
        )

    if parsed.port not in (None, 80, 443):
        raise ValueError("Puerto no permitido en la URL de Wikipedia.")

    # Normalizar versión móvil y forzar HTTPS sin fragmentos
    if hostname.endswith(".m.wikipedia.org"):
        hostname = hostname.replace(".m.wikipedia.org", ".wikipedia.org")
    elif hostname == "m.wikipedia.org":
        hostname = "wikipedia.org"

    normalized = urllib.parse.urlunparse(
        (
            "https",
            hostname,
            parsed.path or "/",
            parsed.params,
            parsed.query,
            "",
        )
    )
    return normalized


def _safe_fetch_wikipedia(url: str, timeout: int = 12) -> Tuple[str, str]:
    """
    Descarga una página de Wikipedia validando cada redirección y limitando
    el tamaño máximo de la respuesta para evitar SSRF y agotamiento de memoria.
    """
    current_url = validate_wikipedia_url(url)
    headers = {"User-Agent": USER_AGENT}

    for _ in range(MAX_REDIRECTS + 1):
        try:
            resp = requests.get(
                current_url,
                headers=headers,
                timeout=timeout,
                allow_redirects=False,
                stream=True,
            )
        except requests.RequestException:
            raise ValueError("No se pudo conectar con Wikipedia. Verifica tu conexión o el enlace.")

        try:
            if resp.status_code in (301, 302, 303, 307, 308):
                location = resp.headers.get("Location")
                if not location:
                    raise ValueError("Redirección inválida devuelta por Wikipedia.")
                next_url = urllib.parse.urljoin(current_url, location)
                current_url = validate_wikipedia_url(next_url)
                continue

            if resp.status_code != 200:
                raise ValueError(f"La página de Wikipedia devolvió el código HTTP {resp.status_code}.")

            chunks: List[bytes] = []
            total = 0
            for chunk in resp.iter_content(chunk_size=65536):
                if not chunk:
                    continue
                total += len(chunk)
                if total > MAX_RESPONSE_BYTES:
                    raise ValueError("La página de Wikipedia excede el tamaño máximo permitido (5 MB).")
                chunks.append(chunk)

            raw_bytes = b"".join(chunks)
            encoding = resp.encoding or resp.apparent_encoding or "utf-8"
            return raw_bytes.decode(encoding, errors="replace"), current_url
        finally:
            resp.close()

    raise ValueError("Demasiadas redirecciones al consultar Wikipedia.")


def clean_series_title(page_title: str) -> str:
    """Extrae un título limpio de serie eliminando sufijos y prefijos de Wikipedia (ES/EN/FR)."""
    if not page_title:
        return ""
    # Eliminar sufijos típicos de Wikipedia / Wikipédia
    title = re.sub(r"\s*[-–—|]\s*Wikip[eé]dia.*$", "", page_title, flags=re.I)
    # Eliminar prefijos de listado de episodios (ES / EN / FR)
    title = re.sub(r"^(?:Anexo:\s*)?(?:Lista de |Listado de )?Episodios de\s+", "", title, flags=re.I)
    title = re.sub(r"^List of\s+", "", title, flags=re.I)
    title = re.sub(r"^(?:Liste des |Annexe:\s*)?[ÉéEe]pisodes de(?:\s+la\s+s[eé]rie)?\s+", "", title, flags=re.I)
    # Eliminar sufijos de episodios
    title = re.sub(r"\s+episodes(?:\s*\(.*?\))?$", "", title, flags=re.I)
    title = re.sub(r"\s+episodios(?:\s*\(.*?\))?$", "", title, flags=re.I)
    # Eliminar desambiguaciones
    title = re.sub(
        r"\s*\((?:serie de televisi[oó]n|TV series|serie|miniserie|serie de TV|s[eé]rie t[eé]l[eé]vis[eé]e|mini-s[eé]rie|s[eé]rie)\)$",
        "",
        title,
        flags=re.I,
    )
    return title.strip()


def clean_episode_title(raw_title: str) -> str:
    """Limpia el título de un episodio eliminando notas al pie y comillas de todo tipo."""
    if not raw_title:
        return ""
    # Eliminar referencias tipo [1], [nota 2], [a]
    title = re.sub(r"\[(?:nota\s*|note\s*)?\d+\]", "", raw_title, flags=re.I)
    title = re.sub(r"\[[a-z]\]", "", title, flags=re.I)
    # Si contiene saltos de línea (título localizado y título original), tomar la primera línea
    lines = [line.strip() for line in title.splitlines() if line.strip()]
    if lines:
        title = lines[0]
    # Limpiar comillas iniciales y finales de cualquier tipo (« », " ", “ ”, ' ', etc.)
    quote_chars = '«»"“”\'\u201c\u201d\u00ab\u00bb„‟'
    title = title.strip().strip(quote_chars).strip()
    # Limpiar espacios repetidos
    title = re.sub(r"\s+", " ", title).strip()
    return title


def _find_title_column_index(header_row) -> int:
    """
    Calcula el índice de la columna de título teniendo en cuenta atributos colspan
    en la fila de encabezados de Wikipedia.
    """
    col_idx = 0
    for cell in header_row.find_all(["th", "td"], recursive=False):
        text = cell.get_text(" ", strip=True).lower()
        if any(k in text for k in ("título", "titulo", "title", "titre")):
            return col_idx
        try:
            span = max(1, int(cell.get("colspan", 1)))
        except (TypeError, ValueError):
            span = 1
        col_idx += span
    return -1


def _expand_row_cells(tr) -> List[Tuple[Any, int]]:
    """Devuelve lista de (celda, colspan) para una fila de tabla."""
    result: List[Tuple[Any, int]] = []
    for cell in tr.find_all(["th", "td"], recursive=False):
        try:
            span = max(1, int(cell.get("colspan", 1)))
        except (TypeError, ValueError):
            span = 1
        result.append((cell, span))
    return result


def _cell_at_logical_col(expanded_cells: List[Tuple[Any, int]], target_col: int):
    """Obtiene la celda que ocupa la columna lógica `target_col` respetando colspan."""
    cur = 0
    for cell, span in expanded_cells:
        if cur <= target_col < cur + span:
            return cell
        cur += span
    return None


def _is_header_or_divider_row(tr, cells: List[Any], expanded: List[Tuple[Any, int]]) -> bool:
    """Filtra filas de subcabecera, sinopsis o separadores de parte/mitad de temporada."""
    classes = [c.lower() for c in (tr.get("class") or [])]
    if "expand-child" in classes or "description" in classes:
        return True
    if len(cells) < 2:
        return True
    # Si todas las celdas de la fila son <th>, es una fila de encabezado (p. ej. doble cabecera)
    if all(c.name == "th" for c in cells):
        return True
    # Si alguna celda abarca casi toda la tabla (separador tipo "Parte 1")
    if len(cells) <= 2 and any(span >= 4 for _, span in expanded):
        return True
    return False


HEADER_NOISE_TITLES = {
    "título",
    "titulo",
    "title",
    "titre",
    "n.º",
    "no.",
    "episodio",
    "episode",
    "épisode",
    "dirigido por",
    "escrito por",
    "directed by",
    "written by",
    "réalisation",
    "scénario",
}


def parse_wikipedia_url(url: str) -> Dict[str, Any]:
    """
    Analiza una URL de Wikipedia (ES/EN/FR) para extraer el listado de capítulos organizados por temporadas.
    Detecta automáticamente si la página principal enlaza a un anexo de episodios y lo sigue de forma segura.
    """
    html_text, clean_url = _safe_fetch_wikipedia(url)
    soup = BeautifulSoup(html_text, "html.parser")

    first_heading = soup.find(id="firstHeading")
    raw_page_title = (
        first_heading.get_text(separator=" ", strip=True)
        if first_heading
        else (soup.title.string if soup.title and soup.title.string else "")
    )
    series_title = clean_series_title(raw_page_title)

    # 1. Buscar tablas con clase wikiepisodetable
    tables = soup.find_all("table", class_=lambda c: c and "wikiepisodetable" in c)

    # 2. Si no hay tablas de episodios en este artículo, comprobar si enlaza a un anexo/lista de episodios
    if not tables:
        sub_link = soup.find(
            "a",
            href=re.compile(
                r"(Anexo:)?Episodios_de_|List_of_.*_episodes|Episodes_of_|"
                r"Liste_des_(?:%C3%A9|é|e)pisodes_de_|(?:%C3%89|É|E)pisodes_de_",
                re.I,
            ),
        )
        if sub_link and sub_link.get("href"):
            candidate_url = urllib.parse.urljoin(clean_url, sub_link["href"])
            try:
                html_text2, final_url2 = _safe_fetch_wikipedia(candidate_url)
                soup2 = BeautifulSoup(html_text2, "html.parser")
                tables2 = soup2.find_all("table", class_=lambda c: c and "wikiepisodetable" in c)
                if tables2:
                    soup = soup2
                    tables = tables2
                    clean_url = final_url2
                    first_heading2 = soup.find(id="firstHeading")
                    if first_heading2:
                        series_title = clean_series_title(
                            first_heading2.get_text(separator=" ", strip=True)
                        )
            except ValueError:
                pass

    # 3. Fallback a tablas con clase wikitable que tengan cabecera de episodios
    if not tables:
        for t in soup.find_all("table", class_=lambda c: c and "wikitable" in c):
            text = t.get_text(" ").lower()
            has_title_col = any(k in text for k in ("título", "titulo", "title", "titre"))
            has_ep_meta = any(
                k in text
                for k in (
                    "director",
                    "dirigido",
                    "escrito",
                    "episodio",
                    "episode",
                    "épisode",
                    "réalisation",
                    "scénario",
                    "n.º",
                )
            )
            if has_title_col and has_ep_meta:
                tables.append(t)

    if not tables:
        raise ValueError(
            "No se encontraron tablas de capítulos en el enlace de Wikipedia suministrado. "
            "Asegúrate de pasar el enlace a los episodios de la serie (ej: Anexo:Episodios de...)."
        )

    ordinals = {
        "primera": 1, "segunda": 2, "tercera": 3, "cuarta": 4, "quinta": 5,
        "sexta": 6, "séptima": 7, "octava": 8, "novena": 9, "décima": 10,
        "first": 1, "second": 2, "third": 3, "fourth": 4, "fifth": 5,
        "sixth": 6, "seventh": 7, "eighth": 8, "ninth": 9, "tenth": 10,
        "première": 1, "deuxième": 2, "troisième": 3, "quatrième": 4, "cinquième": 5,
        "sixième": 6, "septième": 7, "huitième": 8, "neuvième": 9, "dixième": 10,
    }

    seasons: List[Dict[str, Any]] = []

    for idx, table in enumerate(tables):
        prev_heading = table.find_previous(["h2", "h3", "h4", "caption"])
        heading_text = prev_heading.get_text(" ", strip=True) if prev_heading else f"Temporada {idx + 1}"
        heading_clean = re.sub(r"\[.*?\]", "", heading_text).strip()

        season_match = re.search(r"(?:temporada|season|series|saison)\s*(\d+)", heading_clean, re.I)
        if season_match:
            season_num = int(season_match.group(1))
        else:
            season_num = idx + 1
            heading_lower = heading_clean.lower()
            for word, num in ordinals.items():
                if re.search(rf"\b{re.escape(word)}\b", heading_lower):
                    season_num = num
                    break

        all_rows = table.find_all("tr")
        if not all_rows:
            continue

        header_row = all_rows[0]
        title_col_idx = _find_title_column_index(header_row)

        episodes = []
        for tr in all_rows[1:]:
            cells = tr.find_all(["th", "td"], recursive=False)
            expanded = _expand_row_cells(tr)
            if _is_header_or_divider_row(tr, cells, expanded):
                continue

            ep_title = ""
            if title_col_idx >= 0:
                target_cell = _cell_at_logical_col(expanded, title_col_idx)
                if target_cell is not None:
                    ep_title = clean_episode_title(target_cell.get_text())
            if not ep_title:
                for c in cells:
                    txt = c.get_text()
                    if any(q in txt for q in ('«', '»', '"', '“', '”')):
                        ep_title = clean_episode_title(txt)
                        if ep_title:
                            break
                if not ep_title and len(cells) >= 2:
                    ep_title = clean_episode_title(cells[1].get_text())

            if (
                ep_title
                and not ep_title.isdigit()
                and len(ep_title) > 1
                and ep_title.lower() not in HEADER_NOISE_TITLES
            ):
                episodes.append(
                    {
                        "episode_number": len(episodes) + 1,
                        "title": ep_title,
                    }
                )

        if episodes:
            seasons.append(
                {
                    "season_number": season_num,
                    "title": heading_clean,
                    "episodes": episodes,
                }
            )

    if not seasons:
        raise ValueError("Se detectaron tablas pero no se pudieron extraer episodios válidos.")

    return {
        "series_title": series_title,
        "source_url": clean_url,
        "seasons": seasons,
    }
