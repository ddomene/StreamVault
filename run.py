#!/usr/bin/env python3
"""
StreamVault - 1-Click Launcher
Detecta automáticamente las librerías necesarias de requirements.txt,
instala las que falten (con soporte de entorno virtual si es necesario),
inicia el servidor local FastAPI/Uvicorn y abre la web en el navegador.
"""

from __future__ import annotations

import argparse
import importlib
import importlib.metadata
import json
import os
import re
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
import venv
import webbrowser
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
REQUIREMENTS_FILE = BASE_DIR / "requirements.txt"
VENV_DIR = BASE_DIR / ".venv"
DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8000

REQ_LINE_RE = re.compile(
    r"^\s*([A-Za-z0-9_.-]+)(?:\[([^\]]+)\])?\s*(?:(>=|==|>|<=|!=|~=)\s*([A-Za-z0-9_.*+-]+))?"
)


def configure_console() -> None:
    """Asegura salida UTF-8 en consolas Windows."""
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def parse_version_tuple(version_str: str) -> tuple[int, ...]:
    """Convierte una cadena de versión en una tupla numérica comparable."""
    nums = [int(part) for part in re.findall(r"\d+", version_str)]
    return tuple(nums) if nums else (0,)


def version_satisfies(installed: str, operator: str | None, required: str | None) -> bool:
    """Comprueba si la versión instalada cumple con el operador de requirements.txt."""
    if not operator or not required:
        return True
    cur = parse_version_tuple(installed)
    req = parse_version_tuple(required)
    # Normalizar longitud con ceros para comparaciones consistentes
    max_len = max(len(cur), len(req))
    cur_pad = cur + (0,) * (max_len - len(cur))
    req_pad = req + (0,) * (max_len - len(req))

    if operator == ">=":
        return cur_pad >= req_pad
    if operator == ">":
        return cur_pad > req_pad
    if operator == "==":
        return cur_pad == req_pad
    if operator == "<=":
        return cur_pad <= req_pad
    if operator == "!=":
        return cur_pad != req_pad
    if operator == "~=":
        return cur_pad >= req_pad and cur_pad[0] == req_pad[0]
    return True


def parse_requirements(path: Path) -> list[dict[str, str | None]]:
    """Lee requirements.txt y devuelve la lista de dependencias requeridas."""
    if not path.exists():
        return []
    reqs: list[dict[str, str | None]] = []
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.split("#", 1)[0].strip()
        if not line or line.startswith("-"):
            continue
        match = REQ_LINE_RE.match(line)
        if not match:
            continue
        reqs.append(
            {
                "raw": line,
                "name": match.group(1),
                "extras": match.group(2),
                "operator": match.group(3),
                "version": match.group(4),
            }
        )
    return reqs


def check_dependencies(reqs: list[dict[str, str | None]]) -> list[dict[str, str | None]]:
    """Comprueba qué librerías están instaladas y devuelve las que faltan o están desactualizadas."""
    importlib.invalidate_caches()
    missing: list[dict[str, str | None]] = []

    print("🔍 Comprobando librerías necesarias (requirements.txt)...")
    for req in reqs:
        name = req["name"] or ""
        op = req["operator"]
        ver = req["version"]
        try:
            installed_ver = importlib.metadata.version(name)
            if version_satisfies(installed_ver, op, ver):
                print(f"   [OK]     {name} ({installed_ver})")
            else:
                print(f"   [UPDATE] {name} ({installed_ver} instalada, se requiere {op}{ver})")
                missing.append(req)
        except importlib.metadata.PackageNotFoundError:
            spec = f" ({op}{ver})" if op and ver else ""
            print(f"   [FALTA]  {name}{spec}")
            missing.append(req)

    return missing


def get_venv_python(venv_path: Path) -> Path:
    if os.name == "nt":
        return venv_path / "Scripts" / "python.exe"
    return venv_path / "bin" / "python"


def in_virtualenv() -> bool:
    return (
        hasattr(sys, "real_prefix")
        or (hasattr(sys, "base_prefix") and sys.base_prefix != sys.prefix)
    )


