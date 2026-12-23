// ui-exercise-edit.js — 3.1.2 Ajouter / Modifier un exercice
(() => {
    const A = window.App;

    /* STATE */
    const refs = {};
    let refsResolved = false;
    const state = { currentId: null, callerScreen: 'screenExercises' };
    const tagGroups = { equipment: null, secondary: null };

    /* WIRE */
    document.addEventListener('DOMContentLoaded', () => {
        ensureRefs();
        assertRefs();
        populateSelectors();
        wireForm();
        wireValueStates();
    });

    /* ACTIONS */
    /**
     * Ouvre l'écran d'édition d'exercice.
     * @param {{currentId?: string|null, callerScreen?: string}} [options] Contexte d'ouverture.
     * @returns {Promise<void>} Promesse résolue après affichage.
     */
    A.openExerciseEdit = async function openExerciseEdit(options = {}) {
        const { currentId = null, callerScreen = 'screenExercises' } = options;
        ensureRefs();
        assertRefs();
        ensureTagGroups();

        state.currentId = currentId;
        state.callerScreen = callerScreen;

        refs.exEditTitle.textContent = currentId ? 'Modifier' : 'Ajouter';
        refs.exEditDelete.hidden = !currentId;
        const origin = document.getElementById('exEditOrigin');
        origin.textContent = 'Nouvel exercice';

        if (currentId) {
            const exercise = await db.get('exercises', currentId);
            if (!exercise) {
                alert('Exercice introuvable.');
                return;
            }
            origin.textContent = A.formatExerciseOrigin(exercise);
            refs.exEditDelete.hidden = exercise.origin === 'native';
            refs.exEditDelete.replaceChildren(...(exercise.origin === 'modified' ? [A0Icons.icon('RotateCcw'), 'Réinitialiser'] : ['Supprimer']));
            A.components.controls.actionBadge(refs.exEditDelete);
            refs.exName.value = exercise.name || '';
            refs.exTargetMuscle.value = exercise.muscle || '';
            refs.exImage.value = exercise.image || '';
            refs.exInstr.value = Array.isArray(exercise.instructions)
                ? exercise.instructions.join('\n')
                : '';
            updateGroupInfo();
            tagGroups.equipment?.setSelection(exercise.equipmentGroup2 || exercise.equipment);
            tagGroups.secondary?.setSelection(exercise.secondaryMuscles);
        } else {
            refs.exName.value = '';
            refs.exTargetMuscle.value = '';
            refs.exImage.value = '';
            refs.exInstr.value = '';
            tagGroups.equipment?.clearSelection();
            tagGroups.secondary?.clearSelection();
            refs.exGroupInfo.textContent = '';
        }

        refreshValueStates();
        switchScreen('screenExerciseEdit');
    };

    /* UTILS */
    function ensureRefs() {
        if (refsResolved) {
            return refs;
        }
        refs.screenExercises = document.getElementById('screenExercises');
        refs.screenExerciseRead = document.getElementById('screenExerciseRead');
        refs.screenExerciseEdit = document.getElementById('screenExerciseEdit');
        refs.screenSessions = document.getElementById('screenSessions');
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
        refs.exEditTitle = document.getElementById('exEditTitle');
        refs.exEditDelete = document.getElementById('exEditDelete');
        refs.exEditBack = document.getElementById('exEditBack');
        refs.exEditOk = document.getElementById('exEditOk');
        refs.exName = document.getElementById('exName');
        refs.exTargetMuscle = document.getElementById('exTargetMuscle');
        refs.exGroupInfo = document.getElementById('exGroupInfo');
        refs.exEquip = document.getElementById('exEquip');
        refs.exSecMuscles = document.getElementById('exSecMuscles');
        refs.exImage = document.getElementById('exImage');
        refs.exInstr = document.getElementById('exInstr');
        refsResolved = true;
        return refs;
    }

    function assertRefs() {
        ensureRefs();
        const required = [
            'screenExercises',
            'screenExerciseEdit',
            'exEditTitle',
            'exEditDelete',
            'exEditBack',
            'exEditOk',
            'exName',
            'exTargetMuscle',
            'exGroupInfo',
            'exEquip',
            'exSecMuscles',
            'exImage',
            'exInstr'
        ];
        const missing = required.filter((key) => !refs[key]);
        if (missing.length) {
            throw new Error(`ui-exercise-edit.js: références manquantes (${missing.join(', ')})`);
        }
        return refs;
    }

    function populateSelectors() {
        const muscleKeys = Object.keys(CFG.muscleTranscode).sort();
        ensureTagGroups();
        tagGroups.equipment.setItems(CFG.equipment);
        fillSelect(refs.exTargetMuscle, muscleKeys, 'Choisir…');
        tagGroups.secondary.setItems(muscleKeys);
    }

    function wireForm() {
        refs.exTargetMuscle.addEventListener('change', updateGroupInfo);
        refs.exEditBack?.addEventListener('click', async () => {
            if (state.callerScreen === 'screenExecEdit' && state.currentId) {
                await A.refreshExerciseDetail(state.currentId);
            } else if (state.callerScreen === 'screenExerciseRead' && state.currentId) {
                await A.openExerciseRead({ currentId: state.currentId, callerScreen: 'screenExercises' });
            } else {
                await A.openExercises({ callerScreen: 'screenExerciseEdit' });
            }
        });
        refs.exEditOk?.addEventListener('click', () => {
            void save();
        });
        refs.exEditDelete?.addEventListener('click', () => {
            void removeExercise();
        });
    }

    function wireValueStates() {
        const { exName, exTargetMuscle, exImage, exInstr } = assertRefs();
        A.watchValueState?.([exName, exTargetMuscle, exImage, exInstr]);
    }

    async function removeExercise() {
        if (!state.currentId) {
            return;
        }
        const exercise = await db.get('exercises', state.currentId);
        if (exercise?.origin === 'native') return;
        const reset = exercise?.origin === 'modified';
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
        if (reset) { const native = await db.get('exercises', state.currentId); if (native) await syncSessionExerciseNames(native.id, native.name); }
        await A.openExercises({ callerScreen: 'screenExerciseEdit' });
    }

    async function save() {
        assertRefs();
        const name = refs.exName.value.trim();
        const targetRaw = refs.exTargetMuscle.value;
        const eqList = tagGroups.equipment ? tagGroups.equipment.getSelection() : [];
        if (!name || !targetRaw || eqList.length === 0) {
            alert('Les champs Nom, Muscle ciblé et Matériel sont requis.');
            return;
        }

        const secondary = tagGroups.secondary ? tagGroups.secondary.getSelection() : [];
        const instructions = (refs.exInstr.value || '')
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);
        const image = (refs.exImage.value || '').trim() || null;

        const existing = state.currentId ? await db.get('exercises', state.currentId) : null;
        const muscle = CFG.muscleTranscode[String(targetRaw).trim().toLowerCase()] || {};
        const shouldOverrideNative = existing?.origin === 'native' || existing?.origin === 'modified';
        const origin = shouldOverrideNative ? 'modified' : existing?.origin || 'user';
        const exercise = {
            ...(existing || {}),
            id: state.currentId || buildUserExerciseId(name),
            origin,
            name,
            muscle: targetRaw,
            muscleGroup1: muscle.g1 || null,
            muscleGroup2: muscle.g2 || null,
            muscleGroup3: muscle.g3 || null,
            equipment: eqList,
            equipmentGroup2: eqList,
            secondaryMuscles: secondary,
            instructions,
            image,
            bodyPart: muscle.g1 || null
        };

        await db.put('exercises', exercise);
        if (existing?.name && existing.name !== name) {
            await syncSessionExerciseNames(exercise.id, name);
        }
        if (state.callerScreen === 'screenExecEdit' && exercise.id) {
            await A.refreshExerciseDetail(exercise.id);
        } else if (state.callerScreen === 'screenExerciseRead' && exercise.id) {
            await A.openExerciseRead({ currentId: exercise.id, callerScreen: 'screenExercises' });
        } else {
            await A.openExercises({ callerScreen: 'screenExerciseEdit' });
        }
    }

    async function syncSessionExerciseNames(exerciseId, nextName) {
        if (!exerciseId || !nextName) {
            return;
        }
        const sessions = await db.getAll('sessions');
        const updates = [];
        sessions.forEach((session) => {
            if (!Array.isArray(session?.exercises)) {
                return;
            }
            let changed = false;
            session.exercises = session.exercises.map((exercise) => {
                if (!exercise || exercise.exercise_id !== exerciseId) {
                    return exercise;
                }
                if (exercise.exercise_name === nextName) {
                    return exercise;
                }
                changed = true;
                return {
                    ...exercise,
                    exercise_name: nextName,
                    exerciseName: nextName
                };
            });
            if (changed) {
                updates.push(db.saveSession(session));
            }
        });
        const routines = await db.getAll('routines');
        for (const routine of routines) {
            let changed = false;
            for (const move of routine.moves || []) {
                if (move.exerciseId === exerciseId && move.exerciseName !== nextName) {
                    move.exerciseName = nextName; changed = true;
                }
            }
            if (changed) updates.push(db.put('routines', routine));
        }
        if (updates.length) await Promise.all(updates);
    }

    A.syncExerciseNames = syncSessionExerciseNames;

    function updateGroupInfo() {
        const value = refs.exTargetMuscle.value;
        const muscle = CFG.decodeMuscle(value);
        refs.exGroupInfo.textContent = [muscle.g1, muscle.g2, muscle.g3].filter(Boolean).join(' • ');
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

    function fillSelect(select, items, placeholder) {
        select.innerHTML = '';
        if (placeholder && !select.multiple) {
            const option = document.createElement('option');
            option.value = '';
            option.textContent = placeholder;
            select.appendChild(option);
        }
        items.forEach((value) => {
            const option = document.createElement('option');
            option.value = value;
            option.textContent = value;
            select.appendChild(option);
        });
    }

    function ensureTagGroups() {
        if (!tagGroups.equipment) {
            tagGroups.equipment = new A.TagGroup(refs.exEquip, { mode: 'mono', columns: 2 });
        }
        if (!tagGroups.secondary) {
            tagGroups.secondary = new A.TagGroup(refs.exSecMuscles, { mode: 'multi', columns: 4 });
        }
    }

    function switchScreen(target) {
        const { screenExercises, screenExerciseEdit, screenSessions, screenExecEdit } = assertRefs();
        const map = {
            screenExercises,
            screenExerciseEdit,
            screenSessions,
            screenExecEdit,
            screenExerciseRead: refs.screenExerciseRead,
            screenRoutineEdit: refs.screenRoutineEdit,
            screenRoutineMoveEdit: refs.screenRoutineMoveEdit,
            screenStatExercises: refs.screenStatExercises,
            screenStatExercisesDetail: refs.screenStatExercisesDetail,
            screenSettings: refs.screenSettings,
            screenStatMuscles: refs.screenStatMuscles,
            screenStatMusclesDetail: refs.screenStatMusclesDetail,
            screenPreferences: refs.screenPreferences,
            screenData: refs.screenData
        };
        Object.entries(map).forEach(([key, element]) => {
            if (element) {
                element.hidden = key !== target;
            }
        });
    }

    function refreshValueStates() {
        A.updateValueState?.(refs.exName);
        A.updateValueState?.(refs.exTargetMuscle);
        A.updateValueState?.(refs.exImage);
        A.updateValueState?.(refs.exInstr);
    }
})();
