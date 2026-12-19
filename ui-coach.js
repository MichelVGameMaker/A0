(() => {
    'use strict';
    const A = window.App;
    const get = id => document.getElementById('coach' + id);
    const date = get('Date'), body = get('Body'), status = get('Status');
    const tabs = document.querySelectorAll('.coach-tabs button');
    const cacheKey = 'a0.coach.latest';
    let view = 'summary', report, generation = 0;
    const label = key => new Date(key + 'T12:00:00').toLocaleDateString('fr-FR', {dateStyle:'long'});

    function add(parent, tag, text, cls) {
        const node = document.createElement(tag);
        if (cls) node.className = cls;
        if (text != null) node.textContent = text;
        parent.append(node);
        return node;
    }
    function card(title, text) {
        const box = add(body,'article');
        add(box,'h3',title);
        add(box,'p',text);
    }
    function render() {
        tabs.forEach(t => t.setAttribute('aria-pressed',String(t.dataset.view === view)));
        body.replaceChildren();
        date.hidden = view === 'context' || !date.options.length;
        if (view === 'context') {
            card('Dimanche · 19 h', 'Dans ChatGPT, indique ton sommeil, ta fatigue, tes douleurs par zone, tes disponibilités et un commentaire libre.');
            card('Lundi · 7 h', 'Le bilan tient compte des séances envoyées et du contexte disponible. Retrouve les recommandations dans Actions.');
            card('Tes séances', 'Les rapports restent séparés de tes séances et de tes routines. Le dernier bilan consulté est disponible hors ligne.');
            return;
        }
        if (!report) {
            card('Ton bilan hebdomadaire', 'Les bilans publiés dans A0-Data apparaîtront ici. Vérifie la connexion GitHub dans Réglages → Données.');
            return;
        }
        const hero = add(body,'article',null,'coach-hero');
        add(hero,'small',report.period);
        add(hero,'h2',view === 'summary' ? report.summary : 'Ton plan d’action');
        if (view === 'summary') {
            const metrics = add(hero,'div',null,'coach-metrics');
            for (const [value,name] of [[report.sessions,'Séances'],[report.sets,'Séries réalisées']]) {
                const stat = add(metrics,'div');
                add(stat,'strong',value);
                add(stat,'span',name);
            }
            const list = add(body,'article');
            add(list,'h3','À retenir');
            for (const note of report.observations) add(list,'p',note);
            add(body,'button','Voir le plan d’action','btn full').onclick = () => select('actions');
        } else {
            report.actions.forEach((action,i) => card((i+1) + '. ' + action.title, action.text));
        }
    }
    function select(next) {
        view = next;
        render();
        body.closest('main').scrollTop = 0;
    }
    tabs.forEach(t => t.onclick = () => select(t.dataset.view));
    function valid(r,key) {
        return r && r.date === key && /^\d{4}-\d{2}-\d{2}$/.test(key) &&
            [r.sessions,r.sets].every(n => Number.isInteger(n) && n >= 0) &&
            typeof r.period === 'string' && typeof r.summary === 'string' &&
            Array.isArray(r.observations) && r.observations.every(v => typeof v === 'string') &&
            Array.isArray(r.actions) && r.actions.every(a => typeof a?.title === 'string' && typeof a.text === 'string');
    }
    function showDates(keys,key) {
        date.replaceChildren(...keys.map(k => new Option(label(k),k)));
        date.value = key;
    }
    async function refresh(key) {
        const id = ++generation;
        status.textContent = 'Lecture du bilan…';
        try {
            let keys;
            if (!key) {
                const entries = await A.readCoach();
                if (id !== generation) return;
                if (entries === undefined) {
                    A.clearCoach();
                    status.textContent = 'GitHub déconnecté.';
                    return;
                }
                keys = (entries || []).filter(e => e.type === 'file' && /^\d{4}-\d{2}-\d{2}\.json$/.test(e.name))
                    .map(e => e.name.slice(0,10)).sort().reverse();
                key = keys[0];
                if (!key) {
                    status.textContent = 'Aucun bilan publié.';
                    return;
                }
            }
            const next = await A.readCoach(key);
            if (id !== generation) return;
            if (!valid(next,key)) throw new Error();
            report = next;
            if (keys) showDates(keys,key);
            status.textContent = 'Bilan du ' + label(key);
            render();
            try { localStorage.setItem(cacheKey,JSON.stringify(next)); }
            catch { status.textContent += ' · Cache indisponible'; }
        } catch {
            if (id !== generation) return;
            if (report) date.value = report.date;
            status.textContent = (navigator.onLine ? 'Lecture impossible.' : 'Hors ligne.') +
                (report ? ' Bilan conservé du ' + label(report.date) + '.' : ' Réessaie avec ↻.');
        }
    }
    A.clearCoach = () => {
        generation++;
        localStorage.removeItem(cacheKey);
        date.replaceChildren();
        report = null;
        render();
    };
    A.openCoach = () => {
        if (!report) {
            try {
                const saved = JSON.parse(localStorage.getItem(cacheKey));
                if (valid(saved,saved?.date)) { report = saved; showDates([saved.date],saved.date); }
            } catch { localStorage.removeItem(cacheKey); }
        }
        select('summary');
        void refresh();
    };
    date.onchange = () => refresh(date.value);
    get('Refresh').onclick = () => refresh();
})();
