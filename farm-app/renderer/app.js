// LlmOnLan Farm — renderer. Drives three screens (welcome → setup wizard → running)
// over the `farm` bridge (see preload). No Node here; everything is IPC.

const $ = (sel) => document.querySelector(sel);

const PHASE_ICON = { pending: '', active: '<span class="spin">◜</span>', done: '✓', error: '✕' };

let theme = 'system';
let webviewLoaded = false;
let installed = false;
let shareWithNetwork = false;

// --- theme ------------------------------------------------------------------

function applyThemeClass(t) {
    const dark = t === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : t === 'dark';
    document.documentElement.classList.toggle('light', !dark);
    document.documentElement.classList.toggle('dark', dark);
}
function setTheme(t) {
    theme = t;
    applyThemeClass(t);
    window.farm.setTheme(t);
    const sel = $('#sel-theme'); if (sel) sel.value = t;
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (theme === 'system') applyThemeClass('system'); });

// --- screens ----------------------------------------------------------------

function showScreen(name) {
    for (const s of ['welcome', 'setup', 'running']) $(`#screen-${s}`).classList.toggle('hidden', s !== name);
    $('#running-chrome').classList.toggle('hidden', name !== 'running');
}

// --- toast ------------------------------------------------------------------

let toastTimer = null;
function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), 3200);
}

// --- welcome ----------------------------------------------------------------

// The computer, the model that suits it and the others (installer.ts scanSetup, whose words come from
// farm/src/firstModel.js), then the time each download takes, measured on the first seconds. Nothing is installed before
// the button.
let scan = null;
let chosenModel = null;   // the id Install, and a Retry, set up
let times = null;         // {id: "about 22 minutes"} once measured; false when it could not be

function renderPick() {
    const c = scan.choices.find((x) => x.id === chosenModel);
    $('#pick-title').textContent = c !== scan.choices[0] ? 'The model you chose' : scan.kept ? "This farm's model" : scan.small ? 'A small model to start with' : 'The model that suits it';
    $('#pick-name').textContent = `${c.name}.`;
    $('#pick-line').textContent = c.line;
    const time = !c.downloadGb ? '' : times ? `On this connection: ${times[c.id]}.`
        : times === null ? 'Measuring this connection…' : 'The time could not be measured: is this computer online?';
    $('#pick-size').textContent = `${c.download} ${time}`;
    $('#pick-warning').textContent = c.short || '';
    $('#pick-warning').classList.toggle('hidden', !c.short);
    $('#btn-setup').disabled = !!c.short;
}

async function renderWelcome() {
    showScreen('welcome');
    $('#btn-setup').disabled = true;
    const r = await window.farm.scanSetup();
    if (r.error) {
        $('#pick-warning').textContent = r.error;
        $('#pick-warning').classList.remove('hidden');
        return;
    }
    scan = r.scan;
    if (!scan.choices.some((c) => c.id === chosenModel)) chosenModel = scan.chosen;
    $('#pick-computer').textContent = scan.computer;
    $('#pick-list').innerHTML = scan.choices.map((c) => `<label class="pick-row">
        <input type="radio" name="pick" value="${escapeAttr(c.id)}"${c.id === chosenModel ? ' checked' : ''} />
        <span><strong>${escapeHtml(c.name)}</strong> <span class="muted">${escapeHtml(c.size)}</span><br /><span class="muted small">${escapeHtml(c.line)}</span></span>
    </label>`).join('');
    $('#pick-model').classList.remove('hidden');
    $('#pick-more').classList.remove('hidden');
    times = null;
    renderPick();
    times = await window.farm.measureDownload() || false;
    renderPick();
}

// --- setup wizard -----------------------------------------------------------

function renderPhases(phases) {
    const list = $('#phase-list');
    list.innerHTML = phases.map((p) => {
        const detail = p.detail ? `<div class="phase-detail" title="${escapeAttr(p.detail)}">${escapeHtml(p.detail)}</div>` : '';
        const bar = (typeof p.percent === 'number')
            ? `<div class="progress"><span style="width:${Math.max(0, Math.min(100, p.percent))}%"></span></div>` : '';
        return `<li class="phase ${p.status}">
            <span class="phase-icon">${PHASE_ICON[p.status] || ''}</span>
            <span class="phase-body">
                <span class="phase-label">${escapeHtml(p.label)}</span>
                ${detail}${bar}
            </span>
        </li>`;
    }).join('');
}

function onSetupProgress(p) {
    if (Array.isArray(p.phases)) renderPhases(p.phases);
    if (p.log) {
        const pre = $('#setup-log');
        pre.textContent += p.log + '\n';
        pre.scrollTop = pre.scrollHeight;
    }
    const err = $('#setup-error');
    if (p.error) {
        $('#setup-error-msg').textContent = p.error;
        err.classList.remove('hidden');
    } else {
        err.classList.add('hidden');
    }
    if (p.installed) {
        installed = true;
        goRunning();
    }
}

