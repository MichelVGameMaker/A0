// ui-session.js — liste de la séance du jour + ajouts (2 lignes)
(() => {
    const A = window.App;
    const listCard = A?.components?.listCard;
    if (!listCard) {
        throw new Error('ui-session: composant listCard manquant.');
    }

    /* STATE */
    const refs = {};
    let refsResolved = false;
    const sessionEditorState = {
        session: null
    };
    const sessionCommentState = {
        session: null,
        isNew: false
    };
    let detailsPopover = null;
    let detailsPopoverCleanup = null;
    const sessionScrollState = {
        top: 0,
        pendingRestore: false,
        targetExerciseId: null,
        targetTopGapPx: null
    };
    let activeContextCard = null;
    let pendingSessionMetadata = Promise.resolve();
    const ROUTINE_ADD_MODIFIER_OPTIONS = [
        { value: 'reps', label: 'Reps', type: 'percent' },
        { value: 'weight', label: 'Poids', type: 'percent' },
        { value: 'rpe', label: 'RPE', type: 'absolute' },
        { value: 'sets', label: 'Séries', type: 'absolute' }
    ];
    const ROUTINE_ADD_PERCENT_VALUES = [-10, -5, -2.5, 0, 2.5, 5, 10];
    const ROUTINE_ADD_ABSOLUTE_VALUES = [-3, -2, -1, 0, 1, 2, 3];

    /* WIRE */
    document.addEventListener('DOMContentLoaded', () => {
        ensureRefs();
        assertRefs();
        wireAddExercisesButton();
        wireAddRoutinesButton();
        wireSessionNavigation();
        wireSessionEditor();
        wireSessionComments();
        wireSessionMetadata();
        wireSessionContextDialog();
        wireSessionScrollRestore();
    });

    function wireSessionMetadata() {
        const { sessionLocation, sessionTrainingType } = ensureRefs();
        // Serialize changes to the same day so rapid selections cannot overwrite each other.
        const wire = (select, field, normalize) => select?.addEventListener('change', event => {
            const date = new Date(A.activeDate);
            const value = normalize(event.currentTarget.value);
            pendingSessionMetadata = pendingSessionMetadata.then(async () => {
                const session = await ensureSessionForDate(date);
                session[field] = value;
                await db.saveSession(session);
                if (A.ymd(date) === A.ymd(A.activeDate)) void A.renderSession();
            }).catch(async error => {
                console.error('Impossible de sauvegarder les informations de séance.', error);
                alert('Les informations de séance n’ont pas été enregistrées.');
                await A.renderSession();
            });
        });
        A.waitForSessionMetadata = () => pendingSessionMetadata;
        wire(sessionLocation, 'location', A.normalizeTrainingLocation);
        wire(sessionTrainingType, 'training_type', A.normalizeTrainingType);
    }

    function renderExerciseStatsLine(element, sets, historyLabel = 'Historique', weightUnit = 'kg') {
        if (!element) {
            return;
        }
        const values = A.getExerciseSessionSummary(sets, weightUnit);
        element.innerHTML = '';
        const spacer = document.createElement('span');
        spacer.className = 'exercise-card-stats-cell exercise-card-stats-cell--spacer';
        spacer.setAttribute('aria-hidden', 'true');
        const reps = document.createElement('span');
        reps.className = 'exercise-card-stats-cell';
        reps.textContent = values.totalReps.replace(/x$/, '');
        const volume = document.createElement('span');
        volume.className = 'exercise-card-stats-cell';
        volume.textContent = values.totalVolume.replace(/(?:kg|lb)$/, '');
        const rpe = document.createElement('span');
        rpe.className = 'exercise-card-stats-cell';
        rpe.textContent = values.rpeAvg;
        const history = document.createElement('span');
        history.className = 'exercise-card-stats-cell exercise-card-stats-cell--history';
        history.textContent = historyLabel || 'Historique';
        element.append(spacer, reps, volume, rpe, history);
    }

    function clearDetailsPopover() {
        if (detailsPopover) {
            detailsPopover.remove();
            detailsPopover = null;
        }
        if (detailsPopoverCleanup) {
            detailsPopoverCleanup();
            detailsPopoverCleanup = null;
        }
    }

    function showDetailsPopover(target, instructionsText, commentsText, symmetry, effectiveType, stopReason) {
        if (!target) {
            return;
        }
        clearDetailsPopover();
        const popover = document.createElement('div');
        popover.className = 'exec-medal-popover exec-details-popover';
        const text = document.createElement('div');
        text.className = 'exec-details-popover__text';
        const instructions = typeof instructionsText === 'string' ? instructionsText.trim() : '';
        const comments = typeof commentsText === 'string' ? commentsText.trim() : '';
        if (!instructions && !comments && typeof symmetry !== 'boolean' && !effectiveType && !stopReason) {
            text.textContent = 'Aucune instructions / commentaires';
        } else {
            if (instructions) {
                const instructionsNode = document.createElement('div');
                instructionsNode.textContent = `Instructions : ${instructions}`;
                text.appendChild(instructionsNode);
            }
            if (comments) {
                const commentsNode = document.createElement('div');
                commentsNode.textContent = `Commentaires : ${comments}`;
                text.appendChild(commentsNode);
            }
        }
        if (typeof symmetry === 'boolean') {
            const symmetryNode = document.createElement('div');
            symmetryNode.textContent = 'Exécution : ' + A.executionSymmetryLabel(symmetry);
            text.appendChild(symmetryNode);
        }
        for (const [label, value] of [['Type', A.trainingTypeLabel(effectiveType)], ['Motif d’arrêt', A.stopReasonLabel(stopReason)]]) {
            if (!value) continue;
            const node = document.createElement('div');
            node.textContent = label + ' : ' + value;
            text.appendChild(node);
        }
        popover.append(text);
        document.body.appendChild(popover);
        const rect = target.getBoundingClientRect();
        const popRect = popover.getBoundingClientRect();
        const padding = 8;
        let left = rect.left + rect.width / 2 - popRect.width / 2;
        left = Math.max(padding, Math.min(left, window.innerWidth - popRect.width - padding));
        let top = rect.top - popRect.height - padding;
        if (top < padding) {
            top = rect.bottom + padding;
        }
        popover.style.left = `${left}px`;
        popover.style.top = `${top}px`;
        detailsPopover = popover;
        const handleClose = (event) => {
            if (popover.contains(event.target) || target.contains(event.target)) {
                return;
            }
            clearDetailsPopover();
        };
        const cleanup = () => {
            document.removeEventListener('click', handleClose);
            window.removeEventListener('scroll', handleClose, true);
            window.removeEventListener('resize', handleClose);
        };
        detailsPopoverCleanup = cleanup;
        window.setTimeout(() => {
            document.addEventListener('click', handleClose);
            window.addEventListener('scroll', handleClose, true);
            window.addEventListener('resize', handleClose);
        }, 0);
    }

    function attachSessionCardPressHandlers(card) {
        if (!card) {
            return;
        }
        const LONG_PRESS_DELAY = 450;
        let pressTimer = null;
        let longPressFired = false;
        let suppressClickUntil = 0;
        let startX = 0;
        let startY = 0;
        const clearPress = () => {
            if (pressTimer) {
                clearTimeout(pressTimer);
                pressTimer = null;
            }
        };
        const shouldIgnoreDown = (event) =>
            Boolean(event.target.closest('.exercise-card-menu-button, .session-card-add-set, a, input, textarea, select'));
        const shouldIgnoreShortPress = (event) =>
            Boolean(
                event.target.closest(
                    'button, a, input, textarea, select, .exercise-card-name, .session-card-sets'
                )
            );
        const fireShortPress = () => {
            const exerciseId = card.dataset.exerciseId;
            if (!exerciseId) {
                return;
            }
            setSessionScrollTarget(exerciseId);
            void A.openExecEdit?.({
                currentId: exerciseId,
                callerScreen: 'screenSessions',
                initialTab: 'exec'
            });
        };
        const fireLongPress = () => {
            const exerciseId = card.dataset.exerciseId;
            if (!exerciseId) {
                return;
            }
            suppressClickUntil = Date.now() + 800;
            setSessionScrollTarget(exerciseId);
            setActiveContextCard(card);
            void A.openExecMoveMeta?.({
                currentId: exerciseId,
                callerScreen: 'screenSessions'
            });
        };
        const onPointerDown = (event) => {
            if (event.button !== 0 && event.pointerType !== 'touch') {
                return;
            }
            if (shouldIgnoreDown(event)) {
                return;
            }
            clearPress();
            longPressFired = false;
            startX = event.clientX;
            startY = event.clientY;
            pressTimer = setTimeout(() => {
                longPressFired = true;
                clearPress();
                fireLongPress();
            }, LONG_PRESS_DELAY);
        };
        const onPointerMove = (event) => {
            if (!pressTimer) {
                return;
            }
            const deltaX = event.clientX - startX;
            const deltaY = event.clientY - startY;
            if (Math.hypot(deltaX, deltaY) > 8) {
                clearPress();
            }
        };
        const onPointerUp = (event) => {
            if (shouldIgnoreShortPress(event)) {
                clearPress();
                return;
            }
            if (pressTimer) {
                clearPress();
            }
            if (!longPressFired && !A.components.controls.cancelledRelease(event)) {
                A.components.controls.afterImpact(card, fireShortPress);
            }
        };
        const onPointerCancel = () => {
            clearPress();
        };
        const onClickCapture = (event) => {
            if (Date.now() > suppressClickUntil) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
        };

        card.addEventListener('pointerdown', onPointerDown);
        card.addEventListener('pointermove', onPointerMove);
        card.addEventListener('pointerup', onPointerUp);
        card.addEventListener('pointercancel', onPointerCancel);
        card.addEventListener('pointerleave', onPointerCancel);
        card.addEventListener('click', onClickCapture, true);
    }

    function setSessionScrollTarget(exerciseId, options = {}) {
        if (!exerciseId) {
            return;
        }
        sessionScrollState.targetExerciseId = exerciseId;
        const requestedGap = Number(options?.topGapPx);
        sessionScrollState.targetTopGapPx = Number.isFinite(requestedGap) ? Math.max(0, requestedGap) : null;
        storeSessionScroll();
    }

    function setActiveContextCard(card) {
        if (activeContextCard && activeContextCard !== card) {
            activeContextCard.classList.remove('is-context-open');
        }
        activeContextCard = card;
        activeContextCard?.classList.add('is-context-open');
    }

    function clearActiveContextCard() {
        if (!activeContextCard) {
            return;
        }
        activeContextCard.classList.remove('is-context-open');
        activeContextCard = null;
    }

    function wireSessionContextDialog() {
        const { dlgExecMoveEditor } = ensureRefs();
        if (!dlgExecMoveEditor) {
            return;
        }
        dlgExecMoveEditor.addEventListener('close', () => {
            clearActiveContextCard();
        });
    }

    /* ACTIONS */
    /**
     * Retourne l'identifiant de la routine planifiée pour une date.
     * @param {Date} date Date ciblée.
     * @returns {Promise<string|null>} Identifiant ou `null`.
     */
    A.getPlannedRoutineIds = async function getPlannedRoutineIds(date) {
        const plan = await db.getActivePlan();
        if (!plan) {
            return [];
        }
        if (!plan.startDate) {
            plan.startDate = A.ymd(A.today());
            await db.put('plans', plan);
        }
        const dayIndex = A.getPlanDayIndex?.(date, plan);
        if (!dayIndex) {
            return [];
        }
        const planned = plan.days?.[String(dayIndex)] || null;
        if (Array.isArray(planned)) {
            return planned.filter(Boolean);
        }
        return planned ? [planned] : [];
    };

    /**
     * Retourne l'identifiant de la routine planifiée pour une date.
     * @param {Date} date Date ciblée.
     * @returns {Promise<string|null>} Identifiant ou `null`.
     */
    A.getPlannedRoutineId = async function getPlannedRoutineId(date) {
        const planned = await A.getPlannedRoutineIds(date);
        return planned[0] || null;
    };

    /**
     * Met à jour le sélecteur de routine en mettant la routine planifiée en premier.
     * @returns {Promise<void>} Promesse résolue après rendu.
     */
    A.populateRoutineSelect = async function populateRoutineSelect() {
        ensureRefs();
        if (!refs.selectRoutine) {
            return;
        }
        const all = await db.getAll('routines');
        const plannedId = await A.getPlannedRoutineId(A.activeDate);

        refs.selectRoutine.innerHTML = '<option value="">Ajouter une routine…</option>';

        const ordered = [];
        if (plannedId) {
            const planned = all.find((routine) => routine.id === plannedId);
            if (planned) {
                ordered.push(planned);
            }
        }
        for (const routine of all) {
            if (!ordered.some((item) => item.id === routine.id)) {
                ordered.push(routine);
            }
        }

        ordered.forEach((routine) => {
            const option = document.createElement('option');
            option.value = routine.id;
            option.textContent = routine.name;
            refs.selectRoutine.appendChild(option);
        });

        refs.selectRoutine.value = plannedId || '';
    };

    /**
     * Rend la séance du jour.
     * @returns {Promise<void>} Promesse résolue après affichage.
     */
    function updateAnalysisButton(key, report) {
        const button = document.getElementById('sessionAnalysis');
        button.disabled = key > A.ymd(A.today());
        let icon = 'ChartLine';
        let label = 'Analyse de la séance';
        if (report?.records) {
            icon = 'Trophy';
            label += ' · ' + report.records + (report.records === 1 ? ' record' : ' records');
        } else if (report?.items.length) {
            const up = report.items.some(item => item.up);
            const down = report.items.some(item => item.down);
            if (up !== down) icon = up ? 'ArrowUp' : 'ArrowDown';
            label += up && down ? ' · Résultats mixtes' : up ? ' · En progression'
                : down ? ' · En recul' : report.items.some(item => item.count) ? ' · Stable' : ' · Sans comparaison';
        }
        button.title = label;
        button.setAttribute('aria-label', label);
        button.replaceChildren(A0Icons.icon(icon));
    }

    let sessionRender = 0;
    A.renderSession = async function renderSession() {
        const generation = ++sessionRender;
        const key = A.ymd(A.activeDate);
        const stale = () => generation !== sessionRender || key !== A.ymd(A.activeDate);
        const { todayLabel, sessionList } = assertRefs();
        if (refs.analysisDate !== key) {
            refs.analysisDate = key;
            updateAnalysisButton(key);
        }
        clearDetailsPopover();
        const [session] = await Promise.all([db.getSession(key), updateSessionNavigation()]);
        if (stale()) return;
        const instructions = await resolveSessionInstructionsText(session);
        if (stale()) return;
        const cards = document.createDocumentFragment();
        const history = {};
        for (const exercise of session?.exercises || []) {
            const structure = listCard.createStructure({
                cardClass: 'exercise-card--full-sets'
            });
            const { card, start, body } = structure;
            const exerciseInstanceId = exercise.id || exercise.exercise_id;
            card.dataset.exerciseId = exerciseInstanceId;
            const superset = Array.isArray(session.supersets)
                ? session.supersets.find((item) => Array.isArray(item.exerciseIds) && item.exerciseIds.includes(exerciseInstanceId))
                : null;
            if (superset?.color) {
                card.style.border = `2px solid ${superset.color}`;
            }
            start.classList.add('list-card__start--solo');

            const exerciseName = exercise.exercise_name || 'Exercice';

            const name = document.createElement('div');
            name.className = 'element exercise-card-name';
            name.textContent = A.components.listCard.exerciseTitle(exerciseName);
            name.addEventListener('click', (event) => {
                event.stopPropagation();
                if (!exercise.exercise_id) {
                    return;
                }
                setSessionScrollTarget(exerciseInstanceId);
                void A.openExecEdit({
                    currentId: exerciseInstanceId,
                    callerScreen: 'screenSessions',
                    initialTab: 'exec'
                });
            });
            const titleRow = document.createElement('div');
            titleRow.className = 'exercise-card-title-row';
            titleRow.appendChild(name);
            const sets = Array.isArray(exercise.sets) ? [...exercise.sets] : [];
            sets.sort((a, b) => (a?.pos ?? 0) - (b?.pos ?? 0));
            const meta =
                typeof A.buildSessionExerciseMeta === 'function'
                    ? await A.buildSessionExerciseMeta(exercise, sets, { dateKey: key, history })
                    : { goalsByPos: new Map(), activeHistoryLabel: 'Historique', activeHistorySets: [] };
            if (stale()) return;
            const detailsButton = document.createElement('button');
            detailsButton.type = 'button';
            detailsButton.className = 'exercise-card-menu-button';
            detailsButton.append(A0Icons.icon('Info', 21));
            detailsButton.setAttribute('aria-label', "Afficher les instructions et commentaires de l'exercice");
            detailsButton.addEventListener('click', (event) => {
                event.stopPropagation();
                const instructions = typeof exercise.instructions_routine_exercice === 'string'
                    ? exercise.instructions_routine_exercice.trim()
                    : '';
                const comments = typeof exercise.comments_session_exercice === 'string'
                    ? exercise.comments_session_exercice.trim()
                    : '';
                showDetailsPopover(detailsButton, instructions, comments, exercise.is_asymmetric,
                    A.effectiveTrainingType({ training_type: refs.sessionTrainingType?.value ?? session.training_type }, exercise), exercise.stop_reason);
            });
            titleRow.append(detailsButton);
            const setsWrapper = document.createElement('div');
            setsWrapper.className = 'session-card-sets';
            await renderSessionCardSets({ exercise, setsWrapper, dateKey: key, meta });
            body.append(titleRow, setsWrapper);

            card.setAttribute('aria-label', exerciseName);
            attachSessionCardPressHandlers(card);

            cards.appendChild(card);
        }
        if (stale()) return;
        todayLabel.textContent = A.fmtUI(A.activeDate);
        A.updateSessionTabDisplay?.();
        updateSessionEditButtons(session);
        updateSessionCommentsPreview(session);
        updateSessionInstructionsPreview(instructions);
        A.populateTrainingLocationSelect(refs.sessionLocation, session?.location);
        A.populateTrainingTypeSelect(refs.sessionTrainingType, session?.training_type);
        updateSessionDurationPreview(session);
        if (!cards.childElementCount) {
            const empty = document.createElement('div');
            empty.className = 'empty';
            empty.textContent = 'Aucun exercice pour cette date.';
            cards.appendChild(empty);
        }
        sessionList.replaceChildren(cards);
        // Les cartes ont déjà chargé les séances antérieures de cette date.
        const hasResults = session?.exercises?.some(ex => ex.sets?.some(set => set?.done === true));
        updateAnalysisButton(key, hasResults && key <= A.ymd(A.today())
            ? A.stats.sessionReport(session, history.entries || [], key) : null);
        restoreSessionScroll();
    };

    async function renderSessionCardSets({ exercise, setsWrapper, dateKey, meta: providedMeta = null }) {
        if (!exercise || !setsWrapper) {
            return;
        }
        const exerciseInstanceId = exercise.id || exercise.exercise_id;
        setsWrapper.innerHTML = '';
        const sets = Array.isArray(exercise.sets) ? [...exercise.sets] : [];
        sets.sort((a, b) => (a?.pos ?? 0) - (b?.pos ?? 0));
        const meta =
            providedMeta
            || (typeof A.buildSessionExerciseMeta === 'function'
                ? await A.buildSessionExerciseMeta(exercise, sets, { dateKey })
                : { goalsByPos: new Map(), medalsByPos: new Map(), activeHistorySets: [], activeHistoryLabel: 'Historique' });
        if (sets.length) {
            sets.forEach((set, index) => {
                const pos = set?.pos ?? index + 1;
                const openWithFocus = (field) => {
                    setSessionScrollTarget(exerciseInstanceId);
                    void A.openExecEdit({
                        currentId: exerciseInstanceId,
                        callerScreen: 'screenSessions',
                        initialTab: 'session',
                        focusSetIndex: index,
                        focusField: field
                    });
                };
                setsWrapper.appendChild(A.components.setRow.card(set, index, {
                    info: meta?.historyByPos?.get(pos) ?? meta?.goalsByPos?.get(pos),
                    open: openWithFocus
                }));
            });
        }
        const statsLine = document.createElement('div');
        statsLine.className = 'exercise-card-stats';
        const weightUnit = exercise?.weight_unit === 'imperial' ? 'lb' : 'kg';
        renderExerciseStatsLine(statsLine, sets, meta?.activeHistoryLabel, weightUnit);
        setsWrapper.appendChild(statsLine);
        const addSetButton = document.createElement('button');
        addSetButton.type = 'button';
        addSetButton.className = 'btn minor btn-add full session-card-add-set';
        addSetButton.textContent = 'Série';
        addSetButton.setAttribute('aria-label', 'Ajouter une série');
        addSetButton.addEventListener('click', (event) => {
            event.stopPropagation();
            void addSetToSessionExercise(exerciseInstanceId);
        });
        setsWrapper.appendChild(addSetButton);
        listCard.bindSetAreaFallback(setsWrapper);
    }

    async function updateSessionExerciseCard(exercise, dateKey) {
        const { sessionList, screenSessions } = ensureRefs();
        const exerciseInstanceId = exercise?.id || exercise?.exercise_id;
        if (!exercise || !exerciseInstanceId || !sessionList || screenSessions?.hidden) {
            return false;
        }
        const card = sessionList.querySelector(`[data-exercise-id="${CSS.escape(exerciseInstanceId)}"]`);
        if (!card) {
            return false;
        }
        const setsWrapper = card.querySelector('.session-card-sets');
        if (!setsWrapper) {
            return false;
        }
        const sets = Array.isArray(exercise?.sets) ? [...exercise.sets] : [];
        sets.sort((a, b) => (a?.pos ?? 0) - (b?.pos ?? 0));
        const meta =
            typeof A.buildSessionExerciseMeta === 'function'
                ? await A.buildSessionExerciseMeta(exercise, sets, { dateKey })
                : { goalsByPos: new Map(), medalsByPos: new Map(), activeHistorySets: [], activeHistoryLabel: 'Historique' };
        await renderSessionCardSets({ exercise, setsWrapper, dateKey, meta });
        A.components.setRow.added(setsWrapper.querySelectorAll('.set-row')[sets.length - 1]);
        return true;
    }

    async function addSetToSessionExercise(exerciseId) {
        if (!exerciseId) {
            return;
        }
        const dateKey = A.ymd(A.activeDate);
        const session = await ensureSessionForDate(A.activeDate);
        if (!session?.exercises?.length) {
            return;
        }
        const exercise = session.exercises.find((item) => item.id === exerciseId);
        if (!exercise) {
            return;
        }
        const sets = Array.isArray(exercise.sets) ? exercise.sets : [];
        const previous = sets.length ? sets[sets.length - 1] : null;
        const preferredValues = await A.preferences.resolveNewSet(exercise.exercise_id, sets, dateKey);
        const now = new Date().toISOString();
        const newSet = {
            pos: sets.length + 1,
            ...preferredValues,
            done: false,
            date: now,
            time: previous?.time ?? null,
            distance: previous?.distance ?? null,
            setType: null
        };
        const updatedSets = [...sets, newSet];
        exercise.sets = normalizeSessionSets(updatedSets, {
            sessionId: session.id,
            exerciseName: exercise.exercise_name,
            exerciseId: exercise.exercise_id,
            date: session.date
        });
        await db.saveSession(session);
        if (!(await updateSessionExerciseCard(exercise, dateKey))) {
            await A.renderSession();
        }
    }

    A.reorderSessionExercises = async function reorderSessionExercises(order) {
        if (!Array.isArray(order) || !order.length) {
            return;
        }
        const dateKey = A.ymd(A.activeDate);
        const session = await db.getSession(dateKey);
        if (!session?.exercises?.length) {
            return;
        }
        const byId = new Map(session.exercises.map((item) => [item.exercise_id, item]));
        const reordered = [];
        order.forEach((id) => {
            const match = byId.get(id);
            if (match) {
                reordered.push(match);
            }
        });
        session.exercises.forEach((item) => {
            if (!reordered.includes(item)) {
                reordered.push(item);
            }
        });
        reordered.forEach((item, index) => {
            item.sort = index + 1;
        });
        session.exercises = reordered;
        await db.saveSession(session);
    };

    /**
     * Ajoute des exercices sélectionnés à la séance courante.
     * @param {string[]} ids Identifiants d'exercice.
     * @returns {Promise<void>} Promesse résolue après sauvegarde.
     */
    A.addExercisesToCurrentSession = async function addExercisesToCurrentSession(ids) {
        if (!Array.isArray(ids) || !ids.length) {
            return;
        }

        const dateKey = A.ymd(A.activeDate);
        await pendingSessionMetadata;
        const session = (await db.getSession(dateKey)) || createSession(A.activeDate);
        const existing = new Set((session.exercises || []).map((exercise) => exercise.exercise_id));
        let firstAddedId = null;

        for (const id of ids) {
            if (existing.has(id)) {
                continue;
            }
            const exercise = await db.get('exercises', id);
            if (!exercise) {
                continue;
            }
            const created = createSessionExercise({
                date: session.date,
                sessionId: session.id,
                exerciseId: exercise.id,
                exerciseName: exercise.name || 'Exercice',
                routineInstructions: '',
                comments: '',
                isRoutine: false,
                routineId: '',
                routineName: '',
                sort: (session.exercises?.length || 0) + 1,
                sets: []
            });
            if (!firstAddedId) {
                firstAddedId = created.id;
            }
            session.exercises.push(created);
        }

        await db.saveSession(session);
        if (firstAddedId) {
            sessionScrollState.targetExerciseId = firstAddedId;
            sessionScrollState.pendingRestore = true;
        }
        await A.renderWeek();
        await A.renderSession();
    };

    /**
     * Ajoute une routine complète à la séance courante.
     * @param {string} routineId Identifiant de routine.
     * @returns {Promise<void>} Promesse résolue après sauvegarde.
     */
    A.addRoutineToSession = async function addRoutineToSession(routineIds, options = {}) {
        const ids = Array.isArray(routineIds) ? routineIds : [routineIds];
        const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
        if (!uniqueIds.length) {
            return;
        }

        const mode = ['rpe', 'previous'].includes(options.mode) ? options.mode : 'template';
        const modifiers = normalizeRoutineAddModifiers(options?.modifiers);
        const dateKey = A.ymd(A.activeDate);
        await pendingSessionMetadata;
        const session = (await db.getSession(dateKey)) || createSession(A.activeDate);
        const existingIds = new Set((session.exercises || []).map((exercise) => exercise.exercise_id));
        let firstAddedId = null;
        const sessionDates = ['rpe', 'previous'].includes(mode)
            ? (await db.listSessionDatesWithActivity?.()) || await db.listSessionDates()
            : [];
        const ormMeanCache = new Map();
        const previousSetsCache = new Map();

        for (const routineId of uniqueIds) {
            const routine = await db.get('routines', routineId);
            if (!routine) {
                continue;
            }
            session.location = A.normalizeTrainingLocation(session.location) || A.normalizeTrainingLocation(routine.location);
            session.training_type = A.normalizeTrainingType(session.training_type) || A.normalizeTrainingType(routine.training_type);
            appendRoutineNameToSessionComments(session, routine.name || 'Routine');
            for (const move of routine.moves) {
                if (existingIds.has(move.exerciseId)) {
                    continue;
                }
                existingIds.add(move.exerciseId);
                const ormMean = mode === 'rpe'
                    ? await resolveExerciseOrmMean(move.exerciseId, dateKey, sessionDates, ormMeanCache)
                    : null;
                const previousSets = mode === 'previous'
                    ? await resolveExercisePreviousSets(move.exerciseId, dateKey, sessionDates, previousSetsCache)
                    : null;
                const created = createSessionExercise({
                    date: session.date,
                    sessionId: session.id,
                    exerciseId: move.exerciseId,
                    exerciseName: move.exerciseName,
                    routineInstructions: typeof move.instructions_routine_exercice === 'string'
                        ? move.instructions_routine_exercice
                        : typeof move.instructions === 'string'
                            ? move.instructions
                            : '',
                    comments: '',
                    isRoutine: true,
                    routineId: routine.id,
                    routineName: routine.name || 'Routine',
                    sort: session.exercises.length + 1,
                    sets: applyRoutineAddModifiers(
                        buildRoutineSessionSets(move.sets, mode, ormMean, previousSets),
                        modifiers
                    )
                });
                if (!firstAddedId) {
                    firstAddedId = created.id;
                }
                session.exercises.push(created);
            }
        }

        await db.saveSession(session);
        if (firstAddedId) {
            sessionScrollState.targetExerciseId = firstAddedId;
            sessionScrollState.pendingRestore = true;
        }
        await A.renderWeek();
        await A.renderSession();
    };

    async function resolveRoutineAddMode() {
        const {
            dlgRoutineAddMode,
            routineAddModeTemplate,
            routineAddModeRpe,
            routineAddModePrevious,
            routineAddModeModifiers
        } = ensureRefs();
        if (!dlgRoutineAddMode || !routineAddModeTemplate || !routineAddModeRpe || !routineAddModePrevious) {
            return null;
        }
        routineAddModeTemplate.checked = true;
        routineAddModeRpe.checked = false;
        routineAddModePrevious.checked = false;

        const modifierState = {
            reps: 0,
            weight: 0,
            rpe: 0,
            sets: 0
        };
        renderRoutineAddModeModifierControls(routineAddModeModifiers, modifierState);

        // Les trois radios de même nom gèrent déjà le choix exclusif.
        const modal = A.components.modalDialog.bind(dlgRoutineAddMode);
        return new Promise(resolve => {
            dlgRoutineAddMode.addEventListener('close', () => {
                resolve(dlgRoutineAddMode.returnValue === 'confirm' ? {
                    mode: routineAddModePrevious.checked ? 'previous' : routineAddModeRpe.checked ? 'rpe' : 'template',
                    modifiers: normalizeRoutineAddModifiers(modifierState)
                } : null);
            }, { once: true });
            modal.open();
        });
    }
    A.resolveRoutineAddMode = resolveRoutineAddMode;

    function renderRoutineAddModeModifierControls(container, stateMap) {
        if (!container) {
            return;
        }
        container.innerHTML = '';
        ROUTINE_ADD_MODIFIER_OPTIONS.forEach((option) => {
            container.appendChild(
                createRoutineAddModeMetricControl({
                    label: option.label,
                    metric: option.value,
                    type: option.type,
                    value: stateMap[option.value] ?? 0,
                    onSelect: (nextValue) => {
                        stateMap[option.value] = normalizeRoutineAddModifierValue(option.value, nextValue);
                    }
                })
            );
        });
    }

    function createRoutineAddModeMetricControl({ label, metric, type, value, onSelect }) {
        return A.components.controls.metricControl({
            label, value, onSelect,
            options: type === 'percent' ? ROUTINE_ADD_PERCENT_VALUES : ROUTINE_ADD_ABSOLUTE_VALUES,
            normalize: n => normalizeRoutineAddModifierValue(metric, n),
            format: n => formatRoutineAddModifierDisplay(metric, n)
        });
    }

    function formatRoutineAddModifierDisplay(metric, value) {
        const numeric = Number(value);
        const safeValue = Number.isFinite(numeric) ? numeric : 0;
        if (metric === 'reps' || metric === 'weight') {
            if (safeValue === 0) {
                return '0%';
            }
            return `${safeValue > 0 ? '+' : ''}${safeValue}%`;
        }
        if (safeValue === 0) {
            return '0';
        }
        return `${safeValue > 0 ? '+' : ''}${safeValue}`;
    }

    function normalizeRoutineAddModifierValue(metric, value) {
        const numeric = Number(value);
        if (!Number.isFinite(numeric)) {
            return 0;
        }
        if (metric === 'reps' || metric === 'weight') {
            return Math.round(numeric * 10) / 10;
        }
        return Math.round(numeric);
    }

    function normalizeRoutineAddModifiers(modifiers) {
        const source = modifiers && typeof modifiers === 'object' ? modifiers : {};
        return {
            reps: normalizeRoutineAddModifierValue('reps', source.reps),
            weight: normalizeRoutineAddModifierValue('weight', source.weight),
            rpe: normalizeRoutineAddModifierValue('rpe', source.rpe),
            sets: normalizeRoutineAddModifierValue('sets', source.sets)
        };
    }

    function applyRoutineAddModifiers(sets, modifiers) {
        const sourceSets = Array.isArray(sets) ? sets : [];
        const normalized = normalizeRoutineAddModifiers(modifiers);
        const baseSets = sourceSets.map((set, index) => ({
            ...set,
            pos: index + 1
        }));

        let nextSets = baseSets;
        if (normalized.sets < 0) {
            const removeCount = Math.min(baseSets.length, Math.abs(normalized.sets));
            nextSets = baseSets.slice(0, Math.max(0, baseSets.length - removeCount));
        } else if (normalized.sets > 0) {
            nextSets = baseSets.slice();
            const fallback = baseSets.length ? baseSets[baseSets.length - 1] : {
                ...A.preferences.getSetDefaults(), done: false
            };
            for (let index = 0; index < normalized.sets; index += 1) {
                const source = nextSets.length ? nextSets[nextSets.length - 1] : fallback;
                nextSets.push({ ...source });
            }
        }

        return nextSets.map((set, index) => {
            const nextSet = {
                ...set,
                pos: index + 1
            };

            const baseRpe = Number(nextSet.rpe);
            if (Number.isFinite(baseRpe)) {
                const adjustedRpe = baseRpe + normalized.rpe;
                nextSet.rpe = Math.min(10, Math.max(5, adjustedRpe));
            }

            if (normalized.reps !== 0) {
                const baseReps = nextSet.reps == null ? NaN : Number(nextSet.reps);
                if (Number.isFinite(baseReps)) {
                    const adjustedReps = baseReps * (1 + (normalized.reps / 100));
                    nextSet.reps = Math.max(0, normalized.reps > 0 ? Math.ceil(adjustedReps - 1e-9) : Math.floor(adjustedReps + 1e-9));
                }
            }

            if (normalized.weight !== 0) {
                const baseWeight = nextSet.weight == null ? NaN : Number(nextSet.weight);
                if (Number.isFinite(baseWeight)) {
                    const adjustedWeight = baseWeight * (1 + (normalized.weight / 100));
                    nextSet.weight = Math.max(0, (normalized.weight > 0 ? Math.ceil(adjustedWeight * 2 - 1e-9) : Math.floor(adjustedWeight * 2 + 1e-9)) / 2);
                }
            }

            return nextSet;
        });
    }

    function buildRoutineSessionSets(templateSets, mode, ormMean, previousSets) {
        const sourceSets = mode === 'previous' && Array.isArray(previousSets) && previousSets.length
            ? previousSets
            : templateSets;
        return (Array.isArray(sourceSets) ? sourceSets : []).map((set, index) => {
            const templateSet = Array.isArray(templateSets) ? templateSets[index] || {} : {};
            return {
                pos: set.pos ?? index + 1,
                reps: set.reps ?? templateSet.reps ?? null,
                weight: mode === 'rpe'
                    ? resolveRoutineSetWeight(ormMean, templateSet)
                    : mode === 'previous'
                        ? set.weight ?? null
                        : null,
                rpe: mode === 'previous' ? templateSet.rpe ?? set.rpe ?? null : set.rpe ?? null,
                rest: mode === 'previous' ? templateSet.rest ?? set.rest ?? null : set.rest ?? null,
                done: false
            };
        });
    }

    async function resolveExercisePreviousSets(exerciseId, dateKey, sessionDates, cache) {
        if (!exerciseId || !dateKey) {
            return null;
        }
        if (cache?.has(exerciseId)) {
            return cache.get(exerciseId);
        }
        const dates = (Array.isArray(sessionDates) ? sessionDates : [])
            .map((entry) => entry.date)
            .filter((date) => date && date < dateKey)
            .sort((a, b) => b.localeCompare(a));
        for (const date of dates) {
            const session = await db.getSession(date);
            const exercise = Array.isArray(session?.exercises)
                ? session.exercises.find((item) => item.exercise_id === exerciseId)
                : null;
            if (Array.isArray(exercise?.sets) && exercise.sets.length) {
                const sets = exercise.sets.map((set, index) => ({
                    pos: index + 1,
                    reps: set.reps ?? null,
                    weight: set.weight ?? null,
                    rpe: set.rpe ?? null,
                    rest: set.rest ?? null
                }));
                cache?.set(exerciseId, sets);
                return sets;
            }
        }
        cache?.set(exerciseId, null);
        return null;
    }

    async function resolveExerciseOrmMean(exerciseId, dateKey, sessionDates, cache) {
        if (!exerciseId || !dateKey) {
            return null;
        }
        if (cache?.has(exerciseId)) {
            return cache.get(exerciseId);
        }
        const baseDate = A.parseSessionDate(dateKey);
        const thresholdKey = Number.isNaN(baseDate.getTime())
            ? null
            : A.ymd(A.addDays(baseDate, -35));
        const dates = (Array.isArray(sessionDates) ? sessionDates : [])
            .map((entry) => entry.date)
            .filter((date) => date && date < dateKey)
            .sort((a, b) => b.localeCompare(a));
        let bestRecent = null;
        let lastMean = null;
        for (const date of dates) {
            const session = await db.getSession(date);
            const exercise = Array.isArray(session?.exercises)
                ? session.exercises.find((item) => item.exercise_id === exerciseId)
                : null;
            if (!exercise?.sets?.length) {
                continue;
            }
            const mean = computeSessionOrmMean(exercise.sets);
            if (mean == null) {
                continue;
            }
            if (lastMean == null) {
                lastMean = mean;
            }
            if (thresholdKey && date >= thresholdKey) {
                bestRecent = bestRecent == null ? mean : Math.max(bestRecent, mean);
            }
        }
        const resolved = bestRecent ?? lastMean ?? null;
        cache?.set(exerciseId, resolved);
        return resolved;
    }

    function computeSessionOrmMean(sets) {
        const values = (Array.isArray(sets) ? sets : [])
            .filter((set) => isSetEligibleForOrmMean(set))
            .map((set) => resolveSetOrmValue(set))
            .filter((value) => Number.isFinite(value));
        if (!values.length) {
            return null;
        }
        const total = values.reduce((sum, value) => sum + value, 0);
        return total / values.length;
    }

    function isSetEligibleForOrmMean(set) {
        const rpe = Number(set?.rpe);
        return set?.done === true && Number.isFinite(rpe) && rpe >= (A.getMinTrackedRpe?.() ?? 7);
    }

    function resolveSetOrmValue(set) {
        const ormRpe = Number.isFinite(set?.ormRpe) ? set.ormRpe : null;
        if (ormRpe != null) {
            return ormRpe;
        }
        const orm = Number.isFinite(set?.orm) ? set.orm : null;
        if (orm != null) {
            return orm;
        }
        const weight = Number(set?.weight);
        const reps = Number(set?.reps);
        if (!Number.isFinite(weight) || !Number.isFinite(reps) || reps <= 0) {
            return null;
        }
        if (Number.isFinite(Number(set?.rpe))) {
            return A.calculateOrmWithRpe?.(weight, reps, set?.rpe) ?? null;
        }
        return A.calculateOrm?.(weight, reps) ?? null;
    }

    function resolveRoutineSetWeight(ormMean, set) {
        const baseOrm = ormMean == null ? NaN : Number(ormMean);
        const reps = Number(set?.reps);
        const rpe = Number(set?.rpe);
        if (!Number.isFinite(baseOrm) || !Number.isFinite(reps) || reps <= 0 || !Number.isFinite(rpe)) {
            return null;
        }
        const normalizedRpe = Math.min(9.5, Math.max(0, rpe));
        const repsInReserve = Math.max(0, 9.5 - normalizedRpe);
        const totalReps = reps + repsInReserve;
        const weight = baseOrm / (1 + totalReps / 30);
        if (!Number.isFinite(weight) || weight <= 0) {
            return null;
        }
        return Math.round(weight * 2) / 2;
    }

    /* UTILS */
    function appendRoutineNameToSessionComments(session, routineName) {
        const comments = typeof session?.comments_session_global === 'string'
            ? session.comments_session_global.trimEnd()
            : '';
        session.comments_session_global = comments ? `${comments}\n${routineName}` : routineName;
    }

    A.createExerciseSessionDraft = function createExerciseSessionDraft(date, exercise, existingSession) {
        const session = existingSession || createSession(date);
        const created = createSessionExercise({
            date: session.date, sessionId: session.id, exerciseId: exercise.id,
            exerciseName: exercise.name || 'Exercice', sort: session.exercises.length + 1,
            sets: []
        });
        const ids = new Set(session.exercises.map(item => item.id));
        const baseId = created.id;
        let suffix = 2;
        while (ids.has(created.id)) created.id = baseId + '-' + suffix++;
        session.exercises.push(created);
        return { session, exercise: created };
    };

    function createSession(date) {
        return {
            id: A.sessionId(date),
            date: A.sessionISO(date),
            comments_session_global: '',
            location: null,
            training_type: null,
            instructions_routine_global: '',
            exercises: []
        };
    }

    function createSessionExercise(options = {}) {
        const {
            date,
            sessionId,
            exerciseId,
            exerciseName,
            routineInstructions,
            comments,
            isRoutine,
            routineId,
            routineName,
            sort,
            sets
        } = options;
        const normalizedSets = normalizeSessionSets(sets, { sessionId, exerciseName, exerciseId, date });
        return {
            id: buildSessionExerciseId(sessionId, exerciseName || exerciseId),
            sort,
            exercise_id: exerciseId,
            exercise_name: exerciseName || 'Exercice',
            instructions_routine_exercice: routineInstructions || '',
            comments_session_exercice: comments || '',
            is_asymmetric: false,
            stop_reason: null,
            training_type: null,
            is_routine: Boolean(isRoutine),
            routine_id: routineId || '',
            routine_name: routineName || '',
            date,
            type: exerciseId,
            category: 'weight_reps',
            weight_unit: 'metric',
            distance_unit: 'metric',
            sets: normalizedSets
        };
    }

    function buildSessionExerciseId(sessionId, rawName) {
        const base = slugifyExerciseName(rawName || 'exercice');
        if (!sessionId) {
            return base;
        }
        return `${sessionId}_${base}`;
    }

    function buildSessionSetId(sessionId, rawName, position) {
        const base = slugifyExerciseName(rawName || 'exercice');
        const pos = String(position || 1).padStart(3, '0');
        if (!sessionId) {
            return `${base}_${pos}`;
        }
        return `${sessionId}_${base}_${pos}`;
    }

    function slugifyExerciseName(value) {
        return String(value || '')
            .trim()
            .replace(/['’\s]+/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '') || 'exercice';
    }

    function normalizeSessionSets(sets, context = {}) {
        const list = Array.isArray(sets) ? sets : [];
        const now = new Date().toISOString();
        return list.map((set, index) => {
            const pos = set?.pos ?? index + 1;
            const date = typeof set?.date === 'string' && set.date ? set.date : now;
            return {
                ...set,
                id: buildSessionSetId(context.sessionId, context.exerciseName || context.exerciseId, pos),
                pos,
                date,
                type: context.exerciseId,
                time: set?.time ?? null,
                distance: set?.distance ?? null,
                setType: null
            };
        });
    }
    const dragCtx = {
        active: false,
        card: null,
        handle: null,
        placeholder: null,
        pointerId: null,
        offsetY: 0,
        initialOrder: []
    };

    function makeSessionCardInteractive(card, handle) {
        handle.addEventListener('pointerdown', (event) => startDrag(event, card, handle));
    }

    function startDrag(event, card, handle) {
        if (dragCtx.active) {
            return;
        }
        if (event.button !== 0 && event.pointerType !== 'touch') {
            return;
        }
        event.preventDefault();
        event.stopPropagation();

        const { sessionList } = assertRefs();
        dragCtx.active = true;
        dragCtx.card = card;
        dragCtx.handle = handle;
        dragCtx.pointerId = event.pointerId;
        dragCtx.initialOrder = getSessionOrder(sessionList);

        const rect = card.getBoundingClientRect();
        dragCtx.offsetY = event.clientY - rect.top;
        const placeholder = document.createElement('div');
        placeholder.className = 'session-card-placeholder';
        placeholder.style.height = `${rect.height}px`;
        placeholder.style.width = `${rect.width}px`;
        dragCtx.placeholder = placeholder;

        sessionList.insertBefore(placeholder, card);
        sessionList.appendChild(card);

        card.classList.add('session-card-dragging');
        card.style.width = `${rect.width}px`;
        card.style.height = `${rect.height}px`;
        card.style.position = 'fixed';
        card.style.left = `${rect.left}px`;
        card.style.top = `${rect.top}px`;
        card.style.zIndex = '1000';
        card.style.pointerEvents = 'none';

        if (handle.setPointerCapture) {
            handle.setPointerCapture(event.pointerId);
        }
        handle.addEventListener('pointermove', onDragMove);
        handle.addEventListener('pointerup', onDragEnd);
        handle.addEventListener('pointercancel', onDragCancel);
    }

    function onDragMove(event) {
        if (!dragCtx.active || event.pointerId !== dragCtx.pointerId) {
            return;
        }
        event.preventDefault();

        dragCtx.card.style.top = `${event.clientY - dragCtx.offsetY}px`;

        const { sessionList } = assertRefs();
        const siblings = Array.from(sessionList.children)
            .filter((node) => node !== dragCtx.card && node !== dragCtx.placeholder);

        for (const sibling of siblings) {
            const rect = sibling.getBoundingClientRect();
            if (event.clientY < rect.top + rect.height / 2) {
                if (dragCtx.placeholder !== sibling) {
                    sessionList.insertBefore(dragCtx.placeholder, sibling);
                }
                return;
            }
        }
        sessionList.appendChild(dragCtx.placeholder);
    }

    async function onDragEnd(event) {
        if (!dragCtx.active || event.pointerId !== dragCtx.pointerId) {
            return;
        }
        event.preventDefault();

        await finishDrag(true);
    }

    async function onDragCancel(event) {
        if (!dragCtx.active || event.pointerId !== dragCtx.pointerId) {
            return;
        }
        event.preventDefault();

        await finishDrag(false);
    }

    async function finishDrag(shouldPersist) {
        const { sessionList } = assertRefs();
        const { handle } = dragCtx;

        handle?.removeEventListener('pointermove', onDragMove);
        handle?.removeEventListener('pointerup', onDragEnd);
        handle?.removeEventListener('pointercancel', onDragCancel);
        if (handle?.releasePointerCapture && dragCtx.pointerId != null) {
            handle.releasePointerCapture(dragCtx.pointerId);
        }

        if (dragCtx.placeholder && dragCtx.card) {
            sessionList.insertBefore(dragCtx.card, dragCtx.placeholder);
            dragCtx.placeholder.remove();
        }

        if (dragCtx.card) {
            dragCtx.card.classList.remove('session-card-dragging');
            dragCtx.card.style.position = '';
            dragCtx.card.style.left = '';
            dragCtx.card.style.top = '';
            dragCtx.card.style.width = '';
            dragCtx.card.style.height = '';
            dragCtx.card.style.zIndex = '';
            dragCtx.card.style.pointerEvents = '';
        }

        const newOrder = getSessionOrder(sessionList);
        const initial = dragCtx.initialOrder;

        dragCtx.active = false;
        dragCtx.card = null;
        dragCtx.handle = null;
        dragCtx.placeholder = null;
        dragCtx.pointerId = null;
        dragCtx.offsetY = 0;
        dragCtx.initialOrder = [];

        if (!shouldPersist) {
            await A.renderSession();
            return;
        }

        if (!arraysEqual(initial, newOrder)) {
            await A.reorderSessionExercises(newOrder);
            await A.renderSession();
        }
    }

    function getSessionOrder(container) {
        return Array.from(container.querySelectorAll('.exercise-card'))
            .map((node) => node.dataset.exerciseId)
            .filter(Boolean);
    }

    function arraysEqual(a, b) {
        if (a.length !== b.length) {
            return false;
        }
        return a.every((value, index) => value === b[index]);
    }

    function ensureRefs() {
        if (refsResolved) {
            return refs;
        }
        refs.btnAddExercises = document.getElementById('btnAddExercises');
        refs.btnAddRoutines = document.getElementById('btnAddRoutines');
        refs.btnSessionEditFull = document.getElementById('btnSessionEditFull');
        refs.selectRoutine = document.getElementById('selectRoutine');
        refs.todayLabel = document.getElementById('todayLabel');
        refs.sessionList = document.getElementById('sessionList');
        refs.btnSessionPrev = document.getElementById('btnSessionPrev');
        refs.btnSessionNext = document.getElementById('btnSessionNext');
        refs.btnSessionSettings = document.getElementById('btnSessionSettings');
        refs.btnSessionEdit = document.getElementById('btnSessionEdit');
        refs.screenSessions = document.getElementById('screenSessions');
        refs.sessionContent = refs.screenSessions?.querySelector('.content') || null;
        refs.dlgSessionEditor = document.getElementById('dlgSessionEditor');
        refs.sessionEditorTitle = document.getElementById('sessionEditorTitle');
        refs.sessionEditorClose = document.getElementById('sessionEditorClose');
        refs.sessionEditorCancel = document.getElementById('sessionEditorCancel');
        refs.dlgExecMoveEditor = document.getElementById('dlgExecMoveEditor');
        refs.btnSessionComments = document.getElementById('btnSessionComments');
        refs.sessionLocation = document.getElementById('sessionLocation');
        refs.sessionTrainingType = document.getElementById('sessionTrainingType');
        refs.sessionCommentsPreview = document.getElementById('sessionCommentsPreview');
        refs.sessionDurationPreview = document.getElementById('sessionDurationPreview');
        refs.sessionCommentDurationPreview = document.getElementById('sessionCommentDurationPreview');
        refs.sessionCommentInstructionsPreview = document.getElementById('sessionCommentInstructionsPreview');
        refs.sessionCreateRoutine = document.getElementById('sessionCreateRoutine');
        refs.sessionDelete = document.getElementById('sessionDelete');
        refs.sessionShare = document.getElementById('sessionShare');
        refs.dlgSessionComment = document.getElementById('dlgSessionComment');
        refs.sessionCommentInstructions = document.getElementById('sessionCommentInstructions');
        refs.sessionCommentInput = document.getElementById('sessionCommentInput');
        refs.sessionCommentClose = document.getElementById('sessionCommentClose');
        refs.sessionCommentCancel = document.getElementById('sessionCommentCancel');
        refs.dlgRoutineAddMode = document.getElementById('dlgRoutineAddMode');
        refs.routineAddModeTemplate = document.getElementById('routineAddModeTemplate');
        refs.routineAddModeRpe = document.getElementById('routineAddModeRpe');
        refs.routineAddModePrevious = document.getElementById('routineAddModePrevious');
        refs.routineAddModeModifiers = document.getElementById('routineAddModeModifiers');
        refsResolved = true;
        return refs;
    }

    function wireSessionScrollRestore() {
        const { screenSessions } = ensureRefs();
        if (!screenSessions) {
            return;
        }
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.attributeName !== 'hidden') {
                    return;
                }
                if (screenSessions.hidden) {
                    storeSessionScroll();
                } else {
                    sessionScrollState.pendingRestore = true;
                }
            });
        });
        observer.observe(screenSessions, { attributes: true, attributeFilter: ['hidden'] });
    }

    function getSessionScrollContainer() {
        const { sessionContent, screenSessions } = ensureRefs();
        if (sessionContent) {
            return sessionContent;
        }
        const content = screenSessions?.querySelector('.content') || null;
        refs.sessionContent = content;
        return content;
    }

    function storeSessionScroll() {
        const container = getSessionScrollContainer();
        if (!container) {
            return;
        }
        sessionScrollState.top = container.scrollTop || 0;
        sessionScrollState.pendingRestore = true;
    }

    const SESSION_SCROLL_TOP_GAP_PX = 10;

    function getSessionVisibleTop(container) {
        const containerRect = container.getBoundingClientRect();
        const paddingTop = Number.parseFloat(window.getComputedStyle(container).paddingTop) || 0;
        return containerRect.top + paddingTop;
    }

    function restoreSessionScroll() {
        if (!sessionScrollState.pendingRestore) {
            return;
        }
        const { screenSessions } = ensureRefs();
        const container = getSessionScrollContainer();
        if (!container || screenSessions?.hidden) {
            return;
        }
        let restored = false;
        if (sessionScrollState.targetExerciseId) {
            const target = container.querySelector(
                `[data-exercise-id="${CSS.escape(sessionScrollState.targetExerciseId)}"]`
            );
            if (target) {
                const targetRect = target.getBoundingClientRect();
                const scrollGap = sessionScrollState.targetTopGapPx ?? SESSION_SCROLL_TOP_GAP_PX;
                container.scrollTop += targetRect.top - getSessionVisibleTop(container) - scrollGap;
                restored = true;
            }
            sessionScrollState.targetExerciseId = null;
            sessionScrollState.targetTopGapPx = null;
        }
        if (!restored) {
            container.scrollTop = sessionScrollState.top;
        }
        sessionScrollState.pendingRestore = false;
    }

    A.storeSessionScroll = () => storeSessionScroll();
    A.restoreSessionScroll = () => restoreSessionScroll();
    A.setSessionScrollTarget = (exerciseId, options = {}) => setSessionScrollTarget(exerciseId, options);
    A.ensureSessionCardInView = (exerciseId) => {
        if (!exerciseId) {
            return false;
        }
        const container = getSessionScrollContainer();
        if (!container) {
            return false;
        }
        const target = container.querySelector(`[data-exercise-id="${CSS.escape(exerciseId)}"]`);
        if (!target) {
            return false;
        }
        const containerRect = container.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        const targetTopLimit = getSessionVisibleTop(container) + SESSION_SCROLL_TOP_GAP_PX;
        if (targetRect.top < targetTopLimit) {
            container.scrollTop += targetRect.top - targetTopLimit;
        } else if (targetRect.bottom > containerRect.bottom) {
            container.scrollTop += targetRect.bottom - containerRect.bottom;
        }
        return true;
    };

    function assertRefs() {
        ensureRefs();
        const required = ['todayLabel', 'sessionList'];
        const missing = required.filter((key) => !refs[key]);
        if (missing.length) {
            throw new Error(`ui-session.js: références manquantes (${missing.join(', ')})`);
        }
        return refs;
    }

    function wireAddExercisesButton() {
        const { btnAddExercises } = refs;
        btnAddExercises?.addEventListener('click', () => {
            A.openExercises({
                mode: 'add',
                callerScreen: 'screenSessions',
                onAdd: async (ids) => {
                    await A.addExercisesToCurrentSession(ids);
                }
            });
        });
    }

    function wireAddRoutinesButton() {
        const { btnAddRoutines } = refs;
        btnAddRoutines?.addEventListener('click', async () => {
            const preselectedIds = await A.getPlannedRoutineIds?.(A.activeDate);
            A.openRoutineList({
                mode: 'add',
                callerScreen: 'screenSessions',
                preselectedIds,
                onAdd: async (ids) => {
                    const options = await resolveRoutineAddMode();
                    if (!options) {
                        return;
                    }
                    await A.addRoutineToSession(ids, options);
                }
            });
        });
    }

    function wireSessionNavigation() {
        const { btnSessionPrev, btnSessionNext, btnSessionSettings } = refs;
        setSessionNeighbors = A.components.controls.sequence(btnSessionPrev, btnSessionNext, goToSessionDate);
        if (btnSessionSettings) {
            btnSessionSettings.addEventListener('click', () => {
                A.openSettings?.();
            });
        }
    }

    function renderSessionReport(host, report, date) {
        const node = (tag, cls, text = '') => {
            const el = document.createElement(tag);
            el.className = cls;
            el.textContent = text;
            return el;
        };
        const number = n => n == null ? '—' : n.toLocaleString('fr-FR',{maximumFractionDigits:1});
        const diff = (value, prior, unit = '') => {
            if (value == null || prior == null) return '';
            const d = (Math.round(value*10)-Math.round(prior*10))/10;
            return d === 0 ? ' (stable)' : ' (' + (d>0?'+':'') + number(d) + unit + ')';
        };
        const {items,metrics,records,conclusion} = report;
        host.replaceChildren();
        const summary = node('div','stats-chart-card analysis-card analysis-summary');
        summary.append(node('strong','analysis-title',formatSessionDateLabel(date)));
        host.append(summary);
        if (!items.length) {
            summary.append(node('span','analysis-note','Aucune série réalisée avec un RPE ≥ ' + number(A.getMinTrackedRpe()) + ' à cette date.'));
            return;
        }
        const totals = node('div','report-totals');
        for (const [label,value] of [['exercice'+(items.length>1?'s':''),items.length],['record'+(records>1?'s':''),records],
            ['série'+(metrics.setCount>1?'s efficaces':' efficace'),metrics.setCount],['RPE moyen',number(metrics.avgRpe)]]) {
            const fact = node('span','analysis-note',label);
            fact.prepend(node('strong','analysis-title',value + ' '));
            totals.append(fact);
        }
        const volumes = new Map();
        for (const item of items) {
            if (item.metrics.weight != null) volumes.set(item.unit,(volumes.get(item.unit) || 0) + item.metrics.volume);
        }
        summary.append(totals);
        if (volumes.size) {
            const loads = [...volumes].map(([unit,value]) => number(value)+' '+unit);
            summary.append(node('span','analysis-note','Volume · ' + loads.join(' et ')));
        }
        summary.append(node('span','analysis-note','Séries efficaces uniquement · RPE ≥ ' + number(A.getMinTrackedRpe())),
            node('span','analysis-change',listCard.exerciseTitle(conclusion)));
        const badges = A.getSessionMedalIconMap();
        items.forEach((item,index) => {
            const card = node('article','stats-chart-card analysis-card');
            const button = node('button','');
            const title = node('span','analysis-summary');
            const heading = node('strong','analysis-title',listCard.exerciseTitle(item.name));
            const status = node('span','analysis-note',item.status);
            if (item.count) status.append(' · ' + item.up + '/' + item.count + ' en hausse');
            title.append(heading,status);
            for (const record of item.records) {
                const medal = badges[record.key];
                const line = node('span','report-medal analysis-change');
                const detail = record.key === 'reps' ? 'Rép. à ' + number(record.weight) + ' ' + item.unit
                    : record.key === 'orm' ? '1RM' : 'Charge';
                const unit = record.key === 'reps' ? '' : ' ' + item.unit;
                line.append(A0Icons.icon(medal.icon,16), 'Record ' + detail + ' · ' + number(record.value) + unit +
                    diff(record.value,record.prior,unit));
                title.append(line);
            }
            const panel = node('div','');
            panel.id = host.id + '-exercise-' + index;
            const fold = open => {
                panel.hidden = !open;
                A.components.controls.disclosure(button,panel.id,open,title);
            };
            fold(false);
            button.onclick = () => fold(panel.hidden);
            const {metrics:m,before,unit} = item;
            if (before) panel.append(node('p','analysis-note','Comparaison avec le ' + A.fmtUI(item.date)));
            function detail(label, value) {
                const line = node('div','analysis-line analysis-note');
                line.append(node('span','',label),node('strong','',value));
                panel.append(line);
            }
            detail('Séries efficaces', m.setCount + diff(m.setCount,before?.setCount));
            if (m.orm != null) detail('1RM estimé',number(m.orm)+' '+unit+diff(m.orm,before?.orm,' '+unit));
            if (m.weight != null) detail('Volume',number(m.volume)+' '+unit+diff(m.volume,before?.volume,' '+unit));
            detail('RPE moyen',number(m.avgRpe)+diff(m.avgRpe,before?.avgRpe));
            const performance = set => {
                if (set.reps > 0) return (set.weight > 0 ? number(+set.weight)+' '+unit+' × ' : '') + set.reps + ' rép.';
                if (set.time > 0) return number(+set.time)+' s';
                if (set.distance > 0) return 'Distance ' + number(+set.distance);
                return '—';
            };
            panel.append(node('p','analysis-note',before ? 'Séries efficaces · précédente → actuelle' : 'Séries efficaces'));
            item.rows.forEach(({set,prior,change}) => {
                const text = (prior ? performance(prior)+' → ' : '') + performance(set);
                const marker = change === 1 ? ' ↑' : change === -1 ? ' ↓' : change === 0 ? ' =' : '';
                detail('N° '+set.rank,text + marker);
            });
            card.append(button,panel);
            host.append(card);
        });
    }
    A.components.renderSessionReport = renderSessionReport;

    function wireSessionEditor() {
        const {
            btnSessionEdit,
            btnSessionEditFull,
            dlgSessionEditor,
            sessionEditorClose,
            sessionEditorCancel,
            sessionCreateRoutine,
            sessionDelete,
            sessionShare
        } = ensureRefs();
        if ((!btnSessionEdit && !btnSessionEditFull) || !dlgSessionEditor) {
            return;
        }

        const closeSessionEditorDialog = () => {
            if (A.closeDialog) {
                A.closeDialog(dlgSessionEditor);
            } else {
                dlgSessionEditor.close();
            }
        };

        btnSessionEdit?.addEventListener('click', () => {
            void openSessionEditor();
        });

        btnSessionEditFull?.addEventListener('click', () => {
            void openSessionEditor();
        });

        dlgSessionEditor.addEventListener('click', (event) => {
            if (event.target !== dlgSessionEditor) {
                return;
            }
            closeSessionEditorDialog();
        });

        sessionEditorClose?.addEventListener('click', () => {
            closeSessionEditorDialog();
        });

        sessionEditorCancel?.addEventListener('click', () => {
            closeSessionEditorDialog();
        });

        sessionCreateRoutine?.addEventListener('click', () => {
            closeSessionEditorDialog();
            void createRoutineFromSession();
        });

        sessionDelete?.addEventListener('click', () => {
            closeSessionEditorDialog();
            void deleteSessionFromEditor();
        });

        const reportDialog = document.getElementById('dlgSessionAnalysis');
        const reportBody = document.getElementById('sessionAnalysisBody');
        const reportController = A.components.modalDialog.bind(reportDialog,{autoSave:true});
        let request = 0;
        document.getElementById('sessionAnalysis').onclick = async () => {
            const generation = ++request;
            const date = new Date(A.activeDate);
            const key = A.ymd(date);
            if (key > A.ymd(A.today())) return;
            reportBody.textContent = 'Analyse en cours…';
            reportController.open();
            try {
                await A.waitForSessionMetadata?.();
                const [session, history] = await Promise.all([db.getSession(key), db.listSessionDates({includeSessions:true})]);
                if (!reportDialog.open || generation !== request) return;
                renderSessionReport(reportBody,A.stats.sessionReport(session || {},history,key),date);
            } catch (error) {
                if (generation === request) reportBody.textContent = 'Impossible de lire la séance. Réessaie depuis l’en-tête.';
                console.error(error);
            }
        };
        sessionShare?.addEventListener('click', () => {
            closeSessionEditorDialog();
            void A.openShareSessionsDialog?.();
        });
    }

    function wireSessionComments() {
        const { btnSessionComments, dlgSessionComment } = ensureRefs();
        if (!btnSessionComments || !dlgSessionComment) return;
        btnSessionComments.addEventListener('click', () => void openSessionCommentDialog());
        A.components.modalDialog.bind(dlgSessionComment, {
            onConfirm: saveSessionCommentDialog,
            onClose: () => { sessionCommentState.session = null; sessionCommentState.isNew = false; }
        });
    }

    let setSessionNeighbors;
    async function updateSessionNavigation() {
        const { btnSessionPrev, btnSessionNext } = ensureRefs();
        if (!btnSessionPrev && !btnSessionNext) {
            return;
        }
        const dates = await getSessionActivityDates();
        const dateKey = A.ymd(A.activeDate);
        const previous = getPreviousDate(dates, dateKey);
        const next = getNextDate(dates, dateKey);

        setSessionNeighbors?.(previous, next);
    }

    async function getSessionActivityDates() {
        const sessions = typeof db.listSessionDatesWithActivity === 'function'
            ? await db.listSessionDatesWithActivity()
            : await db.listSessionDates();
        return sessions
            .map((entry) => entry.date)
            .filter(Boolean)
            .sort((a, b) => a.localeCompare(b));
    }

    function getPreviousDate(dates, currentKey) {
        if (!Array.isArray(dates) || !currentKey) {
            return null;
        }
        const earlier = dates.filter((date) => date < currentKey);
        return earlier.length ? earlier[earlier.length - 1] : null;
    }

    function getNextDate(dates, currentKey) {
        if (!Array.isArray(dates) || !currentKey) {
            return null;
        }
        return dates.find((date) => date > currentKey) || null;
    }

    function parseDateKey(dateKey) {
        if (!dateKey || typeof dateKey !== 'string') {
            return null;
        }
        const [year, month, day] = dateKey.split('-').map((value) => Number.parseInt(value, 10));
        if (!year || !month || !day) {
            return null;
        }
        return new Date(year, month - 1, day, 12);
    }

    async function goToSessionDate(dateKey) {
        if (!dateKey) {
            return;
        }
        const targetDate = parseDateKey(dateKey);
        if (!(targetDate instanceof Date) || Number.isNaN(targetDate.getTime())) {
            return;
        }
        A.activeDate = targetDate;
        A.currentAnchor = A.startOfWeek(A.activeDate);
        await A.populateRoutineSelect();
        await A.renderWeek();
        await A.renderSession();
    }

    function updateSessionEditButtons(session) {
        const { btnSessionEditFull } = ensureRefs();
        if (!btnSessionEditFull) {
            return;
        }
        btnSessionEditFull.hidden = false;
        btnSessionEditFull.setAttribute('aria-hidden', 'false');
    }

    function hasSessionSets(session) {
        const exercises = Array.isArray(session?.exercises) ? session.exercises : [];
        return exercises.some((exercise) => Array.isArray(exercise?.sets) && exercise.sets.length > 0);
    }

    async function openSessionEditor() {
        const { dlgSessionEditor, sessionEditorTitle, sessionCreateRoutine } = ensureRefs();
        if (!dlgSessionEditor) {
            return;
        }
        const date = A.activeDate;
        if (sessionEditorTitle) {
            sessionEditorTitle.textContent = formatSessionDateLabel(date);
        }
        const session = await ensureSessionForDate(date);
        sessionEditorState.session = session;
        if (sessionCreateRoutine) {
            const hasExercises = Array.isArray(session.exercises) && session.exercises.length > 0;
            sessionCreateRoutine.disabled = !hasExercises;
        }
        A.components.modalDialog.show(dlgSessionEditor);
    }

    async function ensureSessionForDate(date) {
        const key = A.ymd(date);
        let session = await db.getSession(key);
        if (!session) {
            session = createSession(date);
            await db.saveSession(session);
            if (typeof A.renderWeek === 'function') {
                await A.renderWeek();
            }
        }
        return session;
    }

    async function openSessionCommentDialog() {
        const { dlgSessionComment, sessionCommentInput, sessionCommentInstructions } = ensureRefs();
        if (!dlgSessionComment || !sessionCommentInput || !sessionCommentInstructions) {
            return;
        }
        if (dlgSessionComment.open) return;
        const date = A.activeDate;
        const existing = await db.getSession(A.ymd(date));
        const session = existing || createSession(date);
        sessionCommentState.session = session;
        sessionCommentState.isNew = !existing;
        sessionCommentInput.value = session.comments_session_global || '';
        const instructions = await resolveSessionInstructionsText(session);
        updateSessionInstructionsPreview(instructions);
        A.components.modalDialog.open(dlgSessionComment);
    }

    async function saveSessionCommentDialog() {
        const { sessionCommentInput } = ensureRefs();
        const session = sessionCommentState.session;
        if (!session) return false;
        const updated = { ...session, comments_session_global: sessionCommentInput.value };
        // Opening or cancelling a comment on an empty day must not create a session.
        if (sessionCommentState.isNew && !updated.comments_session_global.trim()) return;
        await db.saveSession(updated);
        updateSessionCommentsPreview(updated);
        if (sessionCommentState.isNew && typeof A.renderWeek === 'function') void A.renderWeek();
    }

    function updateSessionCommentsPreview(session) {
        const { sessionCommentsPreview } = ensureRefs();
        if (!sessionCommentsPreview) {
            return;
        }
        const comment = typeof session?.comments_session_global === 'string'
            ? session.comments_session_global.trim()
            : '';
        sessionCommentsPreview.textContent = comment;
        sessionCommentsPreview.dataset.empty = comment ? 'false' : 'true';
    }

    function updateSessionDurationPreview(session) {
        const {
            sessionDurationPreview,
            sessionCommentDurationPreview
        } = ensureRefs();
        if (!sessionDurationPreview && !sessionCommentDurationPreview) {
            return;
        }
        const totalSeconds = computeSessionEstimatedDurationSeconds(session);
        const formattedDuration = formatSessionDuration(totalSeconds);
        if (sessionDurationPreview) {
            sessionDurationPreview.textContent = formattedDuration;
        }
        if (sessionCommentDurationPreview) {
            sessionCommentDurationPreview.value = formattedDuration;
        }
    }

    function computeSessionEstimatedDurationSeconds(session) {
        const repDurationSeconds = Math.max(1, safeInt(A.preferences?.getRepDurationSeconds?.(), 4));
        const exercises = Array.isArray(session?.exercises) ? session.exercises : [];
        let totalSeconds = 0;
        for (const exercise of exercises) {
            const sets = Array.isArray(exercise?.sets) ? exercise.sets : [];
            for (const set of sets) {
                const reps = Math.max(0, safeInt(set?.reps, 0));
                const rest = Math.max(0, safeInt(set?.rest, 0));
                totalSeconds += rest + (reps * repDurationSeconds);
            }
        }
        return totalSeconds;
    }

    function formatSessionDuration(totalSeconds) {
        const safeSeconds = Math.max(0, safeInt(totalSeconds, 0));
        const totalMinutes = Math.round(safeSeconds / 60);
        if (totalMinutes < 60) {
            return `${totalMinutes}m`;
        }
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        return `${hours}h${String(minutes).padStart(2, '0')}`;
    }

    async function resolveSessionInstructionsText(session) {
        const actualIds = [...new Set((session?.exercises || []).map(ex => ex.routine_id).filter(Boolean))];
        const routineIds = actualIds.length ? actualIds : await A.getPlannedRoutineIds(A.activeDate);
        if (!routineIds.length) {
            return '';
        }
        const routines = await Promise.all(routineIds.map((routineId) => db.get('routines', routineId)));
        const blocks = routines.flatMap((routine) => {
            if (!routine) {
                return [];
            }
            const text = typeof routine.instructions_routine_global === 'string'
                ? routine.instructions_routine_global.trim()
                : '';
            if (!text) {
                return [];
            }
            if (routineIds.length > 1 && routine.name) {
                return [`${routine.name} : ${text}`];
            }
            return [text];
        });
        return blocks.join('\n\n');
    }

    function updateSessionInstructionsPreview(text) {
        const {
            sessionCommentInstructions,
            sessionCommentInstructionsPreview
        } = ensureRefs();
        if (!sessionCommentInstructions && !sessionCommentInstructionsPreview) {
            return;
        }
        const instructions = typeof text === 'string' ? text.trim() : '';
        if (sessionCommentInstructions) {
            sessionCommentInstructions.textContent = instructions;
            sessionCommentInstructions.dataset.empty = instructions ? 'false' : 'true';
        }
        if (sessionCommentInstructionsPreview) {
            sessionCommentInstructionsPreview.textContent = instructions;
            sessionCommentInstructionsPreview.dataset.empty = instructions ? 'false' : 'true';
        }
    }

    async function createRoutineFromSession() {
        const { dlgSessionEditor } = ensureRefs();
        const session = sessionEditorState.session || await ensureSessionForDate(A.activeDate);
        const exercises = Array.isArray(session.exercises) ? session.exercises : [];
        if (!exercises.length) {
            return;
        }
        const routineId = createRoutineId();
        const routine = buildRoutineFromSession(session, routineId);
        await db.put('routines', routine);
        if (typeof A.refreshRoutineList === 'function') {
            await A.refreshRoutineList();
        }
        if (typeof A.populateRoutineSelect === 'function') {
            await A.populateRoutineSelect();
        }
        if (A.closeDialog) {
            A.closeDialog(dlgSessionEditor);
        } else {
            dlgSessionEditor?.close();
        }
        if (typeof A.openRoutineEdit === 'function') {
            await A.openRoutineEdit({ routineId, callerScreen: 'screenSessions' });
        }
    }

    async function deleteSessionFromEditor() {
        const { dlgSessionEditor } = ensureRefs();
        const session = sessionEditorState.session;
        if (!session) {
            return;
        }
        const confirmed = A.components?.confirmDialog?.confirm
            ? await A.components.confirmDialog.confirm({
                title: 'Supprimer la séance',
                message: 'Supprimer la séance ?',
                confirmLabel: 'Supprimer', variant: 'danger', icon: 'Trash2'
            })
            : confirm('Supprimer la séance ?');
        if (!confirmed) {
            return;
        }
        if (session.id) {
            await db.del('sessions', session.id);
        }
        sessionEditorState.session = null;
        if (A.closeDialog) {
            A.closeDialog(dlgSessionEditor);
        } else {
            dlgSessionEditor?.close();
        }
        if (typeof A.renderWeek === 'function') {
            await A.renderWeek();
        }
        if (typeof A.renderSession === 'function') {
            await A.renderSession();
        }
    }

    function buildRoutineFromSession(session, routineId) {
        const sessionDate = session?.date ? new Date(session.date) : A.activeDate;
        const dateLabel = formatSessionDateLabel(sessionDate);
        const exercises = Array.isArray(session.exercises) ? session.exercises : [];
        const moves = exercises.map((exercise, index) => ({
            id: uid('move'),
            pos: index + 1,
            exerciseId: exercise.exercise_id,
            exerciseName: exercise.exercise_name || 'Exercice',
            instructions_routine_exercice: typeof exercise.instructions_routine_exercice === 'string'
                ? exercise.instructions_routine_exercice
                : '',
            sets: Array.isArray(exercise.sets)
                ? exercise.sets.map((set, setIndex) => ({
                    pos: safeInt(set?.pos, setIndex + 1),
                    reps: safeIntOrNull(set?.reps),
                    weight: null,
                    rpe: safeFloatOrNull(set?.rpe),
                    rest: safeIntOrNull(set?.rest)
                }))
                : []
        }));

        const idMap = new Map(exercises.map((exercise, index) => [exercise.id, moves[index].id]));
        const supersets = (session.supersets || []).map(group => ({
            id: uid('ss'), color: group.color,
            moveIds: [...new Set((group.exerciseIds || []).map(id => idMap.get(id)).filter(Boolean))]
        })).filter(group => group.moveIds.length >= 2);
        return {
            id: routineId,
            supersets,
            name: `Routine du ${dateLabel}`,
            icon: '🏋️',
            location: A.normalizeTrainingLocation(session.location),
            training_type: A.normalizeTrainingType(session.training_type),
            instructions_routine_global: '',
            moves
        };
    }

    function formatSessionDateLabel(date) {
        if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
            return '—';
        }
        return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    }

    function createRoutineId() {
        return `routine-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36)}`;
    }

    function safeInt(value, fallback) {
        const numeric = Number.parseInt(value, 10);
        return Number.isFinite(numeric) ? numeric : fallback;
    }

    function safePositiveInt(value) {
        const numeric = safeInt(value, 0);
        return numeric > 0 ? numeric : 0;
    }

    function clampRpe(value) {
        const numeric = Number.parseFloat(value);
        if (!Number.isFinite(numeric)) {
            return null;
        }
        const bounded = Math.min(10, Math.max(5, numeric));
        return Math.round(bounded * 2) / 2;
    }

    function safeIntOrNull(value) {
        const numeric = Number.parseInt(value, 10);
        return Number.isFinite(numeric) ? numeric : null;
    }

    function safeFloatOrNull(value) {
        const numeric = Number.parseFloat(value);
        return Number.isFinite(numeric) ? numeric : null;
    }

    function sanitizeWeight(value) {
        if (value == null || value === '') {
            return null;
        }
        const numeric = Number.parseFloat(String(value).replace(',', '.'));
        if (!Number.isFinite(numeric)) {
            return null;
        }
        return Math.max(0, Math.round(numeric * 100) / 100);
    }

    function uid(prefix) {
        const base = Math.random().toString(36).slice(2, 8);
        const time = Date.now().toString(36);
        return prefix ? `${prefix}-${base}-${time}` : `${base}-${time}`;
    }
})();

