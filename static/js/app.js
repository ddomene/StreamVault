// Estado global de la aplicación
let currentView = 'dashboard';
let allMovies = [];
let allSeries = [];
let activePlatformFilter = { series: 'ALL', movies: 'ALL' };
let searchQuery = '';

const MAJOR_PLATFORMS = new Set([
    'Netflix',
    'Prime Video',
    'Disney+',
    'Max',
    'Apple TV+',
    'SkyShowtime'
]);

const ALLOWED_IMAGE_TYPES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif'
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

document.addEventListener('DOMContentLoaded', () => {
    renderHeaderActions('dashboard');
    setupDropZone('movie-drop-area', 'movie-thumb', 'movie-preview');
    setupDropZone('series-drop-area', 'series-thumb', 'series-preview');
    setupModalAccessibility();
    loadAllData();
});

// Seguridad: escape HTML y sanitización de URLs de imagen
function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function safeImageUrl(url, fallback = '') {
    if (!url || typeof url !== 'string') return fallback;
    const trimmed = url.trim();
    if (
        trimmed.startsWith('/static/') ||
        trimmed.startsWith('https://') ||
        trimmed.startsWith('http://')
    ) {
        // Evitar caracteres que rompan atributos HTML o CSS url(...)
        return trimmed.replace(/["'()\\\n\r<>]/g, '');
    }
    return fallback;
}

function setServerStatus(online) {
    const indicator = document.getElementById('server-status-indicator');
    const textEl = document.getElementById('server-status-text');
    if (!indicator || !textEl) return;
    indicator.classList.toggle('offline', !online);
    textEl.textContent = online
        ? 'Servidor Local Uvicorn Activo'
        : 'Servidor Local Desconectado';
}

async function extractErrorDetail(res, fallbackMsg) {
    try {
        const data = await res.json();
        if (data && typeof data.detail === 'string') return data.detail;
    } catch (_) {
        // Ignorar si no es JSON
    }
    return fallbackMsg;
}

// Cierre de modales con Escape o clic en el fondo
function setupModalAccessibility() {
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
        backdrop.addEventListener('click', e => {
            if (e.target === backdrop) {
                backdrop.classList.remove('open');
            }
        });
    });

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            const openModals = Array.from(document.querySelectorAll('.modal-backdrop.open'));
            if (openModals.length > 0) {
                openModals[openModals.length - 1].classList.remove('open');
            }
        }
    });
}

// Drag & Drop real para las zonas de subida de póster
function setupDropZone(dropAreaId, inputId, previewId) {
    const dropArea = document.getElementById(dropAreaId);
    const input = document.getElementById(inputId);
    if (!dropArea || !input) return;

    ['dragenter', 'dragover'].forEach(evtName => {
        dropArea.addEventListener(evtName, e => {
            e.preventDefault();
            e.stopPropagation();
            dropArea.classList.add('drag-over');
        });
    });

    ['dragleave', 'drop'].forEach(evtName => {
        dropArea.addEventListener(evtName, e => {
            e.preventDefault();
            e.stopPropagation();
            dropArea.classList.remove('drag-over');
        });
    });

    dropArea.addEventListener('drop', e => {
        const files = e.dataTransfer && e.dataTransfer.files;
        if (!files || !files.length) return;
        const file = files[0];
        if (!validateImageFile(file)) return;

        const dt = new DataTransfer();
        dt.items.add(file);
        input.files = dt.files;
        previewImage(input, previewId);
    });
}

function validateImageFile(file) {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        showToast('Formato no permitido. Usa JPG, PNG, WEBP o GIF.', true);
        return false;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
        showToast('La imagen supera el tamaño máximo de 5 MB.', true);
        return false;
    }
    return true;
}

// Cambia entre Dashboard, Series y Películas desde el menú lateral izquierdo
function switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll('.nav-item').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    document.querySelectorAll('.view-section').forEach(sec => {
        sec.classList.remove('active');
    });
    document.getElementById(`view-${viewName}`).classList.add('active');
    renderHeaderActions(viewName);
    refreshUI();
}

// Configura los botones de la esquina superior derecha según la vista
function renderHeaderActions(viewName) {
    const container = document.getElementById('dynamic-header-actions');
    if (viewName === 'series') {
        container.innerHTML = `
            <button class="btn-glass" onclick="openMovieModal()">
                <i class="fa-solid fa-film"></i> Agregar Película
            </button>
            <button class="btn-primary" onclick="openSeriesModal()">
                <i class="fa-solid fa-plus"></i> Añadir Serie
            </button>
        `;
    } else if (viewName === 'movies') {
        container.innerHTML = `
            <button class="btn-primary" onclick="openMovieModal()">
                <i class="fa-solid fa-plus"></i> Agregar Película
            </button>
        `;
    } else {
        container.innerHTML = `
            <button class="btn-glass" onclick="openSeriesModal()">
                <i class="fa-solid fa-tv"></i> Añadir Serie
            </button>
            <button class="btn-primary" onclick="openMovieModal()">
                <i class="fa-solid fa-film"></i> Agregar Película
            </button>
        `;
    }
}

async function loadAllData() {
    try {
        const [moviesRes, seriesRes] = await Promise.all([
            fetch('/api/movies'),
            fetch('/api/series')
        ]);
        if (!moviesRes.ok || !seriesRes.ok) {
            throw new Error('Error de respuesta del servidor');
        }
        allMovies = await moviesRes.json();
        allSeries = await seriesRes.json();

        document.getElementById('badge-series').textContent = allSeries.length;
        document.getElementById('badge-movies').textContent = allMovies.length;

        setServerStatus(true);
        refreshUI();
    } catch (err) {
        setServerStatus(false);
        showToast('Error cargando datos del servidor local', true);
    }
}

function matchesSearchQuery(item, q) {
    if (!q) return true;
    return (
        String(item.title || '').toLowerCase().includes(q) ||
        String(item.year || '').includes(q) ||
        String(item.platform || '').toLowerCase().includes(q)
    );
}

