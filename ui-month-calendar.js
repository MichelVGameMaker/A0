// ui-month-calendar.js — modale "Calendrier" (navigation mois et année)
(() => {
    const A = window.App;

    /* STATE */
    let pickerMonth = null;
    let view;
    const dialog = document.getElementById('dlgCalendar');
    const title = document.getElementById('calTitle');
    const calendar = document.getElementById('bigCalendar');
    const prev = document.getElementById('calPrev');
    const next = document.getElementById('calNext');

    const prompt = document.getElementById('calPrompt');
    const confirm = document.getElementById('calConfirm');
    const dateLabel = date => date.toLocaleDateString('fr-FR');


    // Keep calendar days local, including across daylight saving transitions.
    A.periodWindow = keys => {
        if (!Array.isArray(keys) || keys.length !== 2) return null;
        const [start,end] = keys.map(key => new Date(key + 'T00:00:00'));
        if (!(start <= end) || A.ymd(start) !== keys[0] || A.ymd(end) !== keys[1]) return null;
        return A.analysisWindow(null, start, end);
    };

    // Les objectifs couvrent toute la période. Les réalisations s'arrêtent ce soir.
    A.analysisWindow = (config, start, end) => {
        const today = A.today();
        if (config?.type === 'week') {
            start = A.startOfWeek(today);
            end = A.addDays(start, 6);
        } else if (config?.type === 'month') {
            start = new Date(today.getFullYear(), today.getMonth(), 1);
            end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        } else if (config) {
            start = A.addDays(today, 1 - config.days);
            end = today;
        }
        const duration = last => Math.max(0, 1 + Math.round((last - start) / 86400000));
        const days = duration(end);
        const observedEnd = end < today ? end : today;
        return {start, end, days, targetDays:days, observedDays:duration(observedEnd),
            observedEnd, until:A.addDays(observedEnd,1), config:{...config,days}};
    };
    const periodLabel = (start,end) => +start === +end ? dateLabel(start) : dateLabel(start) + ' – ' + dateLabel(end);
    confirm.onclick = () => {
        if (!dialog.open || !view.period || !view.end) return;
        const {start,end,onSelect} = view;
        dialog.close();
        onSelect([A.ymd(start),A.ymd(end)]);
    };

    A.openCalendar = () => open(A.calendarMonth || A.activeDate, A.activeDate, false, async date => {
        A.activeDate = date;
        A.currentAnchor = A.startOfWeek(date);
        await A.populateRoutineSelect();
        await A.renderWeek();
        await A.renderSession();
    });

    A.openCalendarPicker = (options = {}) => {
        if (options.mode === 'period') {
            return open(normalizeDate(options.baseDate), null, true, options.onSelect, true, options.demo);
        }
        const selected = normalizeDate(options.selectedDate || options.date);
        const base = !pickerMonth || options.resetMonth ? options.baseDate || selected : pickerMonth;
        return open(normalizeDate(base), selected, true, options.onSelect);
    };

    async function open(base, selected, picker, onSelect, period = false, demo = false) {
        const context = { year:base.getFullYear(), month:base.getMonth(), level:0,
            selected, picker, onSelect, period, start:null, end:null, today:A.today() };
        view = context;
        // One snapshot per opening, shared by all grids and all navigation.
        const [sessions, activity, plan] = demo ? [[], [], null] : await Promise.all([
            db.listSessionDates(), db.listSessionDatesWithActivity(), db.getActivePlan()
        ]);
        if (context !== view) return;
        context.done = new Set(sessions.map(item => item.date));
        context.activity = new Set(activity.map(item => item.date));
        context.plan = plan;
        if (!period && plan && !plan.startDate) {
            plan.startDate = A.ymd(context.today);
            await db.put('plans', plan);
        }
        if (context !== view) return;
        render();
        if (!dialog.open) A.components.modalDialog.show(dialog);
    }

    A.closeCalendarModal = () => dialog.close();
    A.calendarGoToPrevMonth = () => navigate(-1);
    A.calendarGoToNextMonth = () => navigate(1);
    function navigate(step) {
        if (!dialog.open) return;
        if (view.level === 2) {
            view.firstYear += 12 * step;
            render();
        } else if (view.level === 1) {
            view.year += step;
            render();
        } else showMonth(view.month + step);
    }

    function showMonth(month) {
        const base = new Date(view.year, month, 1);
        view.year = base.getFullYear();
        view.month = base.getMonth();
        view.level = 0;
        if (!view.period) {
            if (view.picker) pickerMonth = base;
            else A.calendarMonth = base;
        }
        render();
    }

    title.onclick = () => {
        view.level++;
        if (view.level === 2) view.firstYear = view.year - 5;
        render();
        calendar.querySelector('.selected,button[data-browsed]')?.focus({preventScroll:true});
    };
    let touchStartX = null;
    calendar.ontouchstart = event => { touchStartX = event.touches[0].clientX; };
    calendar.ontouchend = event => {
        if (touchStartX == null) return;
        const delta = event.changedTouches[0].clientX - touchStartX;
        touchStartX = null;
        if (Math.abs(delta) >= 40) navigate(delta < 0 ? 1 : -1);
    };

    function status(date) {
        const key = A.ymd(date);
        const done = view.done.has(key);
        const index = view.plan && A.getPlanDayIndex?.(date, view.plan);
        const planned = !done && date >= view.today &&
            (view.activity.has(key) || Boolean(index && view.plan.days?.[index]));
        return { done, planned };
    }

    function paintDate(button, date) {
        const matches = other => date.getFullYear() === other.getFullYear() &&
            (view.level === 2 || date.getMonth() === other.getMonth()) && (view.level > 0 || date.getDate() === other.getDate());
        const selected = view.period
            ? Boolean((view.start && matches(view.start)) || (view.end && matches(view.end)))
            : matches(view.selected);
        const inside = !selected && view.end && date > view.start && date < view.end;
        button.classList.toggle('in-period', Boolean(inside));
        if (matches(view.today)) button.setAttribute('aria-current','date');
        button.classList.toggle('selected', selected);
        button.setAttribute('aria-pressed', String(selected || Boolean(inside)));
    }

    function cell(label, date, done, planned, select) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'day-cell';
        button.textContent = label;
        paintDate(button, date);
        button.classList.toggle('has-session', done);
        button.classList.toggle('planned', planned);
        if (done && planned) {
            const dot = document.createElement('span');
            dot.className = 'planned-dot';
            button.append(dot);
        }
        const accessibleLabel = view.level ? label : date.toLocaleDateString('fr-FR', {dateStyle:'long'});
        button.setAttribute('aria-label', accessibleLabel + (done ? ', séance réalisée' : '') + (planned ? ', séance prévue' : ''));
        button.onclick = select;
        return button;
    }

    function updatePrompt() {
        const {period, start, end} = view;
        confirm.hidden = prompt.hidden = !period;
        confirm.disabled = !end;
        prompt.textContent = !period ? '' : !start ? 'Choisis une première date'
            : end ? periodLabel(start,end) : dateLabel(start) + ' · Choisis la seconde date';
    }

    function render() {
        const {year, month, level, firstYear, period} = view;
        updatePrompt();
        const first = new Date(year, month, 1);
        const years = level === 2;
        title.textContent = years ? firstYear + ' – ' + (firstYear + 11) : level ? String(year) : first.toLocaleDateString('fr-FR',{month:'long',year:'numeric'});
        title.disabled = years;
        prev.setAttribute('aria-label', years ? '12 années précédentes' : level ? 'Année précédente' : 'Mois précédent');
        next.setAttribute('aria-label', years ? '12 années suivantes' : level ? 'Année suivante' : 'Mois suivant');
        const grid = document.createElement('div');
        grid.className = level ? 'month-grid year-grid' : 'month-grid';
        if (level) {
            for (let i = 0; i < 12; i++) {
                const date = years ? new Date(firstYear+i,0,1) : new Date(year,i,1);
                const end = years ? new Date(firstYear+i+1,0,1) : new Date(year,i+1,1);
                let done = false, planned = false;
                for (const day = new Date(date); day < end && !(done && planned); day.setDate(day.getDate()+1)) {
                    const state = status(day);
                    done ||= state.done;
                    planned ||= state.planned;
                }
                const label = years ? String(date.getFullYear()) : date.toLocaleDateString('fr-FR',{month:'long'});
                const button = cell(label, date, done, planned, () => {
                    if (years) {
                        view.year = date.getFullYear();
                        view.level = 1;
                        render();
                    } else showMonth(i);
                    title.focus({preventScroll:true});
                });
                if (years ? date.getFullYear() === year : i === month) button.dataset.browsed = '';
                grid.append(button);
            }
        } else {
            for (const label of 'LMMJVSD') {
                const header = document.createElement('div');
                header.className = 'details centered';
                header.textContent = label;
                grid.append(header);
            }
            const firstDay = 1 - (first.getDay()+6)%7;
            const last = new Date(year,month+1,0).getDate();
            // Complete just the weeks that intersect this month, Monday to Sunday.
            const lastDay = last + (7 - new Date(year,month,last).getDay()) % 7;
            for (let day = firstDay; day <= lastDay; day++) {
                const date = new Date(year,month,day);
                const {done, planned} = status(date);
                const button = cell(String(date.getDate()), date, done, planned, async () => {
                    if (view.period) {
                        if (!view.start || view.end) {
                            view.start = date;
                            view.end = null;
                        } else {
                            [view.start,view.end] = date < view.start ? [date,view.start] : [view.start,date];
                        }
                        updatePrompt();
                        // Preserve focus and the running rebound, including two taps on one day.
                        grid.querySelectorAll('[data-date]').forEach((item, index) =>
                            paintDate(item, new Date(year,month,firstDay+index)));
                        button.focus({preventScroll:true});
                        return;
                    }
                    view.selected = date;
                    A.components.controls.selectDay(button);
                    const chosenMonth = new Date(date.getFullYear(),date.getMonth(),1);
                    if (view.picker) pickerMonth = chosenMonth;
                    else A.calendarMonth = chosenMonth;
                    await view.onSelect?.(date);
                    dialog.close();
                });
                if (period) button.dataset.immediate = '';
                button.dataset.date = A.ymd(date);
                button.classList.toggle('outside-month', day < 1 || day > last);
                grid.append(button);
            }
        }
        calendar.replaceChildren(grid);
    }

    // All statistics entry points share the same pending action and confirmed label.
    A.components.periodTags = (host, items, onChange, demo = false, standardRange) => {
        let dates;
        const caption = document.createElement('span');
        caption.className = 'period-caption';
        caption.hidden = true;
        const tags = new A.TagGroup(host, {
            mode:'mono', columns:items.length + 1,
            items:[...items, {value:'custom', label:'Calendrier', ariaLabel:'Calendrier', icon:'CalendarDays',
                action:() => A.openCalendarPicker({
                    mode:'period', demo, baseDate:A.periodWindow(dates)?.end || A.today(),
                    onSelect:keys => apply('custom',keys)
                })
            }],
            onChange:([key]) => apply(key)
        });
        host.append(caption);
        function setSelection(key, keys) {
            dates = keys;
            tags.setSelection(key);
            const range = key === 'custom' ? A.periodWindow(keys) : standardRange?.(key);
            caption.hidden = !range;
            caption.textContent = range ? periodLabel(range.start,range.end) : '';
        }
        function apply(key, keys) {
            setSelection(key,keys);
            onChange?.([key],keys);
        }
        return {setSelection};
    };

    function normalizeDate(value) {
        if (value instanceof Date && !Number.isNaN(value.getTime())) {
            return value;
        }
        if (typeof value === 'string' && value) {
            const parsed = new Date(value);
            if (!Number.isNaN(parsed.getTime())) {
                return parsed;
            }
        }
        return A.today();
    }

})();