async function beginSetup() {
    $('#setup-error').classList.add('hidden');
    $('#setup-log').textContent = '';
    showScreen('setup');
    await window.farm.startSetup(chosenModel); // progress arrives over onSetupProgress; installed:true flips the screen
}

// --- running ----------------------------------------------------------------

// Moving between running and stopped: the toggle waits, and the overlay says what is happening.
const transient = (status) => status === 'starting' || status === 'restarting' || status === 'stopping';
function statusClass(status) {
    if (status === 'ready') return 'ready';
    if (transient(status)) return 'busy';
    if (status === 'error') return 'error';
    return '';
}
function statusLabel(status) {
    return { ready: 'Running', starting: 'Starting…', restarting: 'Restarting…', stopping: 'Stopping…', stopped: 'Stopped', error: 'Error', idle: 'Idle' }[status] || status;
}

async function ensureWebview() {
    if (webviewLoaded) return;
    const w = await window.farm.getAdminWebview();
    if (!w) return;
    const wv = $('#admin');
    // One failed first load (panel still binding, a paused laptop waking) used
    // to leave a permanently dead pane — the webview never retries by itself.
    if (!wv.dataset.failWired) {
        wv.dataset.failWired = '1';
        wv.addEventListener('did-fail-load', (e) => {
            if (e.errorCode === -3) return;   // ERR_ABORTED — navigation churn, not a failure
            webviewLoaded = false;
            setTimeout(() => { ensureWebview(); }, 2000);
        });
    }
    wv.setAttribute('preload', w.preloadUrl);
    wv.setAttribute('src', w.url);
    webviewLoaded = true;
}

function renderFarmState(s) {
    // Chrome status dot + Start/Stop label.
    $('#status-dot').className = 'dot ' + statusClass(s.status);
    $('#status-text').textContent = statusLabel(s.status);
    const running = s.status === 'ready' || s.status === 'starting' || s.status === 'restarting' || s.status === 'stopping';
    const toggle = $('#btn-toggle');
    // In 'error' the farm may still be running behind the screen (farmSupervisor watchForLateRecovery): pressing
    // starts it over from the beginning, so the button says Restart (review of the app's text, 2026-12-04).
    toggle.textContent = running ? 'Stop' : s.status === 'error' ? 'Restart' : 'Start';
    toggle.disabled = transient(s.status);

    // LAN address / privacy posture (only meaningful once the farm is up).
    const lanBar = $('#lan-bar');
    const lanUrlEl = $('#lan-url');
    const copyBtn = $('#btn-copy-lan');
    if (s.status === 'ready') {
        lanBar.classList.remove('hidden');
        if (shareWithNetwork && s.lanUrls && s.lanUrls.length) {
            $('.lan-label').textContent = 'Sharing compute — clients on this network connect automatically. OpenAI endpoint:';
            lanUrlEl.textContent = s.lanUrls[0];
            lanUrlEl.classList.remove('hidden');
            copyBtn.classList.remove('hidden');
        } else {
            // Private (or shared but no LAN address yet): don't invite connections.
            $('.lan-label').textContent = '🔒 Private — only this machine can use this farm. Turn on “Share compute” in Settings to serve the network.';
            lanUrlEl.classList.add('hidden');
            copyBtn.classList.add('hidden');
        }
    } else {
        lanBar.classList.add('hidden');
    }

    // Webview vs overlay.
    const overlay = $('#farm-overlay');
    const wv = $('#admin');
    if (s.status === 'ready') {
        ensureWebview();
        overlay.classList.add('hidden');
        wv.classList.remove('hidden');
    } else {
        wv.classList.add('hidden');
        overlay.classList.remove('hidden');
        $('.spinner').style.display = transient(s.status) ? '' : 'none';
        // While starting, prefer the supervisor's live message — the first boot
        // after an install/update downloads multi-GB weights, and the supervisor
        // streams "<tag>: <what> — N%" (e.g. "llama.cpp: model weights — 43%") through `message`.
        const msg = s.status === 'stopped' ? 'The farm is stopped.'
            : s.status === 'error' ? (s.message || 'The farm hit an error.')
            : s.status === 'stopping' ? (s.message || 'Stopping the farm…')
            : (s.message || 'Starting the farm…');
        $('#overlay-msg').textContent = msg;
        const action = $('#btn-overlay-action');
        if (s.status === 'stopped' || s.status === 'error') {
            action.textContent = s.status === 'error' ? 'Restart the farm' : 'Start the farm';
            action.classList.remove('hidden');
        } else {
            action.classList.add('hidden');
        }
    }
}

function goRunning() {
    showScreen('running');
    window.farm.getFarmState().then(renderFarmState);
}

// --- settings drawer --------------------------------------------------------

function openSettings() { $('#settings-panel').classList.remove('hidden'); }
function closeSettings() { $('#settings-panel').classList.add('hidden'); }

function updateShareHint() {
    $('#share-hint').textContent = shareWithNetwork
        ? 'On — other people on this network can discover and use this machine for AI compute.'
        : 'Off — the farm is private to this machine. No one else on the network can reach or use it.';
}