function matchesPlatformFilter(itemPlatform, activeFilter) {
    if (activeFilter === 'ALL') return true;
    if (activeFilter === 'OTHER') {
        return !MAJOR_PLATFORMS.has(itemPlatform || '');
    }
    return itemPlatform === activeFilter;
}

function refreshUI() {
    const q = searchQuery.toLowerCase().trim();

    const filteredSeries = allSeries.filter(
        s => matchesSearchQuery(s, q) && matchesPlatformFilter(s.platform, activePlatformFilter.series)
    );

    const filteredMovies = allMovies.filter(
        m => matchesSearchQuery(m, q) && matchesPlatformFilter(m.platform, activePlatformFilter.movies)
    );

    // Dashboard: 6 últimas series en la primera mitad y 6 últimas películas debajo (mismo criterio de búsqueda)
    const latest6Series = allSeries.filter(s => matchesSearchQuery(s, q)).slice(0, 6);
    const latest6Movies = allMovies.filter(m => matchesSearchQuery(m, q)).slice(0, 6);

    renderSeriesGrid('dashboard-series-grid', latest6Series);
    renderMoviesGrid('dashboard-movies-grid', latest6Movies);
    renderSeriesGrid('all-series-grid', filteredSeries);
    renderMoviesGrid('all-movies-grid', filteredMovies);
}

function getPlatformClass(platform) {
    const p = (platform || '').toLowerCase();
    if (p.includes('netflix')) return 'plat-netflix';
    if (p.includes('prime')) return 'plat-prime';
    if (p.includes('disney')) return 'plat-disney';
    if (p.includes('max') || p.includes('hbo')) return 'plat-max';
    if (p.includes('apple')) return 'plat-apple';
    return 'plat-default';
}

function renderSeriesGrid(containerId, list) {
    const container = document.getElementById(containerId);
    if (!list.length) {
        container.innerHTML = `<div class="empty-state"><i class="fa-solid fa-tv fa-2x"></i><p style="margin-top:10px;">No hay series que mostrar. ¡Pulsa en "Añadir Serie" para agregar la primera!</p></div>`;
        return;
    }

    container.innerHTML = list.map(serie => {
        const seasonsCount = (serie.seasons || []).length;
        let totalEps = 0;
        let watchedEps = 0;
        (serie.seasons || []).forEach(sec => {
            (sec.episodes || []).forEach(ep => {
                totalEps++;
                if (ep.watched) watchedEps++;
            });
        });
        const pct = totalEps > 0 ? Math.round((watchedEps / totalEps) * 100) : 0;

        const safeId = escapeHtml(serie.id);
        const safeTitle = escapeHtml(serie.title);
        const safePlatform = escapeHtml(serie.platform || 'Streaming');
        const safeYear = escapeHtml(serie.year);
        const safeThumb = escapeHtml(safeImageUrl(serie.thumbnail));

        return `
            <article class="media-card" onclick="openSeriesDetail('${safeId}')">
                <div class="poster-wrapper">
                    <img src="${safeThumb}" alt="${safeTitle}" loading="lazy">
                    <div class="poster-overlay">
                        <div class="card-top-badges">
                            <span class="platform-badge ${getPlatformClass(serie.platform)}">${safePlatform}</span>
                            <span class="year-badge">${safeYear}</span>
                        </div>
                    </div>
                </div>
                <div class="card-info">
                    <div>
                        <h3 class="card-title" title="${safeTitle}">${safeTitle}</h3>
                        <div class="card-meta-row" style="margin-top:4px;">
                            <span><i class="fa-solid fa-layer-group"></i> ${seasonsCount} Temp.</span>
                            <span>${watchedEps}/${totalEps} Cap.</span>
                        </div>
                        <div class="progress-bar-wrap" title="${pct}% completado">
                            <div class="progress-bar-fill" style="width: ${pct}%"></div>
                        </div>
                    </div>
                    <div class="card-actions-row">
                        <span class="btn-card-small"><i class="fa-solid fa-list-check"></i> Ver Capítulos</span>
                    </div>
                </div>
            </article>
        `;
    }).join('');
}

function renderMoviesGrid(containerId, list) {
    const container = document.getElementById(containerId);
    if (!list.length) {
        container.innerHTML = `<div class="empty-state"><i class="fa-solid fa-film fa-2x"></i><p style="margin-top:10px;">No hay películas en esta vista. ¡Pulsa en "Agregar Película" para empezar!</p></div>`;
        return;
    }

    container.innerHTML = list.map(movie => {
        const safeId = escapeHtml(movie.id);
        const safeTitle = escapeHtml(movie.title);
        const safePlatform = escapeHtml(movie.platform || 'Streaming');
        const safeYear = escapeHtml(movie.year);
        const safeThumb = escapeHtml(safeImageUrl(movie.thumbnail));

        return `
            <article class="media-card">
                <div class="poster-wrapper">
                    <img src="${safeThumb}" alt="${safeTitle}" loading="lazy">
                    <div class="poster-overlay">
                        <div class="card-top-badges">
                            <span class="platform-badge ${getPlatformClass(movie.platform)}">${safePlatform}</span>
                            <span class="year-badge">${safeYear}</span>
                        </div>
                    </div>
                </div>
                <div class="card-info">
                    <div>
                        <h3 class="card-title" title="${safeTitle}">${safeTitle}</h3>
                        <div class="card-meta-row" style="margin-top:4px;">
                            <span><i class="fa-regular fa-calendar"></i> Estreno ${safeYear}</span>
                        </div>
                    </div>
                    <div class="card-actions-row">
                        <button class="btn-card-small ${movie.watched ? 'watched' : ''}" onclick="toggleMovieWatched('${safeId}', event)">
                            <i class="fa-solid ${movie.watched ? 'fa-circle-check' : 'fa-clock'}"></i>
                            ${movie.watched ? 'Vista' : 'Pendiente'}
                        </button>
                        <button class="btn-icon-delete" title="Eliminar película" onclick="deleteMovie('${safeId}', event)">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </div>
                </div>
            </article>
        `;
    }).join('');
}

