// One-way session export. No credentials in session data, backups, logs or URLs.
(() => {
    'use strict';
    const A = window.App;
    const el = name => document.getElementById('sync' + name);
    const endpoint = 'https://api.github.com/repos/MichelVGameMaker/A0-Data';
    const encoder = new TextEncoder();
    const prefix = 'a0.sync.v1.';
    let settings, running, timer, queued, retry = 30000;
    let vault;

    async function config(value) {
        if (!vault) vault = await new Promise((resolve, reject) => {
            const req = indexedDB.open('A0-sync', 1);
            req.onupgradeneeded = () => req.result.createObjectStore('settings');
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
        return new Promise((resolve, reject) => {
            const tx = vault.transaction('settings', value === undefined ? 'readonly' : 'readwrite');
            const store = tx.objectStore('settings');
            const req = value === undefined ? store.get('github')
                : value ? store.put(value, 'github') : store.delete('github');
            tx.oncomplete = () => resolve(req.result);
            tx.onabort = () => reject(tx.error);
        });
    }

    function display(message, badge) {
        el('Setup').hidden = !!settings;
        el('Controls').hidden = !settings;
        el('Auto').checked = !!settings?.auto;
        el('Range').textContent = settings?.from ? 'Depuis le ' + settings.from.split('-').reverse().join('/') : 'Tout l’historique';
        el('Enable').disabled = el('Now').disabled = !!running;
        el('Badge').textContent = badge || (!settings ? 'Désactivée' : settings.auto ? 'Automatique' : 'En pause');
        el('Info').textContent = message;
        const last = localStorage.getItem(prefix + 'last');
        el('Last').textContent = last ? 'Dernier succès le ' + new Date(last).toLocaleString('fr-FR') : '';
    }

    class Stop extends Error {}
    async function api(token, signal, path = '', body) {
        const timeout = setTimeout(() => signal.abort(), 30000);
        try {
            const response = await fetch(endpoint + path, {
                method: body ? 'PUT' : 'GET', signal: signal.signal,
                redirect: 'error', cache: 'no-store', credentials: 'omit',
                headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json',
                    ...(body ? {'Content-Type':'application/json'} : {}) },
                body: body && JSON.stringify(body)
            });
            if (response.status === 404 && path && !body) return null;
            if (response.status >= 500 || response.status === 429) throw new Error();
            if (!response.ok) {
                const help = {
                    401: 'Jeton invalide ou expiré. Reconnecte le dépôt.',
                    403: 'Vérifie le droit Contents en lecture et écriture et le quota GitHub.',
                    404: 'Vérifie l’accès à A0-Data et à la branche main.',
                    409: 'Modification simultanée. Relance la synchronisation.',
                    422: 'Écriture refusée. Vérifie la branche et les droits.'
                };
                throw new Stop('GitHub ' + response.status + '. ' + (help[response.status] || 'Réessaie plus tard.'));
            }
            return await response.json();
        } finally { clearTimeout(timeout); }
    }

    async function verifyRepo(request) {
        const repo = await request();
        if (repo.private !== true || String(repo.id) !== '1503537708')
            throw new Stop('Dépôt privé attendu introuvable. Accès bloqué.');
    }

    async function coachRequest() {
        const cfg = await config();
        if (!cfg) return;
        const controller = new AbortController();
        const request = (path, body) => api(cfg.token, controller, path, body);
        await verifyRepo(request);
        return request;
    }

    // Read-only access restricted to dated Coach documents.
    A.readCoach = async (date, folder = 'reports', versioned = false) => {
        if (!['reports','checkins'].includes(folder)) throw new Error();
        if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error();
        const request = await coachRequest();
        if (!request) return undefined;
        const path = '/contents/' + folder + (date ? '/' + date + '.json' : '');
        const result = await request(path + '?ref=main');
        if (!result || !date) return result;
        const bytes = Uint8Array.from(atob(result.content), c => c.charCodeAt(0));
        const data = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
        if (versioned && (!result.sha || data?.date !== date)) throw new Error();
        return versioned ? {data, sha:result.sha} : data;
    };

    A.saveCheckin = async (data, sha) => {
        const date = data.date;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date).getUTCDay() !== 0 || !data.validatedAt) throw new Error();
        const request = await coachRequest();
        if (!request) throw new Stop('Connecte GitHub dans Réglages → Données.');
        // Creation omits sha. GitHub refuses a stale revision or an unexpected existing file.
        const result = await request('/contents/checkins/' + date + '.json', {
            message:'Coach · Questionnaire du ' + date, branch:'main', sha:sha || undefined,
            content:encode(JSON.stringify(data,null,2) + '\n')
        });
        if (!result?.content?.sha) throw new Error();
        return result.content.sha;
    };

    function encode(text) {
        const bytes = encoder.encode(text);
        if (bytes.length > 1000000) throw new Stop('Fichier mensuel trop volumineux. Envoi interrompu.');
        let binary = '';
        for (let i=0; i<bytes.length; i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
        return btoa(binary);
    }
    async function digest(row) {
        const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(JSON.stringify(row)));
        return btoa(String.fromCharCode(...new Uint8Array(bytes)));
    }

    async function upload(month, changes, request) {
        const path = '/contents/sessions/' + month + '.json';
        const remote = await request(path + '?ref=main');
        const rows = new Map();
        if (remote) {
            try {
                const bytes = Uint8Array.from(atob(remote.content), c => c.charCodeAt(0));
                const data = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
                if (!remote.sha || data.format !== 'a0-sessions' || data.formatVersion !== 1) throw Error();
                for (const row of data.sessions) {
                    if (!/^\d{8}$/.test(row.id) || !row.id.startsWith(month.replace('-','')) || rows.has(row.id)) throw Error();
                    rows.set(row.id, row);
                }
            } catch { throw new Stop('Fichier ' + month + ' non reconnu. Aucune modification de ce fichier.'); }
        }
        let dirty = false;
        for (const {row, hash, previous} of changes) {
            if (rows.has(row.id)) {
                const current = await digest(rows.get(row.id));
                if (current === hash) continue;
                if (current !== previous) throw new Stop('Conflit sur la séance ' + row.id + '. Copie distante conservée.');
            }
            rows.set(row.id, row);
            dirty = true;
        }
        if (dirty) {
            const payload = {format:'a0-sessions', formatVersion:1, exportedAt:new Date().toISOString(),
                sessions:[...rows.values()].sort((a,b) => a.id.localeCompare(b.id))};
            const written = await request(path, {branch:'main', message:'A0 · Séances ' + month,
                sha:remote?.sha, content:encode(JSON.stringify(payload))});
            if (!written.content?.sha) throw Error();
        }
        for (const {row, hash} of changes) localStorage.setItem(prefix + row.id, hash);
    }

    function schedule(delay = 30000) {
        if (!settings?.auto) return;
        clearTimeout(timer);
        timer = setTimeout(() => run(), delay);
        if (!running) display('Vérification en attente.');
    }
    A.scheduleSync = () => schedule();

    async function run(candidate) {
        if (running) { queued = true; return; }
        const cfg = candidate || settings;
        if (!cfg) return;
        if (!navigator.onLine) { display(candidate ? 'Reconnecte-toi au réseau pour activer la synchronisation.' : 'Envoi différé jusqu’au retour du réseau.', 'Hors ligne'); return; }
        const controller = running = new AbortController();
        const request = (path, body) => api(cfg.token, controller, path, body);
        let message = 'Synchronisation interrompue.', badge;
        display('Vérification des séances…', 'En cours');
        try {
            if (!candidate) {
                const saved = await config();
                if (saved?.token !== cfg.token || saved?.auto !== cfg.auto || saved?.from !== cfg.from) {
                    settings = saved;
                    message = 'Réglages mis à jour depuis une autre fenêtre.';
                    return;
                }
            }
            const groups = new Map();
            const from = cfg.from.replace(/-/g,'');
            for (const row of await A.exportSessionRows()) {
                if (!/^\d{8}$/.test(row.id) || row.id < from || !row.exercises?.length) continue;
                const hash = await digest(row);
                const previous = localStorage.getItem(prefix + row.id);
                if (hash === previous) continue;
                const month = row.id.slice(0,4) + '-' + row.id.slice(4,6);
                if (!groups.has(month)) groups.set(month, []);
                groups.get(month).push({row, hash, previous});
            }
            if (controller.stopped) return;
            if (candidate || groups.size) {
                await verifyRepo(request);
                if (controller.stopped) return;
                if (candidate) {
                    await config(cfg);
                    settings = cfg;
                    el('Key').value = '';
                }
            }
            let count = 0;
            const months = [...groups.keys()].sort().reverse();
            for (const month of months) {
                if (controller.stopped) return;
                display('Envoi de ' + month + '…', 'En cours');
                await upload(month, groups.get(month), request);
                count += groups.get(month).length;
                if (month !== months[months.length - 1]) await new Promise(resolve => setTimeout(resolve,1100));
            }
            if (controller.stopped) return;
            if (count || candidate) localStorage.setItem(prefix + 'last', new Date().toISOString());
            retry = 30000;
            message = count ? count + ' séance(s) synchronisée(s).' : 'Aucune modification à envoyer.';
        } catch (error) {
            badge = 'À vérifier';
            message = error instanceof Stop ? error.message : 'Connexion interrompue ou stockage indisponible.';
            if (!(error instanceof Stop) && settings?.auto && !controller.stopped) {
                schedule(retry);
                retry = Math.min(900000, retry * 2);
                message += ' Nouvel essai automatique.';
            }
        } finally {
            running = null;
            if (!controller.stopped) display(message, badge);
            else display(settings ? 'Envoi suspendu.' : 'Déconnecté.');
            if (queued) { queued = false; schedule(1000); }
        }
    }

    function stop() {
        clearTimeout(timer);
        queued = false;
        if (running) { running.stopped = true; running.abort(); }
    }
    A.disconnectSync = async () => {
        stop();
        settings = null;
        el('Key').value = '';
        await config(null);
        A.clearCoach?.(true);
        display('Jeton oublié sur cet appareil.');
    };
    A.startSync = async () => {
        try {
            if (!db.persistent()) throw Error();
            settings = await config();
            el('Enable').onclick = () => {
                const token = el('Key').value.trim();
                if (!/^github_pat_[A-Za-z0-9_]+$/.test(token)) return display('Utilise un jeton GitHub à permissions fines.');
                run({token, auto:true, from:el('From').value});
            };
            el('Auto').onchange = async () => {
                stop();
                settings.auto = el('Auto').checked;
                await config(settings);
                display(settings.auto ? 'Envoi automatique activé.' : 'Envoi automatique suspendu.');
                schedule(0);
            };
            el('Off').onclick = A.disconnectSync;
            el('Now').onclick = () => run();
            window.addEventListener('online', () => schedule(1000));
            document.addEventListener('visibilitychange', () => {
                if (!document.hidden) schedule(1000);
            });
            display('');
            schedule(1500);
        } catch { el('Info').textContent = 'Stockage local indisponible.'; }
    };
})();
