# Changelog

Todos los cambios notables de **StreamVault** se documentan en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y este proyecto sigue [Semantic Versioning](https://semver.org/lang/es/).

## [1.0.0] - 2026-11-28

### Añadido
- **Interfaz web local tipo plataforma de streaming** con Dashboard dividido (últimas 6 series y últimas 6 películas), vista de catálogo de Series y vista de catálogo de Películas.
- **Lanzador en 1 clic** ([start.bat](start.bat) para Windows, [start.sh](start.sh) para Linux/macOS y [run.py](run.py) multiplataforma) con detección e instalación automática de dependencias de `requirements.txt`, respaldo en `.venv`, detección de puertos y apertura automática del navegador.
- **Gestión completa de series**: constructor dinámico de temporadas y capítulos, barra de progreso automática, marcado rápido de episodios vistos, edición en línea y editor completo de temporadas.
- **Importador automático desde Wikipedia** (ES / EN / FR) con detección automática de anexos de episodios, soporte de tablas con `colspan` y dobles cabeceras, selección granular y modo reemplazar/añadir.
- **Gestión de películas** con subida local de pósters mediante clic o **Drag & Drop** (JPG, PNG, WEBP, GIF, máx. 5 MB), vista previa y limpieza automática de miniaturas huérfanas al eliminar registros.
- **Búsqueda global en tiempo real** (título, año y plataforma) y filtros rápidos por plataforma en todas las vistas.
- **Documentación multiidioma** con badges de banderas enlazados entre [README.md](README.md) (Español), [README.en.md](README.en.md) (Inglés) y [README.fr.md](README.fr.md) (Francés), además de licencia **MIT** ([LICENSE](LICENSE)).

### Seguridad y estabilidad
- Protección anti-SSRF en el importador de Wikipedia (validación estricta de dominio `*.wikipedia.org` sobre HTTPS, redirecciones validadas y límite de 5 MB).
- Validación de imágenes subidas por extensión permitida y *magic bytes*, junto con cabeceras `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN` y `Content-Security-Policy` en `/static/uploads`.
- Sanitización de todas las inserciones al DOM en el frontend (`escapeHtml` y `safeImageUrl`) contra XSS.
- Persistencia local atómica en `data/db.json` con bloqueo de concurrencia (`threading.Lock`) y autorecuperación ante archivos corruptos.
- Diseño responsive adaptado a tablets y dispositivos móviles.