// Filtro por plataforma
function filterByPlatform(type, platform, btnEl) {
    activePlatformFilter[type] = platform;
    const parent = btnEl.parentElement;
    parent.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    btnEl.classList.add('active');
    refreshUI();
}

function handleSearch(val) {
    searchQuery = val;
    refreshUI();
}

// Gestión de Modales
function openMovieModal() {
    document.getElementById('form-movie').reset();
    document.getElementById('movie-year').value = new Date().getFullYear();
    const preview = document.getElementById('movie-preview');
    preview.src = '';
    preview.classList.add('hidden');
    document.getElementById('modal-movie').classList.add('open');
}

function openSeriesModal() {
    document.getElementById('form-series').reset();
    document.getElementById('series-year').value = new Date().getFullYear();
    const preview = document.getElementById('series-preview');
    preview.src = '';
    preview.classList.add('hidden');
    const container = document.getElementById('seasons-container');
    container.innerHTML = '';
    addSeasonBlock(1, ['Capítulo 1', 'Capítulo 2']);
    document.getElementById('modal-series').classList.add('open');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('open');
}

function previewImage(input, previewId) {
    const preview = document.getElementById(previewId);
    if (input.files && input.files[0]) {
        const file = input.files[0];
        if (!validateImageFile(file)) {
            input.value = '';
            preview.src = '';
            preview.classList.add('hidden');
            return;
        }
        const reader = new FileReader();
        reader.onload = e => {
            preview.src = e.target.result;
            preview.classList.remove('hidden');
        };
        reader.readAsDataURL(file);
    }
}

// Constructor Dinámico de Temporadas y Capítulos en el Formulario de Series
function addSeasonBlock(defaultSeasonNumber = null, defaultEpisodes = ['']) {
    const container = document.getElementById('seasons-container');
    const currentBlocks = container.querySelectorAll('.season-block').length;
    const seasonNum = defaultSeasonNumber || (currentBlocks + 1);

    const block = document.createElement('div');
    block.className = 'season-block';
    block.innerHTML = `
        <div class="season-block-header">
            <div class="season-num-input">
                <span>Temporada Nº</span>
                <input type="number" class="season-number-field" value="${escapeHtml(seasonNum)}" min="1" max="999" required>
            </div>
            <button type="button" class="btn-icon-delete" title="Eliminar temporada" onclick="this.closest('.season-block').remove()">
                <i class="fa-solid fa-trash"></i> Quitar temporada
            </button>
        </div>
        <div class="episodes-list-builder"></div>
        <button type="button" class="btn-small-add-ep" onclick="addEpisodeInput(this)">
            <i class="fa-solid fa-plus"></i> Añadir Capítulo a esta Temporada
        </button>
    `;

    container.appendChild(block);
    const epList = block.querySelector('.episodes-list-builder');
    defaultEpisodes.forEach(epTitle => {
        appendEpisodeRow(epList, epTitle);
    });
}

function addEpisodeInput(btnElement) {
    const epList = btnElement.previousElementSibling;
    appendEpisodeRow(epList, '');
}

function appendEpisodeRow(epListContainer, initialValue = '') {
    const idx = epListContainer.querySelectorAll('.episode-input-row').length + 1;
    const row = document.createElement('div');
    row.className = 'episode-input-row';
    row.innerHTML = `
        <span class="ep-badge">Cap. ${idx}</span>
        <input type="text" class="episode-title-field" maxlength="300" placeholder="Nombre del capítulo (ej: Piloto, El comienzo...)" value="${escapeHtml(initialValue)}" required>
        <button type="button" class="btn-icon-delete" onclick="removeEpisodeRow(this)" title="Borrar capítulo">
            <i class="fa-solid fa-xmark"></i>
        </button>
    `;
    epListContainer.appendChild(row);
}

function removeEpisodeRow(btn) {
    const list = btn.closest('.episodes-list-builder');
    btn.closest('.episode-input-row').remove();
    list.querySelectorAll('.episode-input-row').forEach((row, index) => {
        row.querySelector('.ep-badge').textContent = `Cap. ${index + 1}`;
    });
}

// Envío de Formulario: Película
async function submitMovieForm(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);

    try {
        const res = await fetch('/api/movies', {
            method: 'POST',
            body: formData
        });
        if (!res.ok) {
            throw new Error(await extractErrorDetail(res, 'Error al guardar la película'));
        }
        closeModal('modal-movie');
        showToast('¡Película añadida a tu lista pendiente!');
        await loadAllData();
    } catch (err) {
        showToast(err.message, true);
    }
}

// Envío de Formulario: Serie con sus Temporadas y Capítulos
async function submitSeriesForm(e) {
    e.preventDefault();
    const formData = new FormData();

    formData.append('title', document.getElementById('series-title').value);
    formData.append('year', document.getElementById('series-year').value);
    formData.append('platform', document.getElementById('series-platform').value);

    const thumbInput = document.getElementById('series-thumb');
    if (thumbInput.files && thumbInput.files[0]) {
        formData.append('thumbnail', thumbInput.files[0]);
    }

    const seasons = [];
    document.querySelectorAll('#seasons-container .season-block').forEach(block => {
        const sNum = parseInt(block.querySelector('.season-number-field').value, 10) || 1;
        const episodes = [];
        block.querySelectorAll('.episode-title-field').forEach(epInput => {
            if (epInput.value.trim()) {
                episodes.push({
                    title: epInput.value.trim(),
                    watched: false
                });
            }
        });
        seasons.push({
            season_number: sNum,
            episodes: episodes
        });
    });

    if (seasons.length === 0) {
        showToast('Añade al menos una temporada a la serie', true);
        return;
    }

    formData.append('seasons_json', JSON.stringify(seasons));

    try {
        const res = await fetch('/api/series', {
            method: 'POST',
            body: formData
        });
        if (!res.ok) {
            throw new Error(await extractErrorDetail(res, 'Error al guardar la serie'));
        }
        closeModal('modal-series');
        showToast('¡Serie y capítulos guardados correctamente!');
        await loadAllData();
    } catch (err) {
        showToast(err.message, true);
    }
}

