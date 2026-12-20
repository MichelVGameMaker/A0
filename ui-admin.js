// ui-admin.js — écran Admin pour outils avancés
(() => {
    const A = window.App;

    const refs = {};
    let refsResolved = false;

    const FIT_HERO_USER_MAPPING_KEY = A.fitHeroUserMappingKey || 'fithero_user_mapping';
    A.fitHeroUserMappingKey = FIT_HERO_USER_MAPPING_KEY;

    document.addEventListener('DOMContentLoaded', () => {
        ensureRefs();
        wireButtons();
    });

    A.openAdmin = function openAdmin() {
        ensureRefs();
        highlightSettingsTab();
        switchScreen('screenAdmin');
    };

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
        refs.screenStatExercises = document.getElementById('screenStatExercises');
        refs.screenStatExercisesDetail = document.getElementById('screenStatExercisesDetail');
        refs.screenSettings = document.getElementById('screenSettings');
        refs.screenAdmin = document.getElementById('screenAdmin');
        refs.screenStatMuscles = document.getElementById('screenStatMuscles');
        refs.screenStatMusclesDetail = document.getElementById('screenStatMusclesDetail');
        refs.screenPreferences = document.getElementById('screenPreferences');
        refs.screenData = document.getElementById('screenData');
        refs.screenApplication = document.getElementById('screenApplication');
        refs.screenFitHeroMapping = document.getElementById('screenFitHeroMapping');
        refs.btnSettingsAdmin = document.getElementById('btnSettingsAdmin');
        refs.btnAdminBack = document.getElementById('btnAdminBack');
        refs.btnAdminUpdateFitHeroMapping = document.getElementById('btnAdminUpdateFitHeroMapping');
        refs.btnAdminExportExercisesText = document.getElementById('btnAdminExportExercisesText');
        refs.btnAdminExportRoutines = document.getElementById('btnAdminExportRoutines');
        refs.btnAdminImportRoutines = document.getElementById('btnAdminImportRoutines');
        refs.inputAdminImportRoutines = document.getElementById('inputAdminImportRoutines');
        refs.btnAdminExportPlans = document.getElementById('btnAdminExportPlans');
        refs.btnAdminImportPlans = document.getElementById('btnAdminImportPlans');
        refs.inputAdminImportPlans = document.getElementById('inputAdminImportPlans');
        refsResolved = true;
        return refs;
    }

    function wireButtons() {
        const {
            btnSettingsAdmin,
            btnAdminBack,
            btnAdminUpdateFitHeroMapping,
            btnAdminExportExercisesText,
            btnAdminExportRoutines,
            btnAdminImportRoutines,
            inputAdminImportRoutines,
            btnAdminExportPlans,
            btnAdminImportPlans,
            inputAdminImportPlans
        } = ensureRefs();

        btnSettingsAdmin?.addEventListener('click', () => {
            A.openAdmin();
        });

        btnAdminBack?.addEventListener('click', () => {
            A.openApplication?.();
        });

        btnAdminUpdateFitHeroMapping?.addEventListener('click', () => {
            void generateFitHeroMappingFile(btnAdminUpdateFitHeroMapping);
        });

        btnAdminExportExercisesText?.addEventListener('click', () => {
            void exportExerciseLibraryText(btnAdminExportExercisesText);
        });

        btnAdminExportRoutines?.addEventListener('click', () => {
            void exportRoutines(btnAdminExportRoutines);
        });

        btnAdminImportRoutines?.addEventListener('click', () => {
            inputAdminImportRoutines?.click();
        });

        inputAdminImportRoutines?.addEventListener('change', () => {
            void importRoutines({ input: inputAdminImportRoutines, button: btnAdminImportRoutines });
        });
        btnAdminExportPlans?.addEventListener('click', () => {
            void exportPlans(btnAdminExportPlans);
        });
        btnAdminImportPlans?.addEventListener('click', () => inputAdminImportPlans?.click());
        inputAdminImportPlans?.addEventListener('change', () => {
            void importPlans({ input: inputAdminImportPlans, button: btnAdminImportPlans });
        });
    }

    function highlightSettingsTab() {
        document.querySelectorAll('.tabbar .tab').forEach((button) => button.classList.remove('active'));
        document.getElementById('navSettings')?.classList.add('active');
    }

    function switchScreen(target) {
        const {
            screenSessions,
            screenExercises,
            screenExerciseEdit,
            screenExerciseRead,
            screenExecEdit,
            screenRoutineList,
            screenRoutineEdit,
            screenRoutineMoveEdit,
            screenStatExercises,
            screenStatExercisesDetail,
            screenSettings,
            screenAdmin,
            screenStatMuscles,
            screenStatMusclesDetail,
            screenPreferences,
            screenData,
            screenApplication,
            screenFitHeroMapping
        } = ensureRefs();
        const map = {
            screenSessions,
            screenExercises,
            screenExerciseEdit,
            screenExerciseRead,
            screenExecEdit,
            screenRoutineList,
            screenRoutineEdit,
            screenRoutineMoveEdit,
            screenStatExercises,
            screenStatExercisesDetail,
            screenSettings,
            screenAdmin,
            screenStatMuscles,
            screenStatMusclesDetail,
            screenPreferences,
            screenData,
            screenApplication,
            screenFitHeroMapping
        };
        Object.entries(map).forEach(([key, element]) => {
            if (element) {
                element.hidden = key !== target;
            }
        });
    }

    async function generateFitHeroMappingFile(button) {
        if (button) {
            button.disabled = true;
        }

        try {
            const [baseMapping, customMapping] = await Promise.all([
                fetchBaseFitHeroMapping(),
                loadCustomFitHeroMappings()
            ]);
            const merged = mergeMappings(baseMapping, customMapping);
            downloadMapping(merged);
            if (A.components?.confirmDialog?.alert) {
                await A.components.confirmDialog.alert({
                    title: 'Mapping FitHero',
                    message: 'Fichier de mapping FitHero généré.',
                    variant: 'info'
                });
            } else {
                alert('Fichier de mapping FitHero généré.');
            }
        } catch (error) {
            console.warn('Génération mapping FitHero échouée :', error);
            if (A.components?.confirmDialog?.alert) {
                await A.components.confirmDialog.alert({
                    title: 'Mapping FitHero',
                    message: 'La génération du mapping FitHero a échoué.',
                    variant: 'error'
                });
            } else {
                alert('La génération du mapping FitHero a échoué.');
            }
        } finally {
            if (button) {
                button.disabled = false;
            }
        }
    }

    async function fetchBaseFitHeroMapping() {
        const baseUrl = 'https://raw.githubusercontent.com/MichelVGameMaker/A0/main/data/mapping_fithero';
        const response = await fetch(baseUrl);
        if (!response.ok) {
            throw new Error('Impossible de charger le mapping FitHero en ligne.');
        }
        const text = await response.text();
        try {
            const parsed = JSON.parse(text);
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            throw new Error('Mapping FitHero en ligne invalide.');
        }
    }

    function loadCustomFitHeroMappings() {
        const rawUserMapping = localStorage.getItem(FIT_HERO_USER_MAPPING_KEY);
        const userMappings = parseMappings(rawUserMapping);
        return userMappings.filter((entry) => entry?.slug);
    }

    function parseMappings(raw) {
        if (!raw) {
            return [];
        }
        try {
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed.filter((entry) => entry?.slug) : [];
        } catch (error) {
            console.warn('Mapping FitHero utilisateur invalide :', error);
            return [];
        }
    }

    function mergeMappings(baseMapping, customMapping) {
        const mergedBySlug = new Map();
        (Array.isArray(baseMapping) ? baseMapping : []).forEach((entry) => {
            if (!entry?.slug) {
                return;
            }
            if (!hasMappingValue(entry)) {
                return;
            }
            mergedBySlug.set(entry.slug, {
                slug: entry.slug,
                exerciseId: entry.exerciseId ?? null,
                name: entry.name ?? null
            });
        });
        (Array.isArray(customMapping) ? customMapping : []).forEach((entry) => {
            if (!entry?.slug) {
                return;
            }
            if (!hasMappingValue(entry)) {
                return;
            }
            mergedBySlug.set(entry.slug, {
                slug: entry.slug,
                exerciseId: entry.exerciseId ?? null,
                name: entry.name ?? null
            });
        });
        return Array.from(mergedBySlug.values()).sort((a, b) => a.slug.localeCompare(b.slug));
    }

    function hasMappingValue(entry) {
        return Boolean(entry?.exerciseId || entry?.name);
    }

    function downloadMapping(mapping) {
        const payload = JSON.stringify(mapping, null, 2);
        const blob = new Blob([payload], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'mapping_fithero.json';
        link.click();
        URL.revokeObjectURL(url);
    }

    async function exportExerciseLibraryText(button) {
        if (!db?.getAll) {
            void showAlert({
                title: 'Export des exercices',
                message: 'L’export en texte est indisponible.',
                variant: 'error'
            });
            return;
        }

        if (button) {
            button.disabled = true;
        }

        try {
            const exercises = await db.getAll('exercises');
            const entries = Array.isArray(exercises)
                ? exercises
                    .map((exercise) => {
                        const name = (exercise?.name || exercise?.exercise || exercise?.exerciseId || exercise?.id || '').trim();
                        const exerciseId = String(exercise?.id || exercise?.exerciseId || '').trim();
                        if (!name || !exerciseId) {
                            return null;
                        }
                        return { name, exerciseId };
                    })
                    .filter(Boolean)
                : [];
            entries.sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));

            const text = buildExercisesShareText(entries);
            const filename = `KroM_list_${formatDateStamp()}.txt`;
            await showExportInfoModal({
                title: 'Export des exercices',
                message: buildExportMessage({
                    count: entries.length,
                    singular: 'exercice',
                    plural: 'exercices',
                    verbSingular: 'exporté',
                    verbPlural: 'exportés',
                    filename
                })
            });
            downloadText(filename, text);
            await tryCopyToClipboard(text);
        } catch (error) {
            console.warn('Export texte des exercices échoué :', error);
            void showAlert({
                title: 'Export des exercices',
                message: 'L’export texte des exercices a échoué.',
                variant: 'error'
            });
        } finally {
            if (button) {
                button.disabled = false;
            }
        }
    }

    function buildExercisesShareText(entries) {
        if (!Array.isArray(entries) || !entries.length) {
            return 'Liste des exercices\n\nAucun exercice disponible.';
        }
        const header = `Liste des exercices (${entries.length})`;
        const lines = entries.map((entry, index) => `${index + 1}. ${entry.name} — ${entry.exerciseId}`);
        return `${header}\n\n${lines.join('\n')}`;
    }

    async function exportRoutines(button) {
        if (!db?.getAll) {
            void showAlert({
                title: 'Sauvegarde des routines',
                message: 'L’export des routines est indisponible.',
                variant: 'error'
            });
            return;
        }

        if (button) {
            button.disabled = true;
        }

        try {
            const routines = await db.getAll('routines');
            const payload = {
                format: 'a0-routines',
                exportedAt: new Date().toISOString(),
                routines: Array.isArray(routines)
                    ? routines.map((routine) => toExportableRoutine(routine))
                    : []
            };
            const filename = `KroM_workout_routines_${formatDateStamp()}.json`;
            await showExportInfoModal({
                title: 'Sauvegarde des routines',
                message: buildExportMessage({
                    count: payload.routines.length,
                    singular: 'routine',
                    plural: 'routines',
                    verbSingular: 'exportée',
                    verbPlural: 'exportées',
                    filename
                })
            });
            downloadJson(filename, payload);
        } catch (error) {
            console.warn('Export routines échoué :', error);
            void showAlert({
                title: 'Sauvegarde des routines',
                message: 'L’export des routines a échoué.',
                variant: 'error'
            });
        } finally {
            if (button) {
                button.disabled = false;
            }
        }
    }

    async function importRoutines({ input, button } = {}) {
        const file = input?.files?.[0];
        if (!file) {
            return;
        }

        if (input) {
            input.value = '';
        }

        if (!db?.getAll || !db?.writeImport) {
            void showAlert({
                title: 'Import routines',
                message: 'L’import des routines est indisponible.',
                variant: 'error'
            });
            return;
        }

        if (button) {
            button.disabled = true;
        }

        try {
            const rawText = await file.text();
            const parsed = JSON.parse(rawText);
            const routines = extractRoutinesFromPayload(parsed);
            if (!routines.length) {
                void showAlert({
                    title: 'Import routines',
                    message: 'Aucune routine valide trouvée.',
                    variant: 'error'
                });
                return;
            }

            const existing = await db.getAll('routines');
            const nameSet = new Set(
                Array.isArray(existing)
                    ? existing.map((routine) => (routine?.name || '').trim()).filter(Boolean)
                    : []
            );
            const idSet = new Set(
                Array.isArray(existing)
                    ? existing.map((routine) => routine?.id).filter(Boolean)
                    : []
            );

            const pending = [];
            for (let index = 0; index < routines.length; index += 1) {
                const normalized = normalizeImportedRoutine(routines[index], index);
                if (!normalized) {
                    continue;
                }
                while (idSet.has(normalized.id)) normalized.id = uid('routine');
                normalized.name = ensureUniqueRoutineName(normalized.name, nameSet);
                nameSet.add(normalized.name);
                idSet.add(normalized.id);
                pending.push(normalized);
            }
            if (pending.length) await db.writeImport({ routines: pending });
            const importedCount = pending.length;

            const message = importedCount
                ? `${importedCount} routine(s) importée(s).`
                : 'Aucune routine importée.';
            void showAlert({
                title: 'Import routines',
                message,
                variant: importedCount ? 'info' : 'error'
            });
        } catch (error) {
            console.warn('Import routines échoué :', error);
            void showAlert({
                title: 'Import routines',
                message: 'L’import des routines a échoué.',
                variant: 'error'
            });
        } finally {
            if (button) {
                button.disabled = false;
            }
        }
    }

    function extractRoutinesFromPayload(payload) {
        if (Array.isArray(payload)) {
            return payload;
        }
        if (payload && typeof payload === 'object' && Array.isArray(payload.routines)) {
            return payload.routines;
        }
        return [];
    }

    function normalizeImportedRoutine(routine, index) {
        if (!routine || typeof routine !== 'object') {
            return null;
        }
        const name = typeof routine.name === 'string' && routine.name.trim()
            ? routine.name.trim()
            : `Routine ${index + 1}`;
        const normalizedMoves = Array.isArray(routine.moves)
            ? routine.moves.map((move, moveIndex) => normalizeImportedMove(move, moveIndex))
            : [];
        return {
            id: typeof routine.id === 'string' && routine.id.trim() ? routine.id.trim() : uid('routine'),
            name,
            icon: typeof routine.icon === 'string' && routine.icon.trim() ? routine.icon.trim() : '🏋️',
            location: A.normalizeTrainingLocation(routine.location),
            training_type: A.normalizeTrainingType(routine.training_type),
            instructions_routine_global: typeof routine.instructions_routine_global === 'string'
                ? routine.instructions_routine_global
                : typeof routine.instructions === 'string'
                    ? routine.instructions
                : typeof routine.details === 'string'
                    ? routine.details
                    : '',
            moves: normalizedMoves.filter(Boolean),
            supersets: normalizeRoutineSupersets(routine.supersets, normalizedMoves.filter(Boolean))
        };
    }

    function normalizeRoutineSupersets(supersets, moves) {
        if (!Array.isArray(supersets)) return [];
        const moveIds = new Set(moves.map((move) => move.id));
        const usedIds = new Set();
        return supersets.map((superset, index) => {
            if (!superset || typeof superset !== 'object') return null;
            let id = String(superset.id || 'ss_' + (index + 1));
            while (usedIds.has(id)) id = uid('ss');
            usedIds.add(id);
            return {
                id,
                color: superset.color || '#0f62fe',
                moveIds: Array.isArray(superset.moveIds)
                    ? [...new Set(superset.moveIds.map(String).filter((moveId) => moveIds.has(moveId)))]
                    : []
            };
        }).filter((superset) => superset && superset.moveIds.length >= 2);
    }

    function normalizeImportedMove(move, index) {
        if (!move || typeof move !== 'object') {
            return null;
        }
        return {
            id: typeof move.id === 'string' && move.id.trim() ? move.id.trim() : uid('move'),
            pos: safeInt(move.pos, index + 1),
            exerciseId: typeof move.exerciseId === 'string' ? move.exerciseId : '',
            exerciseName: typeof move.exerciseName === 'string' ? move.exerciseName : '',
            instructions_routine_exercice: typeof move.instructions_routine_exercice === 'string'
                ? move.instructions_routine_exercice
                : typeof move.instructions === 'string'
                    ? move.instructions
                    : typeof move.details === 'string'
                        ? move.details
                        : '',
            sets: Array.isArray(move.sets)
                ? move.sets.map((set, setIndex) => ({
                    pos: safeInt(set?.pos, setIndex + 1),
                    reps: safeIntOrNull(set?.reps),
                    weight: safeFloatOrNull(set?.weight),
                    rpe: safeFloatOrNull(set?.rpe),
                    rest: safeIntOrNull(set?.rest)
                }))
                : []
        };
    }

    function ensureUniqueRoutineName(name, existingNames) {
        const base = name.trim() || 'Routine';
        if (!existingNames.has(base)) {
            return base;
        }
        let suffix = 1;
        let candidate = `${base} (import)`;
        while (existingNames.has(candidate)) {
            suffix += 1;
            candidate = `${base} (import ${suffix})`;
        }
        return candidate;
    }

    function safeInt(value, fallback) {
        const parsed = Number.parseInt(value, 10);
        if (Number.isFinite(parsed)) {
            return parsed;
        }
        return fallback;
    }

    function safeIntOrNull(value) {
        const parsed = Number.parseInt(value, 10);
        return Number.isFinite(parsed) ? parsed : null;
    }

    function safeFloatOrNull(value) {
        const parsed = Number.parseFloat(value);
        return Number.isFinite(parsed) ? parsed : null;
    }

    function uid(prefix) {
        return `${prefix}-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36)}`;
    }

    function toExportableRoutine(routine) {
        if (!routine || typeof routine !== 'object') {
            return routine;
        }
        return {
            id: routine.id,
            name: routine.name,
            icon: routine.icon,
            location: A.normalizeTrainingLocation(routine.location),
            training_type: A.normalizeTrainingType(routine.training_type),
            instructions: typeof routine.instructions_routine_global === 'string'
                ? routine.instructions_routine_global
                : '',
            supersets: Array.isArray(routine.supersets) ? routine.supersets : [],
            moves: Array.isArray(routine.moves)
                ? routine.moves.map((move) => ({
                    id: move.id,
                    pos: move.pos,
                    exerciseId: move.exerciseId,
                    exerciseName: move.exerciseName,
                    instructions: typeof move.instructions_routine_exercice === 'string'
                        ? move.instructions_routine_exercice
                        : '',
                    sets: Array.isArray(move.sets) ? move.sets : []
                }))
                : []
        };
    }

    // Plans are portable with the routines they reference, without exporting sessions.
    function getPlanRoutineIds(plan) {
        return new Set([
            ...Object.values(plan.days || {}).filter(Boolean),
            ...Object.keys(plan.progressionModules?.routines || {})
        ]);
    }

    async function exportPlans(button) {
        if (!db?.getAll) return;
        if (button) button.disabled = true;
        try {
            const [plans, routines] = await Promise.all([db.getAll('plans'), db.getAll('routines')]);
            const ids = new Set(plans.flatMap((plan) => [...getPlanRoutineIds(plan)]));
            const payload = {
                format: 'a0-plans',
                exportedAt: new Date().toISOString(),
                plans,
                routines: routines.filter((routine) => ids.has(routine.id)).map(toExportableRoutine)
            };
            const filename = `KroM_workout_plans_${formatDateStamp()}.json`;
            await showExportInfoModal({
                title: 'Sauvegarde des plans',
                message: buildExportMessage({
                    count: plans.length, singular: 'plan', plural: 'plans',
                    verbSingular: 'exporté', verbPlural: 'exportés', filename
                })
            });
            downloadJson(filename, payload);
        } catch (error) {
            console.warn('Export plans échoué :', error);
            void showAlert({ title: 'Sauvegarde des plans', message: 'L’export des plans a échoué.', variant: 'error' });
        } finally {
            if (button) button.disabled = false;
        }
    }

    function stableJson(value) {
        if (Array.isArray(value)) return '[' + value.map(stableJson).join(',') + ']';
        if (value && typeof value === 'object') {
            return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + stableJson(value[key])).join(',') + '}';
        }
        return JSON.stringify(value);
    }

    function preparePlanImport(payload, existingPlans, existingRoutines) {
        const plans = Array.isArray(payload) ? payload : payload?.plans;
        if (!Array.isArray(plans) || !plans.length) throw new Error('Aucun plan valide trouvé.');
        const incomingRoutines = Array.isArray(payload?.routines) ? payload.routines : [];
        const routineMap = new Map(existingRoutines.map((routine) => [routine.id, routine]));
        const routineNames = new Set(existingRoutines.map((routine) => routine.name));
        const remap = new Map();
        const newRoutines = [];
        const required = new Set();
        const planSourceIds = new Set();
        for (const plan of plans) {
            if (!plan || typeof plan.id !== 'string' || !plan.id.trim() || planSourceIds.has(plan.id)
                || typeof plan.name !== 'string' || !plan.name.trim()
                || !plan.days || typeof plan.days !== 'object' || Array.isArray(plan.days)
                || !Number.isInteger(plan.length) || plan.length < 1 || plan.length > 28
                || !Number.isInteger(plan.startDay) || plan.startDay < 1 || plan.startDay > 7
                || typeof plan.startDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(plan.startDate)) {
                throw new Error('Plan invalide ou dupliqué.');
            }
            planSourceIds.add(plan.id);
            for (const id of getPlanRoutineIds(plan)) required.add(id);
        }
        const embedded = new Map();
        for (const routine of incomingRoutines) {
            if (!routine || typeof routine.id !== 'string' || !routine.id.trim() || embedded.has(routine.id)) {
                throw new Error('Routine liée invalide ou dupliquée.');
            }
            embedded.set(routine.id, routine);
        }
        for (const id of required) {
            const raw = embedded.get(id);
            const existing = routineMap.get(id);
            if (!raw) {
                if (!existing) throw new Error('Routine manquante : ' + id);
                remap.set(id, id);
                continue;
            }
            const routine = normalizeImportedRoutine(raw, newRoutines.length);
            if (existing && stableJson(normalizeImportedRoutine(existing, 0)) === stableJson(routine)) {
                remap.set(id, id);
                continue;
            }
            while (routineMap.has(routine.id)) routine.id = uid('routine');
            routine.name = ensureUniqueRoutineName(routine.name, routineNames);
            routineNames.add(routine.name);
            routineMap.set(routine.id, routine);
            remap.set(id, routine.id);
            newRoutines.push(routine);
        }
        const planIds = new Set(existingPlans.map((plan) => plan.id));
        const planNames = new Set(existingPlans.map((plan) => plan.name));
        let active = existingPlans.some((plan) => plan.active);
        const newPlans = plans.map((plan) => {
            const next = { ...plan, days: Object.fromEntries(Object.entries(plan.days).map(([day, id]) => [day, id ? remap.get(id) : id])) };
            if (plan.progressionModules?.routines) {
                next.progressionModules = {
                    ...plan.progressionModules,
                    routines: Object.fromEntries(Object.entries(plan.progressionModules.routines).map(([id, modules]) => [remap.get(id), modules]))
                };
            }
            while (planIds.has(next.id)) next.id = uid('plan');
            next.name = ensureUniqueRoutineName(next.name, planNames);
            next.active = !active && plan.active === true;
            if (next.active) active = true;
            planIds.add(next.id);
            planNames.add(next.name);
            return next;
        });
        return { plans: newPlans, routines: newRoutines };
    }

    async function importPlans({ input, button } = {}) {
        const file = input?.files?.[0];
        if (!file) return;
        input.value = '';
        if (button) button.disabled = true;
        try {
            if (!db?.writeImport) throw new Error('Import indisponible.');
            const payload = JSON.parse(await file.text());
            if (payload?.format && payload.format !== 'a0-plans') throw new Error('Format de plans invalide.');
            const [plans, routines] = await Promise.all([db.getAll('plans'), db.getAll('routines')]);
            const pending = preparePlanImport(payload, plans, routines);
            await db.writeImport(pending);
            void showAlert({
                title: 'Import des plans',
                message: `${pending.plans.length} plan(s) et ${pending.routines.length} routine(s) ajoutés.`,
                variant: 'info'
            });
        } catch (error) {
            console.warn('Import plans échoué :', error);
            void showAlert({ title: 'Import des plans', message: 'Aucun plan importé. ' + error.message, variant: 'error' });
        } finally {
            if (button) button.disabled = false;
        }
    }

    function downloadJson(filename, data) {
        const payload = JSON.stringify(data, null, 2);
        const blob = new Blob([payload], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(url);
    }

    function downloadText(filename, data) {
        const blob = new Blob([data], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(url);
    }

    async function tryCopyToClipboard(text) {
        if (!navigator?.clipboard?.writeText) {
            return false;
        }
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch (error) {
            console.warn('Copie presse-papier impossible :', error);
            return false;
        }
    }

    async function showExportInfoModal({ title, message }) {
        if (A.components?.confirmDialog?.alert) {
            await A.components.confirmDialog.alert({
                title,
                message,
                variant: 'info'
            });
        } else {
            alert(message);
        }
    }

    function buildExportMessage({ count, singular, plural, verbSingular, verbPlural, filename }) {
        const label = count > 1 ? plural : singular;
        const verb = count > 1 ? verbPlural : verbSingular;
        return `${count} ${label} sont ${verb} dans le fichier ${filename}.`;
    }

    function formatDateStamp(date = new Date()) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}${month}${day}`;
    }

    async function showAlert({ title, message, variant }) {
        if (A.components?.confirmDialog?.alert) {
            await A.components.confirmDialog.alert({
                title,
                message,
                variant
            });
        } else {
            alert(message);
        }
    }
})();

