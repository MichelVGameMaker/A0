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
        const live = view === 'health' || view === 'progress';
        date.hidden = live || !date.options.length;
        A.components.controls.bindSelect(date);
        status.hidden = live;
        if (live && body.dataset.view === view) return;
        body.replaceChildren();
        body.dataset.view = view;
        if (live) {
            const panel = add(body,'div');
            const renderLive = view === 'health' ? health : progress;
            renderLive(panel).catch(() => {
                panel.textContent = 'Lecture impossible. Utilise le bouton Actualiser.';
            });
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
            if (report.actions.length) add(hero,'p',report.actions[0].title+' · '+report.actions[0].text);
            for (const [title,lines] of [['Réussites',report.wins],['Points de vigilance',report.alerts]]) {
                if (!Array.isArray(lines)) continue;
                const notes = lines.filter(v=>typeof v==='string' && v.trim());
                if (notes.length) {
                    const section = box(body,title);
                    for (const note of notes) add(section,'p',note);
                }
            }
            const list = add(body,'article');
            add(list,'h3','À retenir');
            for (const note of report.observations) add(list,'p',note);
            add(body,'button','Voir le plan d’action','btn major full').onclick = () => select('actions');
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
            status.textContent = 'Bilan du ' + label(key) + ' · Les corrections ultérieures figurent dans les prochains bilans concernés.';
            render();
            try { localStorage.setItem(cacheKey,JSON.stringify(next)); }
            catch { status.textContent += ' · Cache indisponible'; }
        } catch {
            if (id !== generation) return;
            if (report) date.value = report.date;
            A.components.controls.bindSelect(date);
            status.textContent = (navigator.onLine ? 'Lecture impossible.' : 'Hors ligne.') +
                (report ? ' Bilan conservé du ' + label(report.date) + '.' : ' Utilise le bouton Actualiser.');
        }
    }
    A.clearCoach = () => {
        generation++;
        localStorage.removeItem(cacheKey);
        localStorage.removeItem('a0.coach.health');
        body.dataset.view = '';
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
    get('Refresh').onclick = () => {
        if (view === 'health' || view === 'progress') {
            body.dataset.view = '';
            render();
        } else refresh();
    };

    // Dates civiles à Paris, indépendantes du fuseau utilisé par le téléphone.
    const paris = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Paris'});
    const day = value => paris.format(new Date(value));
    const short = key => key.slice(8,10) + '/' + key.slice(5,7);
    const shift = (key,n) => new Date(Date.parse(key) + n*86400000).toISOString().slice(0,10);
    const number = n => n.toLocaleString('fr-FR');
    const box = (root,title) => {
        const node = add(root,'article');
        add(node,'h3',title);
        return node;
    };
    function choice(root,title,values) {
        const wrap = add(root,'div',title,'coach-choice');
        const field = add(wrap,'select');
        values.forEach(([key,name]) => field.add(new Option(name,key)));
        field.setAttribute('aria-label',title);
        A.components.controls.bindSelect(field);
        return field;
    }
    function bars(root,points,max,unit='') {
        const graph = add(root,'div',null,'coach-bars');
        for (const [key,value] of points) {
            const col = add(graph,'div');
            add(col,'b',value == null ? '—' : number(value) + unit);
            const bar = add(col,'i');
            bar.style.height = (value ? Math.max(3,60*value/max) : 0) + 'px';
            add(col,'span',short(key));
        }
    }

    async function progress(panel) {
        const [sessions,library] = await Promise.all([db.getAll('sessions'),db.getAll('exercises')]);
        const muscles = new Map(library.map(ex => [ex.id,ex.muscle]));
        const names = {lats:'Grand dorsal','upper back':'Haut du dos',spine:'Lombaires',traps:'Trapèzes',
            delts:'Épaules',shoulders:'Épaules',chest:'Pectoraux',pectorals:'Pectoraux',quads:'Quadriceps',
            hamstrings:'Ischio-jambiers',glutes:'Fessiers',calves:'Mollets',abs:'Abdominaux',forearms:'Avant-bras'};
        const rows = [];
        const today = day(Date.now());
        for (const session of sessions) {
            if (!Number.isFinite(Date.parse(session.date))) continue;
            const key = day(session.date);
            if (key > today) continue;
            for (const ex of session.exercises || []) {
                const sets = (ex.sets || []).filter(t => t.done === true);
                if (!sets.length) continue;
                const id = ex.exercise_id || ex.exercise_name;
                const raw = muscles.get(id) || 'Autres';
                const muscle = names[raw] || raw.charAt(0).toUpperCase()+raw.slice(1);
                const type = A.effectiveTrainingType(session,ex);
                const variant = JSON.stringify([id,session.location,ex.is_asymmetric,type,ex.weight_unit]);
                const {setCount} = A.stats.computeMetrics(sets);
                rows.push({key,id,muscle,variant,sets,setCount,ex,type,place:session.location});
            }
        }
        rows.sort((a,b) => b.key.localeCompare(a.key));
        if (!rows.length) {
            box(panel,'Aucune série réalisée sur cet appareil.');
            return;
        }
        const groups = [...new Set(rows.map(r => r.muscle))].sort((a,b) => a.localeCompare(b,'fr'));
        const group = choice(panel,'Muscle principal',[['','Tous les muscles'],...groups.map(g=>[g,g])]);
        const detail = add(panel,'div');
        group.onchange = () => {
            detail.replaceChildren();
            const filtered = rows.filter(r=>!group.value || group.value === r.muscle);
            const exercises = new Map(filtered.map(r => [r.id,r.ex.exercise_name || r.ex.name || r.id]));
            const exercise = choice(detail,'Exercice',[['','Tous les exercices'],...exercises]);
            const results = add(detail,'div');
            exercise.onchange = () => {
                results.replaceChildren();
                const data = filtered.filter(r=>!exercise.value || exercise.value===r.id);
                const points = Array.from({length:8},(_,i) => {
                    const start = shift(today,i*7-55);
                    const end = shift(start,7);
                    return [start,data.reduce((sum,r)=>sum+(r.key>=start && r.key<end ? r.setCount : 0),0)];
                });
                const count = part => part.reduce((n,p)=>n+p[1],0);
                const total = count(points.slice(4)), old = count(points.slice(0,4));
                const volume = box(results,total+' séries sur 28 jours');
                add(volume,'p',old+' sur les 28 jours précédents.');
                bars(volume,points,Math.max(1,...points.map(p=>p[1])));
                add(volume,'small','Séries efficaces par tranche de 7 jours · date de début');
                if (!exercise.value) {
                    const list = box(results,'Exercices · 28 derniers jours');
                    const counts = new Map();
                    for (const r of data) if (r.key>=shift(today,-27)) counts.set(r.id,(counts.get(r.id)||0)+r.setCount);
                    if (!counts.size) add(list,'p','Aucune série récente. Choisis un exercice pour consulter son historique.');
                    for (const [id,n] of [...counts].sort((a,b)=>b[1]-a[1])) {
                        const link = add(list,'button',null,'coach-row');
                        add(link,'span',exercises.get(id));
                        add(link,'b',String(n)).append(A0Icons.icon('ChevronRight', 16));
                        link.onclick = () => { exercise.value=id; exercise.dispatchEvent(new Event('change')); detail.scrollIntoView({block:'nearest'}); };
                    }
                    return;
                }
                const latest = data[0];
                const weights = [...new Set(latest.sets.filter(s=>s.weight>0 && s.reps>0 && !s.time && !s.distance).map(s=>s.weight))];
                if (weights.length) {
                    const ref = box(results,'Repère à charge identique');
                    const unit = latest.ex.weight_unit || 'kg';
                    const load = choice(ref,'Charge de la dernière séance',weights.sort((a,b)=>b-a).map(w=>[w,number(w)+' '+unit]));
                    const chart = add(ref,'div');
                    load.onchange = () => {
                        chart.replaceChildren();
                        const samples = data.filter(r=>r.variant===latest.variant).map(r=>[r.key,
                            Math.max(0,...r.sets.filter(s=>Number(s.weight)===Number(load.value) && !s.time && !s.distance).map(s=>Number(s.reps)||0))
                        ]).filter(p=>p[1]>0);
                        const best = samples.reduce((a,b)=>a[1]>=b[1]?a:b);
                        add(chart,'p','Meilleure série · '+samples[0][1]+' rép. le '+short(latest.key)+'. Maximum enregistré · '+best[1]+' le '+label(best[0])+'.');
                        if (samples.length>1) bars(chart,samples.slice(0,6).reverse(),best[1]);
                        add(chart,'small','Même lieu, mode et type enregistrés. Les champs absents, le RPE et les changements de technique limitent la comparaison.');
                    };
                    load.onchange();
                }
                const list = box(results,'Dernières séances');
                for (const r of data.slice(0,6)) {
                    const mode = r.ex.is_asymmetric == null ? '' : r.ex.is_asymmetric ? 'Unilatéral' : 'Simultané';
                    const line = add(list,'p');
                    add(line,'strong',[label(r.key),A.locationText(r.place),mode,A.trainingTypeLabel(r.type)].filter(Boolean).join(' · '));
                    const series = r.sets.map(s=>[s.weight!=null ? s.weight+' '+(r.ex.weight_unit||'kg') : '', s.reps!=null ? s.reps+' rép.' : '',s.time ? s.time+' s' : '',s.distance ? s.distance+' '+(r.ex.distance_unit||'') : '',s.rpe ? 'RPE '+number(s.rpe) : ''].filter(Boolean).join(' · '));
                    add(line,'span','\n'+series.join('\n'));
                }
            };
            exercise.onchange();
        };
        group.onchange();
        add(panel,'small','Données locales au '+label(today)+'. Les périodes sans série enregistrée affichent 0.');
    }

    const zones = {epaule_gauche:'Épaule gauche',epaule_droite:'Épaule droite',
        omoplate_droite:'Omoplate droite',coude_droit:'Coude droit',biceps_droit:'Biceps droit',
        lombaires:'Lombaires',genou:'Genou',hanche:'Hanche'};
    const score = v => Number.isFinite(v) && v>=0 && v<=10 ? v : null;
    async function health(panel) {
        const area = add(panel,'div');
        const info = add(panel,'small','Lecture des questionnaires…');
        const notes = box(panel,'Notes et motifs d’arrêt · 28 jours');
        const today = day(Date.now());
        const sessions = await db.getAll('sessions');
        for (const s of sessions.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))) {
            if (!Number.isFinite(Date.parse(s.date))) continue;
            const key = day(s.date);
            if (key<shift(today,-27) || key>today) continue;
            if (s.comments_session_global) add(notes,'p',short(key)+' · '+s.comments_session_global);
            for (const ex of s.exercises || []) {
                const why = {joint_caution:'Prudence articulaire',pain:'Douleur'}[ex.stop_reason];
                if (why || ex.comments_session_exercice) add(notes,'p',[short(key),ex.exercise_name || ex.name,why,ex.comments_session_exercice].filter(Boolean).join(' · '));
            }
        }
        if (!notes.querySelector('p')) add(notes,'p','Aucun commentaire ni arrêt pour douleur ou prudence renseigné.');
        add(panel,'small','Questionnaire du dimanche à 19 h dans ChatGPT · Bilan du lundi à 7 h. Seuls les questionnaires enregistrés sur GitHub sont affichés.');
        const cache = 'a0.coach.health';
        let values = [];
        try {
            const saved = JSON.parse(localStorage.getItem(cache));
            if (Array.isArray(saved)) values = saved;
        } catch { localStorage.removeItem(cache); }
        function show() {
            area.replaceChildren();
            const last = values.at(-1);
            if (!last) return;
            const recovery = box(area,'Suivi du '+label(last.date));
            const field = choice(recovery,'Historique',[['sommeil','Sommeil'],['fatigue','Fatigue'],...Object.entries(zones)]);
            const chart = add(recovery,'div');
            field.onchange = () => {
                chart.replaceChildren();
                bars(chart,values.map(v=>[v.date,v[field.value]]),10);
                add(chart,'small','Note sur 10 · — indique une réponse manquante.');
            };
            field.onchange();
            const pain = box(area,'Douleurs par zone');
            add(pain,'small','Note sur 10 · précédente → dernière');
            for (const [k,name] of Object.entries(zones)) {
                const link = add(pain,'button',null,'coach-row');
                add(link,'span',name);
                add(link,'b',(values.at(-2)?.[k] ?? '—')+' → '+(last[k] ?? '—'));
                link.onclick = () => { field.value=k; field.dispatchEvent(new Event('change')); recovery.scrollIntoView({block:'nearest'}); };
            }
        }
        show();
        try {
            const entries = await A.readCoach(null,'checkins');
            if (!panel.isConnected) return;
            if (entries===undefined) { info.textContent='GitHub déconnecté.'; return; }
            const files = (entries || []).filter(e=>e.type==='file' && /^\d{4}-\d{2}-\d{2}\.json$/.test(e.name))
                .sort((a,b)=>a.name.localeCompare(b.name)).slice(-8);
            const next = await Promise.all(files.map(async file=>{
                const date = file.name.slice(0,10);
                const found = values.find(v=>v.date===date && file.sha && v.sha===file.sha);
                if (found) return found;
                const data = await A.readCoach(date,'checkins');
                if (data?.date!==date) throw new Error();
                const row = {date,sha:file.sha,sommeil:score(data.sommeil),fatigue:score(data.fatigue)};
                for (const k of Object.keys(zones)) row[k]=score(data.douleurs?.[k]?.intensite);
                return row;
            }));
            if (!panel.isConnected) return;
            values = next;
            show();
            info.textContent = values.length ? '' : 'En attente du premier questionnaire.';
            try { localStorage.setItem(cache,JSON.stringify(values)); } catch {}
        } catch { info.textContent = values.length ? 'Actualisation impossible · Dernières notes en mémoire.' : 'Questionnaires indisponibles. Utilise le bouton Actualiser.'; }
    }
})();