// Acciones de Películas
async function toggleMovieWatched(movieId, event) {
    event.stopPropagation();
    try {
        const res = await fetch(`/api/movies/${encodeURIComponent(movieId)}/toggle`, { method: 'PATCH' });
        if (!res.ok) {
            throw new Error(await extractErrorDetail(res, 'Error al actualizar estado de la película'));
        }
        await loadAllData();
    } catch (err) {
        showToast(err.message, true);
    }
}

async function deleteMovie(movieId, event) {
    event.stopPropagation();
    const movie = allMovies.find(m => m.id === movieId);
    const label = movie ? `"${movie.title}"` : 'esta película';
    if (!confirm(`¿Seguro que deseas eliminar ${label} del catálogo?`)) return;

    try {
        const res = await fetch(`/api/movies/${encodeURIComponent(movieId)}`, { method: 'DELETE' });
        if (!res.ok) {
            throw new Error(await extractErrorDetail(res, 'Error al eliminar la película'));
        }
        showToast('Película eliminada del catálogo');
        await loadAllData();
    } catch (err) {
        showToast(err.message, true);
    }
}

// Modal de Detalle de Serie y Control de Capítulos
let currentDetailSeriesId = null;

function openSeriesDetail(seriesId) {
    currentDetailSeriesId = seriesId;
    const serie = allSeries.find(s => s.id === seriesId);
    if (!serie) return;

    const safeThumb = safeImageUrl(serie.thumbnail);
    document.getElementById('detail-banner').style.backgroundImage = safeThumb ? `url("${safeThumb}")` : 'none';
    document.getElementById('detail-platform').textContent = serie.platform || 'Streaming';
    document.getElementById('detail-platform').className = `platform-badge ${getPlatformClass(serie.platform)}`;
    document.getElementById('detail-title').textContent = serie.title;

    const seasonsList = serie.seasons || [];
    document.getElementById('detail-meta').textContent = `${serie.year} • ${seasonsList.length} Temporada(s)`;

    const listContainer = document.getElementById('detail-seasons-list');
    const safeId = escapeHtml(serie.id);

    if (seasonsList.length === 0) {
        listContainer.innerHTML = `
            <div class="empty-state" style="padding: 30px;">
                <p>Esta serie aún no tiene temporadas añadidas.</p>
                <button type="button" class="btn-primary" style="margin-top: 12px;" onclick="quickAddSeason('${safeId}')">
                    <i class="fa-solid fa-plus"></i> Añadir Primera Temporada
                </button>
            </div>
        `;
    } else {
        listContainer.innerHTML = seasonsList.map((season, sIdx) => {
            const eps = season.episodes || [];
            const safeSeasonNum = escapeHtml(season.season_number);
            return `
                <div class="detail-season-card" id="season-card-${sIdx}">
                    <div class="detail-season-header">
                        <h4>
                            <span><i class="fa-solid fa-folder-open text-accent"></i> Temporada ${safeSeasonNum}</span>
                            <span class="detail-ep-count">(${eps.length} capítulos)</span>
                        </h4>
                        <div class="detail-season-actions">
                            <button type="button" class="btn-xs-action primary" onclick="showInlineAddEpisode('${safeId}', ${sIdx})" title="Añadir capítulo a esta temporada">
                                <i class="fa-solid fa-plus"></i> Añadir Capítulo
                            </button>
                            <button type="button" class="btn-xs-action danger" onclick="deleteSeasonDirect('${safeId}', ${sIdx})" title="Eliminar Temporada ${safeSeasonNum}">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        </div>
                    </div>
                    <div class="episodes-container" id="season-episodes-${sIdx}">
                        ${eps.map((ep, epIdx) => `
                            <div class="detail-ep-item ${ep.watched ? 'ep-watched' : ''}" id="detail-ep-${sIdx}-${epIdx}">
                                <div class="ep-info-left" onclick="toggleSeriesEpisode('${safeId}', ${sIdx}, ${epIdx}, event)">
                                    <strong style="color:var(--accent-primary);margin-right:8px;font-size:12px;">Cap. ${epIdx + 1}</strong>
                                    <span class="ep-name" id="ep-title-${sIdx}-${epIdx}">${escapeHtml(ep.title)}</span>
                                </div>
                                <div class="ep-actions-right">
                                    <button type="button" class="btn-icon-ep" title="Modificar nombre del capítulo" onclick="startInlineEditEpisode('${safeId}', ${sIdx}, ${epIdx}, event)">
                                        <i class="fa-solid fa-pen"></i>
                                    </button>
                                    <button type="button" class="btn-icon-ep delete" title="Eliminar capítulo" onclick="deleteEpisodeDirect('${safeId}', ${sIdx}, ${epIdx}, event)">
                                        <i class="fa-solid fa-trash-can"></i>
                                    </button>
                                    <button type="button" class="btn-icon-check" title="${ep.watched ? 'Marcar como pendiente' : 'Marcar como visto'}" onclick="toggleSeriesEpisode('${safeId}', ${sIdx}, ${epIdx}, event)">
                                        <i class="fa-solid ${ep.watched ? 'fa-circle-check' : 'fa-regular fa-circle'}" style="color:${ep.watched ? '#10b981' : '#64748b'};font-size:18px;"></i>
                                    </button>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                    <div id="inline-add-container-${sIdx}"></div>
                </div>
            `;
        }).join('') + `
            <div class="detail-add-season-bar">
                <button type="button" class="btn-add-season-wide" onclick="quickAddSeason('${safeId}')">
                    <i class="fa-solid fa-plus"></i> Añadir Nueva Temporada
                </button>
            </div>
        `;
    }

    const delBtn = document.getElementById('btn-delete-series');
    delBtn.onclick = async () => {
        if (!confirm(`¿Eliminar la serie "${serie.title}" y todo su catálogo?`)) return;
        try {
            const res = await fetch(`/api/series/${encodeURIComponent(serie.id)}`, { method: 'DELETE' });
            if (!res.ok) {
                throw new Error(await extractErrorDetail(res, 'Error al eliminar la serie'));
            }
            closeModal('modal-series-detail');
            showToast('Serie eliminada correctamente');
            await loadAllData();
        } catch (err) {
            showToast(err.message, true);
        }
    };

    document.getElementById('modal-series-detail').classList.add('open');
}

// Alternar estado visto/no visto del capítulo
async function toggleSeriesEpisode(seriesId, seasonIdx, epIdx, event) {
    if (event && event.stopPropagation) event.stopPropagation();
    try {
        const res = await fetch(
            `/api/series/${encodeURIComponent(seriesId)}/episode?season_idx=${seasonIdx}&episode_idx=${epIdx}`,
            { method: 'PATCH' }
        );
        if (!res.ok) {
            throw new Error(await extractErrorDetail(res, 'Error al actualizar el capítulo'));
        }
        await loadAllData();
        openSeriesDetail(seriesId);
    } catch (err) {
        showToast(err.message, true);
    }
}

// Edición rápida inline de un capítulo en la vista de detalle
function startInlineEditEpisode(seriesId, seasonIdx, epIdx, event) {
    if (event && event.stopPropagation) event.stopPropagation();
    const serie = allSeries.find(s => s.id === seriesId);
    if (!serie) return;

    const ep = serie.seasons[seasonIdx].episodes[epIdx];
    const epRow = document.getElementById(`detail-ep-${seasonIdx}-${epIdx}`);
    if (!epRow) return;

    const safeId = escapeHtml(seriesId);
    epRow.innerHTML = `
        <div class="inline-edit-ep-box" style="width:100%;" onclick="event.stopPropagation()">
            <strong style="color:var(--accent-primary);margin-right:6px;font-size:12px;">Cap. ${epIdx + 1}</strong>
            <input type="text" id="inline-edit-input-${seasonIdx}-${epIdx}" class="inline-edit-input" maxlength="300" value="${escapeHtml(ep.title)}" placeholder="Nombre del capítulo">
            <button type="button" class="btn-inline-save" onclick="saveInlineEditEpisode('${safeId}', ${seasonIdx}, ${epIdx})">
                <i class="fa-solid fa-check"></i> Guardar
            </button>
            <button type="button" class="btn-inline-cancel" onclick="openSeriesDetail('${safeId}')">
                <i class="fa-solid fa-xmark"></i>
            </button>
        </div>
    `;

    const input = document.getElementById(`inline-edit-input-${seasonIdx}-${epIdx}`);
    if (input) {
        input.focus();
        input.select();
        input.addEventListener('keydown', e => {
            if (e.key === 'Enter') {
                e.preventDefault();
                saveInlineEditEpisode(seriesId, seasonIdx, epIdx);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                openSeriesDetail(seriesId);
            }
        });
    }
}

async function saveInlineEditEpisode(seriesId, seasonIdx, epIdx) {
    const input = document.getElementById(`inline-edit-input-${seasonIdx}-${epIdx}`);
    if (!input) return;
    const newTitle = input.value.trim();
    if (!newTitle) {
        showToast('El título del capítulo no puede estar vacío', true);
        return;
    }

    try {
        const res = await fetch(
            `/api/series/${encodeURIComponent(seriesId)}/seasons/${seasonIdx}/episodes/${epIdx}`,
            {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title: newTitle })
            }
        );
        if (!res.ok) {
            throw new Error(await extractErrorDetail(res, 'Error al modificar el capítulo'));
        }
        await loadAllData();
        openSeriesDetail(seriesId);
        showToast('¡Capítulo modificado correctamente!');
    } catch (err) {
        showToast(err.message, true);
    }
}

// Añadir un capítulo rápidamente dentro de una temporada en la vista de detalle
function showInlineAddEpisode(seriesId, seasonIdx) {
    const serie = allSeries.find(s => s.id === seriesId);
    if (!serie) return;

    const container = document.getElementById(`inline-add-container-${seasonIdx}`);
    if (!container) return;

    const safeId = escapeHtml(seriesId);
    const nextIdx = (serie.seasons[seasonIdx].episodes || []).length + 1;
    container.innerHTML = `
        <div class="inline-add-ep-box" style="margin-top: 8px;">
            <span class="ep-badge">Cap. ${nextIdx}</span>
            <input type="text" id="inline-add-input-${seasonIdx}" class="inline-edit-input" maxlength="300" placeholder="Nombre del nuevo capítulo (ej: Piloto, Final...)">
            <button type="button" class="btn-inline-save" onclick="saveInlineAddEpisode('${safeId}', ${seasonIdx})">
                <i class="fa-solid fa-plus"></i> Añadir
            </button>
            <button type="button" class="btn-inline-cancel" onclick="this.parentElement.remove()">
                <i class="fa-solid fa-xmark"></i>
            </button>
        </div>
    `;

    const input = document.getElementById(`inline-add-input-${seasonIdx}`);
    if (input) {
        input.focus();
        input.addEventListener('keydown', e => {
            if (e.key === 'Enter') {
                e.preventDefault();
                saveInlineAddEpisode(seriesId, seasonIdx);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                container.innerHTML = '';
            }
        });
    }
}

async function saveInlineAddEpisode(seriesId, seasonIdx) {
    const input = document.getElementById(`inline-add-input-${seasonIdx}`);
    if (!input) return;
    const title = input.value.trim();
    if (!title) {
        showToast('Por favor escribe un nombre para el capítulo', true);
        return;
    }

    try {
        const res = await fetch(
            `/api/series/${encodeURIComponent(seriesId)}/seasons/${seasonIdx}/episodes`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title: title, watched: false })
            }
        );
        if (!res.ok) {
            throw new Error(await extractErrorDetail(res, 'Error al añadir capítulo'));
        }
        await loadAllData();
        openSeriesDetail(seriesId);
        showToast('¡Nuevo capítulo añadido!');
    } catch (err) {
        showToast(err.message, true);
    }
}

// Eliminar un capítulo directamente desde la vista de detalle
async function deleteEpisodeDirect(seriesId, seasonIdx, epIdx, event) {
    if (event && event.stopPropagation) event.stopPropagation();
    if (!confirm('¿Seguro que deseas eliminar este capítulo?')) return;

    try {
        const res = await fetch(
            `/api/series/${encodeURIComponent(seriesId)}/seasons/${seasonIdx}/episodes/${epIdx}`,
            { method: 'DELETE' }
        );
        if (!res.ok) {
            throw new Error(await extractErrorDetail(res, 'Error al borrar capítulo'));
        }
        await loadAllData();
        openSeriesDetail(seriesId);
        showToast('Capítulo eliminado');
    } catch (err) {
        showToast(err.message, true);
    }
}

// Añadir una nueva temporada rápidamente a la serie
async function quickAddSeason(seriesId) {
    const serie = allSeries.find(s => s.id === seriesId);
    if (!serie) return;

    const currentNums = (serie.seasons || []).map(s => parseInt(s.season_number, 10) || 0);
    const nextSeasonNum = (currentNums.length > 0 ? Math.max(...currentNums) : 0) + 1;

    try {
        const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}/seasons`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                season_number: nextSeasonNum,
                episodes: [{ title: 'Capítulo 1', watched: false }]
            })
        });
        if (!res.ok) {
            throw new Error(await extractErrorDetail(res, 'Error al añadir la temporada'));
        }
        await loadAllData();
        openSeriesDetail(seriesId);
        showToast(`¡Temporada ${nextSeasonNum} añadida a la serie!`);
    } catch (err) {
        showToast(err.message, true);
    }
}

