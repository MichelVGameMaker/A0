// ui-volume.js — écran Volume et réglages associés
(() => {
    const A = window.App;
    const CFG = window.CFG || {};

    const STORAGE_KEY = 'volumeSettings';
    const RANGE_OPTIONS = [
        { label: 'Sem', type: 'week' },
        { label: 'Mois', type: 'month' },
        { label: '1 m.', days: 28 },
        { label: '3 m.', days: 91 },
        { label: '12 m.', days: 365 }
    ];
    const RANGE_BY_LABEL = new Map(RANGE_OPTIONS.map((option) => [option.label, option]));
    const DEFAULT_RANGE_LABEL = 'Sem';
    const RANGE_LABEL_ALIASES = new Map([
        ['sem', 'Sem'],
        ['semaine', 'Sem'],
        ['7j', 'Sem'],
        ['mois', 'Mois'],
        ['1m', '1 m.'],
        ['3m', '3 m.'],
        ['12m', '12 m.'],
        ['1an', '12 m.']
    ]);
    const DEFAULT_SELECTED_MUSCLES = [
        'biceps',
        'triceps',
        'back',
        'chest',
        'delts',
        'glutes',
        'hamstrings',
        'quads',
        'calves'
    ];
    const DEFAULT_SESSIONS = 2;
    const DEFAULT_SETS = 10;
    const DEFAULT_SETS_BOOST = new Set(['back', 'chest', 'delts']);
    const DEFAULT_VOLUME_ITEMS = DEFAULT_SELECTED_MUSCLES.reduce((items, muscle) => {
        items[muscle] = {
            selected: true,
            targetSessions: DEFAULT_SESSIONS,
            targetSets: DEFAULT_SETS_BOOST.has(muscle) ? 15 : DEFAULT_SETS
        };
        return items;
    }, {});

    const $ = id => document.getElementById(id);
    const controls = A.components.controls;
    const body = $('analysisBody');
    const scroll = body.parentElement;
    const up = $('analysisUp');
    const prev = $('analysisPrev'), next = $('analysisNext');
    const neighbors = controls.sequence(prev, next, target => enter(view.level, target));
    const positions = [0, 0, 0];
    const view = { level: 0, muscle: null, exercise: null, week: null, session: null,
        manual: new Set(), auto: null };
    let snapshot, period, settings, allVolumeItems, generation = 0;
    const metric = ['','sets','orm'];
    const folded = [false, false, false];
    const muscleMetrics = [{ value:'sessions', label:'Séances' }, { value:'sets', label:'Séries' }];
    const preference = (key, level = view.level) => 'stats.' + level + '.' + key;
    const display = number => number.toLocaleString('fr-FR', {maximumFractionDigits: 1});
    const day = date => date.toLocaleDateString('fr-FR', {day:'2-digit', month:'2-digit'});
    const name = exercise => formatLabel(exercise.name || 'Exercice');
    function node(tag, className = '', text = '') {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = text;
        return element;
    }

    A.components.analysisPeriods = (host, change, demo) =>
        A.components.periodTags(host, RANGE_OPTIONS.map(item => item.label), change, demo);
    document.addEventListener('DOMContentLoaded', () => {
        A.components.modalDialog.bind($('dlgVolumeEdit'), { onConfirm: saveEditDialog });
        $('btnVolumeEdit').onclick = openEditDialog;
        $('analysisLibrary').onclick = () => A.openStatsList();
        up.onclick = () => {
            view.level--;
            render(positions[view.level]);
        };
        period = A.components.analysisPeriods($('volumeRangeTags'), ([range], dates) => {
            settings.range = range;
            settings.dates = dates;
            saveSettings(settings);
            view.week = null;
            render(0);
        });
    });

    A.renderVolumeScreen = async () => {
        const request = ++generation;
        for (const control of [prev, up, next, $('btnVolumeEdit'), $('analysisLibrary')]) control.hidden = true;
        $('analysisRoot').hidden = false;
        $('volumeRangeTags').inert = true;
        body.replaceChildren(node('div','analysis-note','Chargement…'));
        const data = await A.stats.snapshot();
        if (request !== generation) return;
        $('volumeRangeTags').inert = false;
        snapshot = data;
        settings = loadSettings();
        period.setSelection(settings.range, settings.dates);
        for (const level of [1, 2]) {
            folded[level] = localStorage.getItem(preference('folded', level)) === 'true';
            const key = localStorage.getItem(preference('metric', level));
            if (level === 1 ? muscleMetrics.some(m => m.value === key) : Object.hasOwn(A.stats.metrics, key)) {
                metric[level] = key;
            }
        }
        enter(0);
    };

    function enter(level, item) {
        if (level > view.level) positions[view.level] = scroll.scrollTop;
        view.level = level;
        if (level < 2) {
            view.muscle = item;
            view.week = null;
        }
        view.exercise = level === 2 ? item : null;
        view.session = view.auto = null;
        view.manual.clear();
        render(0);
    }

    function inPeriod(exercise, range) {
        return (snapshot.usage.get(exercise.id) || []).filter(entry =>
            entry.dateObj >= range.start && entry.dateObj < range.until);
    }

    // Un seul décompte par séance, même avec plusieurs exercices du muscle.
    function totals(entries) {
        const ids = new Set();
        let sets = 0;
        for (const { id, metrics } of entries) {
            if (metrics.stimulating) ids.add(id);
            sets += metrics.stimulating;
        }
        return { sessions: ids.size, sets };
    }

    function groups(muscle, range) {
        const target = normalizeKey(CFG.decodeMuscle(muscle).muscle);
        const matches = key => Object.values(CFG.decodeMuscle(key)).some(value => normalizeKey(value) === target);
        const result = [[], []];
        for (const exercise of snapshot.exercises) {
            if (!snapshot.usage.has(exercise.id)) continue;
            const primary = matches(exercise.muscle);
            if (!primary && !(Array.isArray(exercise.secondaryMuscles) && exercise.secondaryMuscles.some(matches))) continue;
            const entries = inPeriod(exercise, range);
            if (entries.length) result[primary ? 0 : 1].push({ exercise, entries });
        }
        return result;
    }

    A.components.volumeSummary = summary;
    function summary(title, counts, targets, range) {
        const box = node('span','analysis-summary');
        box.append(node('strong','analysis-title',title));
        for (const [label, done, weekly] of [
            ['Séances', counts.sessions, targets.targetSessions],
            ['Séries', counts.sets, targets.targetSets]
        ]) {
            const target = weekly * range.targetDays / 7;
            const line = node('span','analysis-result');
            const percent = target > 0 ? Math.round(100 * done / target) : null;
            const gauge = node('span','analysis-gauge');
            gauge.setAttribute('aria-hidden','true');
            if (percent == null) gauge.hidden = true;
            else gauge.style.setProperty('--attainment', Math.min(100, percent) + '%');
            line.append(node('span','',label), node('strong','',String(done)),
                node('span','',display(done * 7 / Math.max(7,range.days)) + '/sem'),
                node('span','',percent == null ? '—' : percent + ' %'), gauge);
            box.append(line);
        }
        return box;
    }

    function link(content, action) {
        const { card, body, end } = A.components.listCard.createStructure({
            clickable:true, role:'button', startClass:'list-card__start--solo', cardClass:'analysis-link'
        });
        body.append(content);
        end.append(A0Icons.icon('ChevronRight'));
        card.tabIndex = 0;
        card.onclick = action;
        card.onkeydown = event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                card.click();
            }
        };
        return card;
    }

    function render(top = scroll.scrollTop) {
        const range = getRangeWindow(settings.range);
        const muscles = Object.keys(settings.items).filter(k => settings.items[k]?.selected);
        const { level, muscle, exercise } = view;
        const focus = document.activeElement;
        const restore = focus?.matches('.analysis-card .tag') ? '.analysis-card .selected'
            : focus?.matches('.analysis-card .meso-card__header') ? '.analysis-card .meso-card__header'
            : null;
        const sessionFocus = focus?.closest('.analysis-session')?.querySelector('[aria-controls]')?.getAttribute('aria-controls');
        body.replaceChildren();
        for (const id of ['analysisRoot','btnVolumeEdit','analysisLibrary']) $(id).hidden = !!level;
        up.dataset.backTarget = level === 1 ? 'screenStatMuscles' : '';
        for (const control of [prev, up, next]) control.hidden = !level;
        if (!level) {
            body.append(node('div','analysis-note', 'Muscle principal · RPE ≥ ' + display(A.getMinTrackedRpe()) +
                ' · % de l’objectif'));
            if (!muscles.length) body.append(node('div','empty','Aucun muscle suivi. Choisis tes objectifs.'));
            for (const key of muscles) {
                const [primary] = groups(key, range);
                const counts = totals(primary.flatMap(item => item.entries));
                body.append(link(summary(formatLabel(key), counts, settings.items[key], range), () => enter(1,key)));
            }
        } else {
            const lists = groups(muscle, range);
            const primary = lists[0].flatMap(item => item.entries);
            const filtered = lists.map(list => list.map(({exercise, entries}) => ({
                exercise, entries: view.week ? entries.filter(e => A.stats.getWeekKey(e.dateObj) === view.week) : entries
            })).filter(item => item.entries.length));
            const sequence = level === 1 ? muscles : filtered.flat().map(item => item.exercise);
            const index = sequence.indexOf(level === 1 ? muscle : exercise);
            neighbors(sequence[index - 1], index < 0 ? null : sequence[index + 1]);
            up.title = level === 1 ? formatLabel(muscle) : name(exercise);
            const label = node('span','analysis-object',up.title);
            up.replaceChildren(label, A0Icons.icon('ChevronDown',14));
            up.setAttribute('aria-label', up.textContent + ' · retour à ' + (level === 1 ? 'Volume' : formatLabel(muscle)));
            if (level === 1) renderMuscle(range, primary, filtered);
            else renderExercise(range, inPeriod(exercise, range));
        }
        scroll.scrollTop = top;
        if (restore) body.querySelector(restore)?.focus({preventScroll:true});
        if (sessionFocus) {
            const target = focus.matches('.analysis-expand') ? '.analysis-expand' : '.analysis-choice';
            $(sessionFocus)?.parentElement.querySelector(target)?.focus({preventScroll:true});
        }
    }

    function chartCard(headline, points, definition, range, select, entries = []) {
        const {level, exercise} = view;
        const card = node('div','stats-chart-card analysis-card');
        const toggle = node('button');
        const panel = node('div');
        panel.id = 'analysisPlot';
        controls.disclosure(toggle, panel.id, !folded[level], headline);
        toggle.onclick = () => {
            folded[level] = !folded[level];
            localStorage.setItem(preference('folded'), String(folded[level]));
            render();
        };
        card.append(toggle);
        body.append(card);
        if (level === 2 || !folded[level]) {
            const tags = node('div','tags mono');
            tags.setAttribute('role','group');
            tags.setAttribute('aria-label','Indicateur');
            const change = key => {
                metric[level] = key;
                localStorage.setItem(preference('metric'), key);
                render();
            };
            if (level === 2) A.stats.metricTags(tags, definition.key, change);
            else new A.TagGroup(tags, {mode:'mono',columns:2,items:muscleMetrics,
                onChange: ([key]) => change(key)}).setSelection(definition.key);
            (level === 2 ? card : panel).append(tags);
        }
        panel.hidden = folded[level];
        card.append(panel);
        if (panel.hidden) return;
        if (!points.length) {
            panel.append(node('div','analysis-note','Indicateur indisponible sur cette période.'));
            return;
        }
        const chart = node('div','stats-chart');
        chart.setAttribute('role','img');
        panel.append(chart);
        A.stats.plot({statsChart:chart, data:points, metricDefinition:definition,
            rangeDefinition:range.config, exercise:level === 2 ? exercise : null, usage:entries, onSelect:select,
            selectedId:level === 1 ? view.week : view.session});
        if (points.some(p => p.partial)) {
            panel.append(node('div','analysis-note','Points en pointillés · semaines partielles, sans extrapolation'));
        }
    }

    function clearChoice(label, action) {
        const button = node('button','btn minor full',label);
        button.onclick = action;
        body.append(button);
    }

    function renderMuscle(range, primary, lists) {
        const key = metric[1];
        const weeks = new Map();
        for (const entry of primary) {
            const id = A.stats.getWeekKey(entry.dateObj);
            if (!weeks.has(id)) weeks.set(id, []);
            weeks.get(id).push(entry);
        }
        const points = [];
        for (let date = A.startOfWeek(range.start); date <= range.end; date = A.addDays(date,7)) {
            const id = A.ymd(date);
            const end = A.addDays(date,6);
            const counts = totals(weeks.get(id) || []);
            points.push({id, date, value:counts[key], partial:date < range.start || end > range.end,
                label:day(date < range.start ? range.start : date) + ' – ' + day(end > range.end ? range.end : end)});
        }
        const select = id => {
            view.week = view.week === id ? null : id;
            render();
        };
        const label = muscleMetrics.find(item => item.value === key).label;
        chartCard(summary('Muscle principal · RPE ≥ ' + display(A.getMinTrackedRpe()), totals(primary),
            settings.items[view.muscle], range), points, {key,label}, range, select);
        const selected = points.find(p => p.id === view.week);
        if (selected) clearChoice(selected.label + ' · ' + selected.value + ' ' + label.toLowerCase() +
            ' · Effacer', () => select(selected.id));
        body.append(node('div','analysis-note','Exercices · toutes les séances et séries réalisées'));
        if (!lists.flat().length) body.append(node('div','empty','Aucun exercice réalisé sur cet intervalle.'));
        lists.forEach((list, i) => {
            if (!list.length) return;
            body.append(node('strong','analysis-title',i ? 'Muscle secondaire' : 'Muscle principal'));
            for (const {exercise, entries} of list) {
                const content = node('span','analysis-summary');
                const count = entries.reduce((n,e) => n + e.metrics.setCount, 0);
                content.append(node('strong','analysis-title',name(exercise)),
                    node('span','analysis-note', entries.length + (entries.length > 1 ? ' séances' : ' séance') + ' · ' + count + (count > 1 ? ' séries' : ' série')));
                body.append(link(content, () => enter(2,exercise)));
            }
        });
    }

    function selectSession(id) {
        view.session = view.session === id ? null : id;
        view.auto = view.session;
        render();
    }

    function renderExercise(range, entries) {
        const key = metric[2];
        const points = A.stats.series(entries,key);
        const values = new Map(points.map(p => [p.id, p.value]));
        if (key === 'setsWeek') {
            points.forEach(point => {
                const monday = A.startOfWeek(point.date);
                point.partial = monday < range.start || A.addDays(monday,6) > range.end;
            });
        }
        const ids = new Set(entries.map(e => e.id));
        if (!ids.has(view.session)) view.auto = view.session = null;
        for (const id of view.manual) if (!ids.has(id)) view.manual.delete(id);
        const definition = A.stats.metrics[key];
        const selected = entries.find(e => e.id === view.session);
        const latest = selected || entries.findLast(entry => values.has(entry.id)) || entries.at(-1);
        const headline = node('span','analysis-summary');
        headline.append(node('span','analysis-note',definition.label + (latest ? ' · ' + A.fmtUI(latest.dateObj) : '')),
            node('strong','analysis-title', A.stats.formatMetricValue(values.get(latest?.id),key)));
        chartCard(headline, points, definition, range, selectSession, entries);
        if (!entries.length) {
            clearChoice('Aucune séance · Retour aux exercices', () => up.click());
            return;
        }
        if (selected) clearChoice('Désélectionner la séance', () => selectSession(selected.id));
        body.append(node('div','analysis-note','Répétitions, volume et RPE moyen · RPE ≥ ' + display(A.getMinTrackedRpe())));
        const ordered = [...entries].reverse();
        if (selected) ordered.unshift(...ordered.splice(ordered.indexOf(selected),1));
        for (const entry of ordered) body.append(sessionRow(entry, values.get(entry.id)));
    }

    function sessionRow(entry, value) {
        const {id, metrics:m, sets} = entry;
        const selected = view.session === id;
        const card = node('article','exercise-history-session analysis-session' + (selected ? ' is-selected' : ''));
        const line = node('div','analysis-line');
        const choose = node('button','analysis-choice');
        choose.setAttribute('aria-pressed',String(selected));
        const title = node('span','analysis-line');
        title.append(node('span','',A.fmtUI(entry.dateObj)), node('strong','analysis-title',A.stats.formatMetricValue(value,metric[2])));
        const details = node('span','analysis-facts');
        for (const [label, number] of [['Rép.',m.reps],['Vol. kg',Math.round(m.volume)],['RPE',m.avgRpe],['1RM kg',m.orm]]) {
            const fact = node('span','',label);
            fact.append(node('strong','',number == null ? '—' : display(number)));
            details.append(fact);
        }
        choose.append(title,details);
        choose.onclick = () => {
            selectSession(id);
            if (!selected) body.querySelector('.analysis-session.is-selected')?.scrollIntoView?.({block:'nearest'});
        };
        const toggle = node('button','analysis-expand');
        toggle.setAttribute('aria-label','Séries du ' + A.fmtUI(entry.dateObj));
        const panel = node('div');
        panel.id = 'series-' + encodeURIComponent(id);
        const open = view.manual.has(id) || view.auto === id;
        controls.disclosure(toggle, panel.id, open, node('span','sr-only','Séries'));
        toggle.onclick = () => {
            if (view.auto === id) view.auto = null;
            if (open) view.manual.delete(id);
            else view.manual.add(id);
            render();
        };
        line.append(choose,toggle);
        panel.hidden = !open;
        if (open) {
            const labels = node('div','exec-head routine-set-grid routine-set-grid--with-meta analysis-labels');
            for (const text of ['N°','Rép.','Kg','RPE','Repos','1RM']) labels.append(node('span','',text));
            panel.append(labels);
            sets.forEach((set, index) => {
                const orm = A.stats.estimate(set);
                panel.append(A.components.setRow.card(set,index,{readOnly:true, orm:orm == null ? null : Math.round(orm*10)/10}));
            });
        }
        card.append(line,panel);
        return card;
    }

    function getAllVolumeItems() {
        if (allVolumeItems) {
            return allVolumeItems;
        }
        const transcode = CFG.muscleTranscode || {};
        const items = new Set();
        Object.keys(transcode).forEach((key) => items.add(key));
        Object.values(transcode).forEach((entry) => {
            if (!entry) {
                return;
            }
            [entry.muscle, entry.g1, entry.g2, entry.g3].forEach((value) => {
                if (value) {
                    items.add(value);
                }
            });
        });
        allVolumeItems = Array.from(items)
            .filter(Boolean)
            .sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
        return allVolumeItems;
    }

    function loadSettings() {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            return { items: DEFAULT_VOLUME_ITEMS, range: DEFAULT_RANGE_LABEL };
        }
        try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object' && parsed.items && typeof parsed.items === 'object') {
                return {
                    ...parsed,
                    range: parsed.range === 'custom' && A.periodWindow(parsed.dates) ? 'custom' : getRangeLabel(parsed.range)
                };
            }
        } catch (error) {
            console.warn('Volume: données locales invalides.', error);
        }
        return { items: {}, range: DEFAULT_RANGE_LABEL };
    }

    function saveSettings(settings) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    }

    function openEditDialog() {
        const dlgVolumeEdit = $('dlgVolumeEdit'), volumeEditList = $('volumeEditList');
        if (!dlgVolumeEdit || !volumeEditList) {
            return;
        }
        const settings = loadSettings();
        const items = getAllVolumeItems();
        volumeEditList.innerHTML = '';

        items.forEach((key) => {
            const row = document.createElement('div');
            row.className = 'volume-edit-row';
            row.dataset.key = key;

            const label = document.createElement('label');
            label.className = 'volume-edit-label';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'volume-edit-check';
            checkbox.checked = Boolean(settings.items?.[key]?.selected);

            const labelText = document.createElement('span');
            labelText.textContent = formatLabel(key);

            label.appendChild(checkbox);
            label.appendChild(labelText);

            const sessionsInput = document.createElement('input');
            sessionsInput.type = 'number';
            sessionsInput.min = '0';
            sessionsInput.step = '1';
            sessionsInput.inputMode = 'numeric';
            sessionsInput.className = 'input volume-edit-input';
            sessionsInput.value = toNumber(settings.items?.[key]?.targetSessions, '');
            sessionsInput.setAttribute('aria-label', `Objectif séances/sem pour ${formatLabel(key)}`);
            sessionsInput.dataset.field = 'sessions';

            const setsInput = document.createElement('input');
            setsInput.type = 'number';
            setsInput.min = '0';
            setsInput.step = '1';
            setsInput.inputMode = 'numeric';
            setsInput.className = 'input volume-edit-input';
            setsInput.value = toNumber(settings.items?.[key]?.targetSets, '');
            setsInput.setAttribute('aria-label', `Objectif séries/sem pour ${formatLabel(key)}`);
            setsInput.dataset.field = 'sets';

            row.appendChild(label);
            row.appendChild(sessionsInput);
            row.appendChild(setsInput);
            volumeEditList.appendChild(row);
        });

        A.components.modalDialog.open(dlgVolumeEdit);
    }

    function saveEditDialog() {
        const dlgVolumeEdit = $('dlgVolumeEdit'), volumeEditList = $('volumeEditList');
        if (!dlgVolumeEdit || !volumeEditList) {
            return;
        }

        const rows = Array.from(volumeEditList.querySelectorAll('.volume-edit-row'));
        const nextSettings = { ...settings, items: {} };
        rows.forEach((row) => {
            const key = row.dataset.key;
            const checkbox = row.querySelector('.volume-edit-check');
            const sessionsInput = row.querySelector('input[data-field="sessions"]');
            const setsInput = row.querySelector('input[data-field="sets"]');
            if (!key || !checkbox || !sessionsInput || !setsInput) {
                return;
            }
            const targetSessions = toNumber(sessionsInput.value);
            const targetSets = toNumber(setsInput.value);
            const selected = checkbox.checked;
            if (selected || targetSessions > 0 || targetSets > 0) {
                nextSettings.items[key] = {
                    selected,
                    targetSessions,
                    targetSets
                };
            }
        });

        saveSettings(nextSettings);
        settings = nextSettings;
        render();
    }

    function toNumber(value, fallback = 0) {
        const number = Number.parseInt(value, 10);
        if (Number.isNaN(number)) {
            return fallback;
        }
        return number;
    }

    function formatLabel(value) {
        if (!value) {
            return '';
        }
        return value.charAt(0).toUpperCase() + value.slice(1);
    }

    function getRangeLabel(value) {
        const label = value ? String(value) : '';
        if (RANGE_BY_LABEL.has(label)) {
            return label;
        }
        const normalized = label.toLowerCase().replace(/\s+/g, '').replace(/\./g, '');
        const alias = RANGE_LABEL_ALIASES.get(normalized);
        if (alias && RANGE_BY_LABEL.has(alias)) {
            return alias;
        }
        return DEFAULT_RANGE_LABEL;
    }

    function normalizeKey(value) {
        return String(value || '').trim().toLowerCase();
    }

    function getMonthLength(date) {
        if (!(date instanceof Date)) {
            return 30;
        }
        return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    }

    function getRangeWindow(rangeLabel, referenceDate = null) {
        if (rangeLabel === 'custom') return A.periodWindow(settings.dates);
        const config = RANGE_BY_LABEL.get(getRangeLabel(rangeLabel)) || RANGE_BY_LABEL.get(DEFAULT_RANGE_LABEL);
        const today = referenceDate instanceof Date ? referenceDate : A.today();
        let start = today;
        const end = today;
        if (config?.type === 'week') {
            start = A.startOfWeek(today);
        } else if (config?.type === 'month') {
            start = new Date(today.getFullYear(), today.getMonth(), 1);
        } else {
            start = A.addDays(today, -((config?.days || 7) - 1));
        }
        const days = 1 + Math.round((end - start) / 86400000);
        const targetDays = config.type === 'month' ? getMonthLength(today) : config.days || 7;
        return {config, start, end, until:A.addDays(end, 1), days, targetDays};
    }
})();
