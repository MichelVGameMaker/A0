/* db.js — IndexedDB helpers (stores: exercises_native, exercises_user, exercises_import, exercises_overrides, routines, plans, sessions) */
const db = (() => {
    /* STATE */
    const DB_NAME = 'A0-db';
    const DB_VER = 5;
    let handle;
    let memoryMode = false;
    const memoryStores = {
        exercise_images: new Map(),
        exercises_native: new Map(),
        exercises_overrides: new Map(),
        exercises_user: new Map(),
        exercises_import: new Map(),
        routines: new Map(),
        plans: new Map(),
        sessions: new Map()
    };

    /* WIRE */

    /* ACTIONS */
    /**
     * Initialise la connexion IndexedDB et mémorise l'instance.
     * @returns {Promise<void>} Promesse résolue lorsque la connexion est prête.
     */
    async function init() {
        try {
            handle = await open();
            memoryMode = false;
        } catch (error) {
            if (['AbortError', 'VersionError', 'QuotaExceededError', 'ConstraintError'].includes(error.name)) {
                alert('Ouverture des séances interrompue. Données conservées. Fermez les autres fenêtres A0 et vérifiez la sauvegarde.');
                throw error;
            }
            console.warn('IndexedDB indisponible, bascule en mémoire.', error);
            handle = null;
            memoryMode = true;
        }
    }

    /**
     * Retourne une valeur depuis un store.
     * @param {string} store Nom du store cible.
     * @param {IDBValidKey} key Clé recherchée.
     * @returns {Promise<unknown>} Valeur trouvée ou `null`.
     */
    async function get(store, key) {
        if (store === 'exercises') {
            return getExercise(key);
        }
        return rawGet(store, key);
    }

    /**
     * Écrit une valeur dans un store.
     * @param {string} store Nom du store cible.
     * @param {unknown} value Donnée à persister.
     * @returns {Promise<boolean>} `true` une fois l'opération terminée.
     */
    async function put(store, value) {
        if (store === 'exercises') {
            return putExercise(value);
        }
        const result = await rawPut(store, value);
        if (store === 'sessions') window.App.scheduleSync?.();
        return result;
    }

    /**
     * Liste toutes les valeurs d'un store.
     * @param {string} store Nom du store cible.
     * @returns {Promise<unknown[]>} Valeurs présentes.
     */
    async function getAll(store) {
        if (store === 'exercises') {
            return getAllExercises();
        }
        return rawGetAll(store);
    }

    /**
     * Compte les enregistrements d'un store.
     * @param {string} store Nom du store cible.
     * @returns {Promise<number>} Nombre d'entrées.
     */
    async function count(store) {
        if (store === 'exercises') {
            return countExercises();
        }
        return rawCount(store);
    }

    /**
     * Supprime une entrée depuis un store.
     * @param {string} store Nom du store cible.
     * @param {IDBValidKey} key Clé à supprimer.
     * @returns {Promise<boolean>} `true` une fois l'opération réalisée.
     */
    async function del(store, key) {
        if (store === 'exercises') {
            return deleteExercise(key);
        }
        return rawDelete(store, key);
    }

    /**
     * Récupère une séance via sa date.
     * @param {string} dateKey Clé de date (YYYY-MM-DD) ou identifiant YYYYMMDD.
     * @returns {Promise<unknown>} Séance ou `null`.
     */
    async function getSession(dateKey) {
        const sessionId = normalizeSessionId(dateKey);
        if (!sessionId) {
            return null;
        }
        const session = await get('sessions', sessionId);
        return ensureSession(session);
    }

    /**
     * Sauvegarde une séance.
     * @param {object} session Objet séance à persister.
     * @returns {Promise<boolean>} Confirmation d'écriture.
     */
    async function saveSession(session) {
        const hydrated = ensureSession(session);
        return put('sessions', hydrated);
    }

    /**
     * Liste les dates disposant d'une séance.
     * @param {{includeSessions?:boolean}} options Réutiliser les séances déjà lues pour l’historique.
     * @returns {Promise<Array<{date: string, session?: object}>>} Dates recensées.
     */
    async function listSessionDates({includeSessions = false} = {}) {
        const all = await getAll('sessions');
        return all
            .filter((session) => hasDoneSet(session))
            .map(session => {
                const date = normalizeDateKey(session?.id || session?.date);
                return includeSessions ? { date, session } : { date };
            })
            .filter((entry) => entry.date);
    }

    // Un seul parcours IndexedDB, même si le rang demandé est rare.
    async function previousExerciseSets(exerciseId, cutoff) {
        const sessions = await getAll('sessions');
        return sessions.map(session => ({ session, date: normalizeDateKey(session.id || session.date) }))
            .filter(({ date }) => date && date < cutoff)
            .sort((a, b) => b.date.localeCompare(a.date))
            .map(({ session }) => session.exercises?.find(ex =>
                ex.exercise_id === exerciseId && ex.sets?.length)?.sets)
            .filter(Boolean);
    }

    /**
     * Liste les dates disposant d'une séance avec des séries prévues ou faites.
     * @returns {Promise<Array<{date: string}>>} Dates recensées.
     */
    async function listSessionDatesWithActivity() {
        const all = await getAll('sessions');
        return all
            .filter((session) => hasPlannedOrDoneSet(session))
            .map((session) => ({ date: normalizeDateKey(session?.id || session?.date) }))
            .filter((entry) => entry.date);
    }

    /**
     * Retourne le plan actif.
     * @returns {Promise<object|null>} Plan actif ou `null`.
     */
    async function getActivePlan() {
        const all = await getAll('plans');
        return all.find((plan) => plan.active) || null;
    }

    /**
     * Importe les exercices externes la première fois.
     * @returns {Promise<void>} Promesse résolue une fois l'import terminé ou ignoré.
     */
    async function readExerciseLibrary(includeImages = false) {
        const names = [...A0DataExchange.stores];
        if (includeImages) names.push('exercise_images');
        if (memoryMode) return Object.fromEntries(names.map(name => [name, Array.from(memoryStore(name).values())]));
        if (!handle) throw new Error('IndexedDB non initialisé.');
        return new Promise((resolve, reject) => {
            const tx = handle.transaction(names, 'readonly');
            const data = {};
            tx.oncomplete = () => resolve(data);
            tx.onabort = () => reject(tx.error || new Error('Lecture de la bibliothèque annulée.'));
            for (const name of names) {
                const request = tx.objectStore(name).getAll();
                request.onsuccess = () => { data[name] = request.result || []; };
            }
        });
    }

    function assertLibraryReferences(data, sessions, routines, plans) {
        const missing = A0DataExchange.missingReferences(data, sessions, routines, plans);
        if (missing.length) {
            throw new Error('Exercices utilisés mais absents du fichier : ' + missing.slice(0, 15).join(', ')
                + (missing.length > 15 ? '… (' + missing.length + ' au total)' : ''));
        }
    }

    async function replaceExerciseLibrary(data, images = []) {
        if (memoryMode && images.length) throw new Error('Stockage local indisponible.');
        data = { ...data, exercise_images: images };
        const stores = [...A0DataExchange.stores, 'exercise_images'];
        const dependencyStores = ['sessions', 'routines', 'plans'];
        if (memoryMode) {
            const dependencies = dependencyStores.map(name => Array.from(memoryStore(name).values()));
            assertLibraryReferences(data, ...dependencies);
            await writeImport(data, { replace: true });
            return;
        }
        if (!handle) throw new Error('IndexedDB non initialisé.');
        return new Promise((resolve, reject) => {
            const tx = handle.transaction([...stores, ...dependencyStores], 'readwrite');
            let failure;
            tx.oncomplete = () => resolve();
            tx.onabort = () => reject(failure || tx.error || new Error('Import de la bibliothèque annulé.'));
            const dependencies = {};
            let remaining = dependencyStores.length;
            for (const name of dependencyStores) {
                const request = tx.objectStore(name).getAll();
                request.onsuccess = () => {
                    dependencies[name] = request.result || [];
                    if (--remaining !== 0) return;
                    try {
                        assertLibraryReferences(data, ...dependencyStores.map(key => dependencies[key]));
                        for (const storeName of stores) {
                            const store = tx.objectStore(storeName);
                            store.clear();
                            for (const row of data[storeName]) store.add(row);
                        }
                    } catch (error) {
                        failure = error;
                        tx.abort();
                    }
                };
            }
        });
    }

    async function importExternalExercisesIfNeeded(options = {}) {
        const { force = false } = options;
        const currentCount = await rawCount('exercises_native');
        if (!force && currentCount > 0) {
            // Repair the persisted catalog without fetching or replacing personalized data.
            const raw = await readExerciseLibrary();
            const normalized = A0DataExchange.prepareLibrary(A0DataExchange.libraryPayload(raw), CFG);
            if (A0DataExchange.stores.some(name => JSON.stringify(raw[name]) !== JSON.stringify(normalized[name]))) {
                await writeImport(normalized, { replace: true });
            }
            return;
        }
        const url = new URL('data/exercices.json', document.baseURI).href;
        const response = await fetch(url, { cache: 'no-store' });
        if (!response.ok) throw new Error('data/exercices.json introuvable');
        const seed = A0DataExchange.prepareLibrary(await response.json(), CFG);
        const raw = await readExerciseLibrary();
        const hasExisting = A0DataExchange.libraryCount(raw) > 0;
        if (!hasExisting && raw.exercises_overrides.length === 0) {
            await writeImport(seed, { replace: true });
            return;
        }
        // Synchronization updates the base catalog, never removes local exercises or overrides,
        // and does not resurrect deleted personalized/FitHero rows from the bundled catalog.
        const existing = A0DataExchange.prepareLibrary(A0DataExchange.libraryPayload(raw), CFG);
        const known = new Set([...existing.exercises_user, ...existing.exercises_import].map(row => row.id));
        const native = new Map(existing.exercises_native.map(row => [row.id, row]));
        for (const row of seed.exercises_native) {
            if (!known.has(row.id)) native.set(row.id, row);
        }
        existing.exercises_native = [...native.values()];
        await writeImport(existing, { replace: true });
    }

    async function reset() {
        if (handle) {
            handle.close();
            handle = null;
        }

        if (memoryMode) {
            Object.values(memoryStores).forEach((store) => store.clear());
        }

        memoryMode = false;

        if (!('indexedDB' in window)) {
            return true;
        }

        return new Promise((resolve, reject) => {
            const request = indexedDB.deleteDatabase(DB_NAME);
            request.onsuccess = () => resolve(true);
            request.onerror = () => reject(request.error);
            request.onblocked = () => resolve(false);
        });
    }

    /* UTILS */
    function transaction(store, mode = 'readonly') {
        if (!handle) {
            throw new Error('IndexedDB non initialisé.');
        }
        return handle.transaction(store, mode).objectStore(store);
    }

    function open() {
        return new Promise((resolve, reject) => {
            if (!('indexedDB' in window)) {
                reject(new Error('IndexedDB non disponible dans ce contexte.'));
                return;
            }
            const request = indexedDB.open(DB_NAME, DB_VER);
            request.onupgradeneeded = (event) => {
                const database = event.target.result;
                if (event.oldVersion < 5) database.createObjectStore('exercise_images', { keyPath: 'id' });
                if (!database.objectStoreNames.contains('exercises_native')) {
                    database.createObjectStore('exercises_native', { keyPath: 'id' });
                }
                if (!database.objectStoreNames.contains('exercises_overrides')) {
                    database.createObjectStore('exercises_overrides', { keyPath: 'id' });
                }
                if (!database.objectStoreNames.contains('exercises_user')) {
                    database.createObjectStore('exercises_user', { keyPath: 'id' });
                }
                if (!database.objectStoreNames.contains('exercises_import')) {
                    database.createObjectStore('exercises_import', { keyPath: 'id' });
                }
                if (!database.objectStoreNames.contains('routines')) {
                    database.createObjectStore('routines', { keyPath: 'id' });
                }
                if (!database.objectStoreNames.contains('plans')) {
                    database.createObjectStore('plans', { keyPath: 'id' });
                }
                if (!database.objectStoreNames.contains('sessions')) {
                    database.createObjectStore('sessions', { keyPath: 'id' });
                } else {
                    const store = event.target.transaction.objectStore('sessions');
                    if (store.keyPath !== 'id') {
                        const existingRequest = store.getAll();
                        existingRequest.onsuccess = () => {
                            const legacySessions = existingRequest.result || [];
                            database.deleteObjectStore('sessions');
                            const newStore = database.createObjectStore('sessions', { keyPath: 'id' });
                            legacySessions.forEach((legacy) => {
                                const migrated = ensureSession(legacy);
                                if (migrated?.id) {
                                    newStore.add(migrated);
                                }
                            });
                        };
                    }
                }

                if (event.oldVersion < 4 && database.objectStoreNames.contains('exercises')) {
                    const legacyStore = event.target.transaction.objectStore('exercises');
                    const userStore = event.target.transaction.objectStore('exercises_user');
                    const existingRequest = legacyStore.getAll();
                    existingRequest.onsuccess = () => {
                        const legacyExercises = existingRequest.result || [];
                        legacyExercises.forEach((exercise) => {
                            if (exercise?.id) {
                                const migrated = { ...exercise, origin: exercise.origin || 'user' };
                                userStore.put(migrated);
                            }
                        });
                    };
                }
            };
            request.onblocked = () => alert('Fermez les autres fenêtres A0 pour terminer la mise à jour.');
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    // Commit a complete import in one transaction. Any failed request aborts all writes.
    async function writeImport(batches, { replace = false } = {}) {
        const stores = Object.keys(batches);
        if (!stores.length) return;
        const replaceStores = new Set(replace === true ? stores : Array.isArray(replace) ? replace : []);
        if (memoryMode) {
            const staged = stores.map((name) => {
                const map = replaceStores.has(name) ? new Map() : new Map(memoryStore(name));
                for (const row of batches[name]) {
                    if (!row?.id || map.has(row.id)) throw new Error('Identifiant invalide ou dupliqué : ' + row?.id);
                    map.set(row.id, row);
                }
                return [name, map];
            });
            staged.forEach(([name, map]) => { memoryStores[name] = map; });
            return;
        }
        if (!handle) throw new Error('IndexedDB non initialisé.');
        return new Promise((resolve, reject) => {
            const tx = handle.transaction(stores, 'readwrite');
            let failure;
            tx.oncomplete = () => {
                if (stores.includes('sessions')) window.App.scheduleSync?.();
                resolve();
            };
            tx.onabort = () => reject(failure || tx.error || new Error('Import annulé.'));
            tx.onerror = () => { failure = tx.error || failure; };
            try {
                for (const name of stores) {
                    const store = tx.objectStore(name);
                    if (replaceStores.has(name)) store.clear();
                    for (const row of batches[name]) store.add(row);
                }
            } catch (error) {
                failure = error;
                tx.abort();
            }
        });
    }

    async function replaceSessions(sessions, recalculate, { importedExercises = [], canonical = false } = {}) {
        const ids = new Set();
        const prepared = sessions.map((session) => {
            const row = canonical ? session : ensureSession(session);
            if (!row || !/^\d{8}$/.test(row.id) || ids.has(row.id)) {
                throw new Error('Identifiant de séance invalide ou dupliqué : ' + row?.id);
            }
            ids.add(row.id);
            recalculate(row);
            return row;
        });
        const batches = { sessions: prepared };
        if (importedExercises.length) batches.exercises_import = importedExercises;
        await writeImport(batches, { replace: ['sessions'] });
    }

    async function rawGet(store, key) {
        if (memoryMode) {
            return memoryGet(store, key);
        }
        return new Promise((resolve, reject) => {
            const request = transaction(store).get(key);
            request.onsuccess = () => resolve(request.result || null);
            request.onerror = () => reject(request.error);
        });
    }

    async function rawPut(store, value) {
        if (memoryMode) {
            return memoryPut(store, value);
        }
        return new Promise((resolve, reject) => {
            const objectStore = transaction(store, 'readwrite');
            const tx = objectStore.transaction;
            const request = objectStore.put(value);
            tx.oncomplete = () => resolve(true);
            tx.onabort = () => reject(tx.error || request.error || new Error('Transaction annulée.'));
            request.onerror = () => reject(request.error);
        });
    }

    async function rawGetAll(store) {
        if (memoryMode) {
            return memoryGetAll(store);
        }
        return new Promise((resolve, reject) => {
            const request = transaction(store).getAll();
            request.onsuccess = () => {
                const result = request.result || [];
                if (store === 'sessions') {
                    resolve(result.map((session) => ensureSession(session)));
                    return;
                }
                resolve(result);
            };
            request.onerror = () => reject(request.error);
        });
    }

    async function rawCount(store) {
        if (memoryMode) {
            return memoryCount(store);
        }
        return new Promise((resolve, reject) => {
            const request = transaction(store).count();
            request.onsuccess = () => resolve(request.result || 0);
            request.onerror = () => reject(request.error);
        });
    }

    async function rawDelete(store, key) {
        if (memoryMode) {
            return memoryDelete(store, key);
        }
        return new Promise((resolve, reject) => {
            const request = transaction(store, 'readwrite').delete(key);
            request.onsuccess = () => resolve(true);
            request.onerror = () => reject(request.error);
        });
    }

    async function rawClear(store) {
        if (memoryMode) {
            const map = memoryStore(store);
            map.clear();
            return true;
        }
        return new Promise((resolve, reject) => {
            const request = transaction(store, 'readwrite').clear();
            request.onsuccess = () => resolve(true);
            request.onerror = () => reject(request.error);
        });
    }

    async function getExercise(id) {
        if (!id) {
            return null;
        }
        const native = await rawGet('exercises_native', id);
        if (native) {
            const override = await rawGet('exercises_overrides', id);
            return mergeExercise(native, override);
        }
        const user = await rawGet('exercises_user', id);
        if (user) {
            return normalizeStoredExercise(user, user.origin || 'user');
        }
        const imported = await rawGet('exercises_import', id);
        if (imported) {
            return normalizeStoredExercise(imported, imported.origin || 'import');
        }
        return null;
    }

    async function getAllExercises() {
        const [native, overrides, user, imported] = await Promise.all([
            rawGetAll('exercises_native'),
            rawGetAll('exercises_overrides'),
            rawGetAll('exercises_user'),
            rawGetAll('exercises_import')
        ]);
        const overridesById = new Map(overrides.map((entry) => [entry.id, entry]));
        const mergedNative = native.map((exercise) => mergeExercise(exercise, overridesById.get(exercise.id)));
        const mergedUser = user.map((exercise) => normalizeStoredExercise(exercise, exercise.origin || 'user'));
        const mergedImport = imported.map((exercise) => normalizeStoredExercise(exercise, exercise.origin || 'import'));
        return [...mergedNative, ...mergedUser, ...mergedImport];
    }

    async function countExercises() {
        const [nativeCount, userCount, importCount] = await Promise.all([
            rawCount('exercises_native'),
            rawCount('exercises_user'),
            rawCount('exercises_import')
        ]);
        return nativeCount + userCount + importCount;
    }

    // Keep the image and the exercise in sync even if storage runs out.
    async function writeExercise(store, id, row, image) {
        if (memoryMode || image === undefined) {
            if (image) throw new Error('Stockage local indisponible.');
            return row ? rawPut(store, row) : rawDelete(store, id);
        }
        return new Promise((resolve, reject) => {
            const tx = handle.transaction([store, 'exercise_images'], 'readwrite');
            tx.oncomplete = () => resolve(true);
            tx.onabort = () => reject(tx.error || new Error('Enregistrement annulé.'));
            const media = tx.objectStore('exercise_images');
            try {
                if (image) media.put({ id, blob: image });
                else media.delete(id);
                if (row) tx.objectStore(store).put(row);
                else tx.objectStore(store).delete(id);
            } catch (error) {
                tx.abort();
                reject(error);
            }
        });
    }

    async function putExercise(exercise, image) {
        const write = (store, row) => writeExercise(store, exercise.id, row, image);
        if (!exercise || typeof exercise !== 'object') {
            return false;
        }
        const origin = exercise.origin;
        if (origin === 'native') {
            return write('exercises_native', exercise);
        }
        if (origin === 'import') {
            return write('exercises_import', exercise);
        }
        if (origin === 'user') {
            return write('exercises_user', exercise);
        }

        const id = exercise.id;
        const isUser = isUserExerciseId(id);
        const isImport = isImportExerciseId(id);
        if (isUser) {
            return write('exercises_user', { ...exercise, origin: 'user' });
        }
        if (isImport) {
            return write('exercises_import', { ...exercise, origin: 'import' });
        }
        const native = await rawGet('exercises_native', id);
        if (native) {
            const sanitized = { ...exercise };
            delete sanitized.origin;
            delete sanitized.native_id;
            return write('exercises_overrides', sanitized);
        }
        return write('exercises_user', { ...exercise, origin: exercise.origin || 'user' });
    }

    async function deleteExercise(id) {
        if (!id) {
            return false;
        }
        const native = await rawGet('exercises_native', id);
        if (native) {
            return writeExercise('exercises_overrides', id, null, null);
        }
        if (isImportExerciseId(id)) {
            return writeExercise('exercises_import', id, null, null);
        }
        if (isUserExerciseId(id)) {
            return writeExercise('exercises_user', id, null, null);
        }
        const storedUser = await rawGet('exercises_user', id);
        if (storedUser) {
            return writeExercise('exercises_user', id, null, null);
        }
        return writeExercise('exercises_import', id, null, null);
    }

    function mergeExercise(native, override) {
        const base = { ...native, origin: 'native', native_id: native.id };
        if (!override) {
            return base;
        }
        return {
            ...base,
            ...override,
            id: native.id,
            origin: 'modified',
            native_id: native.id
        };
    }

    function normalizeStoredExercise(exercise, fallbackOrigin) {
        if (!exercise || typeof exercise !== 'object') {
            return exercise;
        }
        return {
            ...exercise,
            origin: exercise.origin || fallbackOrigin || null
        };
    }

    function isUserExerciseId(id) {
        return typeof id === 'string' && id.startsWith('user--');
    }

    function isImportExerciseId(id) {
        return typeof id === 'string' && id.startsWith('import--');
    }

    async function countStore(store) {
        return count(store);
    }

    function memoryStore(store) {
        const map = memoryStores[store];
        if (!map) {
            throw new Error(`Store mémoire inconnu: ${store}`);
        }
        return map;
    }

    function memoryGet(store, key) {
        const map = memoryStore(store);
        return Promise.resolve(map.get(key) || null);
    }

    function memoryPut(store, value) {
        const map = memoryStore(store);
        const key =
            store === 'sessions'
                ? value?.id
                : store === 'plans'
                    || store === 'routines'
                    || store === 'exercises_native'
                    || store === 'exercises_overrides'
                    || store === 'exercises_user'
                    || store === 'exercises_import'
                    ? value?.id
                    : null;
        if (!key) {
            console.warn(`Impossible d'insérer dans ${store}: clé manquante.`);
            return Promise.resolve(false);
        }
        map.set(key, value);
        return Promise.resolve(true);
    }

    function memoryGetAll(store) {
        const map = memoryStore(store);
        const values = Array.from(map.values());
        if (store === 'sessions') {
            return Promise.resolve(values.map((session) => ensureSession(session)));
        }
        return Promise.resolve(values);
    }

    function memoryCount(store) {
        const map = memoryStore(store);
        return Promise.resolve(map.size);
    }

    function memoryDelete(store, key) {
        const map = memoryStore(store);
        return Promise.resolve(map.delete(key));
    }

    function normalizeSessionId(value) {
        if (!value) {
            return null;
        }
        const raw = String(value);
        if (/^\d{8}$/.test(raw)) {
            return raw;
        }
        if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
            return raw.replace(/-/g, '');
        }
        const parsed = new Date(raw);
        if (Number.isNaN(parsed.getTime())) {
            return null;
        }
        return window.App.sessionId(parsed);
    }

    function normalizeDateKey(value) {
        if (!value) {
            return null;
        }
        const raw = String(value);
        if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
            return raw;
        }
        if (/^\d{8}$/.test(raw)) {
            return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
        }
        const parsed = new Date(raw);
        if (Number.isNaN(parsed.getTime())) {
            return null;
        }
        return window.App.ymd(parsed);
    }

    function isoFromDateKey(dateKey) {
        if (!dateKey) {
            return null;
        }
        const parsed = new Date(`${dateKey}T00:00:00`);
        if (Number.isNaN(parsed.getTime())) {
            return null;
        }
        return window.App.sessionISO(parsed);
    }

    function normalizeOptionalText(value) {
        if (typeof value !== 'string') {
            return null;
        }
        return value.trim().length ? value : null;
    }

    function pickOptionalText(...values) {
        for (const value of values) {
            if (typeof value === 'string' && value.trim().length) {
                return value;
            }
        }
        return null;
    }

    function hasDoneSet(session) {
        if (!session || !Array.isArray(session.exercises)) {
            return false;
        }
        return session.exercises.some((exercise) => {
            const sets = Array.isArray(exercise?.sets) ? exercise.sets : [];
            return sets.some((set) => set?.done === true);
        });
    }

    function hasPlannedOrDoneSet(session) {
        if (!session || !Array.isArray(session.exercises)) {
            return false;
        }
        return session.exercises.some((exercise) => {
            const sets = Array.isArray(exercise?.sets) ? exercise.sets : [];
            return sets.some((set) => set && (set.done === true || set.done === false));
        });
    }

    function ensureSession(session) {
        if (!session || typeof session !== 'object') {
            return session;
        }
        const dateKey = normalizeDateKey(session.date || session.id);
        const sessionId = normalizeSessionId(session.id || session.date);
        if (sessionId) {
            session.id = sessionId;
        }
        if (!session.date || /^\d{4}-\d{2}-\d{2}$/.test(session.date)) {
            const normalizedDateKey = normalizeDateKey(session.date) || dateKey;
            const iso = isoFromDateKey(normalizedDateKey);
            if (iso) {
                session.date = iso;
            }
        }
        const sessionComments = pickOptionalText(session.comments_session_global, session.comments);
        session.comments_session_global = normalizeOptionalText(sessionComments);
        session.location = window.App.normalizeTrainingLocation(session.location);
        session.training_type = window.App.normalizeTrainingType(session.training_type);
        delete session.comments;
        if (Array.isArray(session.exercises)) {
            session.exercises = normalizeSessionExercises(session);
        }
        const validIds = new Set((session.exercises || []).map(ex => ex.id));
        if (Array.isArray(session.supersets)) session.supersets = session.supersets.map(group => ({
            ...group, exerciseIds: [...new Set((group.exerciseIds || []).filter(id => validIds.has(id)))]
        })).filter(group => group.exerciseIds.length >= 2);
        applySessionRoutineMeta(session);
        return session;
    }

    function normalizeSessionExercises(session) {
        const sessionId = normalizeSessionId(session?.id || session?.date);
        return (session.exercises || [])
            .map((exercise, index) => normalizeSessionExercise(exercise, { sessionId, index, date: session.date }))
            .filter(Boolean);
    }

    function normalizeSessionExercise(exercise, context) {
        if (!exercise || typeof exercise !== 'object') {
            return null;
        }
        const exerciseId = String(exercise.exercise_id || exercise.exerciseId || exercise.type || '').trim();
        const exerciseName = String(
            exercise.exercise_name || exercise.exerciseName || exercise.name || exerciseId || 'Exercice'
        ).trim();
        const sessionId = context?.sessionId || '';
        const date = typeof exercise.date === 'string' ? exercise.date : context?.date || null;
        const sortValue = safeInt(exercise.sort ?? exercise.pos, context?.index != null ? context.index + 1 : 1);
        const id = typeof exercise.id === 'string' && exercise.id.length
            ? exercise.id
            : buildSessionExerciseId(sessionId, exerciseName || exerciseId);

        const routineInstructions = pickOptionalText(
            exercise.instructions_routine_exercice,
            exercise.routine_instructions,
            exercise.routineInstructions,
            exercise.instructions
        );
        const exerciseComments = pickOptionalText(
            exercise.comments_session_exercice,
            exercise.exercise_note,
            exercise.note,
            exercise.details
        );

        const normalized = {
            ...exercise,
            id,
            sort: sortValue,
            exercise_id: exerciseId,
            exercise_name: exerciseName,
            instructions_routine_exercice: normalizeOptionalText(routineInstructions),
            comments_session_exercice: normalizeOptionalText(exerciseComments),
            is_asymmetric: typeof exercise.is_asymmetric === 'boolean' ? exercise.is_asymmetric : null,
            stop_reason: window.App.normalizeStopReason(exercise.stop_reason),
            training_type: window.App.normalizeTrainingType(exercise.training_type),
            date,
            type: typeof exercise.type === 'string' && exercise.type.length ? exercise.type : exerciseId,
            category: typeof exercise.category === 'string' && exercise.category.length ? exercise.category : 'weight_reps',
            weight_unit: typeof exercise.weight_unit === 'string' && exercise.weight_unit.length ? exercise.weight_unit : 'metric',
            distance_unit: typeof exercise.distance_unit === 'string' && exercise.distance_unit.length ? exercise.distance_unit : 'metric'
        };

        normalized.sets = normalizeSessionExerciseSets(normalized.sets, {
            sessionId,
            exerciseId,
            exerciseName,
            date,
            category: normalized.category
        });

        delete normalized.effective_training_type; // computed only for analysis/export
        delete normalized.exerciseId;
        delete normalized.exerciseName;
        delete normalized.routineInstructions;
        delete normalized.note;
        delete normalized.details;
        delete normalized.routine_instructions;
        delete normalized.exercise_note;
        delete normalized.pos;

        return normalized;
    }

    function applySessionRoutineMeta(session) {
        if (!session || typeof session !== 'object') {
            return session;
        }
        const exercises = Array.isArray(session.exercises) ? session.exercises : [];
        const routineIds = [];
        const routineNames = [];
        const routineIdSet = new Set();
        const routineNameSet = new Set();
        let isRoutine = false;

        exercises.forEach((exercise) => {
            if (!exercise || typeof exercise !== 'object') {
                return;
            }
            if (exercise.is_routine === true) {
                isRoutine = true;
            }
            const routineId = typeof exercise.routine_id === 'string' ? exercise.routine_id.trim() : '';
            if (routineId && !routineIdSet.has(routineId)) {
                routineIdSet.add(routineId);
                routineIds.push(routineId);
            }
            const routineName = typeof exercise.routine_name === 'string' ? exercise.routine_name.trim() : '';
            if (routineName && !routineNameSet.has(routineName)) {
                routineNameSet.add(routineName);
                routineNames.push(routineName);
            }
        });

        session.is_routine = isRoutine;
        session.routine_id = routineIds;
        session.routine_name = routineNames;
        return session;
    }

    function normalizeSessionExerciseSets(sets, context = {}) {
        const list = Array.isArray(sets) ? sets : [];
        const sessionId = context.sessionId || '';
        const exerciseId = context.exerciseId || '';
        const exerciseName = context.exerciseName || exerciseId || 'exercice';
        const dateFallback = context.date || null;
        return list.map((set, index) => {
            const pos = safeInt(set?.pos ?? set?.position, index + 1);
            const id = buildSessionSetId(sessionId, exerciseName, pos);
            const date = normalizeSetDate(
                set?.date || set?.updatedAt || set?.updated_at || set?.createdAt || set?.created_at,
                dateFallback
            );
            const time = normalizeSetMetric(set?.time ?? set?.duration ?? set?.seconds);
            const distance = normalizeSetMetric(set?.distance ?? set?.meters ?? set?.kilometers);
            return {
                ...set,
                id,
                pos,
                date,
                type: exerciseId || set?.type || null,
                time,
                distance,
                setType: set?.setType ?? null,
                done: set?.done === true
            };
        });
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
        const pos = String(safeInt(position, 1)).padStart(3, '0');
        const datePrefix = normalizeSessionId(sessionId);
        if (!datePrefix) {
            return `${base}_${pos}`;
        }
        return `${datePrefix}_${base}_${pos}`;
    }

    function slugifyExerciseName(value) {
        return String(value || '')
            .trim()
            .replace(/['’\s]+/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '') || 'exercice';
    }

    function safeInt(value, fallback = 0) {
        const numeric = Number.parseInt(value, 10);
        return Number.isFinite(numeric) ? numeric : fallback;
    }

    function normalizeSetDate(value, fallback) {
        const raw = value ?? fallback;
        if (!raw) {
            return new Date().toISOString();
        }
        const parsed = new Date(raw);
        if (Number.isNaN(parsed.getTime())) {
            return new Date().toISOString();
        }
        return parsed.toISOString();
    }

    function normalizeSetMetric(value) {
        if (value == null || value === '') {
            return null;
        }
        const numeric = Number.parseFloat(value);
        return Number.isFinite(numeric) ? numeric : null;
    }

    return {
        init,
        persistent: () => Boolean(handle && !memoryMode),
        get,
        put,
        putExercise,
        getAll,
        count,
        del,
        getSession,
        saveSession,
        replaceSessions,
        writeImport,
        listSessionDates,
        listSessionDatesWithActivity,
        previousExerciseSets,
        getActivePlan,
        importExternalExercisesIfNeeded,
        readExerciseLibrary,
        replaceExerciseLibrary,
        reset
    };
})();