// Eliminar una temporada entera directamente
async function deleteSeasonDirect(seriesId, seasonIdx) {
    const serie = allSeries.find(s => s.id === seriesId);
    if (!serie || !serie.seasons || !serie.seasons[seasonIdx]) return;
    const sNum = serie.seasons[seasonIdx].season_number;

    if (!confirm(`¿Seguro que deseas eliminar la Temporada ${sNum} y todos sus capítulos?`)) return;

    try {
        const res = await fetch(
            `/api/series/${encodeURIComponent(seriesId)}/seasons/${seasonIdx}`,
            { method: 'DELETE' }
        );
        if (!res.ok) {
            throw new Error(await extractErrorDetail(res, 'Error al eliminar temporada'));
        }
        await loadAllData();
        openSeriesDetail(seriesId);
        showToast(`Temporada ${sNum} eliminada`);
    } catch (err) {
        showToast(err.message, true);
    }
}

// -------------------------------------------------------------
// MODAL COMPLETO DE EDICIÓN DE TEMPORADAS Y CAPÍTULOS
// -------------------------------------------------------------
function openEditSeasonsModalFromDetail() {
    if (currentDetailSeriesId) {
        openEditSeasonsModal(currentDetailSeriesId);
    }
}

function openEditSeasonsModal(seriesId) {
    const serie = allSeries.find(s => s.id === seriesId);
    if (!serie) return;

    document.getElementById('edit-series-id').value = serie.id;
    document.getElementById('edit-seasons-series-title').textContent = `${serie.title} (${serie.year}) — Edición de Temporadas y Capítulos`;

    const container = document.getElementById('edit-seasons-container');
    container.innerHTML = '';

    const seasons = serie.seasons || [];
    if (seasons.length === 0) {
        addEditSeasonBlock(1, [{ title: 'Capítulo 1', watched: false }]);
    } else {
        seasons.forEach(sec => {
            addEditSeasonBlock(sec.season_number, sec.episodes || []);
        });
    }

    document.getElementById('modal-edit-seasons').classList.add('open');
}

