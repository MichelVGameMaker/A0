// init.js — bootstrap (seed, wiring, premiers rendus)
(() => {
    const A = window.App;

    A.closeDialog = function closeDialog(dialog) {
        if (!dialog || !dialog.open) {
            return;
        }
        if (!dialog.classList.contains('modal-top')) {
            dialog.close();
            return;
        }
        if (dialog.classList.contains('is-closing')) {
            return;
        }
        dialog.classList.add('is-closing');
        let finished = false;
        const finish = () => {
            if (finished) {
                return;
            }
            finished = true;
            dialog.classList.remove('is-closing');
            dialog.close();
        };
        const timeout = window.setTimeout(finish, 240);
        dialog.addEventListener(
            'animationend',
            () => {
                clearTimeout(timeout);
                finish();
            },
            { once: true }
        );
    };

    /* STATE */
    const refs = {};
    let refsResolved = false;
    const ORM_RECALC_KEY = 'ormRecalcPending';

    /* WIRE */
    document.addEventListener('DOMContentLoaded', () => {
        ensureRefs();
        assertRefs();
        ensureTimerSpacers();
        wireNavigation();
        wireCalendar();
        void bootstrap();
    });

    /* ACTIONS */
    async function bootstrap() {
        A.activeDate = A.today();
        A.currentAnchor = A.startOfWeek(A.activeDate);
        A.calendarMonth = new Date(A.activeDate.getFullYear(), A.activeDate.getMonth(), 1);

        await db.init();
        try {
            await db.importExternalExercisesIfNeeded();
        } catch (error) {
            console.warn('Import exercices ignoré:', error);
        }
        await ensureSeed();
        await recalcOrmIfNeeded();

        setActiveTab('tabSessions');
        showOnly('sessions');
        await A.renderWeek();
        await A.renderSession();
        hideSplash();
        void A.startSync?.();
    }

    A.recalculateSessionOrm = function recalculateSessionOrm(session) {
        let changed = false;
        const exercises = Array.isArray(session?.exercises) ? session.exercises : [];
        exercises.forEach((exercise) => {
            const sets = Array.isArray(exercise?.sets) ? exercise.sets : [];
            sets.forEach((set) => {
                if (!set || typeof set !== 'object') return;
                if (set.done === true) {
                    const nextOrm = A.calculateOrm(set.weight, set.reps);
                    const nextOrmRpe = A.calculateOrmWithRpe(set.weight, set.reps, set.rpe);
                    if (set.orm !== nextOrm) {
                        set.orm = nextOrm;
                        changed = true;
                    }
                    if (set.ormRpe !== nextOrmRpe) {
                        set.ormRpe = nextOrmRpe;
                        changed = true;
                    }
                } else if (set.orm != null || set.ormRpe != null) {
                    set.orm = null;
                    set.ormRpe = null;
                    changed = true;
                }
            });
        });
        return changed;
    };

    A.recalculateAllOrm = async function recalculateAllOrm() {
        if (!db?.getAll || !db?.saveSession || !A?.calculateOrm) return;
        const sessions = await db.getAll('sessions');
        for (const session of Array.isArray(sessions) ? sessions : []) {
            if (A.recalculateSessionOrm(session)) await db.saveSession(session);
        }
    };

    async function recalcOrmIfNeeded() {
        if (!localStorage.getItem(ORM_RECALC_KEY)) {
            return;
        }
        localStorage.removeItem(ORM_RECALC_KEY);
        await A.recalculateAllOrm();
    }

    function wireNavigation() {
        const {
            tabSessions,
            tabPlanning,
            tabStats,
            screenSessions,
            screenExercises,
            screenExerciseRead,
            screenExerciseEdit,
            screenRoutineEdit,
            screenRoutineMoveEdit,
            screenRoutineList,
            screenStatExercises,
            screenStatExercisesDetail,
            screenSettings,
            screenPreferences,
            screenData,
            screenApplication,
            screenAdmin,
            screenPlanning,
            screenPlanningRoutines,
            screenPlanEdit,
            screenPlanCycle,
            screenMeso,
            screenProgression,
            screenFitHeroMapping
        } = refs;

        const navBack = document.getElementById('navBack');
        const navTimer = document.getElementById('navTimer');
        const navMenu = document.getElementById('navMenu');
        const menu = document.getElementById('mainNavMenu');
        const screens = Array.from(document.querySelectorAll('section.screen'));
        const visibleScreen = () => screens.find((screen) => !screen.hidden);
        const backControl = () => visibleScreen()?.querySelector(
            '#analysisUp:not([hidden]), .header-left button[title="Retour"], .header-left button[id*="Back"], .header-left button[id*="back"]'
        );
        const setMenu = (open) => {
            menu.hidden = !open;
            navMenu.setAttribute('aria-expanded', String(open));
        };
        const canReturn = () => Boolean(backControl() || visibleScreen()?.id === 'screenSettings');
        const sectionByScreen = new Map([
            ['screenCoach', 'tabCoach'],
            ['screenSessions', 'tabSessions'],
            ['screenStatExercises', 'tabStats'],
            ['screenStatExercisesDetail', 'tabStats'],
            ['screenStatMuscles', 'tabStats'],
            ['screenStatMusclesDetail', 'tabStats'],
            ['screenPlanning', 'tabPlanning'],
            ['screenPlanningRoutines', 'tabPlanning'],
            ['screenPlanEdit', 'tabPlanning'],
            ['screenPlanCycle', 'tabPlanning'],
            ['screenMeso', 'tabPlanning'],
            ['screenProgression', 'tabPlanning'],
            ['screenSettings', 'navSettings'],
            ['screenPreferences', 'navSettings'],
            ['screenData', 'navSettings'],
            ['screenApplication', 'navSettings'],
            ['screenAdmin', 'navSettings'],
            ['screenFitHeroMapping', 'navSettings']
        ]);
        const sectionButtons = Array.from(menu.querySelectorAll('.tab'));
        let currentSection = 'tabSessions';
        const updateNavigation = () => {
            navBack.disabled = !canReturn();
            // Shared exercise/routine screens retain their caller's section.
            const active = sectionButtons.find((button) => button.classList.contains('active'));
            currentSection = sectionByScreen.get(visibleScreen()?.id) || active?.id || currentSection;
            const currentButton = sectionButtons.find((button) => button.id === currentSection);
            if (!currentButton) return;
            sectionButtons.forEach((button) => {
                const isCurrent = button === currentButton;
                button.hidden = isCurrent;
                button.classList.toggle('active', isCurrent);
            });
            navMenu.replaceChildren(currentButton.querySelector("svg").cloneNode(true));
            const label = currentButton.getAttribute('aria-label') + ' — changer de section';
            navMenu.title = label;
            navMenu.setAttribute('aria-label', label);
        };
        const coach = document.getElementById('screenCoach');
        const prepareNavigation = () => {
            if (!coach.hidden) coach.hidden = true;
            setMenu(false);
            A.components?.inlineKeyboard?.detach?.();
        };
        const openSessions = async () => {
            prepareNavigation();
            if (screenSessions && !screenSessions.hidden) return;
            setActiveTab('tabSessions');
            showOnly('sessions');
            await A.renderWeek();
            await A.renderSession();
        };

        navBack.addEventListener('click', () => {
            setMenu(false);
            const back = backControl();
            if (back) {
                back.click();
            } else if (visibleScreen()?.id === 'screenSettings') {
                void openSessions();
            }
        });
        navTimer.addEventListener('click', () => {
            setMenu(false);
            A.openTimerKeyboard?.();
        });
        navMenu.addEventListener('click', () => {
            updateNavigation();
            setMenu(menu.hidden);
        });
        document.addEventListener('click', (event) => {
            if (!menu.hidden && !menu.contains(event.target) && !navMenu.contains(event.target)) {
                setMenu(false);
            }
        });
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && !menu.hidden) {
                setMenu(false);
                navMenu.focus();
            }
        });
        const observer = new MutationObserver(() => {
            setMenu(false);
            updateNavigation();
        });
        screens.forEach((screen) => observer.observe(screen, { attributes: true, attributeFilter: ['hidden'] }));
        observer.observe(document.getElementById('analysisUp'), { attributes:true, attributeFilter:['hidden'] });
        updateNavigation();

        document.getElementById('coachBack').addEventListener('click', openSessions);
        document.getElementById('tabCoach').addEventListener('click', () => {
            prepareNavigation();
            setActiveTab('tabCoach');
            screens.forEach(screen => { screen.hidden = screen !== coach; });
            A.openCoach();
        });
        tabSessions?.addEventListener('click', openSessions);
        tabStats?.addEventListener('click', async () => {
            prepareNavigation();
            setActiveTab('tabStats');
            await A.openStatsSection?.();
        });
        tabPlanning?.addEventListener('click', async () => {
            prepareNavigation();
            setActiveTab('tabPlanning');
            await A.openPlanning?.();
        });
        document.getElementById('navSettings')?.addEventListener('click', () => {
            prepareNavigation();
            A.openSettings?.();
        });

        screenSessions?.setAttribute('data-screen', 'sessions');
        screenExercises?.setAttribute('data-screen', 'exercises');
        screenExerciseRead?.setAttribute('data-screen', 'exerciseRead');
        screenExerciseEdit?.setAttribute('data-screen', 'edit');
        screenRoutineEdit?.setAttribute('data-screen', 'routine');
        screenRoutineMoveEdit?.setAttribute('data-screen', 'routineMove');
        screenRoutineList?.setAttribute('data-screen', 'routineList');
        screenStatExercises?.setAttribute('data-screen', 'stat-exercises');
        screenStatExercisesDetail?.setAttribute('data-screen', 'stat-exercises-detail');
        screenSettings?.setAttribute('data-screen', 'settings');
        screenPreferences?.setAttribute('data-screen', 'preferences');
        screenData?.setAttribute('data-screen', 'data');
        screenApplication?.setAttribute('data-screen', 'application');
        screenAdmin?.setAttribute('data-screen', 'admin');
        screenPlanning?.setAttribute('data-screen', 'planning');
        screenPlanningRoutines?.setAttribute('data-screen', 'planning-routines');
        screenPlanEdit?.setAttribute('data-screen', 'plan-edit');
        screenPlanCycle?.setAttribute('data-screen', 'plan-cycle');
        screenMeso?.setAttribute('data-screen', 'meso');
        screenProgression?.setAttribute('data-screen', 'progression');
        screenFitHeroMapping?.setAttribute('data-screen', 'fithero-mapping');
    }

    function wireCalendar() {
        const { btnDateNav, dlgClose, calPrev, calNext } = refs;

        btnDateNav?.addEventListener('click', () => A.openCalendar());
        dlgClose?.addEventListener('click', () => A.closeCalendarModal?.() || refs.dlgCalendar?.close());

        calPrev?.addEventListener('click', async () => {
            if (typeof A.calendarGoToPrevMonth === 'function') {
                await A.calendarGoToPrevMonth();
                return;
            }
            A.calendarMonth = new Date(A.calendarMonth.getFullYear(), A.calendarMonth.getMonth() - 1, 1);
            await A.openCalendar();
        });
        calNext?.addEventListener('click', async () => {
            if (typeof A.calendarGoToNextMonth === 'function') {
                await A.calendarGoToNextMonth();
                return;
            }
            A.calendarMonth = new Date(A.calendarMonth.getFullYear(), A.calendarMonth.getMonth() + 1, 1);
            await A.openCalendar();
        });
    }

    /* UTILS */
    function ensureTimerSpacers() {
        document.querySelectorAll('main.content').forEach((panel) => {
            if (panel.querySelector('.exec-timer-spacer')) {
                return;
            }
            const spacer = document.createElement('div');
            spacer.className = 'exec-timer-spacer';
            spacer.setAttribute('aria-hidden', 'true');
            panel.appendChild(spacer);
        });
    }

    function hideSplash() {
        const splash = document.getElementById('appSplash');
        if (!splash) {
            return;
        }
        requestAnimationFrame(() => {
            splash.classList.add('is-hidden');
        });
    }

    function ensureRefs() {
        if (refsResolved) {
            return refs;
        }

        refs.todayLabel = document.getElementById('todayLabel');
        refs.weekStrip = document.getElementById('weekStrip');
        refs.sessionList = document.getElementById('sessionList');
        refs.btnAddExercises = document.getElementById('btnAddExercises');
        refs.btnAddRoutines = document.getElementById('btnAddRoutines');
        refs.dlgCalendar = document.getElementById('dlgCalendar');
        refs.bigCalendar = document.getElementById('bigCalendar');
        refs.btnDateNav = document.getElementById('btnDateNav');
        refs.dlgClose = document.getElementById('dlgClose');
        refs.calPrev = document.getElementById('calPrev');
        refs.calNext = document.getElementById('calNext');
        refs.tabSessions = document.getElementById('tabSessions');
        refs.tabStats = document.getElementById('tabStats');
        refs.tabPlanning = document.getElementById('tabPlanning');
        refs.screenSessions = document.getElementById('screenSessions');
        refs.screenExercises = document.getElementById('screenExercises');
        refs.screenExerciseRead = document.getElementById('screenExerciseRead');
        refs.screenExerciseEdit = document.getElementById('screenExerciseEdit');
        refs.screenRoutineEdit = document.getElementById('screenRoutineEdit');
        refs.screenRoutineMoveEdit = document.getElementById('screenRoutineMoveEdit');
        refs.screenRoutineList = document.getElementById('screenRoutineList');
        refs.screenExecEdit = document.getElementById('screenExecEdit');
        refs.screenStatExercises = document.getElementById('screenStatExercises');
        refs.screenStatExercisesDetail = document.getElementById('screenStatExercisesDetail');
        refs.screenStatMuscles = document.getElementById('screenStatMuscles');
        refs.screenStatMusclesDetail = document.getElementById('screenStatMusclesDetail');
        refs.screenSettings = document.getElementById('screenSettings');
        refs.screenPreferences = document.getElementById('screenPreferences');
        refs.screenData = document.getElementById('screenData');
        refs.screenApplication = document.getElementById('screenApplication');
        refs.screenAdmin = document.getElementById('screenAdmin');
        refs.screenPlanning = document.getElementById('screenPlanning');
        refs.screenPlanningRoutines = document.getElementById('screenPlanningRoutines');
        refs.screenPlanEdit = document.getElementById('screenPlanEdit');
        refs.screenPlanCycle = document.getElementById('screenPlanCycle');
        refs.screenMeso = document.getElementById('screenMeso');
        refs.screenProgression = document.getElementById('screenProgression');
        refs.screenFitHeroMapping = document.getElementById('screenFitHeroMapping');
        refsResolved = true;
        return refs;
    }

    function assertRefs() {
        const required = [
            'todayLabel',
            'weekStrip',
            'sessionList',
            'dlgCalendar',
            'bigCalendar',
            'tabSessions',
            'tabStats',
            'tabPlanning'
        ];
        const missing = required.filter((key) => !refs[key]);
        if (missing.length) {
            throw new Error(`init.js: références manquantes (${missing.join(', ')})`);
        }
        return refs;
    }

    function setActiveTab(id) {
        document.querySelectorAll('.tabbar .tab').forEach((button) => button.classList.remove('active'));
        const element = document.getElementById(id);
        if (element) {
            element.classList.add('active');
        }
        A.updateSessionTabDisplay?.();
        A.updateTimerUI?.();
    }

    function showOnly(which) {
        const {
            screenSessions,
            screenExercises,
            screenExerciseRead,
            screenExerciseEdit,
            screenRoutineEdit,
            screenRoutineMoveEdit,
            screenExecEdit,
            screenRoutineList,
            screenStatExercises,
            screenStatExercisesDetail,
            screenStatMuscles,
            screenStatMusclesDetail,
            screenSettings,
            screenPreferences,
            screenData,
            screenApplication,
            screenAdmin,
            screenPlanning,
            screenPlanningRoutines,
            screenPlanEdit,
            screenPlanCycle,
            screenMeso,
            screenProgression,
            screenFitHeroMapping
        } = refs;
        if (screenSessions) {
            screenSessions.hidden = which !== 'sessions';
        }
        if (screenExercises) {
            screenExercises.hidden = which !== 'exercises';
        }
        if (screenExerciseRead) {
            screenExerciseRead.hidden = which !== 'exerciseRead';
        }
        if (screenExerciseEdit) {
            screenExerciseEdit.hidden = which !== 'edit';
        }
        if (screenRoutineEdit) {
            screenRoutineEdit.hidden = which !== 'routine';
        }
        if (screenRoutineMoveEdit) {
            screenRoutineMoveEdit.hidden = which !== 'routineMove';
        }
        if (screenExecEdit) {
            screenExecEdit.hidden = which !== 'exec';
        }
        if (screenRoutineList) {
            screenRoutineList.hidden = which !== 'routineList';
        }
        if (screenStatExercises) {
            screenStatExercises.hidden = which !== 'stat-exercises';
        }
        if (screenStatExercisesDetail) {
            screenStatExercisesDetail.hidden = which !== 'stat-exercises-detail';
        }
        if (screenStatMuscles) {
            screenStatMuscles.hidden = which !== 'stat-muscles';
        }
        if (screenStatMusclesDetail) {
            screenStatMusclesDetail.hidden = which !== 'stat-muscles-detail';
        }
        if (screenSettings) {
            screenSettings.hidden = which !== 'settings';
        }
        if (screenPreferences) {
            screenPreferences.hidden = which !== 'preferences';
        }
        if (screenData) {
            screenData.hidden = which !== 'data';
        }
        if (screenApplication) {
            screenApplication.hidden = which !== 'application';
        }
        if (screenAdmin) {
            screenAdmin.hidden = which !== 'admin';
        }
        if (screenPlanning) {
            screenPlanning.hidden = which !== 'planning';
        }
        if (screenPlanningRoutines) {
            screenPlanningRoutines.hidden = which !== 'planning-routines';
        }
        if (screenPlanEdit) {
            screenPlanEdit.hidden = which !== 'plan-edit';
        }
        if (screenPlanCycle) {
            screenPlanCycle.hidden = which !== 'plan-cycle';
        }
        if (screenMeso) {
            screenMeso.hidden = which !== 'meso';
        }
        if (screenProgression) {
            screenProgression.hidden = which !== 'progression';
        }
        if (screenFitHeroMapping) {
            screenFitHeroMapping.hidden = which !== 'fithero-mapping';
        }
    }

    async function ensureSeed() {
        const routineCount = await db.count('routines');
        const planCount = await db.count('plans');

        async function ensureExercise(id, name, targetKey, equipmentKey) {
            const exists = await db.get('exercises', id);
            if (exists) {
                return;
            }
            const muscle = CFG.decodeMuscle(targetKey);
            const equipment = CFG.decodeEquipment(equipmentKey);
            await db.put('exercises', {
                id,
                name,
                origin: 'native',
                equipment: equipmentKey,
                equipmentGroup1: equipment.g1,
                equipmentGroup2: equipment.g2,
                muscle: muscle.muscle,
                muscleGroup1: muscle.g1,
                muscleGroup2: muscle.g2,
                muscleGroup3: muscle.g3,
                target: targetKey,
                bodyPart: null,
                image: null
            });
        }

        if (!routineCount) {
            await ensureExercise('push_up', 'Pompes', 'chest', 'body weight');
            await ensureExercise('pull_up', 'Tractions', 'lats', 'body weight');
            await ensureExercise('squat', 'Squat', 'quads', 'barbell');
            await db.put('routines', {
                id: 'routine-test',
                name: 'Routine test',
                icon: '🏋️',
                moves: [
                    {
                        id: 'move-push-test',
                        pos: 1,
                        exerciseId: 'push_up',
                        exerciseName: 'Pompes',
                        sets: [
                            { pos: 1, reps: 12, weight: null, rpe: 7, rest: null },
                            { pos: 2, reps: 12, weight: null, rpe: 8, rest: null },
                            { pos: 3, reps: 12, weight: null, rpe: 9, rest: null }
                        ]
                    },
                    {
                        id: 'move-pull-test',
                        pos: 2,
                        exerciseId: 'pull_up',
                        exerciseName: 'Tractions',
                        sets: [
                            { pos: 1, reps: 6, weight: null, rpe: 7, rest: null },
                            { pos: 2, reps: 6, weight: null, rpe: 8, rest: null },
                            { pos: 3, reps: 6, weight: null, rpe: 9, rest: null }
                        ]
                    },
                    {
                        id: 'move-squat-test',
                        pos: 3,
                        exerciseId: 'squat',
                        exerciseName: 'Squat',
                        sets: [
                            { pos: 1, reps: 8, weight: 60, rpe: 7, rest: null },
                            { pos: 2, reps: 8, weight: 60, rpe: 8, rest: null },
                            { pos: 3, reps: 8, weight: 60, rpe: 9, rest: null }
                        ]
                    }
                ]
            });
        }

        if (!planCount) {
            await db.put('plans', {
                id: 'active',
                name: 'Plan par défaut',
                days: { 1: 'r_push', 4: 'r_pull' },
                active: true
            });
        }
    }
})();
