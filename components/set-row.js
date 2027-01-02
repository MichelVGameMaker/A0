(() => {
    const A = window.App;
    const components = A.components;
    const number = value => {
        const n = Number.parseFloat(value);
        return Number.isFinite(n) ? String(Number(n.toFixed(2))) : '—';
    };

    function tone(element, value) {
        const n = Number.parseFloat(value);
        if (Number.isFinite(n)) element.dataset.rpe = String(Math.round(Math.min(10, Math.max(5, n)) * 2) / 2);
    }

    function restLabel(value, routine) {
        const prefs = A.preferences;
        const fallback = prefs?.getRestDefaultDuration?.() ?? 80;
        const defaultSeconds = !routine && prefs?.getRestDefaultEnabled?.() === false
            ? prefs.getLastRestDuration?.() ?? fallback : fallback;
        const parsed = Number.parseInt(value, 10);
        const seconds = Math.max(0, Number.isFinite(parsed) ? parsed : defaultSeconds);
        return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    }

    function history(info, editor = false) {
        const chip = document.createElement('div');
        chip.className = 'set-history rpe-chip ' + (editor ? 'exec-meta-chip' : 'session-card-set-cell');
        tone(chip, info?.rpe);
        const set = info?.sourceSet;
        const main = document.createElement('span');
        main.textContent = set ? number(set.reps) + ' × ' + number(set.weight) : '—';
        chip.append(main);
        if (info?.rpe != null && info.rpe !== '') {
            const effort = document.createElement('span');
            effort.textContent = 'RPE ' + number(info.rpe);
            chip.append(effort);
        }
        return chip;
    }

    function create(set, index, { routine = false, editor = false, readOnly = false } = {}) {
        const row = document.createElement('div');
        const done = !routine && set.done === true;
        row.className = 'set-row ' + (editor
            ? 'exec-grid exec-row routine-set-grid ' + (routine ? 'routine-set-row' : 'routine-set-grid--with-meta exec-set-row')
            : 'session-card-sets-row' + (routine ? ' routine-card-sets-row' : ''));
        row.classList.add(done ? 'exec-set-executed' : 'exec-set-planned');
        if (!routine) row.classList.add('set-row--history');
        if (editor) row.dataset[routine ? 'idx' : 'index'] = String(index);
        else tone(row, set.rpe);
        const order = document.createElement(editor || readOnly ? 'div' : 'button');
        order.className = editor ? 'routine-set-order' : 'session-card-set-cell session-card-set-cell--index';
        order.textContent = String(routine && editor ? index + 1 : set.pos ?? index + 1);
        return { row, order };
    }

    function card(set, index, { routine = false, info, open, readOnly = false, orm }) {
        const { row, order } = create(set, index, { routine, readOnly });
        function add(field, label, name, cell = document.createElement(readOnly ? 'span' : 'button')) {
            if (!readOnly) cell.type = 'button';
            cell.dataset.field = field;
            if (cell !== order) cell.className = 'session-card-set-cell session-card-set-cell--' + field;
            cell.textContent = label;
            cell.setAttribute('aria-label', name + ' ' + label);
            if (field === 'rpe') tone(cell, set.rpe);
            if (!readOnly) cell.addEventListener('click', event => {
                event.stopPropagation();
                open(field === 'order' ? 'reps' : field);
            });
            row.append(cell);
        }
        add('order', order.textContent, 'Série', order);
        add('reps', number(set.reps), 'Répétitions');
        add('weight', number(set.weight), 'Charge');
        add('rpe', number(set.rpe), 'RPE');
        add('rest', readOnly && set.rest == null ? '—' : restLabel(set.rest, routine), 'Repos');
        if (readOnly) add('orm', number(orm).replace('.', ','), '1RM');
        else if (!routine) row.append(history(info));
        return row;
    }

    function routineTotals(sets = []) {
        const planned = sets.map(set => ({ ...set, done: true }));
        return totals(A.stats.computeMetrics(planned), { routine: true });
    }

    function totals(metrics, { historyLabel, unit = 'kg', routine = false } = {}) {
        const summary = document.createElement('span');
        const execution = historyLabel !== undefined || routine;
        summary.className = execution ? 'exercise-card-stats set-totals' : 'analysis-facts';
        if (routine) summary.classList.add('routine-stats');
        const rest = metrics.avgRest == null ? '—' : restLabel(metrics.avgRest);
        const facts = [['Séries', metrics.setCount], ['Réps', metrics.reps],
            ['Poids', metrics.volume], ['RPE', metrics.avgRpe], ['Repos', rest]];
        if (!execution) facts.push(['1RM ' + unit, metrics.orm]);
        for (const [label, value] of facts) {
            const cell = document.createElement('span');
            const strong = document.createElement('strong');
            strong.textContent = typeof value === 'string' ? value : value == null ? '—'
                : value.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
            cell.append(label, strong);
            summary.append(cell);
        }
        if (historyLabel) {
            const reference = document.createElement('span');
            reference.textContent = historyLabel;
            summary.append(reference);
        }
        return summary;
    }

    function added(row) {
        const frame = (y, scale, opacity = 1) => ({ translate: '0 ' + y + 'px', scale: '1 ' + scale, opacity });
        components.controls.playRebound(row, [
            frame(-8, .55, 0), frame(2, .94), frame(-1, 1.04),
            frame(.5, .98), frame(0, 1.01), frame(0, 1)
        ]);
    }

    function setStatus(row, done) {
        const wasDone = row.classList.contains('exec-set-executed');
        row.classList.toggle('exec-set-executed', done);
        row.classList.toggle('exec-set-planned', !done);
        if (!done) delete row.dataset.confirmed;
        else if (!wasDone) completed(row);
    }

    function completed(row, {preview = false} = {}) {
        if (!preview && A.preferences.getSetVibration()) components.controls.vibrate(45);
        // The confirmation is painted over the cells, including when motion is reduced.
        row.dataset.confirmed = '';
        // Keep the RPE cells readable while the accent follows the impact and fades.
        const frame = (scale, y, light, ring, tint) => ({
            scale, translate: '0 ' + y + 'px', filter: 'brightness(' + light + ')',
            boxShadow: `inset 0 0 0 ${ring}px var(--emphase), inset 0 0 0 var(--set-row-height) color-mix(in srgb, var(--emphase) ${tint}%, transparent)`
        });
        const rest = frame('1 1', 0, 1, 0, 0);
        components.controls.playRebound(row, [
            {...rest}, frame('.96 .85', 3, .92, 3, 32), frame('1 1.10', -2, 1.04, 3, 24),
            frame('.99 .97', 1, 1, 2, 16), frame('1 1.02', 0, 1, 1, 8), rest
        ], 440);
    }

    components.setRow = { added, completed, setStatus, card, history, totals, routineTotals, editor: (set, index, routine) => create(set, index, { routine, editor: true }) };
})();