function addEditSeasonBlock(defaultSeasonNumber = null, defaultEpisodes = null) {
    const container = document.getElementById('edit-seasons-container');

    let seasonNum = defaultSeasonNumber;
    if (seasonNum === null) {
        const existingNums = Array.from(container.querySelectorAll('.season-number-field'))
            .map(inp => parseInt(inp.value, 10) || 0);
        seasonNum = (existingNums.length > 0 ? Math.max(...existingNums) : 0) + 1;
    }

    const block = document.createElement('div');
    block.className = 'season-block';
    block.innerHTML = `
        <div class="season-block-header">
            <div class="season-num-input">
                <span>Temporada Nº</span>
                <input type="number" class="season-number-field" value="${escapeHtml(seasonNum)}" min="1" max="999" required>
            </div>
            <button type="button" class="btn-icon-delete" title="Eliminar temporada" onclick="this.closest('.season-block').remove()">
                <i class="fa-solid fa-trash"></i> Quitar temporada
            </button>
        </div>
        <div class="episodes-list-builder"></div>
        <button type="button" class="btn-small-add-ep" onclick="addEditEpisodeInput(this)">
            <i class="fa-solid fa-plus"></i> Añadir Capítulo a esta Temporada
        </button>
    `;

    container.appendChild(block);
    const epList = block.querySelector('.episodes-list-builder');

    if (defaultEpisodes && defaultEpisodes.length > 0) {
        defaultEpisodes.forEach(ep => {
            appendEditEpisodeRow(epList, ep.title, !!ep.watched);
        });
    } else {
        appendEditEpisodeRow(epList, 'Capítulo 1', false);
    }
}

function addEditEpisodeInput(btnElement) {
    const epList = btnElement.previousElementSibling;
    appendEditEpisodeRow(epList, '', false);
}

function appendEditEpisodeRow(epListContainer, initialTitle = '', isWatched = false) {
    const idx = epListContainer.querySelectorAll('.episode-input-row').length + 1;
    const row = document.createElement('div');
    row.className = 'episode-input-row';
    row.dataset.watched = isWatched ? 'true' : 'false';
    row.innerHTML = `
        <span class="ep-badge">Cap. ${idx}</span>
        <input type="text" class="episode-title-field" maxlength="300" placeholder="Nombre del capítulo..." value="${escapeHtml(initialTitle)}" required>
        <span class="ep-status-pill ${isWatched ? 'watched' : ''}" title="${isWatched ? 'Capítulo ya visto' : 'Capítulo pendiente'}">
            <i class="fa-solid ${isWatched ? 'fa-check' : 'fa-clock'}"></i> ${isWatched ? 'Visto' : 'Pendiente'}
        </span>
        <button type="button" class="btn-icon-delete" onclick="removeEpisodeRow(this)" title="Borrar capítulo">
            <i class="fa-solid fa-xmark"></i>
        </button>
    `;
    epListContainer.appendChild(row);
}