def ensure_pip(python_exe: str) -> bool:
    """Verifica que pip esté disponible para el intérprete indicado."""
    res = subprocess.run(
        [python_exe, "-m", "pip", "--version"],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    if res.returncode == 0:
        return True
    print("⚙️  pip no encontrado, intentando habilitarlo con ensurepip...")
    res = subprocess.run([python_exe, "-m", "ensurepip", "--upgrade"])
    return res.returncode == 0


def install_dependencies(missing: list[dict[str, str | None]]) -> str | None:
    """
    Instala las dependencias faltantes.
    Devuelve la ruta de un nuevo intérprete Python (p. ej. .venv) si se creó un
    entorno virtual como respaldo, o None si se instalaron en el intérprete actual.
    """
    names = ", ".join(req["name"] or "" for req in missing)
    print(f"\n📦 Instalando dependencias necesarias ({names})...\n")

    if ensure_pip(sys.executable):
        cmd = [sys.executable, "-m", "pip", "install", "-r", str(REQUIREMENTS_FILE)]
        res = subprocess.run(cmd)
        if res.returncode == 0:
            return None

    # Si pip falló (p. ej., PEP 668 externally-managed-environment o sin permisos),
    # crear un entorno virtual local .venv e instalar allí.
    if not in_virtualenv():
        print("\n⚠️  No se pudo instalar en el Python del sistema.")
        print(f"🛠️  Creando entorno virtual local en {VENV_DIR}...")
        venv.create(str(VENV_DIR), with_pip=True)
        venv_python = get_venv_python(VENV_DIR)
        if not venv_python.exists():
            raise RuntimeError(f"No se encontró el intérprete en {venv_python}")

        print("📦 Instalando dependencias dentro de .venv...\n")
        res = subprocess.run(
            [str(venv_python), "-m", "pip", "install", "-r", str(REQUIREMENTS_FILE)]
        )
        if res.returncode == 0:
            return str(venv_python)

    raise RuntimeError(
        "No se pudieron instalar las dependencias automáticamente. "
        "Prueba manualmente con: pip install -r requirements.txt"
    )


def is_port_in_use(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.4)
        return sock.connect_ex((host, port)) == 0


def is_streamvault_running(host: str, port: int) -> bool:
    """Comprueba si StreamVault ya está ejecutándose en el puerto indicado."""
    url = f"http://{host}:{port}/api/dashboard"
    try:
        with urllib.request.urlopen(url, timeout=1.0) as resp:
            if resp.status == 200:
                payload = json.loads(resp.read().decode("utf-8"))
                return "latest_series" in payload and "latest_movies" in payload
    except (urllib.error.URLError, TimeoutError, ValueError, OSError):
        pass
    return False


def find_available_port(host: str, preferred_port: int) -> int:
    for candidate in range(preferred_port, preferred_port + 20):
        if not is_port_in_use(host, candidate):
            return candidate
    raise RuntimeError(
        f"No se encontró ningún puerto libre entre {preferred_port} y {preferred_port + 19}."
    )


def open_browser_when_ready(host: str, port: int, timeout: float = 20.0) -> None:
    """Espera a que el servidor acepte conexiones y abre automáticamente el navegador."""
    url = f"http://{host}:{port}"
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if is_port_in_use(host, port):
            time.sleep(0.25)
            print(f"\n🌐 Abriendo StreamVault en el navegador: {url}")
            webbrowser.open(url)
            return
        time.sleep(0.25)


def main() -> int:
    configure_console()

    parser = argparse.ArgumentParser(description="Iniciador 1-click de StreamVault")
    parser.add_argument("--host", default=DEFAULT_HOST, help="Host local (por defecto 127.0.0.1)")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT, help="Puerto inicial (por defecto 8000)")
    parser.add_argument("--no-browser", action="store_true", help="No abrir el navegador automáticamente")
    parser.add_argument("--check-only", action="store_true", help="Solo comprobar/instalar librerías y salir")
    args = parser.parse_args()

    os.chdir(BASE_DIR)

    print("=" * 56)
    print("  🎬 StreamVault — Iniciador Automático")
    print("=" * 56)
    print(f"🐍 Python: {sys.executable} (v{sys.version.split()[0]})\n")

    reqs = parse_requirements(REQUIREMENTS_FILE)
    if not reqs:
        print("⚠️  No se encontró requirements.txt o está vacío.")
    else:
        missing = check_dependencies(reqs)
        if missing:
            new_python = install_dependencies(missing)
            if new_python:
                # Relanzar con el entorno virtual recién creado
                reexec_cmd = [new_python, str(Path(__file__).resolve()), *sys.argv[1:]]
                return subprocess.call(reexec_cmd)

            print("\n🔁 Verificando instalación...")
            still_missing = check_dependencies(reqs)
            if still_missing:
                missing_names = ", ".join(r["name"] or "" for r in still_missing)
                print(f"\n❌ Aún faltan librerías por instalar: {missing_names}")
                return 1
            print("\n✅ Todas las dependencias se instalaron correctamente.")
        else:
            print("\n✅ Todas las librerías necesarias ya están instaladas.")

    if args.check_only:
        return 0

    host = args.host
    port = args.port

    # Si StreamVault ya está corriendo en el puerto por defecto, solo abrir la web
    if is_port_in_use(host, port):
        if is_streamvault_running(host, port):
            url = f"http://{host}:{port}"
            print(f"\nℹ️  StreamVault ya está ejecutándose en {url}.")
            if not args.no_browser:
                print("🌐 Abriendo en el navegador...")
                webbrowser.open(url)
            return 0
        new_port = find_available_port(host, port + 1)
        print(f"\n⚠️  El puerto {port} está ocupado por otra aplicación. Usando el puerto {new_port}.")
        port = new_port

    url = f"http://{host}:{port}"
    print(f"\n🚀 Iniciando servidor web en {url}")
    print("   Pulsa Ctrl + C en esta ventana para detener el servidor.\n")

    if not args.no_browser:
        threading.Thread(
            target=open_browser_when_ready,
            args=(host, port),
            daemon=True,
        ).start()

    uvicorn_cmd = [
        sys.executable,
        "-m",
        "uvicorn",
        "main:app",
        "--host",
        host,
        "--port",
        str(port),
    ]

    try:
        return subprocess.call(uvicorn_cmd)
    except KeyboardInterrupt:
        print("\n👋 Servidor StreamVault detenido correctamente.")
        return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"\n❌ Error al iniciar StreamVault: {exc}", file=sys.stderr)
        raise SystemExit(1)
