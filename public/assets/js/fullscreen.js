/* Shared fullscreen behavior. Non-Raft pages default to auto-fullscreen after the first trusted interaction. */
(function () {
    'use strict';

    var PREF_KEY = 'faturdev.fullscreen.auto.v1';
    var isRaftPage = function () {
        return !!document.getElementById('tp') || /\/game\/raft(?:\/|$)/i.test(window.location.pathname || '');
    };

    function currentFullscreenElement() {
        return document.fullscreenElement || document.webkitFullscreenElement || null;
    }

    function readPreference() {
        try {
            var saved = window.localStorage.getItem(PREF_KEY);
            return saved === null ? true : saved === 'on';
        } catch (error) {
            return true;
        }
    }

    var autoFullscreenEnabled = true;
    var firstGestureHandled = false;
    var wasFullscreen = false;
    var navigationIntent = false;

    function writePreference(enabled) {
        autoFullscreenEnabled = !!enabled;
        try {
            window.localStorage.setItem(PREF_KEY, autoFullscreenEnabled ? 'on' : 'off');
        } catch (error) {
            /* The current page still honors the preference if storage is unavailable. */
        }
    }

    function showNotice(message) {
        var old = document.getElementById('siteFullscreenNotice');
        if (old) old.remove();
        var notice = document.createElement('div');
        notice.id = 'siteFullscreenNotice';
        notice.setAttribute('role', 'status');
        notice.textContent = message;
        document.body.appendChild(notice);
        window.setTimeout(function () {
            if (notice.parentNode) notice.parentNode.removeChild(notice);
        }, 5200);
    }

    function ensureMenuHint(button) {
        if (!button || !button.parentNode || button.nextElementSibling && button.nextElementSibling.classList.contains('fullscreen-menu-hint')) return;
        var hint = document.createElement('small');
        hint.className = 'fullscreen-menu-hint';
        hint.textContent = 'ON: masuk layar penuh setelah ketukan/klik pertama.';
        button.parentNode.insertBefore(hint, button.nextSibling);
    }

    function syncMenuSwitches(buttons) {
        buttons.forEach(function (button) {
            button.setAttribute('aria-checked', String(autoFullscreenEnabled));
            button.setAttribute('aria-label', autoFullscreenEnabled ? 'Layar penuh otomatis aktif' : 'Layar penuh otomatis mati');
            button.classList.toggle('is-on', autoFullscreenEnabled);
            button.textContent = 'Layar penuh';
            button.title = autoFullscreenEnabled
                ? 'ON: masuk layar penuh setelah interaksi pertama. Klik untuk mematikan.'
                : 'OFF: tetap di mode normal. Klik untuk mengaktifkan.';
            ensureMenuHint(button);
            var hint = button.nextElementSibling;
            if (hint && hint.classList.contains('fullscreen-menu-hint')) {
                hint.textContent = autoFullscreenEnabled
                    ? 'ON: masuk layar penuh setelah ketukan/klik pertama. Browser membutuhkan interaksi pengguna.'
                    : 'OFF: halaman tetap dalam mode normal sampai kamu mengaktifkannya dari menu.';
            }
        });
    }

    function syncRaftButton(button) {
        var active = !!currentFullscreenElement();
        button.setAttribute('aria-pressed', String(active));
        button.classList.toggle('is-on', active);
        button.innerHTML = '<span class="fs-icon" aria-hidden="true">' + (active ? '⤢' : '⛶') + '</span><span class="fs-label">' + (active ? 'Keluar' : 'Layar penuh') + '</span>';
        button.title = active ? 'Matikan layar penuh' : 'Aktifkan layar penuh';
    }

    function exitFullscreen() {
        var exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (!exit) {
            showNotice('Browser ini tidak menyediakan fungsi keluar dari layar penuh. Gunakan kontrol browser.');
            return;
        }
        try {
            var result = exit.call(document);
            if (result && typeof result.catch === 'function') {
                result.catch(function () {
                    showNotice('Browser menolak perintah keluar layar penuh. Coba gunakan Esc atau kontrol browser.');
                });
            }
        } catch (error) {
            showNotice('Browser menolak perintah keluar layar penuh. Coba gunakan Esc atau kontrol browser.');
        }
    }

    function requestFullscreenFromGesture() {
        if (currentFullscreenElement()) return true;
        var root = document.documentElement;
        var request = root && (root.requestFullscreen || root.webkitRequestFullscreen);
        if (!request) {
            showNotice('Mode layar penuh tidak didukung browser ini. Halaman tetap bisa digunakan seperti biasa.');
            return false;
        }
        var fullscreenPermission = typeof document.fullscreenEnabled === 'boolean'
            ? document.fullscreenEnabled
            : document.webkitFullscreenEnabled;
        if (fullscreenPermission === false) {
            showNotice('Browser atau jendela pratinjau memblokir layar penuh. Buka website langsung di browser utama.');
            return false;
        }

        try {
            /* Must run synchronously inside a trusted click/key interaction. */
            var result = request.call(root, { navigationUI: 'hide' });
            if (result && typeof result.catch === 'function') {
                result.catch(function () {
                    showNotice('Browser menolak layar penuh otomatis. Coba aktifkan lewat Menu → Layar penuh, atau buka website langsung di browser utama.');
                });
            }
            return true;
        } catch (error) {
            showNotice('Layar penuh belum diizinkan browser. Coba aktifkan lewat Menu → Layar penuh.');
            return false;
        }
    }

    function addSwitchToSiteMenu() {
        var siteMenu = document.getElementById('siteMenu');
        if (!siteMenu || siteMenu.querySelector('[data-fullscreen-toggle]')) return;
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'fullscreen-menu-toggle';
        button.setAttribute('data-fullscreen-toggle', '');
        button.setAttribute('role', 'switch');
        button.setAttribute('aria-checked', 'true');
        button.textContent = 'Layar penuh';
        siteMenu.appendChild(button);
    }

    function initPageMenu() {
        var trigger = document.querySelector('[data-page-menu-trigger]');
        var menu = document.querySelector('[data-page-menu]');
        if (!trigger || !menu) return;

        trigger.addEventListener('click', function () {
            var open = menu.hidden;
            menu.hidden = !open;
            trigger.setAttribute('aria-expanded', String(open));
        });

        document.addEventListener('click', function (event) {
            if (!menu.contains(event.target) && !trigger.contains(event.target)) {
                menu.hidden = true;
                trigger.setAttribute('aria-expanded', 'false');
            }
        });

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && !currentFullscreenElement()) {
                menu.hidden = true;
                trigger.setAttribute('aria-expanded', 'false');
            }
        });
    }

    function isNavigationClick(event) {
        var link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
        if (!link) return false;
        try {
            var target = new URL(link.href, window.location.href);
            var current = new URL(window.location.href);
            return target.origin !== current.origin || target.pathname !== current.pathname || target.search !== current.search;
        } catch (error) {
            return true;
        }
    }

    function isFormEntryClick(event) {
        var target = event.target;
        return !!(target && target.closest && target.closest('input, textarea, select, option, label, [contenteditable="true"]'));
    }

    function installFirstInteractionAutoStart() {
        document.addEventListener('click', function (event) {
            if (firstGestureHandled || !autoFullscreenEnabled || currentFullscreenElement()) return;
            if (!event.isTrusted || isNavigationClick(event) || isFormEntryClick(event)) return;
            if (event.target && event.target.closest && event.target.closest('[data-fullscreen-toggle]')) return;

            firstGestureHandled = true;
            requestFullscreenFromGesture();
        }, true);

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && currentFullscreenElement()) {
                writePreference(false);
                syncMenuSwitches(menuButtons);
            }
        }, true);
    }

    var menuButtons = [];

    function init() {
        if (!document.body) return;

        var raft = isRaftPage();
        if (raft) {
            /* Raft keeps its dedicated HUD button and does not use the auto-start preference. */
            var toolbar = document.getElementById('tp');
            if (!toolbar) return;
            var raftButton = toolbar.querySelector('[data-fullscreen-toggle]');
            if (!raftButton) {
                raftButton = document.createElement('button');
                raftButton.type = 'button';
                raftButton.id = 'siteFullscreenToggle';
                raftButton.className = 'site-fullscreen-toggle';
                raftButton.setAttribute('data-fullscreen-toggle', '');
                raftButton.setAttribute('aria-label', 'Layar penuh');
                raftButton.innerHTML = '<span class="fs-icon" aria-hidden="true">⛶</span><span class="fs-label">Layar penuh</span>';
                toolbar.appendChild(raftButton);
            }
            raftButton.addEventListener('click', function () {
                if (currentFullscreenElement()) exitFullscreen();
                else requestFullscreenFromGesture();
            });
            document.addEventListener('fullscreenchange', function () { syncRaftButton(raftButton); });
            document.addEventListener('webkitfullscreenchange', function () { syncRaftButton(raftButton); });
            document.addEventListener('fullscreenerror', function () {
                showNotice('Browser gagal mengaktifkan layar penuh. Coba gunakan browser utama perangkat.');
                syncRaftButton(raftButton);
            });
            syncRaftButton(raftButton);
            return;
        }

        autoFullscreenEnabled = readPreference();
        addSwitchToSiteMenu();
        initPageMenu();
        menuButtons = Array.prototype.slice.call(document.querySelectorAll('[data-fullscreen-toggle]'));
        menuButtons.forEach(function (button) {
            button.addEventListener('click', function () {
                var enable = !autoFullscreenEnabled;
                writePreference(enable);
                firstGestureHandled = true;
                syncMenuSwitches(menuButtons);
                if (enable) requestFullscreenFromGesture();
                else if (currentFullscreenElement()) exitFullscreen();
            });
        });

        installFirstInteractionAutoStart();
        wasFullscreen = !!currentFullscreenElement();
        document.addEventListener('fullscreenchange', function () {
            var active = !!currentFullscreenElement();
            if (wasFullscreen && !active && !navigationIntent && !document.hidden) {
                /* Esc or the browser's own exit control also turns the auto preference off. */
                writePreference(false);
            }
            wasFullscreen = active;
            syncMenuSwitches(menuButtons);
        });
        document.addEventListener('webkitfullscreenchange', function () {
            wasFullscreen = !!currentFullscreenElement();
            syncMenuSwitches(menuButtons);
        });
        document.addEventListener('fullscreenerror', function () {
            showNotice('Browser gagal mengaktifkan layar penuh. Coba gunakan browser utama perangkat.');
            syncMenuSwitches(menuButtons);
        });
        document.addEventListener('click', function (event) {
            if (isNavigationClick(event) && currentFullscreenElement()) navigationIntent = true;
        }, true);
        window.addEventListener('pagehide', function () { navigationIntent = true; });
        syncMenuSwitches(menuButtons);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
}());
