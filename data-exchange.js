// Data exchange formats. Legacy database migrations remain in db.js.
const A0DataExchange = (() => {
    const stores = ['exercises_native', 'exercises_overrides', 'exercises_user', 'exercises_import'];
    const record = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
    const nonblank = (v) => typeof v === 'string' && v.trim().length > 0;
    const validDate = (v) => nonblank(v) && Number.isFinite(Date.parse(v));
    const nullableNumber = (v) => v == null || (typeof v === 'number' && Number.isFinite(v));
    const text = (v) => v == null || typeof v === 'string';
    const strings = (v) => Array.isArray(v) && v.every(x => typeof x === 'string');
    const optionalText = (v) => nonblank(v) ? v : null;
    const positiveInt = (v) => Number.isInteger(v) && v > 0;
    function requireValue(ok, message) {
        if (!ok) throw new Error(message);
    }
    function validSessionId(id) {
        if (typeof id !== 'string' || !/^\d{8}$/.test(id)) return false;
        const iso = id.slice(0,4) + '-' + id.slice(4,6) + '-' + id.slice(6,8);
        const date = new Date(iso + 'T00:00:00Z');
        return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === iso;
    }
    function setId(sessionId, name, pos) {
        const slug = name.trim().replace(/['’\s]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'exercice';
        return sessionId + '_' + slug + '_' + String(pos).padStart(3, '0');
    }
    // The two unversioned A0 exports are supported. Old aliases are not interpreted.
    function prepareSessions(payload) {
        requireValue(record(payload) && payload.format === 'a0-sessions'
            && (payload.formatVersion === undefined || payload.formatVersion === 1)
            && Array.isArray(payload.sessions), 'Format de séances A0 non reconnu.');
        const ids = new Set();
        return payload.sessions.map((session, i) => {
            const where = 'Séance ' + (i + 1);
            requireValue(record(session) && validSessionId(session.id) && validDate(session.date)
                && Array.isArray(session.exercises) && !ids.has(session.id)
                && text(session.comments_session_global) && text(session.instructions_routine_global), where + ' : structure, date ou identifiant invalide.');
            requireValue(session.location == null || ['gym','home','work','stadium','forest','pool'].includes(session.location), where + ' : lieu invalide.');
            requireValue(session.fatigue == null || (Number.isInteger(session.fatigue) && session.fatigue >= 1 && session.fatigue <= 10),
                where + ' : fatigue invalide (1 à 10).');
            requireValue(session.training_type == null || window.App.normalizeTrainingType(session.training_type) !== null, where + ' : type invalide.');
            ids.add(session.id);
            requireValue(!nonblank(session.comments) || session.comments === session.comments_session_global,
                where + ' : ancien commentaire non repris dans le champ actuel.');
            requireValue(!nonblank(session.instructions_routine) || session.instructions_routine === session.instructions_routine_global,
                where + ' : anciennes instructions non reprises dans le champ actuel.');
            const exerciseIds = new Set();
            const exercises = session.exercises.map((exercise, j) => {
                const loc = where + ', exercice ' + (j + 1);
                requireValue(record(exercise) && nonblank(exercise.id) && !exerciseIds.has(exercise.id)
                    && nonblank(exercise.exercise_id) && nonblank(exercise.exercise_name)
                    && validDate(exercise.date) && positiveInt(exercise.sort) && Array.isArray(exercise.sets)
                    && nonblank(exercise.type) && nonblank(exercise.category)
                    && nonblank(exercise.weight_unit) && nonblank(exercise.distance_unit)
                    && typeof exercise.is_routine === 'boolean' && typeof exercise.routine_id === 'string'
                    && typeof exercise.routine_name === 'string' && text(exercise.comments_session_exercice)
                    && text(exercise.instructions_routine_exercice), loc + ' : structure invalide.');
                requireValue(exercise.is_asymmetric == null || typeof exercise.is_asymmetric === 'boolean', loc + ' : symétrie invalide.');
                requireValue(exercise.training_type == null || window.App.normalizeTrainingType(exercise.training_type) !== null, loc + ' : type invalide.');
                requireValue(exercise.stop_reason == null || window.App.normalizeStopReason(exercise.stop_reason) !== null, loc + ' : motif d’arrêt invalide.');
                exerciseIds.add(exercise.id);
                requireValue(!nonblank(exercise.comments) || exercise.comments === exercise.comments_session_exercice,
                    loc + ' : ancien commentaire non repris dans le champ actuel.');
                requireValue(!nonblank(exercise.instructions_routine) || exercise.instructions_routine === exercise.instructions_routine_exercice,
                    loc + ' : anciennes instructions non reprises dans le champ actuel.');
                const positions = new Set();
                const sets = exercise.sets.map((set, k) => {
                    const prefix = loc + ', série ' + (k + 1);
                    requireValue(record(set) && positiveInt(set.pos) && !positions.has(set.pos)
                        && validDate(set.date) && typeof set.done === 'boolean'
                        && ['reps','weight','rpe','rest','time','distance'].every(key => nullableNumber(set[key]))
                        && text(set.setType), prefix + ' : données invalides.');
                    positions.add(set.pos);
                    const { status, statut, position, duration, seconds, meters, kilometers,
                        updatedAt, updated_at, createdAt, created_at, ...rest } = set;
                    return { ...rest, id: setId(session.id, exercise.exercise_name, set.pos),
                        date: new Date(set.date).toISOString(), type: exercise.exercise_id,
                        time: set.time ?? null, distance: set.distance ?? null, setType: set.setType ?? null };
                });
                const { comments, instructions_routine, exerciseId, exerciseName, routineId, routineName,
                    routineInstructions, routine_instructions, instructions, exercise_note, note, details, pos, effective_training_type, ...rest } = exercise;
                return { ...rest, is_asymmetric: exercise.is_asymmetric ?? null, training_type: exercise.training_type ?? null, stop_reason: exercise.stop_reason ?? null, comments_session_exercice: optionalText(exercise.comments_session_exercice),
                    instructions_routine_exercice: optionalText(exercise.instructions_routine_exercice), sets };
            });
            if (session.supersets !== undefined) {
                requireValue(Array.isArray(session.supersets), where + ' : supersets invalides.');
                const groupIds = new Set();
                for (const group of session.supersets) {
                    requireValue(record(group) && nonblank(group.id) && !groupIds.has(group.id)
                        && strings(group.exerciseIds) && group.exerciseIds.every(id => exerciseIds.has(id)),
                        where + ' : référence de superset invalide.');
                    groupIds.add(group.id);
                }
            }
            const { comments, instructions_routine, ...rest } = session;
            return { ...rest, location: session.location ?? null, training_type: session.training_type ?? null, comments_session_global: optionalText(session.comments_session_global),
                instructions_routine_global: session.instructions_routine_global ?? '', exercises,
                is_routine: exercises.some(e => e.is_routine),
                routine_id: [...new Set(exercises.map(e => e.routine_id.trim()).filter(Boolean))],
                routine_name: [...new Set(exercises.map(e => e.routine_name.trim()).filter(Boolean))] };
        });
    }

    function emptyLibrary() {
        return Object.fromEntries(stores.map(name => [name, []]));
    }
    function prefixStore(id) {
        return id.startsWith('user--') ? 'exercises_user'
            : id.startsWith('import--') ? 'exercises_import' : 'exercises_native';
    }
    function derive(row, cfg) {
        const next = { ...row };
        if (nonblank(next.muscle)) {
            const muscle = cfg.decodeMuscle(next.muscle);
            if (muscle.g1) {
                next.muscleGroup1 = muscle.g1;
                next.muscleGroup2 = muscle.g2;
                next.muscleGroup3 = muscle.g3;
                next.bodyPart = muscle.g1;
            }
        }
        const equipment = next.equipment;
        if (Array.isArray(equipment) && equipment.length) {
            const decoded = equipment.map(x => cfg.decodeEquipment(x));
            if (decoded.every(x => x.g2)) next.equipmentGroup2 = [...new Set(decoded.map(x => x.g2))];
            if (decoded.every(x => x.g1)) next.equipmentGroup1 = [...new Set(decoded.map(x => x.g1))];
        } else if (nonblank(equipment)) {
            const decoded = cfg.decodeEquipment(equipment);
            if (decoded.g2) next.equipmentGroup2 = decoded.g2;
            if (decoded.g1) next.equipmentGroup1 = decoded.g1;
        }
        return next;
    }
    function assignOrigin(row, store) {
        const next = { ...row };
        if (store === 'exercises_overrides') {
            delete next.origin;
            delete next.native_id;
            return next;
        }
        next.origin = store === 'exercises_native' ? 'native' : store === 'exercises_user' ? 'user' : 'import';
        if (store !== 'exercises_native') delete next.native_id;
        if (store === 'exercises_import' && next.id.startsWith('import--fithero--')) {
            next.source ??= 'FitHero';
            next.external_source ??= 'FitHero';
            // The old flat export does not contain the original external identifier.
            next.external_exercise_id ??= next.id.slice('import--fithero--'.length);
        }
        return next;
    }
    function fromFlatExercise(row, cfg, i) {
        requireValue(record(row) && nonblank(row.exerciseId) && nonblank(row.name)
            && text(row.gifUrl) && strings(row.targetMuscles) && row.targetMuscles.length === 1
            && strings(row.bodyParts) && row.bodyParts.length <= 1
            && strings(row.equipments) && row.equipments.length > 0
            && strings(row.secondaryMuscles) && strings(row.instructions), 'Exercice ' + (i + 1) + ' : format invalide.');
        const store = prefixStore(row.exerciseId);
        const equipment = store === 'exercises_user' || row.equipments.length > 1 ? [...row.equipments] : row.equipments[0];
        return assignOrigin(derive({ id: row.exerciseId, name: row.name, image: row.gifUrl ?? null,
            muscle: row.targetMuscles[0], bodyPart: row.bodyParts[0] ?? null, equipment,
            muscleGroup1: null, muscleGroup2: null, muscleGroup3: null,
            equipmentGroup1: null, equipmentGroup2: Array.isArray(equipment) ? [...row.equipments] : row.equipments[0],
            secondaryMuscles: [...row.secondaryMuscles], instructions: [...row.instructions] }, cfg), store);
    }
    function prepareLibrary(payload, cfg) {
        const result = emptyLibrary();
        if (Array.isArray(payload)) {
            requireValue(payload.length > 0, 'Bibliothèque vide.');
            const ids = new Set();
            payload.forEach((row, i) => {
                const next = fromFlatExercise(row, cfg, i);
                requireValue(!ids.has(next.id), 'Identifiant d’exercice dupliqué : ' + next.id);
                ids.add(next.id);
                result[prefixStore(next.id)].push(next);
            });
            return result;
        }
        requireValue(record(payload) && payload.format === 'a0-exercises' && payload.formatVersion === 2
            && record(payload.stores) && Object.keys(payload.stores).length === stores.length
            && stores.every(name => Array.isArray(payload.stores[name])), 'Format de bibliothèque A0 non reconnu.');
        const overrides = new Map();
        for (const row of payload.stores.exercises_overrides) {
            requireValue(record(row) && nonblank(row.id) && !overrides.has(row.id), 'Modification native invalide ou dupliquée.');
            overrides.set(row.id, row);
        }
        const ids = new Set();
        for (const name of stores.filter(name => name !== 'exercises_overrides')) {
            for (const row of payload.stores[name]) {
                requireValue(record(row) && nonblank(row.id) && nonblank(row.name) && !ids.has(row.id),
                    'Exercice invalide ou dupliqué : ' + row?.id);
                requireValue(text(row.muscle) && text(row.image)
                    && (row.equipment == null || typeof row.equipment === 'string' || strings(row.equipment))
                    && (row.secondaryMuscles === undefined || strings(row.secondaryMuscles))
                    && (row.instructions === undefined || strings(row.instructions)), 'Champs invalides : ' + row.id);
                ids.add(row.id);
                const target = name === 'exercises_native' ? prefixStore(row.id) : name;
                const override = overrides.get(row.id);
                requireValue(!override || name === 'exercises_native', 'Modification sans exercice natif : ' + row.id);
                if (override) {
                    requireValue((override.name === undefined || nonblank(override.name))
                        && text(override.muscle) && text(override.image)
                        && (override.equipment == null || typeof override.equipment === 'string' || strings(override.equipment))
                        && (override.secondaryMuscles === undefined || strings(override.secondaryMuscles))
                        && (override.instructions === undefined || strings(override.instructions)), 'Modification invalide : ' + row.id);
                    overrides.delete(row.id);
                }
                if (target !== 'exercises_native' && override) {
                    result[target].push(assignOrigin(derive({ ...row, ...override }, cfg), target));
                } else {
                    result[target].push(assignOrigin(derive(row, cfg), target));
                    if (override) result.exercises_overrides.push(assignOrigin(derive(override, cfg), 'exercises_overrides'));
                }
            }
        }
        requireValue(overrides.size === 0, 'Modification sans exercice natif correspondant.');
        requireValue(ids.size > 0, 'Bibliothèque vide.');
        return result;
    }
    function libraryPayload(data) {
        return { format: 'a0-exercises', formatVersion: 2, exportedAt: new Date().toISOString(), stores: data };
    }
    function libraryCount(data) {
        return data.exercises_native.length + data.exercises_user.length + data.exercises_import.length;
    }
    function missingReferences(data, sessions, routines, plans) {
        const ids = new Set(['exercises_native','exercises_user','exercises_import'].flatMap(name => data[name].map(row => row.id)));
        const missing = new Set();
        const check = id => { if (nonblank(id) && !ids.has(id)) missing.add(id); };
        for (const session of sessions) for (const exercise of session.exercises || []) check(exercise.exercise_id);
        for (const routine of routines) for (const move of routine.moves || []) check(move.exerciseId);
        for (const plan of plans) for (const cycle of Object.values(plan.meso?.cycles || {}))
            for (const day of Object.values(cycle?.days || {}))
                for (const id of Object.keys(day?.exerciseOverrides || {})) check(id);
        return [...missing].sort();
    }
    return { stores, prepareSessions, prepareLibrary, libraryPayload, libraryCount, missingReferences };
})();