function wireSettings(prefs) {
    $('#sel-theme').value = prefs.theme;
    $('#chk-launch').checked = !!prefs.launchAtLogin;
    $('#chk-autoupdate').checked = !!prefs.autoUpdate;
    $('#chk-share').checked = shareWithNetwork;
    updateShareHint();
    $('#app-version').textContent = 'v' + prefs.appVersion;
    $('#admin-token').textContent = prefs.adminToken ? prefs.adminToken.slice(0, 8) + '…' : '—';
    $('#btn-copy-token').onclick = () => { if (prefs.adminToken) { window.farm.copyText(prefs.adminToken); toast('Token copied.'); } };

    $('#sel-theme').addEventListener('change', (e) => setTheme(e.target.value));
    // Model name, context window and capacity moved to the farm panel (the main
    // window): they belong next to the backend they act on, and the panel applies
    // them live instead of restarting the farm for each one.
    $('#chk-share').addEventListener('change', async (e) => {
        shareWithNetwork = e.target.checked;
        updateShareHint();
        toast(shareWithNetwork ? 'Sharing with the network: the farm restarts now if it is running…' : 'Going private: the farm restarts now if it is running…');
        const r = await window.farm.setShareNetwork(shareWithNetwork);
        if (r && r.farmState) renderFarmState(r.farmState);
    });
    $('#chk-launch').addEventListener('change', (e) => window.farm.setLaunchAtLogin(e.target.checked));
    $('#chk-autoupdate').addEventListener('change', (e) => window.farm.setAutoUpdate(e.target.checked));
    $('#btn-open-logs').addEventListener('click', () => window.farm.openLogs());
    $('#btn-check-update').addEventListener('click', async () => {
        const b = $('#btn-check-update');
        b.textContent = 'Checking…'; b.disabled = true;
        const r = await window.farm.checkAppUpdate();
        b.disabled = false; b.textContent = 'Check for updates';
        if (r.error) $('#update-status').textContent = `Couldn't check: ${r.error}`;
        else if (r.updateAvailable && r.url) showUpdateAvailable(r.latest, r.url);
        else $('#update-status').textContent = `Up to date (v${r.current}).`;
    });
}

// Manual updates: flip the button into a "Download vX" that opens the release page.
function showUpdateAvailable(version, url) {
    $('#update-status').textContent = `Version ${version} is available.`;
    const b = $('#btn-check-update');
    b.textContent = `Download v${version}`;
    b.disabled = false;
    b.onclick = () => window.farm.openExternal(url);
}

// --- helpers ----------------------------------------------------------------

function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function escapeAttr(s) { return escapeHtml(s); }

// --- boot -------------------------------------------------------------------

async function boot() {
    const init = await window.farm.getInitState();
    const prefs = init.prefs;
    installed = prefs.installed;
    theme = prefs.theme;
    shareWithNetwork = !!prefs.shareWithNetwork;
    applyThemeClass(theme);
    wireSettings(prefs);

    if (installed) {
        goRunning();
        if (init.farmState) renderFarmState(init.farmState);
    } else {
        renderWelcome();
    }

    // Live pushes.
    window.farm.onSetupProgress(onSetupProgress);
    window.farm.onFarmState(renderFarmState);
    window.farm.onUpdateAvailable((i) => {
        toast(`A new version (v${i.version}) is available — open Settings to download.`);
        showUpdateAvailable(i.version, i.url);
    });

    // Wiring.
    $('#btn-setup').addEventListener('click', beginSetup);
    $('#btn-retry').addEventListener('click', beginSetup);
    $('#btn-rechoose').addEventListener('click', renderWelcome);
    $('#pick-list').addEventListener('change', (e) => { chosenModel = e.target.value; renderPick(); });
    $('#btn-theme').addEventListener('click', () => {
        const dark = document.documentElement.classList.contains('dark');
        setTheme(dark ? 'light' : 'dark');
    });
    $('#btn-settings').addEventListener('click', openSettings);
    $('#btn-settings-close').addEventListener('click', closeSettings);
    // Stopping kills every connected user's chat mid-sentence — one accidental
    // click should not do that silently (hence the confirm below).
    $('#btn-toggle').addEventListener('click', async () => {
        const s = await window.farm.getFarmState();
        const running = s.status === 'ready' || s.status === 'starting' || s.status === 'restarting';
        if (running && !confirm('Stop the farm? Everyone connected loses their chat mid-answer. A farm that serves with vLLM takes about 2 minutes to start again.')) return;
        renderFarmState(await (running ? window.farm.farmStop() : window.farm.farmStart()));
    });
    $('#btn-overlay-action').addEventListener('click', async () => renderFarmState(await window.farm.farmStart()));
    $('#btn-copy-lan').addEventListener('click', () => {
        window.farm.copyText($('#lan-url').textContent);
        toast('Endpoint copied.');
    });
}

boot();