async function submitEditSeasonsForm(e) {
    e.preventDefault();
    const seriesId = document.getElementById('edit-series-id').value;
    const blocks = document.querySelectorAll('#edit-seasons-container .season-block');

    if (blocks.length === 0) {
        showToast('Debes tener al menos una temporada', true);
        return;
    }

    const seasons = [];
    blocks.forEach(block => {
        const sNum = parseInt(block.querySelector('.season-number-field').value, 10) || 1;
        const episodes = [];
        block.querySelectorAll('.episode-input-row').forEach(row => {
            const epInput = row.querySelector('.episode-title-field');
            const titleVal = epInput ? epInput.value.trim() : '';
            const watchedVal = row.dataset.watched === 'true';
            if (titleVal) {
                episodes.push({
                    title: titleVal,
                    watched: watchedVal
                });
            }
        });
        seasons.push({
            season_number: sNum,
            episodes: episodes
        });
    });

    try {
        const res = await fetch(`/api/series/${encodeURIComponent(seriesId)}/seasons`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ seasons: seasons })
        });
        if (!res.ok) {
            throw new Error(await extractErrorDetail(res, 'Error al actualizar las temporadas'));
        }
        closeModal('modal-edit-seasons');
        showToast('¡Temporadas y capítulos guardados correctamente!');
        await loadAllData();
        openSeriesDetail(seriesId);
    } catch (err) {
        showToast(err.message, true);
    }
}

function showToast(msg, isError = false) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    if (isError) toast.style.borderLeftColor = '#ef4444';

    const icon = document.createElement('i');
    icon.className = `fa-solid ${isError ? 'fa-triangle-exclamation' : 'fa-circle-check'}`;
    const span = document.createElement('span');
    span.textContent = String(msg ?? '');

    toast.appendChild(icon);
    toast.appendChild(span);
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3400);
}

// -------------------------------------------------------------
// IMPORTADOR DE CAPÍTULOS DESDE WIKIPEDIA
// -------------------------------------------------------------
let wikiImportTarget = 'create'; // 'create' o 'edit'
let currentWikiData = null;

function openWikiImportModal(target = 'create') {
    wikiImportTarget = target;
    currentWikiData = null;

    document.getElementById('wiki-url-input').value = '';
    document.getElementById('wiki-loading').classList.add('hidden');
    document.getElementById('wiki-error').classList.add('hidden');
    document.getElementById('wiki-results').classList.add('hidden');
    document.getElementById('btn-apply-wiki').disabled = true;

    const autofillWrap = document.getElementById('wiki-autofill-container');
    if (autofillWrap) {
        autofillWrap.style.display = (target === 'create') ? 'block' : 'none';
    }

    document.getElementById('modal-wiki-import').classList.add('open');
    setTimeout(() => {
        document.getElementById('wiki-url-input').focus();
    }, 100);
}

async function fetchWikiEpisodes() {
    const input = document.getElementById('wiki-url-input');
    const url = input.value.trim();

    if (!url) {
        showToast('Por favor introduce un enlace de Wikipedia', true);
        input.focus();
        return;
    }

    if (!url.toLowerCase().includes('wikipedia.org')) {
        showToast('El enlace debe ser de Wikipedia (ej: https://es.wikipedia.org/wiki/...)', true);
        return;
    }

    const loadingEl = document.getElementById('wiki-loading');
    const errorEl = document.getElementById('wiki-error');
    const resultsEl = document.getElementById('wiki-results');
    const fetchBtn = document.getElementById('btn-fetch-wiki');

    loadingEl.classList.remove('hidden');
    errorEl.classList.add('hidden');
    resultsEl.classList.add('hidden');
    fetchBtn.disabled = true;

    try {
        const res = await fetch('/api/wikipedia/episodes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: url })
        });

        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.detail || 'Error al analizar la página de Wikipedia');
        }

        currentWikiData = data;
        loadingEl.classList.add('hidden');
        renderWikiResults(data);
        resultsEl.classList.remove('hidden');
    } catch (err) {
        loadingEl.classList.add('hidden');
        errorEl.classList.remove('hidden');
        document.getElementById('wiki-error-msg').textContent = err.message;
    } finally {
        fetchBtn.disabled = false;
    }
}

function renderWikiResults(data) {
    document.getElementById('wiki-detected-title').textContent = data.series_title || 'Serie encontrada';
    document.getElementById('wiki-detected-count').textContent = `${(data.seasons || []).length} temporada(s) encontradas`;

    const container = document.getElementById('wiki-seasons-accordion');
    container.innerHTML = (data.seasons || []).map((season, sIdx) => {
        const eps = season.episodes || [];
        return `
            <div class="wiki-season-card" id="wiki-season-card-${sIdx}">
                <div class="wiki-season-head">
                    <label class="custom-checkbox-label">
                        <input type="checkbox" class="wiki-season-master-check" data-season="${sIdx}" onchange="toggleWikiSeasonMaster(${sIdx}, this.checked)" checked>
                        <strong>Temporada ${escapeHtml(season.season_number)}</strong>
                        <span class="wiki-season-orig-title">${escapeHtml(season.title)}</span>
                    </label>
                    <span class="wiki-ep-tally" id="wiki-tally-${sIdx}">${eps.length}/${eps.length}</span>
                </div>
                <div class="wiki-ep-grid" id="wiki-ep-grid-${sIdx}">
                    ${eps.map((ep, epIdx) => `
                        <label class="wiki-ep-choice checked" id="wiki-choice-${sIdx}-${epIdx}">
                            <input type="checkbox" class="wiki-ep-checkbox" data-season="${sIdx}" data-ep="${epIdx}" checked onchange="onWikiEpCheckChange(${sIdx}, ${epIdx})">
                            <span class="wiki-ep-badge">Cap. ${escapeHtml(ep.episode_number)}</span>
                            <span class="wiki-ep-text" title="${escapeHtml(ep.title)}">${escapeHtml(ep.title)}</span>
                        </label>
                    `).join('')}
                </div>
            </div>
        `;
    }).join('');

    updateWikiSelectionSummary();
}

