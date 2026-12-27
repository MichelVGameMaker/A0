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
        const live = view === 'health' || view === 'progress' || view === 'questionnaire';
        date.hidden = live || !date.options.length;
        A.components.controls.bindSelect(date);
        status.hidden = live;
        if (live && body.dataset.view === view) return;
        body.replaceChildren();
        body.dataset.view = view;
        if (live) {
            const panel = add(body,'div');
            const renderLive = {health, progress, questionnaire}[view];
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
    A.clearCoach = (disconnect = false) => {
        if (disconnect) Object.keys(localStorage).filter(k=>k.startsWith(draftPrefix)).forEach(k=>localStorage.removeItem(k));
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
        if (view === 'health' || view === 'progress' || view === 'questionnaire') {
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
        add(panel,'small','Questionnaire dans Coach · Relance le dimanche à 19 h si nécessaire · Bilan du lundi à 7 h. Seuls les questionnaires enregistrés sur GitHub sont affichés.');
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

    const draftPrefix = 'a0.coach.draft.';
    const weekdays = ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
    const lengths = [0,20,40,60,90];
    const evolution = {mieux:'Amélioration',stable:'Stable',pire:'Aggravation',nouvelle:'Nouvelle douleur'};
    const contexts = ['Certains mouvements spécifiques en musculation','De nombreux mouvements en musculation',
        'Certains gestes de la vie quotidienne','Nombreux gestes de la vie quotidienne','Au repos ou la nuit'];
    const sides = ['Gauche','Droit','Les deux'];
    const rating = v => Number.isInteger(v) ? score(v) : null;

    // Legacy questionnaires store the schedule and pain details in French prose.
    function answers(data, previous) {
        const pain = {};
        for (const key of Object.keys(zones)) {
            const item = data?.douleurs?.[key] || {};
            const note = String(item.note || '');
            const parts = note.split(/Précisions\s*:\s*/i);
            const description = parts[0].toLowerCase();
            const side = description.match(/côté\s*:\s*(gauche|droite?|les deux)/)?.[1];
            pain[key] = {
                value:rating(item.intensite), change:Object.hasOwn(evolution,item.evolution) ? item.evolution : null,
                when:contexts.filter(c=>description.includes(c.toLowerCase())),
                side:sides.find(s=>s.toLowerCase()===side?.replace('droite','droit')) || null,
                note:previous ? '' : parts[1] ?? (/^(Côté|Contextes)\s*:/i.test(note) ? '' : note)
            };
        }
        const availability = String(data?.disponibilites || '');
        const days = weekdays.map((name,i)=>{
            const saved = data?.planning?.[i];
            if (lengths.includes(saved?.minutes)) return {minutes:saved.minutes,gym:saved.salle===true};
            const line = availability.split(/[;\n]/).find(s=>new RegExp('\\b'+name+'\\b','i').test(s));
            const match = line?.match(/:\s*(non|90 min|60 min|40 min|20 min|1\s*h\s*30|1\s*h\b)(?:,?\s*salle\/extérieur\s*(oui|non))?/i);
            const minutes = match ? (/non/i.test(match[1]) ? 0 : /h/i.test(match[1]) ? (match[1].includes('30') ? 90 : 60) : parseInt(match[1],10)) : null;
            return {minutes,gym:match?.[2]?.toLowerCase()==='oui'};
        });
        return {sommeil:rating(data?.sommeil), fatigue:rating(data?.fatigue), pain, days,
            constraints:previous ? '' : data?.contraintes ?? availability.split(/Précisions\s*:\s*/i)[1] ?? '',
            comment:previous ? '' : data?.commentaire || ''};
    }

    function documentFor(date, form) {
        const douleurs = {};
        for (const [key,p] of Object.entries(form.pain)) {
            const notes = [];
            if (p.value && p.side) notes.push('Côté : '+p.side+'.');
            if (p.value) notes.push('Contextes : '+(p.when.join(', ') || 'non précisés')+'.');
            if (p.note) notes.push('Précisions : '+p.note);
            douleurs[key]={intensite:p.value,evolution:p.value ? p.change : null,note:notes.join(' ') || null};
        }
        const planning = form.days.map(({minutes,gym},i)=>({date:shift(date,i+1),minutes,salle:minutes ? gym : null}));
        let disponibilites = planning.map(({date,minutes,salle},i)=>weekdays[i]+'. '+date.slice(8)+' : '+
            (minutes ? minutes+' min, salle/extérieur '+(salle?'oui':'non') : 'Non')).join(' ; ');
        if (form.constraints) disponibilites+='\nPrécisions : '+form.constraints;
        return {date,sommeil:form.sommeil,fatigue:form.fatigue,douleurs,disponibilites,planning,
            contraintes:form.constraints,commentaire:form.comment || null,validatedAt:new Date().toISOString()};
    }

    function progressOf(form) {
        const count = Object.values(form.pain).filter(p=>p.value===0 || (p.value && p.change)).length;
        const days = form.days.filter(d=>lengths.includes(d.minutes)).length;
        return {count,days,total:count+days+Number(form.sommeil!=null)+Number(form.fatigue!=null)};
    }

    function showAnswers(target,data,title) {
        const recap=box(target,title);
        add(recap,'p','Sommeil '+(data.sommeil??'—')+'/10 · Fatigue '+(data.fatigue??'—')+'/10');
        for (const [k,name] of Object.entries(zones)) {
            const p=data.douleurs?.[k];
            add(recap,'p',[name+' · '+(p?.intensite??'—')+'/10',evolution[p?.evolution],p?.note].filter(Boolean).join(' · '));
        }
        add(recap,'p',data.disponibilites);
        if (data.commentaire) add(recap,'p',data.commentaire);
    }

    async function questionnaire(panel) {
        const today = day(Date.now());
        const sunday = shift(today,(7-new Date(today).getUTCDay())%7);
        const key = draftPrefix+sunday;
        const info = add(panel,'small','Lecture du questionnaire…');
        info.setAttribute('role','status');
        let draft, remote, previous, files, warning='', connected=false;
        try { draft=JSON.parse(localStorage.getItem(key)); } catch { warning='Stockage local indisponible.'; }
        try {
            remote=await A.readCoach(sunday,'checkins',true);
            connected=remote!==undefined;
            if (connected) {
                files=await A.readCoach(null,'checkins');
                if (!remote && !draft) previous=await A.readCoach(shift(sunday,-7),'checkins');
            } else warning='Connecte GitHub dans Réglages → Données pour envoyer tes réponses.';
        } catch { warning='Lecture GitHub impossible. Actualise à la reconnexion.'; }
        if (!panel.isConnected) return;
        let base=remote?.sha ?? null;
        let conflict=Boolean(draft && connected && draft.base!==base);
        const form=draft?.form || answers(remote?.data || previous,!remote);
        let dirty=!!draft, busy=false;
        info.textContent=warning || (conflict ? 'La version GitHub a changé. Ton brouillon est conservé.' :
            previous ? 'Prérempli avec tes réponses de la semaine dernière. Vérifie avant de valider.' : '');
        const history=(files||[]).filter(f=>f.type==='file' && /^\d{4}-\d{2}-\d{2}\.json$/.test(f.name) && f.name.slice(0,10)<sunday)
            .map(f=>f.name.slice(0,10)).sort().reverse();
        const current=add(panel,'div');
        const archive=add(panel,'div');
        if (history.length) {
            const select=choice(panel,'Semaine',[[sunday,'Dimanche '+label(sunday)],...history.map(d=>[d,label(d)])]);
            panel.insertBefore(select.parentElement,current);
            select.onchange=async()=>{
                const d=select.value;
                current.hidden=d!==sunday;
                archive.replaceChildren();
                if (d===sunday) return;
                const target=add(archive,'div','Lecture…');
                try {
                    const data=await A.readCoach(d,'checkins');
                    if (data?.date!==d) throw new Error();
                    target.replaceChildren();
                    showAnswers(target,data,'Historique · '+label(d));
                } catch { target.textContent='Historique indisponible.'; }
            };
        }
        const header=box(current,'Semaine du '+short(shift(sunday,-6))+' au '+short(sunday));
        const state=add(header,'p');
        const synced=add(header,'small');
        if (remote?.data.validatedAt) synced.textContent='Synchronisé le '+new Date(remote.data.validatedAt).toLocaleString('fr-FR');
        if (conflict && remote) {
            const comparison=add(current,'div',null,'checkin-comparison');
            showAnswers(comparison,remote.data,'Version GitHub · '+label(sunday));
            const restore=add(comparison,'button','Reprendre la version GitHub','btn minor full');
            restore.onclick=async()=>{
                if (!await A.components.confirmDialog.confirm({title:'Abandonner ce brouillon ?',message:'Les réponses GitHub seront conservées.',variant:'danger',confirmLabel:'Abandonner'})) return;
                localStorage.removeItem(key);
                get('Refresh').click();
            };
        }
        const fields=add(current,'div',null,'checkin-fields');
        const summaries=[];
        const send=add(current,'button','Valider et synchroniser','btn major full');
        const result=add(current,'small');
        result.setAttribute('role','status');
        function update() {
            const p=progressOf(form);
            const valid=remote && !dirty && p.total===17;
            state.textContent=(valid?'Validé':dirty || remote?'En cours':'À compléter')+' · '+p.total+'/17 réponses';
            summaries.forEach(fn=>fn(p));
            send.disabled=busy || valid || p.total!==17 || !connected;
            zero.disabled=Object.values(form.pain).every(p=>p.value!=null);
            send.textContent=busy?'Synchronisation…':conflict && remote?'Remplacer la version GitHub':'Valider et synchroniser';
        }
        function changed() {
            dirty=true;
            result.textContent='';
            try { localStorage.setItem(key,JSON.stringify({form,base:draft ? draft.base : base})); }
            catch { info.textContent='Brouillon non enregistré. Stockage local indisponible.'; }
            update();
        }
        function note(root,name,obj,prop) {
            const wrap=add(root,'label',name+' (facultatif)','analysis-note');
            const field=add(wrap,'textarea',null,'input');
            field.rows=prop==='note'?1:2;
            field.value=obj[prop];
            field.oninput=()=>{obj[prop]=field.value;changed();};
        }
        function rating(root,name,obj,key,after) {
            const group=add(root,'div');
            group.setAttribute('role','group');
            group.setAttribute('aria-label',name+' sur 10');
            return A.TagGroup.rating(group,obj[key],v=>{obj[key]=v;after?.();changed();});
        }
        const scores=add(fields,'article',null,'list-card checkin-fields');
        for (const [k,title,hint] of [['sommeil','Sommeil','0 · Très mauvais — 10 · Excellent'],['fatigue','Fatigue générale','0 · Aucune fatigue — 10 · Épuisé']]) {
            const root=add(scores,'div',null,'checkin-fields');
            root.id='checkin-'+k;
            add(root,'strong',title);
            add(root,'span',hint,'analysis-note');
            rating(root,title,form,k);
        }

        // One dialog keeps the field nodes and the draft alive across zone changes.
        const dialog=add(fields,'dialog',null,'modal modal-fixed modal-centered modal-standard');
        dialog.setAttribute('aria-labelledby','checkin-title');
        const layout=add(dialog,'form',null,'modal-form');
        const head=add(layout,'div',null,'modal-header');
        function arrow(direction,label) {
            const button=add(head,'button',null,'btn icon-action');
            button.type='button';
            button.setAttribute('aria-label',label);
            button.append(A0Icons.icon(direction));
            return button;
        }
        const prev=arrow('ChevronLeft','Zone précédente');
        const title=add(head,'div',null,'title modal-title');
        title.id='checkin-title';
        const next=arrow('ChevronRight','Zone suivante');
        const scroll=add(layout,'div',null,'modal-body');
        const actions=add(add(layout,'div',null,'modal-footer'),'div',null,'modal-actions');
        const back=add(actions,'button','Toutes les zones','btn minor');
        back.type='button';
        back.onclick=()=>show('pain');
        const close=add(actions,'button','Fermer','btn minor');
        close.type='button';
        close.dataset.action='cancel';
        const modal=A.components.modalDialog.bind(dialog,{autoSave:true});
        const keys=Object.keys(zones);
        const navigate=A.components.controls.sequence(prev,next,show);
        const pages=new Map();
        function page(id,label) {
            const root=add(scroll,'div',null,'checkin-fields');
            root.id='checkin-'+id;
            root.hidden=true;
            pages.set(id,{root,label});
            return root;
        }
        function show(id) {
            const index=keys.indexOf(id);
            for (const [key,item] of pages) item.root.hidden=key!==id;
            title.textContent=pages.get(id).label+(index<0?'':' · '+(index+1)+'/8');
            back.hidden=prev.hidden=next.hidden=index<0;
            navigate(keys[index-1],index<0?null:keys[index+1]);
            if (!dialog.open) modal.open();
            else title.focus({preventScroll:true});
            scroll.scrollTop=0;
        }
        function entry(parent,id,name,summary) {
            const content=add(parent,'div',null,'analysis-summary');
            add(content,'span',name,'analysis-title');
            const value=add(content,'span',null,'analysis-note');
            summaries.push(p=>value.textContent=summary(p));
            const card=A.components.listCard.link(content,()=>show(id));
            card.setAttribute('aria-controls','checkin-'+id);
            if (parent===fields) card.setAttribute('aria-haspopup','dialog');
            parent.append(card);
        }
        const pain=page('pain','Douleurs');
        entry(fields,'pain','Douleurs',p=>p.count+'/8 zones renseignées');
        const matrix=add(pain,'div',null,'checkin-zones');
        const zero=add(pain,'button','Aucune douleur ailleurs','btn minor full');
        zero.type='button';
        add(pain,'span','Met à zéro les zones sans note. Vérifie les notes préremplies.','analysis-note');
        const clear=[];
        zero.onclick=()=>{clear.forEach(fn=>fn());changed();};
        const shortContexts=['Muscu · certains','Muscu · nombreux','Quotidien · certains','Quotidien · nombreux','Repos ou nuit'];
        for (const [k,name] of Object.entries(zones)) {
            const p=form.pain[k];
            entry(matrix,k,name,()=>p.value==null?'À renseigner':p.value+'/10'+(p.value?' · '+(evolution[p.change]||'Évolution ?'):''));
            const root=page(k,name);
            add(root,'span','Maximum cette semaine · 0 aucune · 1–3 légère · 4–6 modérée · 7–9 forte · 10 pire imaginable','analysis-note');
            const details=document.createElement('div');
            details.className='checkin-fields';
            details.hidden=!p.value;
            const intensity=rating(root,name,p,'value',()=>details.hidden=!p.value);
            clear.push(()=>{if (p.value==null) { p.value=0; intensity.setSelection(0); }});
            root.append(details);
            function choices(label,items,prop,columns) {
                const group=add(details,'div');
                group.setAttribute('role','group');
                group.setAttribute('aria-label',label);
                const multi=prop==='when';
                if (multi) group.classList.add('checkin-contexts');
                const tags=new A.TagGroup(group,{items,columns,mode:multi?'multi':'mono',allowEmpty:true,onChange:values=>{
                    if (multi) {
                        const added=values.find(v=>!p.when.includes(v));
                        const i=contexts.indexOf(added);
                        if (i>=0 && i<4) values=values.filter(v=>v!==contexts[i^1]);
                        tags.setSelection(values);
                    }
                    p[prop]=multi?values:values[0];
                    changed();
                }});
                tags.setSelection(p[prop]);
            }
            if (k==='genou'||k==='hanche') choices('Côté',sides.map(v=>({value:v,label:k==='hanche'&&v==='Droit'?'Droite':v})),'side',3);
            add(details,'strong','Évolution');
            choices('Évolution',Object.entries(evolution).map(([value,label])=>({value,label})),'change',2);
            add(details,'strong','Quand apparaît la douleur ?');
            choices('Circonstances',contexts.map((value,i)=>({value,label:shortContexts[i],ariaLabel:value})),'when',2);
            note(root,'Précisions',p,'note');
        }
        const schedule=page('days','Disponibilités · '+short(shift(sunday,1))+' au '+short(shift(sunday,7)));
        entry(fields,'days','Disponibilités',p=>{
            const minutes=form.days.reduce((total,d)=>total+(d.minutes||0),0);
            return p.days<7?p.days+'/7 jours renseignés':form.days.filter(d=>d.minutes).length+' j · '+Math.floor(minutes/60)+' h '+String(minutes%60).padStart(2,'0');
        });
        add(schedule,'small','Quel(s) jour(s) seras-tu disponible ? Coche Salle si tu peux aller à la salle ou sortir.');
        const grid=add(schedule,'div',null,'checkin-grid');
        for (const t of ['Jour','Non','20′','40′','1 h','1 h 30','Salle']) add(grid,'strong',t);
        form.days.forEach((d,i)=>{
            const name=weekdays[i]+' '+shift(sunday,i+1).slice(8);
            add(grid,'span',name);
            function option(type,title,checked) {
                const input=add(add(grid,'label'),'input',null,type==='radio'?'app-check tick':'app-check');
                input.type=type;
                input.setAttribute('aria-label',name+' · '+title);
                input.name='availability-'+i;
                input.checked=checked;
                return input;
            }
            lengths.forEach(t=>{
                const radio=option('radio',t?t+' min':'Non',d.minutes===t);
                radio.onchange=()=>{
                    d.minutes=t;
                    gym.disabled=!t;
                    if (!t) gym.checked=d.gym=false;
                    changed();
                };
            });
            const gym=option('checkbox','Salle ou extérieur',d.gym);
            gym.disabled=d.minutes===0;
            gym.onchange=()=>{d.gym=gym.checked;changed();};
        });
        note(schedule,'Autres contraintes',form,'constraints');
        const comment=page('comment','Commentaire libre');
        entry(fields,'comment','Commentaire libre',()=>form.comment?'Renseigné':'Facultatif');
        note(comment,'Remarques pour le coach',form,'comment');
        send.onclick=async()=>{
            if (busy || send.disabled) return;
            if (remote && !await A.components.confirmDialog.confirm({title:'Modifier le questionnaire du '+short(sunday)+' ?',
                message:'Les réponses synchronisées seront remplacées par cette saisie.',confirmLabel:'Remplacer',variant:'danger'})) return;
            busy=fields.inert=true;
            update();
            try {
                const data=documentFor(sunday,form);
                const sha=await A.saveCheckin(data,base);
                if (!panel.isConnected) return;
                localStorage.removeItem(key);
                draft=null;
                remote={data,sha};
                base=sha;
                conflict=false;
                current.querySelector('.checkin-comparison')?.remove();
                dirty=false;
                info.textContent='';
                synced.textContent='Synchronisé le '+new Date(data.validatedAt).toLocaleString('fr-FR');
                result.textContent='Questionnaire disponible pour le coach.';
            } catch {
                result.textContent='Envoi non confirmé. Actualise pour vérifier la version GitHub avant de réessayer.';
            } finally { busy=fields.inert=false;update(); }
        };
        update();
    }
})();
