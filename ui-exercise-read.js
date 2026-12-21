// ui-exercise-read.js — écran lecture d’un exercice
(() => {
    const A = window.App;

    /* STATE */
    const refs = {};
    let refsResolved = false;
    const state = {
        currentId: null,
        callerScreen: 'screenExercises',
        activeTab: 'exec',
        exercise: null
    };

    /* WIRE */
    document.addEventListener('DOMContentLoaded', () => {
        ensureRefs();
        wireNavigation();
        wireTabs();
    });

    /* ACTIONS */
    /**
     * Ouvre l'écran de lecture d'un exercice.
     * @param {{currentId: string, callerScreen?: string}} options Contexte d'ouverture.
     * @returns {Promise<void>} Promesse résolue après rendu.
     */
    A.openExerciseRead = async function openExerciseRead(options) {
        const { currentId, callerScreen = 'screenExercises', tab = 'exec', selectedDateKey = null } = options || {};
        if (!currentId) {
            return;
        }
        await A.openExecEdit({ exerciseRefId: currentId, callerScreen, initialTab: tab, selectedDateKey });
    };

    A.openExerciseActionsDialog = async function openExerciseActionsDialog(options = {}) {
        const { currentId, callerScreen = 'screenExercises' } = options;
        if (!currentId) {
            return;
        }
        ensureRefs();
        assertRefs();
        const exercise = await db.get('exercises', currentId);
        if (!exercise) {
            alert('Exercice introuvable.');
            return;
        }
        state.currentId = currentId;
        state.callerScreen = callerScreen;
        state.exercise = exercise;
        openExerciseActions();
    };

    A.renderExerciseReadExecPanel = function renderExerciseReadExecPanel(options = {}) {
        const { exercise, container, originLabel } = options;
        renderExerciseExecPanel(exercise, { container, originLabel });
    };

    A.renderExerciseReadHistoryPanel = async function renderExerciseReadHistoryPanel(options = {}) {
        const { exercise, exerciseId, container, selectedDateKey = null } = options;
        await renderExerciseHistoryPanel({ exercise, exerciseId, container, selectedDateKey });
    };

    A.renderExerciseReadStatsPanel = async function renderExerciseReadStatsPanel(options = {}) {
        const { exerciseId, container, selectedDateKey = null } = options;
        await renderExerciseStatsPanel({ exerciseId, container, selectedDateKey });
    };

    /* UTILS */
    function ensureRefs() {
        if (refsResolved) {
            return refs;
        }
        refs.screenExerciseRead = document.getElementById('screenExerciseRead');
        refs.screenExercises = document.getElementById('screenExercises');
        refs.screenSessions = document.getElementById('screenSessions');
        refs.screenExerciseEdit = document.getElementById('screenExerciseEdit');
        refs.screenExecEdit = document.getElementById('screenExecEdit');
        refs.screenRoutineEdit = document.getElementById('screenRoutineEdit');
        refs.screenRoutineMoveEdit = document.getElementById('screenRoutineMoveEdit');
        refs.screenStatExercises = document.getElementById('screenStatExercises');
        refs.screenStatExercisesDetail = document.getElementById('screenStatExercisesDetail');
        refs.screenSettings = document.getElementById('screenSettings');
        refs.screenStatMuscles = document.getElementById('screenStatMuscles');
        refs.screenStatMusclesDetail = document.getElementById('screenStatMusclesDetail');
        refs.screenPreferences = document.getElementById('screenPreferences');
        refs.screenData = document.getElementById('screenData');
        refs.exReadTitle = document.getElementById('exReadTitle');
        refs.exReadOrigin = document.getElementById('exReadOrigin');
        refs.exReadHero = document.getElementById('exReadHero');
        refs.exReadMuscleMain = document.getElementById('exReadMuscleMain');
        refs.exReadMuscleSecondary = document.getElementById('exReadMuscleSecondary');
        refs.exReadInstruc = document.getElementById('exReadInstruc');
        refs.exReadBack = document.getElementById('exReadBack');
        refs.exReadEdit = document.getElementById('exReadEdit');
        refs.exReadTabs = document.getElementById('exReadTabs');
        refs.exReadTabExec = document.getElementById('exReadTabExec');
        refs.exReadTabHistory = document.getElementById('exReadTabHistory');
        refs.exReadTabStats = document.getElementById('exReadTabStats');
        refs.exReadHistoryList = document.getElementById('exReadHistoryList');
        refs.dlgExerciseActions = document.getElementById('dlgExerciseActions');
        refs.exerciseActionsClose = document.getElementById('exerciseActionsClose');
        refs.exerciseActionName = document.getElementById('exerciseActionName');
        refs.exerciseActionEdit = document.getElementById('exerciseActionEdit');
        refs.exerciseActionConvert = document.getElementById('exerciseActionConvert');
        refs.exerciseActionDuplicate = document.getElementById('exerciseActionDuplicate');
        refs.exerciseActionDelete = document.getElementById('exerciseActionDelete');
        refsResolved = true;
        return refs;
    }

    function assertRefs() {
        ensureRefs();
        const required = [
            'screenExerciseRead',
            'exReadTitle',
            'exReadOrigin',
            'exReadHero',
            'exReadMuscleMain',
            'exReadMuscleSecondary',
            'exReadInstruc',
            'exReadBack',
            'exReadEdit',
            'exReadTabs',
            'exReadTabExec',
            'exReadTabHistory',
            'exReadTabStats',
            'exReadHistoryList',
            'dlgExerciseActions',
            'exerciseActionsClose',
            'exerciseActionName',
            'exerciseActionEdit',
            'exerciseActionConvert',
            'exerciseActionDuplicate',
            'exerciseActionDelete'
        ];
        const missing = required.filter((key) => !refs[key]);
        if (missing.length) {
            throw new Error(`ui-exercise-read.js: références manquantes (${missing.join(', ')})`);
        }
        return refs;
    }

    function wireNavigation() {
        const {
            exReadBack,
            exReadEdit,
            dlgExerciseActions,
            exerciseActionsClose,
            exerciseActionConvert,
            exerciseActionEdit,
            exerciseActionDuplicate,
            exerciseActionDelete
        } = assertRefs();
        exReadBack?.addEventListener('click', () => {
            if (state.callerScreen === 'screenExercises') {
                void A.openExercises({ callerScreen: 'screenExerciseRead' });
            } else {
                const targetScreen = state.callerScreen || 'screenExercises';
                if (targetScreen === 'screenSessions') {
                    A.setSessionScrollTarget?.(state.currentId);
                }
                if (targetScreen === 'screenRoutineEdit') {
                    A.setRoutineEditScrollTargetByExercise?.(state.currentId);
                }
                switchScreen(targetScreen);
                if (targetScreen === 'screenSessions') {
                    A.restoreSessionScroll?.();
                }
                if (targetScreen === 'screenRoutineEdit') {
                    A.restoreRoutineEditScroll?.();
                }
            }
        });
        exReadEdit?.addEventListener('click', () => {
            openExerciseActions();
        });
        exerciseActionsClose?.addEventListener('click', () => {
            dlgExerciseActions?.close();
        });
        exerciseActionEdit?.addEventListener('click', () => {
            void handleExerciseAction('edit');
        });
        exerciseActionConvert?.addEventListener('click', () => {
            void handleExerciseAction('convert');
        });
        exerciseActionDuplicate?.addEventListener('click', () => {
            void handleExerciseAction('duplicate');
        });
        exerciseActionDelete?.addEventListener('click', () => {
            void handleExerciseAction('delete');
        });
    }

    function wireTabs() {
        const { exReadTabs, exReadTabExec, exReadTabHistory, exReadTabStats } = assertRefs();
        if (!exReadTabs) {
            return;
        }
        exReadTabs.addEventListener('click', (event) => {
            const target = event.target.closest('[data-tab]');
            if (!target) {
                return;
            }
            const next = target.getAttribute('data-tab');
            if (!next) {
                return;
            }
            setActiveTab(next);
        });

        let touchStartX = 0;
        let touchStartY = 0;
        const handleTouchStart = (event) => {
            const touch = event.touches[0];
            touchStartX = touch.clientX;
            touchStartY = touch.clientY;
        };
        const handleTouchEnd = (event) => {
            const touch = event.changedTouches[0];
            const deltaX = touch.clientX - touchStartX;
            const deltaY = touch.clientY - touchStartY;
            if (Math.abs(deltaX) < 60 || Math.abs(deltaX) < Math.abs(deltaY)) {
                return;
            }
            const tabs = ['exec', 'history', 'stats'];
            const currentIndex = Math.max(0, tabs.indexOf(state.activeTab));
            const nextIndex = deltaX < 0 ? currentIndex + 1 : currentIndex - 1;
            const nextTab = tabs[nextIndex];
            if (nextTab) {
                setActiveTab(nextTab);
            }
        };
        [exReadTabExec, exReadTabHistory, exReadTabStats].forEach((panel) => {
            if (!panel) {
                return;
            }
            panel.addEventListener('touchstart', handleTouchStart, { passive: true });
            panel.addEventListener('touchend', handleTouchEnd);
        });
    }

    function openExerciseActions() {
        const { dlgExerciseActions } = assertRefs();
        if (!state.currentId) {
            alert('Aucun exercice sélectionné.');
            return;
        }
        updateExerciseActionsView();
        if (!dlgExerciseActions.open) {
            dlgExerciseActions.showModal();
        }
    }

    async function handleExerciseAction(action) {
        const { dlgExerciseActions } = assertRefs();
        if (!state.currentId) {
            alert('Aucun exercice sélectionné.');
            return;
        }
        if (action === 'edit') {
            dlgExerciseActions.close();
            await A.openExerciseEdit({ currentId: state.currentId, callerScreen: state.callerScreen });
            return;
        }
        if (action === 'convert') {
            if (!isExerciseConvertible(state.exercise)) return;
            dlgExerciseActions.close();
            await handleExerciseConversion();
            return;
        }
        if (action === 'duplicate') {
            const exercise = await db.get('exercises', state.currentId);
            if (!exercise) {
                alert('Exercice introuvable.');
                return;
            }
            const copy = {
                ...exercise,
                id: buildUserExerciseId(exercise.name),
                origin: 'user',
                native_id: null
            };
            await db.put('exercises', copy);
            dlgExerciseActions.close();
            await A.openExerciseEdit({ currentId: copy.id, callerScreen: state.callerScreen });
            return;
        }
        if (action === 'delete') {
            if (state.exercise?.origin === 'native') return;
            const reset = state.exercise?.origin === 'modified';
            const confirmed = A.components?.confirmDialog?.confirm
                ? await A.components.confirmDialog.confirm({
                    title: reset ? 'Réinitialiser un exercice' : 'Supprimer un exercice',
                    message: reset ? 'Rétablir la version native de cet exercice ?' : 'Supprimer cet exercice ?',
                    confirmLabel: reset ? 'Réinitialiser' : 'Supprimer', variant: 'danger'
                })
                : confirm(reset ? 'Rétablir la version native ?' : 'Supprimer cet exercice ?');
            if (!confirmed) {
                return;
            }
            await db.del('exercises', state.currentId);
            if (reset) { const native = await db.get('exercises', state.currentId); if (native) await A.syncExerciseNames?.(native.id, native.name); }
            dlgExerciseActions.close();
            await A.openExercises({ callerScreen: 'screenExerciseRead' });
        }
    }

    function updateExerciseActionsView() {
        const { exerciseActionName, exerciseActionConvert } = assertRefs();
        const name = state.exercise?.name || '—';
        exerciseActionName.textContent = name;
        const deleteButton = refs.exerciseActionDelete;
        if (deleteButton) {
            deleteButton.hidden = state.exercise?.origin === 'native';
            deleteButton.replaceChildren(...(state.exercise?.origin === 'modified' ? [A0Icons.icon('RotateCcw'), 'Réinitialiser'] : [A0Icons.icon('Trash2'), 'Supprimer']));
        }
        const isConvertible = isExerciseConvertible(state.exercise);
        if (exerciseActionConvert) {
            exerciseActionConvert.hidden = !isConvertible;
            exerciseActionConvert.disabled = !isConvertible;
        }
    }

    async function handleExerciseConversion() {
        if (!state.exercise) {
            alert('Exercice introuvable.');
            return;
        }
        const sourceExercise = state.exercise;
        A.openExercises?.({
            mode: 'add',
            callerScreen: state.callerScreen,
            selectionLimit: 1,
            onAdd: (ids) => {
                const exerciseId = Array.isArray(ids) ? ids[0] : null;
                if (!exerciseId) {
                    return;
                }
                void finalizeExerciseConversion(sourceExercise, exerciseId);
            }
        });
    }

    async function finalizeExerciseConversion(sourceExercise, exerciseId) {
        const targetExercise = await db.get('exercises', exerciseId);
        if (!targetExercise) {
            alert('Exercice introuvable.');
            return;
        }
        if (typeof A.applyFitHeroMapping !== 'function') {
            alert('Mapping FitHero indisponible.');
            return;
        }
        const slug = sourceExercise?.external_exercise_id || sourceExercise?.id || sourceExercise?.name || '—';
        const applied = await A.applyFitHeroMapping({
            slug,
            sourceExercise,
            targetExercise,
            skipRender: true
        });
        if (applied) {
            await A.openExerciseRead({ currentId: targetExercise.id, callerScreen: state.callerScreen });
        }
    }

    function isExerciseConvertible(exercise) {
        if (!exercise || exercise.origin !== 'import') {
            return false;
        }
        const missingEntries = loadFitHeroMissingEntries();
        if (!missingEntries.length) {
            return false;
        }
        const slug = typeof exercise.external_exercise_id === 'string'
            ? exercise.external_exercise_id
            : null;
        const entry = missingEntries.find((item) => {
            if (!item) {
                return false;
            }
            if (slug && item.slug === slug) {
                return true;
            }
            if (exercise.id && item.sourceExerciseId === exercise.id) {
                return true;
            }
            return false;
        });
        return Boolean(entry);
    }

    function loadFitHeroMissingEntries() {
        const storageKey = A.fitHeroMissingStorageKey || 'fithero_missing_exercises';
        const raw = localStorage.getItem(storageKey);
        if (!raw) {
            return [];
        }
        try {
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) {
                return [];
            }
            return parsed
                .map((entry) => {
                    if (typeof entry === 'string') {
                        return { slug: entry, exerciseId: null };
                    }
                    return entry;
                })
                .filter((entry) => entry?.slug || entry?.sourceExerciseId);
        } catch (error) {
            console.warn('Slugs FitHero inconnus invalides :', error);
            return [];
        }
    }

    function renderExerciseExecPanel(exercise, options = {}) {
        if (!exercise) {
            return;
        }
        const { container = null, originLabel = formatExerciseOrigin(exercise) } = options;
        if (!container) {
            const { exReadOrigin, exReadHero, exReadMuscleMain, exReadMuscleSecondary, exReadInstruc } = assertRefs();
            if (exercise.image) {
                exReadHero.src = exercise.image;
                exReadHero.classList.remove('exercise-hero-placeholder');
            } else {
                exReadHero.src = new URL('icons/placeholder-64.png', document.baseURI).href;
                exReadHero.classList.add('exercise-hero-placeholder');
            }
            exReadHero.alt = exercise.name || 'exercice';
            const main = exercise.muscle || exercise.muscleGroup2 || exercise.muscleGroup3 || '—';
            const secondary = toArray(exercise.secondaryMuscles).filter(Boolean).join(', ');
            exReadMuscleMain.textContent = `Principal : ${ucFirst(main)}`;
            exReadMuscleSecondary.textContent = `Secondaires : ${secondary || '—'}`;
            exReadOrigin.textContent = originLabel;
            exReadInstruc.innerHTML = '';
            const steps = toArray(exercise.instructions);
            if (steps.length) {
                steps.forEach((step) => {
                    const li = document.createElement('li');
                    li.textContent = cleanInstructionStep(step) || '—';
                    exReadInstruc.appendChild(li);
                });
            } else {
                const li = document.createElement('li');
                li.textContent = '—';
                exReadInstruc.appendChild(li);
            }
            return;
        }
        const image = exercise.image || new URL('icons/placeholder-64.png', document.baseURI).href;
        const main = exercise.muscle || exercise.muscleGroup2 || exercise.muscleGroup3 || '—';
        const secondary = toArray(exercise.secondaryMuscles).filter(Boolean).join(', ');
        const steps = toArray(exercise.instructions);
        const instructionItems = steps.length
            ? steps.map((step) => `<li>${escapeHtml(cleanInstructionStep(step) || '—')}</li>`).join('')
            : '<li>—</li>';
        container.innerHTML = `
            <div class="panel exercise-read-panel">
                <img src="${escapeAttribute(image)}" alt="aperçu exercice" class="image_big" />
                <div class="lbl">Principal : ${escapeHtml(ucFirst(main))}</div>
                <div class="lbl">Secondaires : ${escapeHtml(secondary || '—')}</div>
                <div class="details">${escapeHtml(originLabel || '')}</div>
                <div>
                    <ol class="listing listing-instructions">${instructionItems}</ol>
                </div>
            </div>
        `;
    }

    function setActiveTab(nextTab) {
        const { exReadTabs, exReadTabExec, exReadTabHistory, exReadTabStats } = assertRefs();
        const allowed = ['exec', 'history', 'stats'];
        const tab = allowed.includes(nextTab) ? nextTab : 'exec';
        state.activeTab = tab;
        exReadTabs.querySelectorAll('[data-tab]').forEach((button) => {
            const isActive = button.getAttribute('data-tab') === tab;
            button.classList.toggle('selected', isActive);
            button.classList.toggle('is-active', isActive);
            button.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });
        exReadTabExec.hidden = tab !== 'exec';
        exReadTabHistory.hidden = tab !== 'history';
        exReadTabStats.hidden = tab !== 'stats';
        if (tab === 'history') {
            void updateHistory(state.exercise);
        }
        if (tab === 'stats' && state.currentId) {
            void renderExerciseStatsPanel({ exerciseId: state.currentId });
        }
    }

    async function updateHistory(exercise) {
        await renderExerciseHistoryPanel({
            exercise,
            exerciseId: state.currentId,
            container: assertRefs().exReadHistoryList
        });
    }


    async function renderExerciseStatsPanel({ exerciseId, container = null, selectedDateKey = null }) {
        if (!exerciseId) {
            return;
        }
        const target = container || assertRefs().exReadTabStats;
        if (!target) {
            return;
        }
        if (typeof A.renderExerciseStatsEmbedded !== 'function') {
            target.innerHTML = '<div class="empty">Statistiques indisponibles.</div>';
            return;
        }
        const { exReadTabStats } = assertRefs();
        if (target === exReadTabStats) {
            await A.renderExerciseStatsEmbedded(exerciseId, { selectedDateKey });
            return;
        }
        await A.renderExerciseStatsEmbedded(exerciseId, { container: target, selectedDateKey });
    }

    async function renderExerciseHistoryPanel({ exercise, exerciseId, container, selectedDateKey = null }) {
        if (!exerciseId || !container) {
            return;
        }
        const sessionsRaw = await db.getAll('sessions');
        const sessions = Array.isArray(sessionsRaw) ? sessionsRaw : [];
        const items = sessions
            .map((session) => {
                const exercises = Array.isArray(session?.exercises) ? session.exercises : [];
                const match = exercises.find((item) => item?.exercise_id === exerciseId);
                if (!match || !Array.isArray(match.sets) || match.sets.length === 0) {
                    return null;
                }
                return {
                    session,
                    exerciseInstanceId: match.id || match.exercise_id || null,
                    trainingType: A.effectiveTrainingType(session, match),
                    stopReason: match.stop_reason,
                    sets: getCompletedHistorySets(match.sets)
                };
            })
            .filter((item) => item && item.sets.length > 0);

        items.sort((a, b) => {
            const keyA = a.session?.date || a.session?.id || '';
            const keyB = b.session?.date || b.session?.id || '';
            if (selectedDateKey) {
                if (keyA === selectedDateKey && keyB !== selectedDateKey) return -1;
                if (keyB === selectedDateKey && keyA !== selectedDateKey) return 1;
            }
            const timeA = new Date(keyA || 0).getTime();
            const timeB = new Date(keyB || 0).getTime();
            return timeB - timeA;
        });

        container.innerHTML = '';
        if (!items.length) {
            const empty = document.createElement('div');
            empty.className = 'empty';
            empty.textContent = 'Aucune séance enregistrée.';
            container.appendChild(empty);
            return;
        }

        const weightUnit = exercise?.weight_unit === 'imperial' ? 'lb' : 'kg';
        items.forEach(({ session, exerciseInstanceId, sets, trainingType, stopReason }) => {
            const wrapper = document.createElement('div');
            wrapper.className = 'exercise-history-session';
            const sessionDateKey = session?.date || session?.id || '';
            if (selectedDateKey && sessionDateKey === selectedDateKey) {
                wrapper.classList.add('is-selected');
                wrapper.setAttribute('aria-current', 'true');
            }
            wrapper.dataset.sessionDate = sessionDateKey;

            const dateLabel = document.createElement('div');
            dateLabel.className = 'lbl';
            dateLabel.textContent = formatSessionDate(session);
            wrapper.appendChild(dateLabel);
            const contextLabel = [A.trainingTypeLabel(trainingType), A.stopReasonLabel(stopReason)].filter(Boolean).join(' • ');
            if (contextLabel) {
                const contextLine = document.createElement('div');
                contextLine.className = 'details';
                contextLine.textContent = contextLabel;
                wrapper.appendChild(contextLine);
            }

            const statsLine = buildHistoryStatsLine(sets, weightUnit);
            wrapper.appendChild(statsLine);

            if (!sets.length) {
                const emptyLine = document.createElement('div');
                emptyLine.className = 'details';
                emptyLine.textContent = '—';
                wrapper.appendChild(emptyLine);
            } else {
                sets.forEach((set) => {
                    const line = buildHistorySetLine(set, weightUnit);
                    wrapper.appendChild(line);
                });
            }

            wrapper.tabIndex = 0;
            wrapper.role = 'button';
            wrapper.setAttribute('aria-label', `Ouvrir la séance du ${formatSessionDate(session)}`);
            wrapper.addEventListener('click', () => {
                void openSessionFromHistory(session, exerciseInstanceId);
            });
            wrapper.addEventListener('keydown', (event) => {
                if (event.key !== 'Enter' && event.key !== ' ') {
                    return;
                }
                event.preventDefault();
                void openSessionFromHistory(session, exerciseInstanceId);
            });

            container.appendChild(wrapper);
        });
    }

    async function openSessionFromHistory(session, exerciseInstanceId) {
        const dateKey = session?.date || session?.id;
        const targetDate = parseDateKey(dateKey);
        if (!targetDate || Number.isNaN(targetDate.getTime())) {
            return;
        }
        if (!document.getElementById('screenExecEdit')?.hidden && exerciseInstanceId && A.openExerciseDetailSession) {
            await A.openExerciseDetailSession(A.ymd(targetDate), exerciseInstanceId);
            return;
        }
        A.activeDate = targetDate;
        A.currentAnchor = A.startOfWeek(A.activeDate);
        if (typeof A.populateRoutineSelect === 'function') {
            await A.populateRoutineSelect();
        }
        if (typeof A.renderWeek === 'function') {
            await A.renderWeek();
        }
        if (exerciseInstanceId) {
            A.setSessionScrollTarget?.(exerciseInstanceId, { topGapPx: 0 });
        }
        if (typeof A.renderSession === 'function') {
            await A.renderSession();
        }
        switchScreen('screenSessions');
        A.restoreSessionScroll?.();
    }

    function parseDateKey(dateKey) {
        if (!dateKey || typeof dateKey !== 'string') {
            return null;
        }
        const [year, month, day] = dateKey.split('-').map((part) => Number.parseInt(part, 10));
        if (!year || !month || !day) {
            return null;
        }
        return new Date(year, month - 1, day, 12);
    }

    function cleanInstructionStep(step) {
        return String(step)
            .replace(/^Step:\s*\d+\s*/i, '')
            .replace(/^\s*\d+\s*[\).:-]\s*/, '')
            .replace(/^\s*\d+\s+/, '')
            .trim();
    }

    function formatSessionDate(session) {
        const dateValue = session?.date || session?.id;
        const date = dateValue ? new Date(dateValue) : null;
        if (!date || Number.isNaN(date.getTime())) {
            return '—';
        }
        return typeof A.fmtUI === 'function' ? A.fmtUI(date) : date.toLocaleDateString('fr-FR');
    }

    function formatSetLine(set, weightUnit) {
        const reps = Number.isFinite(set?.reps) ? set.reps : null;
        const weight = set?.weight != null ? Number(set.weight) : null;
        const rpe = set?.rpe != null ? set.rpe : null;
        const orm = Number.isFinite(set?.orm) ? set.orm : null;
        const ormRpe = Number.isFinite(set?.ormRpe) ? set.ormRpe : null;
        const parts = [];
        if (reps != null) {
            parts.push(`${reps}x`);
        }
        if (weight != null && !Number.isNaN(weight)) {
            parts.push(`${formatNumber(weight)}${weightUnit}`);
        }
        if (rpe != null && rpe !== '') {
            parts.push(`@${formatRpeValue(rpe)}`);
        }
        const line = parts.length ? parts.join(' ') : '—';
        const ormSummary = formatOrmSummary(orm, ormRpe, weightUnit);
        return ormSummary ? `${line} ${ormSummary}` : line;
    }

    function buildHistorySetLine(set, weightUnit) {
        const line = document.createElement('div');
        line.className = 'details exercise-history-set-line';

        const reps = Number.isFinite(set?.reps) ? `${set.reps}x` : '—';
        const weight = set?.weight != null && !Number.isNaN(Number(set.weight))
            ? `${formatNumber(Number(set.weight))}${weightUnit}`
            : '—';
        const rpe = set?.rpe != null && set?.rpe !== '' ? `@${formatRpeValue(set.rpe)}` : '—';
        const orm = Number.isFinite(set?.orm) ? `${formatOrmValue(set.orm)}${weightUnit}` : `—${weightUnit}`;
        const ormRpe = Number.isFinite(set?.ormRpe) ? `${formatOrmValue(set.ormRpe)}${weightUnit}` : `—${weightUnit}`;

        line.append(
            createHistoryPart('exercise-history-set-line__reps', reps),
            createHistoryPart('exercise-history-set-line__weight', weight),
            createHistoryPart('exercise-history-set-line__rpe', rpe),
            createHistoryPart('exercise-history-set-line__sep', '='),
            createHistoryPart('exercise-history-set-line__orm', orm),
            createHistoryPart('exercise-history-set-line__slash', '/'),
            createHistoryPart('exercise-history-set-line__orm-rpe', ormRpe)
        );

        return line;
    }

    function getCompletedHistorySets(sets) {
        return (Array.isArray(sets) ? sets : []).filter(
            (set) => set?.done === true && (set.reps || set.weight || set.rpe || set.rest)
        );
    }

    // Shared by the exercise history and the session exercise cards.
    A.getExerciseSessionSummary = function getExerciseSessionSummary(sets, weightUnit = 'kg') {
        const stats = computeHistorySessionStats(getCompletedHistorySets(sets));
        return {
            totalReps: Number.isFinite(stats.totalReps) ? `${formatNumber(stats.totalReps)}x` : '—',
            totalVolume: Number.isFinite(stats.totalVolume) ? `${formatNumber(stats.totalVolume)}${weightUnit}` : `—${weightUnit}`,
            rpeAvg: Number.isFinite(stats.rpeAvg) ? formatRpeValue(stats.rpeAvg) : '—',
            orm: Number.isFinite(stats.orm) ? `${formatOrmValue(stats.orm)}${weightUnit}` : `—${weightUnit}`,
            ormRpe: Number.isFinite(stats.ormRpe) ? `${formatOrmValue(stats.ormRpe)}${weightUnit}` : `—${weightUnit}`
        };
    };

    function buildHistoryStatsLine(sets, weightUnit) {
        const line = document.createElement('div');
        line.className = 'details exercise-history-set-line exercise-history-stats-line';
        const { totalReps, totalVolume, rpeAvg, orm, ormRpe } = A.getExerciseSessionSummary(sets, weightUnit);

        line.append(
            createHistoryPart('exercise-history-set-line__reps', totalReps),
            createHistoryPart('exercise-history-set-line__weight', totalVolume),
            createHistoryPart('exercise-history-set-line__rpe', rpeAvg),
            createHistoryPart('exercise-history-set-line__sep', ''),
            createHistoryPart('exercise-history-set-line__orm', orm),
            createHistoryPart('exercise-history-set-line__slash', ''),
            createHistoryPart('exercise-history-set-line__orm-rpe', ormRpe)
        );
        return line;
    }

    function computeHistorySessionStats(sets) {
        const minTrackedRpe = A.getMinTrackedRpe?.() ?? 7;
        const trackedSets = (Array.isArray(sets) ? sets : []).filter((set) => {
            const rpe = Number(set?.rpe);
            return Number.isFinite(rpe) && rpe >= minTrackedRpe;
        });
        const totalReps = trackedSets.reduce((total, set) => {
            const reps = Number(set?.reps);
            return Number.isFinite(reps) && reps > 0 ? total + reps : total;
        }, 0);
        const totalVolume = trackedSets.reduce((total, set) => {
            const reps = Number(set?.reps);
            const weight = Number(set?.weight);
            return Number.isFinite(reps) && reps > 0 && Number.isFinite(weight) && weight > 0
                ? total + reps * weight
                : total;
        }, 0);
        const eligibleSets = trackedSets.filter((set) => {
            const reps = Number(set?.reps);
            const weight = Number(set?.weight);
            return Number.isFinite(reps) && reps > 0 && Number.isFinite(weight) && weight > 0;
        });
        if (!eligibleSets.length) {
            return { totalReps, totalVolume, rpeAvg: null, orm: null, ormRpe: null };
        }

        let rpeSum = 0;
        let ormSum = 0;
        let ormCount = 0;
        let ormRpeSum = 0;
        let ormRpeCount = 0;
        eligibleSets.forEach((set) => {
            const rpe = Number(set?.rpe);
            const reps = Number(set?.reps);
            const weight = Number(set?.weight);
            rpeSum += rpe;
            const orm = A.calculateOrm?.(weight, reps);
            if (Number.isFinite(orm)) {
                ormSum += orm;
                ormCount += 1;
            }
            const ormRpe = A.calculateOrmWithRpe?.(weight, reps, rpe);
            if (Number.isFinite(ormRpe)) {
                ormRpeSum += ormRpe;
                ormRpeCount += 1;
            }
        });
        return {
            totalReps,
            totalVolume,
            rpeAvg: rpeSum / eligibleSets.length,
            orm: ormCount ? ormSum / ormCount : null,
            ormRpe: ormRpeCount ? ormRpeSum / ormRpeCount : null
        };
    }

    function createHistoryPart(className, text) {
        const part = document.createElement('span');
        part.className = className;
        part.textContent = text;
        return part;
    }

    function formatRpeValue(value) {
        const numeric = Number(value);
        if (!Number.isFinite(numeric)) {
            return '—';
        }
        if (Number.isInteger(numeric)) {
            return String(numeric);
        }
        return numeric
            .toFixed(1)
            .replace(/\.0$/, '');
    }

    function formatOrmSummary(orm, ormRpe, weightUnit) {
        if (orm == null && ormRpe == null) {
            return '';
        }
        const left = orm != null ? `${formatOrmValue(orm)}${weightUnit}` : `—${weightUnit}`;
        const right = ormRpe != null ? `${formatOrmValue(ormRpe)}${weightUnit}` : `—${weightUnit}`;
        return `= ${left} / ${right}`;
    }

    function formatOrmValue(value) {
        const numeric = Number(value);
        if (!Number.isFinite(numeric)) {
            return '—';
        }
        return numeric.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    }

    function formatRest(seconds) {
        const total = Math.max(0, Math.round(seconds));
        const minutes = Math.floor(total / 60);
        const remaining = total % 60;
        return `${minutes}:${String(remaining).padStart(2, '0')}`;
    }

    function formatNumber(value) {
        return Number.isFinite(value) ? value.toLocaleString('fr-FR') : '—';
    }

    function formatExerciseOrigin(exercise) {
        const origin = exercise?.origin;
        if (origin === 'modified') {
            return 'Modifié';
        }
        if (origin === 'native') {
            return 'Natif';
        }
        if (origin === 'import') {
            return 'Importé';
        }
        if (origin === 'user') {
            return 'Créé';
        }
        return 'Exercice';
    }

    function buildUserExerciseId(name) {
        const base = String(name || '')
            .trim()
            .toLowerCase()
            .replace(/['’]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'exercise';
        return `user--${base}--${Date.now()}`;
    }

    function switchScreen(target) {
        const { screenExerciseRead, screenExercises, screenSessions, screenExerciseEdit, screenExecEdit } = assertRefs();
        const {
            screenRoutineEdit,
            screenRoutineMoveEdit,
            screenStatExercises,
            screenStatExercisesDetail,
            screenSettings,
            screenStatMuscles,
            screenStatMusclesDetail,
            screenPreferences,
            screenData
        } = refs;
        const map = {
            screenExerciseRead,
            screenExercises,
            screenSessions,
            screenExerciseEdit,
            screenExecEdit,
            screenRoutineEdit,
            screenRoutineMoveEdit,
            screenStatExercises,
            screenStatExercisesDetail,
            screenSettings,
            screenStatMuscles,
            screenStatMusclesDetail,
            screenPreferences,
            screenData
        };
        Object.entries(map).forEach(([key, element]) => {
            if (element) {
                element.hidden = key !== target;
            }
        });
    }

    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function escapeAttribute(value) {
        return escapeHtml(value);
    }

    function toArray(value) {
        if (Array.isArray(value)) {
            return value;
        }
        if (value) {
            return [value];
        }
        return [];
    }

    function ucFirst(value) {
        const text = value || '';
        return text.charAt(0).toUpperCase() + text.slice(1);
    }
})();