function toggleWikiSeasonMaster(seasonIdx, isChecked) {
    const checkboxes = document.querySelectorAll(`.wiki-ep-checkbox[data-season="${seasonIdx}"]`);
    checkboxes.forEach(chk => {
        chk.checked = isChecked;
        const epIdx = chk.dataset.ep;
        const choice = document.getElementById(`wiki-choice-${seasonIdx}-${epIdx}`);
        if (choice) choice.classList.toggle('checked', isChecked);
    });

    const tally = document.getElementById(`wiki-tally-${seasonIdx}`);
    if (tally) {
        const total = checkboxes.length;
        tally.textContent = `${isChecked ? total : 0}/${total}`;
    }

    updateWikiSelectionSummary();
}

function onWikiEpCheckChange(seasonIdx, epIdx) {
    const choice = document.getElementById(`wiki-choice-${seasonIdx}-${epIdx}`);
    const chk = choice ? choice.querySelector('input') : null;
    if (choice && chk) {
        choice.classList.toggle('checked', chk.checked);
    }

    const checkboxes = Array.from(document.querySelectorAll(`.wiki-ep-checkbox[data-season="${seasonIdx}"]`));
    const checkedCount = checkboxes.filter(c => c.checked).length;
    const masterCheck = document.querySelector(`.wiki-season-master-check[data-season="${seasonIdx}"]`);

    if (masterCheck) {
        masterCheck.checked = (checkedCount === checkboxes.length);
        masterCheck.indeterminate = (checkedCount > 0 && checkedCount < checkboxes.length);
    }

    const tally = document.getElementById(`wiki-tally-${seasonIdx}`);
    if (tally) {
        tally.textContent = `${checkedCount}/${checkboxes.length}`;
    }

    updateWikiSelectionSummary();
}

function setAllWikiChecked(isChecked) {
    document.querySelectorAll('.wiki-ep-checkbox').forEach(chk => {
        chk.checked = isChecked;
        const sIdx = chk.dataset.season;
        const epIdx = chk.dataset.ep;
        const choice = document.getElementById(`wiki-choice-${sIdx}-${epIdx}`);
        if (choice) choice.classList.toggle('checked', isChecked);
    });

    document.querySelectorAll('.wiki-season-master-check').forEach(master => {
        master.checked = isChecked;
        master.indeterminate = false;
    });

    if (currentWikiData && currentWikiData.seasons) {
        currentWikiData.seasons.forEach((season, sIdx) => {
            const total = (season.episodes || []).length;
            const tally = document.getElementById(`wiki-tally-${sIdx}`);
            if (tally) tally.textContent = `${isChecked ? total : 0}/${total}`;
        });
    }

    updateWikiSelectionSummary();
}

function updateWikiSelectionSummary() {
    const checkedEps = document.querySelectorAll('.wiki-ep-checkbox:checked');
    const totalSelected = checkedEps.length;

    const seasonsSet = new Set();
    checkedEps.forEach(chk => seasonsSet.add(chk.dataset.season));

    const summaryText = document.getElementById('wiki-selected-text');
    if (summaryText) {
        summaryText.textContent = `${totalSelected} capítulo(s) seleccionado(s) en ${seasonsSet.size} temporada(s)`;
    }

    const applyBtn = document.getElementById('btn-apply-wiki');
    if (applyBtn) {
        applyBtn.disabled = (totalSelected === 0);
    }
}

function applyWikiImport() {
    if (!currentWikiData || !currentWikiData.seasons) return;

    const selectedSeasons = [];
    let totalImported = 0;

    currentWikiData.seasons.forEach((season, sIdx) => {
        const checkedEps = document.querySelectorAll(`.wiki-ep-checkbox[data-season="${sIdx}"]:checked`);
        if (checkedEps.length > 0) {
            const epTitles = [];
            checkedEps.forEach(chk => {
                const epIdx = parseInt(chk.dataset.ep, 10);
                const ep = season.episodes[epIdx];
                if (ep) {
                    epTitles.push(ep.title);
                    totalImported++;
                }
            });
            selectedSeasons.push({
                season_number: season.season_number,
                episodes: epTitles
            });
        }
    });

    if (selectedSeasons.length === 0) {
        showToast('No has seleccionado ningún capítulo para importar', true);
        return;
    }

    const mode = document.querySelector('input[name="wiki-import-mode"]:checked')?.value || 'replace';

    if (wikiImportTarget === 'create') {
        const autofillCheck = document.getElementById('wiki-autofill-title');
        if (autofillCheck && autofillCheck.checked && currentWikiData.series_title) {
            const titleField = document.getElementById('series-title');
            if (titleField) {
                titleField.value = currentWikiData.series_title;
            }
        }

        const container = document.getElementById('seasons-container');
        if (mode === 'replace') {
            container.innerHTML = '';
        }

        selectedSeasons.forEach(sec => {
            addSeasonBlock(sec.season_number, sec.episodes);
        });
    } else if (wikiImportTarget === 'edit') {
        const container = document.getElementById('edit-seasons-container');
        if (mode === 'replace') {
            container.innerHTML = '';
        }

        selectedSeasons.forEach(sec => {
            const epObjects = sec.episodes.map(title => ({ title: title, watched: false }));
            addEditSeasonBlock(sec.season_number, epObjects);
        });
    }

    closeModal('modal-wiki-import');
    showToast(`¡${totalImported} capítulos importados con éxito desde Wikipedia!`);
}
