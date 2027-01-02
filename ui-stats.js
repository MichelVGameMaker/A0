// ui-stats.js — écrans de statistiques des exercices
(() => {
    const A = window.App;
    /* STATE */
    const refs = {};
    let refsResolved = false;
    let statsTagGroups;
    const state = {
        activeMetric: 'orm',
        activeRange: '3M',
        exercises: [],
        usageByExercise: new Map(),
        activeExercise: null
    };
    const goalDialog = {
        wired: false
    };
    const METRIC_DEFINITIONS = [
        {
            key: 'orm',
            tagLabel: '1RM',
            label: '1RM estimé',
            axisUnit: 'kg',
            format: formatKilograms
        },
        {
            key: 'tenrm',
            tagLabel: '1RM-rpe',
            label: '1RM estimé avec RPE',
            axisUnit: 'kg',
            format: formatKilograms
        },
        {
            key: 'avgRpe',
            tagLabel: 'RPE moyen',
            label: 'RPE moyen',
            axisUnit: 'RPE',
            format: formatRpe
        },
        {
            key: 'tenrmReal',
            tagLabel: '10RM réel',
            label: '10RM réel',
            axisUnit: 'kg',
            format: formatKilograms
        },
        {
            key: 'reps',
            tagLabel: 'Répétitions',
            label: 'Répétitions totales',
            axisUnit: 'répétitions',
            format: formatRepetitions
        },
        {
            key: 'weight',
            tagLabel: 'Charge max',
            label: 'Charge maximale',
            axisUnit: 'kg',
            format: formatKilograms
        },
        {
            key: 'volume',
            tagLabel: 'Volume',
            label: 'Volume total',
            axisUnit: 'kg',
            format: formatVolume
        },
        {
            key: 'setsWeek',
            tagLabel: 'Série/sem',
            label: 'Série semaine',
            axisUnit: 'séries',
            format: formatSeries
        }
    ];

    const METRIC_MAP = METRIC_DEFINITIONS.reduce((acc, item) => {
        acc[item.key] = item;
        return acc;
    }, {});

    const RANGE_OPTIONS = [
        { key: '1M', label: '1 m.', days: 30 },
        { key: '3M', label: '3 m.', days: 91 },
        { key: '12M', label: '12 m.', days: 365 }
    ];

    const RANGE_MAP = RANGE_OPTIONS.reduce((acc, item) => {
        acc[item.key] = item;
        return acc;
    }, {});

    const DAY_MS = 24 * 60 * 60 * 1000;

    A.stats = {
        sessionReport, computeMetrics, isEffectiveSet, effectiveSetLabel, estimate, metricTags, series, plot, formatMetricValue, getWeekKey, comparison, renderMetricSummary,
        metrics: METRIC_MAP,
        async snapshot() {
            await loadData(true);
            return { exercises: state.exercises, usage: state.usageByExercise };
        }
    };

    /* WIRE */
    document.addEventListener('DOMContentLoaded', () => {
        ensureRefs();
        wireEvents();
    });

    /* ACTIONS */
    A.invalidateStatsCache = function invalidateStatsCache() {
        state.exercises = [];
        state.usageByExercise.clear();
    };

    A.renderExerciseStatsEmbedded = async function renderExerciseStatsEmbedded(exerciseId, options = {}) {
        const { container = null, selectedDateKey = null } = options;
        ensureRefs();
        await loadData(true);
        const exercise = state.exercises.find((item) => item.id === exerciseId) || (await db.get('exercises', exerciseId));
        state.activeExercise = exercise || null;
        renderExerciseDetail();
        if (container) {
            renderEmbeddedStatsContent(container, exerciseId, selectedDateKey);
        }
    };

    /* UTILS */
    function ensureRefs() {
        if (refsResolved) {
            return refs;
        }
        refs.screenSessions = document.getElementById('screenSessions');
        refs.screenExercises = document.getElementById('screenExercises');
        refs.screenExerciseEdit = document.getElementById('screenExerciseEdit');
        refs.screenExerciseRead = document.getElementById('screenExerciseRead');
        refs.screenExecEdit = document.getElementById('screenExecEdit');
        refs.screenRoutineList = document.getElementById('screenRoutineList');
        refs.screenRoutineEdit = document.getElementById('screenRoutineEdit');
        refs.screenRoutineMoveEdit = document.getElementById('screenRoutineMoveEdit');
        refs.screenSettings = document.getElementById('screenSettings');
        refs.screenStatMuscles = document.getElementById('screenStatMuscles');
        refs.screenStatMusclesDetail = document.getElementById('screenStatMusclesDetail');
        refs.screenPreferences = document.getElementById('screenPreferences');
        refs.screenData = document.getElementById('screenData');
        refs.screenMeso = document.getElementById('screenMeso');
        refs.statsExerciseTitle = document.getElementById('statsExerciseTitle');
        refs.statsExerciseSubtitle = document.getElementById('statsExerciseSubtitle');
        refs.statsChart = document.getElementById('statsChart');
        refs.statsChartEmpty = document.getElementById('statsChartEmpty');
        refs.statsMetricTags = document.getElementById('statsMetricTags');
        refs.statsRangeTags = document.getElementById('statsRangeTags');
        refs.statsBack = document.getElementById('statsBack');
        refs.statsGoal = document.getElementById('statsGoal');
        refs.tabStats = document.getElementById('tabStats');
        refs.tabSessions = document.getElementById('tabSessions');
        refs.dlgStatsGoal = document.getElementById('dlgStatsGoal');
        refs.statsGoalCancel = document.getElementById('statsGoalCancel');
        refs.statsGoalSave = document.getElementById('statsGoalSave');
        refs.statsGoalSetsMin = document.getElementById('statsGoalSetsMin');
        refs.statsGoalSetsMax = document.getElementById('statsGoalSetsMax');
        refs.statsGoalVolumeMin = document.getElementById('statsGoalVolumeMin');
        refs.statsGoalVolumeMax = document.getElementById('statsGoalVolumeMax');
        refs.statsGoalRepsMin = document.getElementById('statsGoalRepsMin');
        refs.statsGoalRepsMax = document.getElementById('statsGoalRepsMax');
        refs.statsGoalOrmStart = document.getElementById('statsGoalOrmStart');
        refs.statsGoalOrmStartPick = document.getElementById('statsGoalOrmStartPick');
        refs.statsGoalOrmStartValue = document.getElementById('statsGoalOrmStartValue');
        refs.statsGoalOrmTargetDate = document.getElementById('statsGoalOrmTargetDate');
        refs.statsGoalOrmTargetDatePick = document.getElementById('statsGoalOrmTargetDatePick');
        refs.statsGoalOrmTargetValue = document.getElementById('statsGoalOrmTargetValue');
        refsResolved = true;
        return refs;
    }

    function assertStatsRefs() {
        ensureRefs();
        const required = [
            'statsExerciseTitle',
            'statsExerciseSubtitle',
            'statsChart',
            'statsChartEmpty',
            'statsMetricTags',
            'statsRangeTags',
            'statsGoal'
        ];
        const missing = required.filter((key) => !refs[key]);
        if (missing.length) {
            throw new Error(`ui-stats.js: références manquantes (${missing.join(', ')})`);
        }
        return refs;
    }

    function wireEvents() {
        const { statsMetricTags, statsRangeTags, statsGoal } = assertStatsRefs();
        if (statsGoal) {
            statsGoal.addEventListener('click', () => {
                openGoalDialog();
            });
        }
        statsTagGroups = createStatsTagGroups(statsMetricTags, statsRangeTags, renderExerciseDetail);
        document.addEventListener('keydown', (event) => {
            const summary = event.target.closest?.('[data-stats-summary-link]');
            if (!summary || (event.key !== 'Enter' && event.key !== ' ')) {
                return;
            }
            event.preventDefault();
            void openHistoryForSummary(summary.dataset.selectedDateKey || null);
        });
        document.addEventListener('click', (event) => {
            const summary = event.target.closest('[data-stats-summary-link]');
            if (summary) {
                void openHistoryForSummary(summary.dataset.selectedDateKey || null);
                return;
            }
        });
        wireGoalDialogEvents();
    }

    async function loadData(force = false) {
        if (!force && state.exercises.length) {
            return;
        }
        const [exercisesRaw, sessionsRaw] = await Promise.all([db.getAll('exercises'), db.getAll('sessions')]);
        const exercises = Array.isArray(exercisesRaw) ? exercisesRaw : [];
        const sessions = Array.isArray(sessionsRaw) ? sessionsRaw : [];

        const usageMap = new Map();
        const tomorrow = A.addDays(A.today(), 1);
        sessions.forEach((session) => {
            const { exercises: executed } = session || {};
            const date = resolveSessionDate(session);
            if (!date || !Array.isArray(executed)) {
                return;
            }
            const dateObj = parseDate(date);
            if (!dateObj || dateObj >= tomorrow) return;
            const byExercise = new Map();
            for (const item of executed) {
                const key = item?.exercise_id;
                if (!key || !Array.isArray(item.sets)) continue;
                if (!byExercise.has(key)) byExercise.set(key, { sets: [], unit: item.weight_unit });
                byExercise.get(key).sets.push(...item.sets.filter(set => set?.done === true));
            }
            for (const [key, {sets, unit}] of byExercise) {
                if (!sets.length) continue;
                if (!usageMap.has(key)) usageMap.set(key, []);
                usageMap.get(key).push({
                    id: session.id, date, dateObj, sets, unit, metrics: computeMetrics(sets)
                });
            }
        });

        usageMap.forEach((list) => {
            list.sort((a, b) => a.dateObj - b.dateObj);
        });

        const enriched = exercises.map((exercise) => {
            const usage = usageMap.get(exercise.id) || [];
            const usageCount = usage.length;
            const latest = usageCount ? usage[usageCount - 1] : null;
            return {
                ...exercise,
                usageCount,
                latestDate: latest ? latest.dateObj : null,
                latestTimestamp: latest ? latest.dateObj.getTime() : 0
            };
        });

        enriched.sort((a, b) => {
            const aHas = a.usageCount > 0;
            const bHas = b.usageCount > 0;
            if (aHas !== bHas) {
                return aHas ? -1 : 1;
            }
            if (aHas && bHas && a.latestTimestamp !== b.latestTimestamp) {
                return b.latestTimestamp - a.latestTimestamp;
            }
            const nameA = (a?.name || '').toLocaleLowerCase('fr-FR');
            const nameB = (b?.name || '').toLocaleLowerCase('fr-FR');
            return nameA.localeCompare(nameB);
        });

        state.exercises = enriched;
        state.usageByExercise = usageMap;
    }

    function renderExerciseDetail() {
        const { statsExerciseTitle, statsExerciseSubtitle } = assertStatsRefs();
        const exercise = state.activeExercise;
        statsExerciseTitle.textContent = exercise?.name || 'Exercice';
        renderMetricTags();
        renderRangeTags();
        updateExerciseSummary(statsExerciseSubtitle);
        renderChart();
    }

    function renderEmbeddedStatsContent(container, exerciseId, selectedDateKey = null) {
        if (!container) {
            return;
        }
        if (exerciseId) {
            container.dataset.statsExerciseId = exerciseId;
        }
        if (selectedDateKey) {
            container.dataset.statsSelectedDateKey = selectedDateKey;
        } else {
            delete container.dataset.statsSelectedDateKey;
        }
        const { statsMetricTags, statsChart, statsChartEmpty, statsRangeTags, statsExerciseSubtitle } =
            assertStatsRefs();
        container.innerHTML = '';

        appendClonedParent(container, statsExerciseSubtitle.closest('.stats-header'));

        appendClonedParent(container, statsMetricTags.closest('.stats-tags-group'));
        appendClonedParent(container, statsChart.closest('.stats-chart-card'));
        createStatsTagGroups(
            container.querySelector('[aria-label="Choisir la statistique"]'),
            container.querySelector('[aria-label="Choisir la période"]'),
            () => {
                void A.renderExerciseStatsEmbedded(container.dataset.statsExerciseId || exerciseId, {
                    container,
                    selectedDateKey: container.dataset.statsSelectedDateKey || null
                });
            }
        );
        const goalButton = document.createElement('button');
        goalButton.type = 'button';
        goalButton.className = 'btn major full';
        goalButton.setAttribute('data-stats-goal', 'true');
        goalButton.title = 'Objectif';
        goalButton.textContent = 'Objectif';
        container.appendChild(goalButton);
        const embeddedChartEmpty = container.querySelector('.stats-chart-empty');
        if (embeddedChartEmpty) {
            embeddedChartEmpty.textContent = statsChartEmpty.textContent || 'Aucune donnée enregistrée.';
            embeddedChartEmpty.hidden = statsChartEmpty.hidden;
        }
        const embeddedChart = container.querySelector('.stats-chart');
        const embeddedSubtitle = container.querySelector('.stats-subtitle');
        if (embeddedSubtitle) {
            embeddedSubtitle.textContent = statsExerciseSubtitle.textContent || '';
            prepareSummaryLink(embeddedSubtitle, selectedDateKey);
        }
        renderChart({
            statsChart: embeddedChart || statsChart,
            statsChartEmpty: embeddedChartEmpty || statsChartEmpty,
            statsExerciseSubtitle: embeddedSubtitle || statsExerciseSubtitle,
            selectedDateKey
        });

        if (!container.dataset.statsEmbeddedWired) {
            container.addEventListener('click', (event) => {
                const summaryButton = event.target.closest('[data-stats-summary-link]');
                if (summaryButton) {
                    event.stopPropagation();
                    void openHistoryForSummary(summaryButton.dataset.selectedDateKey || container.dataset.statsSelectedDateKey || null);
                    return;
                }
                if (event.target.closest('[data-stats-goal]')) {
                    openGoalDialog();
                }
            });
            container.dataset.statsEmbeddedWired = 'true';
        }
    }


    function prepareSummaryLink(element, selectedDateKey) {
        if (!element) {
            return;
        }
        element.dataset.statsSummaryLink = 'true';
        if (selectedDateKey) {
            element.dataset.selectedDateKey = selectedDateKey;
        } else {
            delete element.dataset.selectedDateKey;
        }
        element.setAttribute('role', 'button');
        element.tabIndex = 0;
        element.title = 'Ouvrir l’historique à cette date';
    }

    async function openHistoryForSummary(selectedDateKey) {
        const exerciseId = state.activeExercise?.id;
        if (!exerciseId) {
            return;
        }
        if (typeof A.openExecHistoryForDate === 'function' && refs.screenExecEdit && !refs.screenExecEdit.hidden) {
            await A.openExecHistoryForDate(selectedDateKey);
            return;
        }
        if (typeof A.openExerciseRead === 'function') {
            await A.openExerciseRead({
                currentId: exerciseId,
                callerScreen: 'screenExecEdit',
                tab: 'history',
                selectedDateKey
            });
        }
    }

    function appendClonedParent(container, element) {
        if (!element) {
            return;
        }
        container.appendChild(element.cloneNode(true));
    }

    function wireGoalDialogEvents() {
        if (goalDialog.wired) {
            return;
        }
        const {
            dlgStatsGoal,
            statsGoalCancel,
            statsGoalSave,
            statsGoalOrmStartPick,
            statsGoalOrmTargetDatePick,
            statsGoalOrmStartValue
        } = ensureRefs();
        if (!dlgStatsGoal) {
            return;
        }
        goalDialog.wired = true;
        A.components.modalDialog.bind(dlgStatsGoal, {
            onConfirm: saveGoalDialog,
            onClose: () => {
                fillGoalDialog(state.activeExercise);
                renderExerciseDetail();
            }
        });
        if (statsGoalOrmStartPick) {
            statsGoalOrmStartPick.addEventListener('click', () => {
                openGoalDatePicker(refs.statsGoalOrmStart, A.today(), (date) => {
                    updateGoalStartValueFromDate(date);
                });
            });
        }
        if (statsGoalOrmTargetDatePick) {
            statsGoalOrmTargetDatePick.addEventListener('click', () => {
                const fallback = addMonths(A.today(), 3);
                openGoalDatePicker(refs.statsGoalOrmTargetDate, fallback);
            });
        }
        if (statsGoalOrmStartValue) {
            statsGoalOrmStartValue.addEventListener('input', () => {
                if (!statsGoalOrmStartValue.value) {
                    delete statsGoalOrmStartValue.dataset.userEdited;
                    return;
                }
                statsGoalOrmStartValue.dataset.userEdited = 'true';
            });
        }
    }

    function openGoalDialog() {
        const { dlgStatsGoal } = ensureRefs();
        const exercise = state.activeExercise;
        if (!dlgStatsGoal || !exercise) {
            return;
        }
        fillGoalDialog(exercise);
        A.components.modalDialog.open(dlgStatsGoal);
    }

    function fillGoalDialog(exercise) {
        const {
            statsGoalSetsMin,
            statsGoalSetsMax,
            statsGoalVolumeMin,
            statsGoalVolumeMax,
            statsGoalRepsMin,
            statsGoalRepsMax,
            statsGoalOrmStart,
            statsGoalOrmStartValue,
            statsGoalOrmTargetDate,
            statsGoalOrmTargetValue
        } = ensureRefs();
        const goals = normalizeGoalData(exercise);
        setGoalInputValue(statsGoalSetsMin, goals.setsWeek?.min);
        setGoalInputValue(statsGoalSetsMax, goals.setsWeek?.max);
        setGoalInputValue(statsGoalVolumeMin, goals.volume?.min);
        setGoalInputValue(statsGoalVolumeMax, goals.volume?.max);
        setGoalInputValue(statsGoalRepsMin, goals.reps?.min);
        setGoalInputValue(statsGoalRepsMax, goals.reps?.max);
        setGoalDateInput(statsGoalOrmStart, goals.orm?.startDate);
        setGoalInputValue(statsGoalOrmStartValue, goals.orm?.startValue);
        if (statsGoalOrmStartValue) {
            if (Number.isFinite(goals.orm?.startValue)) {
                statsGoalOrmStartValue.dataset.userEdited = 'true';
            } else {
                delete statsGoalOrmStartValue.dataset.userEdited;
                updateGoalStartValueFromDate(goals.orm?.startDate, { force: true });
            }
        }
        setGoalDateInput(statsGoalOrmTargetDate, goals.orm?.targetDate);
        setGoalInputValue(statsGoalOrmTargetValue, goals.orm?.targetValue);
    }

    async function saveGoalDialog() {
        const { dlgStatsGoal } = ensureRefs();
        const exercise = state.activeExercise;
        if (!dlgStatsGoal || !exercise) {
            return;
        }
        const goals = buildGoalDataFromInputs();
        const updated = {
            ...exercise,
            goals
        };
        await db.put('exercises', updated);
        state.activeExercise = updated;
        const index = state.exercises.findIndex((item) => item.id === updated.id);
        if (index >= 0) {
            state.exercises[index] = updated;
        }
    }

    function openGoalDatePicker(input, fallbackDate, onSelect) {
        if (!input) {
            return;
        }
        const selectedDate = getGoalDateInput(input) || fallbackDate || A.today();
        if (typeof A.openCalendarPicker === 'function') {
            void A.openCalendarPicker({
                selectedDate,
                resetMonth: true,
                onSelect: (date) => {
                    setGoalDateInput(input, date);
                    if (typeof onSelect === 'function') {
                        onSelect(date);
                    }
                }
            });
        }
    }

    function normalizeGoalData(exercise) {
        const goals = exercise?.goals || {};
        const today = A.today();
        const startDate = parseGoalDate(goals?.orm?.startDate) || today;
        const targetDate = parseGoalDate(goals?.orm?.targetDate) || addMonths(today, 3);
        return {
            setsWeek: normalizeGoalRange(goals.setsWeek),
            volume: normalizeGoalRange(goals.volume),
            reps: normalizeGoalRange(goals.reps),
            orm: {
                startDate,
                targetDate,
                startValue: normalizeGoalNumber(goals?.orm?.startValue),
                targetValue: normalizeGoalNumber(goals?.orm?.targetValue)
            }
        };
    }

    function normalizeGoalRange(range) {
        if (!range) {
            return { min: null, max: null };
        }
        return {
            min: normalizeGoalNumber(range.min),
            max: normalizeGoalNumber(range.max)
        };
    }

    function normalizeGoalNumber(value) {
        if (!Number.isFinite(value)) {
            return null;
        }
        return Math.round(value * 10) / 10;
    }

    function buildGoalDataFromInputs() {
        const {
            statsGoalSetsMin,
            statsGoalSetsMax,
            statsGoalVolumeMin,
            statsGoalVolumeMax,
            statsGoalRepsMin,
            statsGoalRepsMax,
            statsGoalOrmStart,
            statsGoalOrmStartValue,
            statsGoalOrmTargetDate,
            statsGoalOrmTargetValue
        } = ensureRefs();
        const ormStart = getGoalDateInput(statsGoalOrmStart);
        const ormTargetDate = getGoalDateInput(statsGoalOrmTargetDate);
        const ormStartValue = toGoalNumber(statsGoalOrmStartValue?.value);
        const ormTargetValue = toGoalNumber(statsGoalOrmTargetValue?.value);
        const hasCompleteOrmGoal =
            ormStart instanceof Date &&
            ormTargetDate instanceof Date &&
            Number.isFinite(ormStartValue) &&
            Number.isFinite(ormTargetValue);
        return {
            setsWeek: buildGoalRange(statsGoalSetsMin?.value, statsGoalSetsMax?.value),
            volume: buildGoalRange(statsGoalVolumeMin?.value, statsGoalVolumeMax?.value),
            reps: buildGoalRange(statsGoalRepsMin?.value, statsGoalRepsMax?.value),
            orm: hasCompleteOrmGoal
                ? {
                      startDate: typeof A.ymd === 'function' ? A.ymd(ormStart) : null,
                      targetDate: typeof A.ymd === 'function' ? A.ymd(ormTargetDate) : null,
                      startValue: ormStartValue,
                      targetValue: ormTargetValue
                  }
                : null
        };
    }

    function buildGoalRange(minValue, maxValue) {
        const min = toGoalNumber(minValue);
        const max = toGoalNumber(maxValue);
        if (!Number.isFinite(min) && !Number.isFinite(max)) {
            return null;
        }
        return {
            min: Number.isFinite(min) ? min : null,
            max: Number.isFinite(max) ? max : null
        };
    }

    function toGoalNumber(value) {
        const number = parseNumber(value);
        return Number.isFinite(number) ? number : NaN;
    }

    function setGoalInputValue(input, value) {
        if (!input) {
            return;
        }
        if (!Number.isFinite(value)) {
            input.value = '';
            return;
        }
        const rounded = Math.round(value * 10) / 10;
        input.value = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
    }

    function setGoalDateInput(input, dateObj) {
        if (!input) {
            return;
        }
        const fallbackLabel = input.dataset.placeholder || input.textContent || 'Date';
        input.dataset.placeholder = fallbackLabel;
        if (!(dateObj instanceof Date)) {
            input.textContent = fallbackLabel;
            delete input.dataset.date;
            return;
        }
        input.dataset.date = typeof A.ymd === 'function' ? A.ymd(dateObj) : '';
        input.textContent = typeof A.fmtUI === 'function' ? A.fmtUI(dateObj) : dateObj.toLocaleDateString('fr-FR');
    }

    function getGoalDateInput(input) {
        const key = input?.dataset?.date;
        if (!key) {
            return null;
        }
        return parseDate(key);
    }

    function updateGoalStartValueFromDate(startDate, options = {}) {
        const { statsGoalOrmStartValue } = ensureRefs();
        if (!statsGoalOrmStartValue) {
            return;
        }
        if (statsGoalOrmStartValue.dataset.userEdited === 'true' && !options.force) {
            return;
        }
        if (!(startDate instanceof Date)) {
            setGoalInputValue(statsGoalOrmStartValue, null);
            return;
        }
        const exercise = state.activeExercise;
        const usage = exercise ? state.usageByExercise.get(exercise.id) || [] : [];
        const entry = findGoalStartEntry(usage, startDate);
        const value = entry?.metrics?.orm;
        setGoalInputValue(statsGoalOrmStartValue, Number.isFinite(value) ? value : null);
    }

    function parseGoalDate(value) {
        if (!value || typeof value !== 'string') {
            return null;
        }
        const iso = value.includes('T') ? value : `${value}T00:00:00`;
        const parsed = new Date(iso);
        return Number.isNaN(parsed.getTime()) ? null : parsed;
    }

    function addMonths(date, delta) {
        const base = date instanceof Date ? new Date(date) : A.today();
        base.setMonth(base.getMonth() + delta);
        return base;
    }

    function metricTags(metricContainer, active, change) {
        const metricOrder = ['orm', 'tenrm', 'tenrmReal', 'weight', 'avgRpe', 'setsWeek', 'volume', 'reps'];
        const metric = new A.TagGroup(metricContainer, {
            mode: 'mono',
            columns: 4,
            items: metricOrder.map((key) => ({
                value: key,
                label: METRIC_MAP[key].tagLabel,
                ariaLabel: METRIC_MAP[key].label
            })),
            onChange: ([key]) => change(key)
        });
        metric.setSelection(active);
        return metric;
    }

    function createStatsTagGroups(metricContainer, rangeContainer, onChange) {
        const metric = metricTags(metricContainer, state.activeMetric, key => {
            state.activeMetric = key;
            onChange();
        });
        const range = A.components.periodTags(rangeContainer, RANGE_OPTIONS.map(({key,label,days}) => ({
            value:key, label, ariaLabel:'Afficher les ' + days + ' derniers jours'
        })), ([key], dates) => {
            state.activeRange = key;
            state.dates = dates;
            onChange();
        }, false, key => A.analysisWindow(RANGE_MAP[key]));
        range.setSelection(state.activeRange, state.dates);
        return { metric, range };
    }

    function renderMetricTags() {
        statsTagGroups?.metric.setSelection(state.activeMetric);
    }

    function renderRangeTags() {
        statsTagGroups?.range.setSelection(state.activeRange, state.dates);
    }

    function updateExerciseSummary(element) {
        const exercise = state.activeExercise;
        if (!exercise) {
            element.textContent = '';
            return;
        }
        const usage = inRange(state.usageByExercise.get(exercise.id) || []);
        if (!usage.length) {
            element.textContent = 'Aucune séance enregistrée pour cet exercice.';
            return;
        }
        const points = series(usage, state.activeMetric);
        const last = points.at(-1);
        if (!last) {
            element.textContent = 'Indicateur indisponible sur cette période.';
            return;
        }
        renderMetricSummary(element, METRIC_MAP[state.activeMetric], points, last.id, last.date, exerciseRange());
    }

    function updateExerciseHistoryTitle(element) {
        if (!element) {
            return;
        }
        const exercise = state.activeExercise;
        if (!exercise) {
            element.textContent = 'Historique';
            return;
        }
        const usage = state.usageByExercise.get(exercise.id) || [];
        const count = inRange(usage).length;
        const sessionLabel = count > 1 ? 'séances' : 'séance';
        element.textContent = `${count} ${sessionLabel}`;
    }

    function renderChart(context = {}) {
        const { statsChart, statsChartEmpty, statsExerciseSubtitle } = {
            ...assertStatsRefs(),
            ...context
        };
        statsChart.innerHTML = '';
        statsChart.removeAttribute('aria-label');
        const exercise = state.activeExercise;
        if (!exercise) {
            statsChartEmpty.hidden = false;
            statsChartEmpty.textContent = 'Aucune donnée enregistrée.';
            return;
        }
        const usage = state.usageByExercise.get(exercise.id) || [];
        if (!usage.length) {
            statsChartEmpty.hidden = false;
            statsChartEmpty.textContent = 'Aucune donnée enregistrée.';
            return;
        }
        const metricDefinition = METRIC_MAP[state.activeMetric] || METRIC_DEFINITIONS[0];
        const custom = state.activeRange === 'custom';
        const range = exerciseRange();
        const filtered = includeSelectedUsage(inRange(usage), usage, custom ? null : context.selectedDateKey);
        const data = series(filtered, state.activeMetric);
        if (!data.length) {
            statsChartEmpty.hidden = false;
            statsChartEmpty.textContent = 'Aucune donnée sur la période sélectionnée.';
            return;
        }
        statsChartEmpty.hidden = true;
        statsChartEmpty.textContent = 'Aucune donnée enregistrée.';
        plot({ ...context, statsChart, statsExerciseSubtitle, exercise, usage, data,
            metricDefinition, rangeDefinition:range.config, range });
    }

    function plot(context) {
        const { statsChart, statsExerciseSubtitle, exercise, usage, data, metricDefinition,
            rangeDefinition, onSelect, selectedId } = context;
        const key = metricDefinition.key;
        const goalMarkers = buildGoalMarkers(key, exercise, usage);
        const goalValues = collectGoalValues(goalMarkers);
        const maxValue = Math.max(...data.map((item) => item.value), ...goalValues, 0);
        const weekly = key === 'sets' || key === 'sessions';
        const bars = weekly || key === 'setsWeek';
        const yTicks = bars && maxValue <= 5
            ? Array.from({length:Math.ceil(maxValue)+1}, (_,i) => i)
            : computeYAxisTicks(maxValue);
        const chartMax = yTicks[yTicks.length - 1] || maxValue || 1;
        const width = Math.max(1, statsChart.clientWidth || statsChart.parentElement?.clientWidth || 320);
        const height = 240;
        // Réserver uniquement la largeur des graduations, y compris les grands volumes.
        const style = getComputedStyle(statsChart);
        const ruler = document.createElement('canvas').getContext('2d');
        ruler.font = style.fontWeight + ' ' + style.getPropertyValue('--fs-caption').trim() + ' ' + style.fontFamily;
        const labelWidth = Math.max(...yTicks.map(v => ruler.measureText(formatYAxisTick(v, key)).width));
        const padding = { top:16, right:bars ? 16 : 9, bottom:40,
            left:Math.ceil(labelWidth) + (bars && !weekly ? 21 : 12) };
        const innerWidth = Math.max(1, width - padding.left - padding.right);
        const innerHeight = Math.max(1, height - padding.top - padding.bottom);
        const {range} = context;
        const future = range && range.end > range.observedEnd;
        const firstDate = weekly ? range.start : data[0].date;
        const lastDate = weekly || future ? range.end : data[data.length - 1].date;
        const weekCount = weekly ? 1 + Math.round((A.startOfWeek(lastDate) - A.startOfWeek(firstDate)) / (7 * DAY_MS)) : 0;
        const duration = Math.max(1, lastDate.getTime() - firstDate.getTime());
        const points = data.map((item, index) => {
            const ratioX = weekly ? (index + 0.5) / weekCount
                : (item.date - firstDate) / duration;
            const x = padding.left + ratioX * innerWidth;
            const ratioY = chartMax > 0 ? item.value / chartMax : 0;
            const y = padding.top + (1 - ratioY) * innerHeight;
            return { ...item, x, y };
        });
        // Écarter seulement les séances du même jour, sans déformer les autres dates.
        for (let i = 0; i < points.length;) {
            let end = i + 1;
            while (end < points.length && A.ymd(points[end].date) === A.ymd(points[i].date)) end++;
            if (end > i + 1) {
                const left = i ? (points[i-1].x + points[i].x) / 2 : padding.left;
                const right = end < points.length ? (points[end-1].x + points[end].x) / 2 : padding.left + innerWidth;
                const center = points[i].x;
                const gap = Math.min(44, (right - left) / (end - i - 1));
                const span = (end - i - 1) * gap;
                const start = Math.max(left, Math.min(center - span / 2, right - span));
                for (let j = i; j < end; j++) points[j].x = start + (j-i) * gap;
            }
            i = end;
        }
        const pathData = bars ? null : points
            .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
            .join(' ');

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        svg.setAttribute('role', 'presentation');
        svg.classList.add('stats-chart-svg');

        const gridGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        const yAxisLabelsGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        const yAxisPosition = height - padding.bottom;

        yTicks.forEach((tickValue) => {
            const ratio = chartMax > 0 ? tickValue / chartMax : 0;
            const y = padding.top + (1 - ratio) * innerHeight;
            if (tickValue > 0) {
                const gridLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                gridLine.setAttribute('x1', String(padding.left));
                gridLine.setAttribute('x2', String(width - padding.right));
                gridLine.setAttribute('y1', y.toFixed(2));
                gridLine.setAttribute('y2', y.toFixed(2));
                gridLine.setAttribute('class', 'stats-grid-line');
                gridGroup.appendChild(gridLine);
            }

            const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            label.textContent = formatYAxisTick(tickValue, key);
            label.setAttribute('x', String(padding.left - 8));
            label.setAttribute('y', y.toFixed(2));
            label.setAttribute('text-anchor', 'end');
            label.setAttribute('dominant-baseline', 'middle');
            label.setAttribute('class', 'stats-axis-tick stats-axis-tick-y');
            yAxisLabelsGroup.appendChild(label);
        });

        svg.appendChild(gridGroup);
        appendGoalLines(svg, goalMarkers, {
            chartMax,
            chartMin: 0,
            padding,
            width,
            height,
            innerWidth,
            innerHeight,
            firstDate,
            lastDate,
            duration
        });

        const axisX = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        axisX.setAttribute('x1', String(padding.left));
        axisX.setAttribute('y1', String(yAxisPosition));
        axisX.setAttribute('x2', String(width - padding.right));
        axisX.setAttribute('y2', String(yAxisPosition));
        axisX.setAttribute('class', 'stats-axis-line');
        svg.appendChild(axisX);

        svg.appendChild(yAxisLabelsGroup);

        const xTicks = computeXAxisTicks(firstDate, lastDate, padding, innerWidth);
        if (xTicks.length === 1 && weekly) xTicks[0].x = padding.left + innerWidth / 2;
        const xAxisLabelsGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');

        xTicks.forEach((tick) => {
            const tickLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            tickLine.setAttribute('x1', tick.x.toFixed(2));
            tickLine.setAttribute('x2', tick.x.toFixed(2));
            tickLine.setAttribute('y1', yAxisPosition);
            tickLine.setAttribute('y2', (yAxisPosition + 6).toFixed(2));
            tickLine.setAttribute('class', 'stats-axis-tick-line');
            svg.appendChild(tickLine);

            const tickLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            tickLabel.textContent = formatXAxisTick(tick.date, rangeDefinition);
            tickLabel.setAttribute('x', tick.x.toFixed(2));
            tickLabel.setAttribute('y', (yAxisPosition + 20).toFixed(2));
            tickLabel.setAttribute('text-anchor', tick.x < 40 ? 'start' : tick.x > width - 40 ? 'end' : 'middle');
            tickLabel.setAttribute('class', 'stats-axis-tick stats-axis-tick-x');
            xAxisLabelsGroup.appendChild(tickLabel);
        });

        svg.appendChild(xAxisLabelsGroup);

        if (!bars) {
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', pathData);
            path.setAttribute('fill', 'none');
            path.setAttribute('class', 'stats-chart-line');
            svg.appendChild(path);
        }

        const focusGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        focusGroup.setAttribute('class', 'stats-chart-focus');

        const focusLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        focusLine.setAttribute('class', 'stats-chart-focus-line');
        focusGroup.appendChild(focusLine);

        focusGroup.setAttribute('data-visible', 'false');
        svg.appendChild(focusGroup);

        const updateSubtitleForPoint = (point) => {
            if (!statsExerciseSubtitle) {
                return;
            }
            const goalValue = getGoalValueAtDate(key, point.date, exercise, usage);
            renderMetricSummary(statsExerciseSubtitle, metricDefinition, data, point.id, point.date, range, goalValue);
            prepareSummaryLink(statsExerciseSubtitle, A.ymd?.(point.date) || null);
        };

        const updateFocusAtPoint = (point) => {
            if (!point) {
                return;
            }
            focusGroup.setAttribute('data-visible', 'true');
            focusLine.setAttribute('x1', point.x.toFixed(2));
            focusLine.setAttribute('x2', point.x.toFixed(2));
            focusLine.setAttribute('y1', padding.top.toFixed(2));
            focusLine.setAttribute('y2', yAxisPosition.toFixed(2));
            if (point.element) {
                points.forEach((item) => item.element?.classList.remove('is-active'));
                point.element.classList.add('is-active');
            }
            updateSubtitleForPoint(point);
        };

        const findClosestPoint = (clientX) => {
            if (!points.length) {
                return null;
            }
            const rect = svg.getBoundingClientRect();
            if (!rect.width) {
                return null;
            }
            const chartX = ((clientX - rect.left) / rect.width) * width;
            if (weekly && points.length < weekCount && chartX >= padding.left + innerWidth * points.length / weekCount) return null;
            if (!weekly && future && chartX > points.at(-1).x + 12) return null;
            let closest = points[0];
            let minDistance = Math.abs(points[0].x - chartX);
            for (let i = 1; i < points.length; i += 1) {
                const candidate = points[i];
                const distance = Math.abs(candidate.x - chartX);
                if (distance < minDistance) {
                    minDistance = distance;
                    closest = candidate;
                }
            }
            return closest;
        };

        let isSelectionLocked = false;

        const handlePointerDown = (event) => {
            if (!points.length) {
                return;
            }
            event.preventDefault();
            const closest = findClosestPoint(event.clientX);
            if (!closest) {
                return;
            }
            isSelectionLocked = true;
            updateFocusAtPoint(closest);
        };

        const handlePointerMove = (event) => {
            if (isSelectionLocked) {
                return;
            }
            const closest = findClosestPoint(event.clientX);
            if (!closest) {
                return;
            }
            updateFocusAtPoint(closest);
        };

        const clearFocus = () => {
            if (isSelectionLocked) {
                return;
            }
            focusGroup.setAttribute('data-visible', 'false');
            points.forEach((item) => item.element?.classList.remove('is-active'));
            updateExerciseSummary(statsExerciseSubtitle);
            prepareSummaryLink(statsExerciseSubtitle, null);
        };

        if (onSelect) {
            svg.addEventListener('click', event => {
                const point = findClosestPoint(event.clientX);
                if (point) onSelect(point.id);
            });
        } else {
            svg.addEventListener('pointerdown', handlePointerDown);
            svg.addEventListener('pointermove', handlePointerMove);
            svg.addEventListener('pointerleave', clearFocus);
        }

        points.forEach((point, index) => {
            const mark = document.createElementNS('http://www.w3.org/2000/svg', bars ? 'rect' : 'circle');
            mark.setAttribute('class', 'stats-chart-point');
            if (bars) {
                const spacing = weekly ? innerWidth / weekCount : Math.min(
                    point.x - (points[index-1]?.x ?? -Infinity),
                    (points[index+1]?.x ?? Infinity) - point.x);
                const barWidth = Math.min(32, spacing * 0.68);
                const barHeight = Math.max(2, yAxisPosition - point.y);
                mark.classList.add('stats-chart-bar');
                mark.setAttribute('x', point.x - barWidth / 2);
                mark.setAttribute('width', barWidth);
                mark.setAttribute('y', yAxisPosition - barHeight);
                mark.setAttribute('height', barHeight);
                mark.setAttribute('rx', Math.min(3, barWidth / 4));
            } else {
                mark.setAttribute('cx', point.x.toFixed(2));
                mark.setAttribute('cy', point.y.toFixed(2));
                mark.setAttribute('r', '5');
            }
            if (point.partial) mark.classList.add('is-partial');
            point.element = mark;
            svg.appendChild(mark);
        });

        const selectedPoint = onSelect ? points.find(p => p.id === selectedId) : findSelectedChartPoint(points, context.selectedDateKey);
        if (selectedPoint) {
            isSelectionLocked = true;
        }
        updateFocusAtPoint(selectedPoint || (!onSelect && points[points.length - 1]));

        statsChart.setAttribute(
            'aria-label',
            `Évolution — ${metricDefinition.label} du ${A.fmtUI(firstDate)} au ${A.fmtUI(lastDate)} (${data.length} point${
                data.length > 1 ? 's' : ''
            })`
        );
        statsChart.appendChild(svg);
    }

    function includeSelectedUsage(filtered, usage, selectedDateKey) {
        const selectedDate = parseDate(selectedDateKey);
        if (!selectedDate) {
            return filtered;
        }
        const targetKey = A.ymd(selectedDate);
        const selectedEntries = usage.filter((entry) => {
            const entryKey = A.ymd(entry.dateObj);
            return entryKey === targetKey;
        });
        return Array.from(new Set([...filtered, ...selectedEntries])).sort((a,b) => a.dateObj - b.dateObj);
    }

    function findSelectedChartPoint(points, selectedDateKey) {
        const selectedDate = parseDate(selectedDateKey);
        if (!selectedDate || !Array.isArray(points)) {
            return null;
        }
        const targetKey = A.ymd(selectedDate);
        return points.find((point) => {
            const pointKey = A.ymd(point.date);
            return pointKey === targetKey;
        }) || null;
    }

    function buildGoalMarkers(metricKey, exercise, usage) {
        const markers = {
            horizontal: [],
            vertical: [],
            trends: []
        };
        const goals = exercise?.goals || {};
        if (metricKey === 'setsWeek') {
            const range = normalizeGoalRange(goals.setsWeek);
            if (Number.isFinite(range.min)) {
                markers.horizontal.push({ value: range.min, variant: 'min' });
            }
            if (Number.isFinite(range.max)) {
                markers.horizontal.push({ value: range.max, variant: 'max' });
            }
            return markers;
        }
        if (metricKey === 'volume' || metricKey === 'reps') {
            const range = normalizeGoalRange(goals[metricKey]);
            if (Number.isFinite(range.min)) {
                markers.horizontal.push({ value: range.min, variant: 'min' });
            }
            if (Number.isFinite(range.max)) {
                markers.horizontal.push({ value: range.max, variant: 'max' });
            }
            return markers;
        }
        if (metricKey === 'orm') {
            const trendLines = buildOrmGoalTrends(usage, goals.orm);
            markers.trends = trendLines;
        }
        return markers;
    }

    function buildOrmGoalTrends(usage, ormGoal) {
        const trend = resolveOrmGoalTrend(usage, ormGoal);
        if (!trend) {
            return [];
        }
        const delta = trend.endValue - trend.startValue;
        const lowerTarget = trend.startValue + delta * 0.98;
        const upperTarget = trend.startValue + delta * 1.02;
        return [
            {
                startDate: trend.startDate,
                startValue: trend.startValue,
                endDate: trend.endDate,
                endValue: lowerTarget,
                variant: 'min'
            },
            {
                startDate: trend.startDate,
                startValue: trend.startValue,
                endDate: trend.endDate,
                endValue: upperTarget,
                variant: 'max'
            }
        ];
    }

    function resolveOrmGoalTrend(usage, ormGoal) {
        if (!ormGoal) {
            return null;
        }
        const startDate = parseGoalDate(ormGoal.startDate);
        const targetDate = parseGoalDate(ormGoal.targetDate);
        const targetValue = normalizeGoalNumber(ormGoal.targetValue);
        const manualStartValue = normalizeGoalNumber(ormGoal.startValue);
        if (!(startDate instanceof Date) || !(targetDate instanceof Date) || !Number.isFinite(targetValue)) {
            return null;
        }
        const startPointDate = startDate;
        if (
            !Number.isFinite(manualStartValue) ||
            manualStartValue <= 0 ||
            targetDate.getTime() <= startPointDate.getTime()
        ) {
            return null;
        }
        return {
            startDate: startPointDate,
            startValue: manualStartValue,
            endDate: targetDate,
            endValue: targetValue
        };
    }

    function getGoalValueAtDate(metricKey, dateObj, exercise, usage) {
        if (metricKey !== 'orm' || !(dateObj instanceof Date)) {
            return null;
        }
        const trend = resolveOrmGoalTrend(usage, exercise?.goals?.orm);
        if (!trend) {
            return null;
        }
        const startTime = trend.startDate.getTime();
        const endTime = trend.endDate.getTime();
        const currentTime = dateObj.getTime();
        if (currentTime < startTime || currentTime > endTime) {
            return null;
        }
        const ratio = (currentTime - startTime) / (endTime - startTime);
        return trend.startValue + (trend.endValue - trend.startValue) * ratio;
    }

    function findGoalStartEntry(usage, startDate) {
        if (!Array.isArray(usage) || !usage.length) {
            return null;
        }
        const startTime = startDate.getTime();
        return usage.find((entry) => entry?.dateObj && entry.dateObj.getTime() >= startTime) || null;
    }

    function collectGoalValues(markers) {
        const values = [];
        markers.horizontal.forEach((line) => values.push(line.value));
        markers.vertical.forEach((line) => values.push(line.value));
        markers.trends.forEach((line) => {
            values.push(line.startValue, line.endValue);
        });
        return values.filter((value) => Number.isFinite(value));
    }

    function appendGoalLines(svg, markers, chart) {
        const { chartMax, padding, width, height, innerWidth, innerHeight, firstDate, lastDate, duration } = chart;
        if (!svg || !markers) {
            return;
        }
        const yAxisPosition = height - padding.bottom;
        const getYForValue = (value) => {
            const ratio = chartMax > 0 ? value / chartMax : 0;
            return padding.top + (1 - ratio) * innerHeight;
        };
        const clampY = (value) => Math.min(yAxisPosition, Math.max(padding.top, value));
        const getXForDate = (date) => {
            if (!(date instanceof Date)) {
                return padding.left;
            }
            const ratioX =
                duration === 0 ? 0.5 : (date.getTime() - firstDate.getTime()) / duration;
            return padding.left + ratioX * innerWidth;
        };

        const goalGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        goalGroup.setAttribute('class', 'stats-goal-lines');

        markers.horizontal.forEach((line) => {
            if (!Number.isFinite(line.value)) {
                return;
            }
            const y = clampY(getYForValue(line.value));
            if (line.variant === 'min') {
                const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
                rect.setAttribute('x', String(padding.left));
                rect.setAttribute('y', y.toFixed(2));
                rect.setAttribute('width', String(innerWidth));
                rect.setAttribute('height', Math.max(0, yAxisPosition - y).toFixed(2));
                rect.setAttribute('class', 'stats-goal-zone stats-goal-zone-min');
                goalGroup.appendChild(rect);
            }
            if (line.variant === 'max') {
                const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
                rect.setAttribute('x', String(padding.left));
                rect.setAttribute('y', String(padding.top));
                rect.setAttribute('width', String(innerWidth));
                rect.setAttribute('height', Math.max(0, y - padding.top).toFixed(2));
                rect.setAttribute('class', 'stats-goal-zone stats-goal-zone-max');
                goalGroup.appendChild(rect);
            }
            const goalLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            goalLine.setAttribute('x1', String(padding.left));
            goalLine.setAttribute('x2', String(width - padding.right));
            goalLine.setAttribute('y1', y.toFixed(2));
            goalLine.setAttribute('y2', y.toFixed(2));
            goalLine.setAttribute('class', `stats-goal-line stats-goal-line-${line.variant}`);
            goalGroup.appendChild(goalLine);
        });

        markers.vertical.forEach((line) => {
            if (!Number.isFinite(line.value)) {
                return;
            }
            const ratio = chartMax > 0 ? line.value / chartMax : 0;
            const x = padding.left + ratio * innerWidth;
            const goalLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            goalLine.setAttribute('x1', x.toFixed(2));
            goalLine.setAttribute('x2', x.toFixed(2));
            goalLine.setAttribute('y1', padding.top.toFixed(2));
            goalLine.setAttribute('y2', yAxisPosition.toFixed(2));
            goalLine.setAttribute('class', `stats-goal-line stats-goal-line-${line.variant}`);
            goalGroup.appendChild(goalLine);
        });

        markers.trends.forEach((trend) => {
            const segment = computeTrendSegment(trend, firstDate, lastDate);
            if (!segment) {
                return;
            }
            const x1 = getXForDate(segment.startDate);
            const x2 = getXForDate(segment.endDate);
            const y1 = getYForValue(segment.startValue);
            const y2 = getYForValue(segment.endValue);
            const trendLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            trendLine.setAttribute('x1', x1.toFixed(2));
            trendLine.setAttribute('x2', x2.toFixed(2));
            trendLine.setAttribute('y1', y1.toFixed(2));
            trendLine.setAttribute('y2', y2.toFixed(2));
            trendLine.setAttribute('class', `stats-goal-trend stats-goal-trend-${trend.variant}`);
            goalGroup.appendChild(trendLine);
        });

        if (goalGroup.childNodes.length) {
            svg.appendChild(goalGroup);
        }
    }

    function computeTrendSegment(trend, rangeStart, rangeEnd) {
        if (!trend?.startDate || !trend?.endDate) {
            return null;
        }
        const startTime = trend.startDate.getTime();
        const endTime = trend.endDate.getTime();
        if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || endTime <= startTime) {
            return null;
        }
        const rangeStartTime = rangeStart.getTime();
        const rangeEndTime = rangeEnd.getTime();
        if (rangeEndTime < startTime || rangeStartTime > endTime) {
            return null;
        }
        const visibleStartTime = Math.max(startTime, rangeStartTime);
        const visibleEndTime = Math.min(endTime, rangeEndTime);
        const slope = (trend.endValue - trend.startValue) / (endTime - startTime);
        const startValue = trend.startValue + slope * (visibleStartTime - startTime);
        const endValue = trend.startValue + slope * (visibleEndTime - startTime);
        return {
            startDate: new Date(visibleStartTime),
            endDate: new Date(visibleEndTime),
            startValue,
            endValue
        };
    }

    function computeYAxisTicks(maxValue) {
        if (!Number.isFinite(maxValue) || maxValue <= 0) {
            return [0];
        }
        const tickCount = 5;
        const niceRange = niceNumber(maxValue, false);
        const step = niceNumber(niceRange / (tickCount - 1), true);
        const maxTick = Math.ceil(maxValue / step) * step;
        const ticks = [];
        for (let value = 0; value <= maxTick + step / 2; value += step) {
            const normalized = Math.round(value * 1000) / 1000;
            ticks.push(normalized);
        }
        if (!ticks.includes(maxTick)) {
            ticks.push(Math.round(maxTick * 1000) / 1000);
        }
        if (!ticks.includes(0)) {
            ticks.push(0);
        }
        return Array.from(new Set(ticks)).sort((a, b) => a - b);
    }

    function niceNumber(value, round) {
        if (!Number.isFinite(value) || value <= 0) {
            return 0;
        }
        const exponent = Math.floor(Math.log10(value));
        const fraction = value / 10 ** exponent;
        let niceFraction;
        if (round) {
            if (fraction < 1.5) {
                niceFraction = 1;
            } else if (fraction < 3) {
                niceFraction = 2;
            } else if (fraction < 7) {
                niceFraction = 5;
            } else {
                niceFraction = 10;
            }
        } else if (fraction <= 1) {
            niceFraction = 1;
        } else if (fraction <= 2) {
            niceFraction = 2;
        } else if (fraction <= 5) {
            niceFraction = 5;
        } else {
            niceFraction = 10;
        }
        return niceFraction * 10 ** exponent;
    }

    function formatYAxisTick(value, metric) {
        const normalized = Number.isFinite(value) ? value : 0;
        if (metric === 'volume') {
            return formatNumberWithSpaces(Math.round(normalized));
        }
        if (metric === 'reps') {
            return String(Math.round(normalized));
        }
        if (Math.abs(normalized) >= 100) {
            return String(Math.round(normalized));
        }
        const rounded = Math.round(normalized * 10) / 10;
        return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
    }

    function computeXAxisTicks(firstDate, lastDate, padding, innerWidth) {
        if (!(firstDate instanceof Date) || !(lastDate instanceof Date)) {
            return [];
        }
        if (A.ymd(firstDate) === A.ymd(lastDate)) return [{date:firstDate, x:padding.left}];
        const tickCount = Math.min(innerWidth < 310 ? 3 : 4, 1 + Math.ceil((lastDate - firstDate) / DAY_MS));
        const firstTime = firstDate.getTime();
        const lastTime = Math.max(firstTime, lastDate.getTime());
        const duration = Math.max(0, lastTime - firstTime);
        const ticks = [];
        for (let index = 0; index < tickCount; index += 1) {
            const ratio = tickCount === 1 ? 0 : index / (tickCount - 1);
            const time = duration === 0 ? firstTime : firstTime + ratio * duration;
            const date = new Date(time);
            const x = padding.left + ratio * innerWidth;
            ticks.push({ x, date });
        }
        return ticks;
    }

    function formatXAxisTick(date, rangeDefinition) {
        if (!(date instanceof Date)) {
            return '';
        }
        const options = { day: 'numeric', month: 'short' };
        if (rangeDefinition?.days && rangeDefinition.days > 200) {
            options.year = '2-digit';
        }
        return date
            .toLocaleDateString('fr-FR', options)
            .replace(/\./g, '')
            .replace(/\u00a0/g, ' ');
    }

    function renderTimeline() {
        const { statsTimeline } = assertStatsRefs();
        statsTimeline.innerHTML = '';
        const exercise = state.activeExercise;
        if (!exercise) {
            statsTimeline.appendChild(buildTimelineEmpty());
            return;
        }
        const usage = state.usageByExercise.get(exercise.id) || [];
        if (!usage.length) {
            statsTimeline.appendChild(buildTimelineEmpty());
            return;
        }
        const filtered = inRange(usage);
        if (!filtered.length) {
            const message = usage.length ? 'Aucune séance sur la période sélectionnée.' : 'Aucune séance enregistrée.';
            statsTimeline.appendChild(buildTimelineEmpty(message));
            return;
        }
        const ordered = filtered.sort((a, b) => b.date.localeCompare(a.date));
        const weeklySets = state.activeMetric === 'setsWeek' ? computeWeeklySetCounts(filtered) : null;
        ordered.forEach((entry) => {
            statsTimeline.appendChild(renderTimelineItem(entry, weeklySets));
        });
    }

    function buildTimelineEmpty(message = 'Aucune séance enregistrée.') {
        const empty = document.createElement('li');
        empty.className = 'stats-timeline-empty';
        empty.textContent = message;
        return empty;
    }

    function renderTimelineItem(entry, weeklySets) {
        const item = document.createElement('li');
        item.className = 'stats-timeline-item';

        const date = document.createElement('span');
        date.className = 'stats-timeline-date';
        date.textContent = entry?.dateObj ? A.fmtUI(entry.dateObj) : '—';

        const middle = document.createElement('span');
        middle.className = 'stats-timeline-middle';
        const middleMetric = state.activeMetric === 'setsWeek' ? 'volume' : 'setCount';
        const middleValue =
            middleMetric === 'volume' ? entry?.metrics?.volume || 0 : entry?.metrics?.setCount || 0;
        middle.textContent =
            middleMetric === 'volume' ? formatVolume(middleValue) : formatSeries(middleValue);

        const value = document.createElement('span');
        value.className = 'stats-timeline-value';
        const metricValue = getMetricValue(entry, state.activeMetric, weeklySets);
        value.textContent = formatMetricValue(metricValue, state.activeMetric);

        const goToSession = () => {
            void openSessionFromEntry(entry);
        };

        item.setAttribute('role', 'button');
        item.tabIndex = 0;
        item.addEventListener('click', goToSession);
        item.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                goToSession();
            }
        });

        item.append(date, middle, value);
        return item;
    }

    function series(entries, key) {
        const weekly = key === 'setsWeek' ? computeWeeklySetCounts(entries) : null;
        return entries.map(entry => ({
            id: entry.id, date: entry.dateObj, value: getMetricValue(entry, key, weekly)
        })).filter(point => Number.isFinite(point.value));
    }

    function computeWeeklySetCounts(list) {
        const grouped = new Map();
        list.forEach((entry) => {
            const key = getWeekKey(entry?.dateObj);
            if (!key) {
                return;
            }
            const current = grouped.get(key) || 0;
            grouped.set(key, current + (entry?.metrics?.setCount || 0));
        });
        return grouped;
    }

    function getMetricValue(entry, metricKey, weeklySets) {
        if (!entry) {
            return 0;
        }
        if (metricKey === 'setsWeek') {
            const key = getWeekKey(entry.dateObj);
            return weeklySets?.get(key) || 0;
        }
        if (metricKey === 'tenrmReal') {
            const tenrmReal = entry?.metrics?.tenrmReal;
            return Number.isFinite(tenrmReal) ? tenrmReal : null;
        }
        const metrics = entry?.metrics || {};
        return metrics[metricKey] ?? null;
    }

    async function openSessionFromEntry(entry) {
        const date = entry?.dateObj || (entry?.date ? parseDate(entry.date) : null);
        if (!(date instanceof Date)) {
            return;
        }
        A.activeDate = date;
        if (typeof A.startOfWeek === 'function') {
            A.currentAnchor = A.startOfWeek(date);
        }
        if (typeof A.populateRoutineSelect === 'function') {
            await A.populateRoutineSelect();
        }
        if (typeof A.renderWeek === 'function') {
            await A.renderWeek();
        }
        if (typeof A.renderSession === 'function') {
            await A.renderSession();
        }
        document.querySelectorAll('.tabbar .tab').forEach((button) => button.classList.remove('active'));
        if (refs.tabSessions) {
            refs.tabSessions.classList.add('active');
        }
        switchScreen('screenSessions');
    }

    function exerciseRange() {
        return state.activeRange === 'custom' ? A.periodWindow(state.dates) : A.analysisWindow(RANGE_MAP[state.activeRange]);
    }

    function inRange(usage) {
        const {start, until} = exerciseRange();
        return usage.filter(entry => entry.dateObj >= start && entry.dateObj < until);
    }

    function estimate(set, adjusted = false) {
        const stored = adjusted ? set.ormRpe : set.orm;
        if (adjusted && !Number.isFinite(parseNumber(set.rpe))) return null;
        if (Number.isFinite(stored) && stored > 0) return stored;
        if (!(set.weight > 0 && set.reps > 0)) return null;
        if (!adjusted) return A.calculateOrm(set.weight, set.reps);
        return A.calculateOrmWithRpe(set.weight, set.reps, set.rpe);
    }

    // A missing effort rating counts as work, never as a numeric RPE.
    function isEffectiveSet(set, threshold = A.getMinTrackedRpe()) {
        if (set?.done !== true) return false;
        const value = set.rpe;
        return value == null || (typeof value === 'string' && !value.trim()) || parseNumber(value) >= threshold;
    }

    function effectiveSetLabel() {
        return 'Séries efficaces · Sans RPE ou RPE ≥ ' + A.getMinTrackedRpe().toLocaleString('fr-FR');
    }

    // Une lecture de l'historique pour tous les exercices de la séance.
    function sessionReport(session, history, dateKey) {
        const threshold = A.getMinTrackedRpe();
        const unit = ex => ex.weight_unit === 'imperial' ? 'lb' : 'kg';
        const identity = ex => JSON.stringify([ex.exercise_id || ex.exercise_name, unit(ex), ex.category || 'weight_reps']);
        const variant = ex => JSON.stringify([identity(ex), ex.is_asymmetric ?? null]);
        function groups(s, filter) {
            const map = new Map();
            for (const ex of s.exercises || []) {
                if (filter && !filter.has(identity(ex))) continue;
                const base = variant(ex);
                const type = A.effectiveTrainingType(s,ex);
                const key = JSON.stringify([base,type]);
                if (!Array.isArray(ex.sets)) continue;
                const group = map.get(key) || {ex,base,type,sets:[]};
                // Le rang utile est propre au bilan, y compris pour les passages répétés.
                const effective = ex.sets.filter(set => isEffectiveSet(set, threshold));
                effective.sort((a,b) => (a.pos ?? 0) - (b.pos ?? 0));
                for (const set of effective) {
                    const rank = group.sets.length + 1;
                    group.sets.push({...set, rank, pos:rank, orm:estimate(set)});
                }
                if (group.sets.length) map.set(key,group);
            }
            return map;
        }
        const current = groups(session);
        const past = new Map(), references = new Map();
        const needed = new Set([...current.values()].map(item => identity(item.ex)));
        for (const {date,session:s} of history.filter(row => row.date < dateKey)
            .sort((a,b) => b.date.localeCompare(a.date))) {
            const candidates = groups(s,needed);
            for (const {ex,sets} of candidates.values()) {
                const id = identity(ex);
                if (!past.has(id)) past.set(id,[]);
                past.get(id).push(...sets);
            }
            // Newest compatible day wins. Prefer the exact type within that day.
            for (const [key,{base,type}] of current) {
                if (references.has(key)) continue;
                const match = candidates.get(key) || [...candidates.values()].find(other =>
                    other.base === base && (!type || !other.type));
                if (match) references.set(key,{
                    date:typeof s.date === 'string' && s.date.includes('T') && Number.isFinite(Date.parse(s.date))
                        ? new Date(s.date) : new Date(date+'T12:00:00'), sets:match.sets
                });
            }
        }
        const items = [];
        for (const [key,{ex,sets}] of current) {
            const previous = past.get(identity(ex)) || [];
            const ref = references.get(key);
            const {records} = A.evaluateMedals(sets,previous,true);
            const rows = sets.map(set => {
                const prior = ref?.sets[set.rank - 1];
                let change = null;
                const weighted = row => row.weight != null && row.weight !== '';
                if (prior && set.reps > 0 && prior.reps > 0 && weighted(set) === weighted(prior)) {
                    const load = Number(set.weight || 0) - Number(prior.weight || 0);
                    const reps = set.reps - prior.reps;
                    if (Number.isFinite(load) && (load === 0 || reps === 0 || Math.sign(load) === Math.sign(reps))) {
                        change = Math.sign(load || reps);
                    }
                }
                return {set,prior,change};
            });
            const up = rows.filter(r => r.change === 1).length;
            const down = rows.filter(r => r.change === -1).length;
            const count = rows.filter(r => r.change !== null).length;
            const status = !previous.length ? 'Première séance' : !ref ? 'Sans séance comparable'
                : !count ? 'Sans série comparable' : up && down ? 'Résultats mixtes'
                : up ? 'En progression' : down ? 'En recul' : 'Stable';
            items.push({name:ex.exercise_name || ex.exercise_id, unit:unit(ex), rows, records,
                metrics:computeMetrics(sets), before:ref && computeMetrics(ref.sets), date:ref?.date,
                status, up, down, count});
        }
        const metrics = computeMetrics([...current.values()].flatMap(item => item.sets));
        const comparable = items.filter(item => item.count);
        const progressing = comparable.filter(item => item.up && !item.down);
        const records = items.reduce((n,item) => n + item.records.length,0);
        const best = progressing.slice().sort((a,b) => b.records.length-a.records.length || b.up-a.up)[0];
        let conclusion = comparable.length
            ? 'Progression sur ' + progressing.length + ' des ' + comparable.length + ' exercices comparables.'
            : 'Aucune comparaison possible avec les séances précédentes.';
        if (best) {
            const name = best.name;
            const focus = name + ' progresse sur ' + best.up + ' série' + (best.up>1?'s':'') + ' sur ' + best.count + '.';
            conclusion = comparable.length === 1 ? focus : conclusion + ' ' + focus;
        } else if (comparable.length) {
            const declines = comparable.filter(item => item.down && !item.up);
            if (declines.length) conclusion = 'En recul · ' + declines.map(item => item.name).join(', ') + '.';
            else conclusion = comparable.some(item => item.down) ? 'Les résultats varient selon les séries.' : 'Performances stables.';
        }
        const first = items.filter(item => item.status === 'Première séance').length;
        if (first) conclusion += first === 1 ? ' Un nouvel exercice.' : ' ' + first + ' nouveaux exercices.';
        const paired = comparable.filter(item => item.metrics.avgRpe != null && item.before.avgRpe != null);
        if (paired.length) {
            const delta = paired.reduce((n,item) => n+item.metrics.avgRpe-item.before.avgRpe,0)/paired.length;
            conclusion += ' Effort moyen ' + (Math.abs(delta)<0.05 ? 'stable' : delta>0 ? 'en hausse' : 'en baisse') + '.';
        }
        // Seules les cartes du bilan changent d’ordre. Le tri stable préserve les égalités.
        const bestGain = item => Math.max(0, ...item.records.map(({value,prior}) =>
            prior > 0 ? value / prior - 1 : 0));
        items.sort((a,b) => b.records.length - a.records.length || bestGain(b) - bestGain(a));
        return {items, metrics, records, conclusion};
    }

    function computeMetrics(sets) {
        const m = { reps: 0, volume: 0, weight: null, orm: null, tenrm: null, tenrmReal: null,
            setCount: 0, avgRest: null, avgRpe: null, rpeSum: 0, rpeCount: 0 };
        const threshold = A.getMinTrackedRpe();
        let restSum = 0, restCount = 0;
        function maximum(key, value) {
            if (Number.isFinite(value) && (m[key] == null || value > m[key])) m[key] = value;
        }
        for (const set of sets) {
            if (set?.done !== true) continue;
            const reps = parseNumber(set.reps);
            const weight = parseNumber(set.weight);
            if (weight >= 0) maximum('weight', weight);
            maximum('orm', estimate(set));
            maximum('tenrm', estimate(set, true));
            if (reps === 10 && weight > 0) maximum('tenrmReal', weight);
            if (!isEffectiveSet(set, threshold)) continue;
            m.setCount++;
            const rest = parseNumber(set.rest);
            if (rest >= 0) {
                restSum += rest;
                restCount++;
            }
            const rpe = parseNumber(set.rpe);
            if (Number.isFinite(rpe)) {
                m.rpeSum += rpe;
                m.rpeCount++;
            }
            if (reps > 0) {
                m.reps += reps;
                if (weight > 0) m.volume += reps * weight;
            }
        }
        m.avgRest = restCount ? Math.round(restSum / restCount) : null;
        m.avgRpe = m.rpeCount ? m.rpeSum / m.rpeCount : null;
        return m;
    }

    function parseNumber(value) {
        const number = Number.parseFloat(value);
        return Number.isFinite(number) ? number : NaN;
    }

    function parseDate(key) {
        if (!key || typeof key !== 'string') {
            return null;
        }
        const iso = key.includes('T') ? key : `${key}T00:00:00`;
        const parsed = new Date(iso);
        if (Number.isNaN(parsed.getTime())) {
            return null;
        }
        return parsed;
    }

    function resolveSessionDate(session) {
        if (!session) {
            return null;
        }
        if (typeof session.date === 'string' && session.date.includes('T')) {
            return session.date;
        }
        if (typeof A.sessionDateKeyFromId === 'function' && typeof session.id === 'string') {
            return A.sessionDateKeyFromId(session.id) || session.date;
        }
        if (typeof session.date === 'string') {
            return session.date;
        }
        return null;
    }

    function getWeekKey(dateObj) {
        if (!(dateObj instanceof Date) || typeof A.startOfWeek !== 'function' || typeof A.ymd !== 'function') {
            return null;
        }
        const start = A.startOfWeek(dateObj);
        return A.ymd(start);
    }

    function formatMetricValue(value, metric) {
        if (!Number.isFinite(value)) {
            return '—';
        }
        const definition = METRIC_MAP[metric] || METRIC_DEFINITIONS[0];
        if (typeof definition.format === 'function') {
            return definition.format(Number.isFinite(value) ? value : 0);
        }
        return String(Number.isFinite(value) ? value : 0);
    }

    function formatKilograms(value) {
        const normalized = Number.isFinite(value) ? value : 0;
        return normalized.toLocaleString('fr-FR', {maximumFractionDigits:1}) + ' kg';
    }

    function formatVolume(value) {
        const normalized = Number.isFinite(value) ? value : 0;
        const rounded = Math.round(normalized);
        return `${formatNumberWithSpaces(rounded)} kg`;
    }

    function formatRepetitions(value) {
        const normalized = Number.isFinite(value) ? value : 0;
        const rounded = Math.round(normalized);
        return `${rounded} répétition${rounded > 1 ? 's' : ''}`;
    }

    function formatSeries(value) {
        const normalized = Number.isFinite(value) ? value : 0;
        const rounded = Math.round(normalized);
        return `${rounded} série${rounded > 1 ? 's' : ''}`;
    }

    function formatRpe(value) {
        const normalized = Number.isFinite(value) ? value : 0;
        return 'RPE ' + normalized.toLocaleString('fr-FR', {maximumFractionDigits:1});
    }

    function formatNumberWithSpaces(value) {
        const normalized = Number.isFinite(value) ? value : 0;
        return new Intl.NumberFormat('fr-FR')
            .format(normalized)
            .replace(/\u202f/g, ' ')
            .replace(/\u00a0/g, ' ');
    }

    // Une séance figurant plusieurs fois dans la semaine partage le même cumul.
    function comparison(points, id, key, range) {
        const index = points.findIndex(point => point.id === id);
        if (index < 0) return '';
        const current = points[index];
        const weekly = key === 'setsWeek';
        let previous = points[index - 1];
        if (weekly) {
            const start = A.startOfWeek(current.date);
            if (current.partial || (range && (start < range.start || A.addDays(start,6) > range.observedEnd))) {
                return 'Semaine partielle';
            }
            const priorWeek = getWeekKey(A.addDays(start,-7));
            previous = points.findLast(point => getWeekKey(point.date) === priorWeek);
            if (!previous || previous.partial || (range && A.startOfWeek(previous.date) < range.start)) {
                return 'Sans semaine comparable';
            }
        }
        if (!previous) return 'Première mesure';
        const scale = ['reps','volume','setsWeek'].includes(key) ? 1 : 10;
        const delta = (Math.round(current.value * scale) - Math.round(previous.value * scale)) / scale;
        const reference = weekly ? 'sem. précédente'
            : current.date.toDateString() === previous.date.toDateString() ? 'séance préc.'
            : previous.date.toLocaleDateString('fr-FR', {day:'2-digit', month:'2-digit',
                year:previous.date.getFullYear() === current.date.getFullYear() ? undefined : '2-digit'});
        const magnitude = Math.abs(delta);
        const amount = key === 'avgRpe' ? magnitude.toLocaleString('fr-FR') + (magnitude > 1 ? ' points' : ' point')
            : formatMetricValue(magnitude, key);
        const change = delta === 0 ? 'Stable' : (delta > 0 ? '+' : '−') + amount;
        return change + ' vs ' + reference;
    }

    function renderMetricSummary(element, definition, points, id, date, range, goalValue) {
        const key = definition.key;
        const point = points.find(item => item.id === id);
        const caption = document.createElement('span');
        caption.className = 'analysis-note';
        caption.textContent = definition.label + (date ? ' · ' + A.fmtUI(date) : '');
        if (Number.isFinite(goalValue)) caption.textContent += ' · Objectif ' + formatMetricValue(goalValue,key);
        const line = document.createElement('span');
        line.className = 'analysis-kpi';
        const value = document.createElement('strong');
        value.className = 'analysis-title';
        value.textContent = formatMetricValue(point?.value,key);
        line.append(value);
        if (point) {
            const change = document.createElement('span');
            change.className = 'analysis-change';
            change.textContent = comparison(points,id,key,range);
            line.append(change);
        }
        element.replaceChildren(caption,line);
    }

    function switchScreen(target) {
        document.querySelectorAll('section.screen').forEach((screen) => {
            screen.hidden = screen.id !== target;
        });
        A.updateTimerUI?.();
    }
})();
