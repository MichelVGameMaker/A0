(() => {
    const existing = window.App || {};

    /* STATE */
    const STORAGE_KEY = 'a0.preferences';
    const DEFAULTS = {
        setVibration: true,
        restDefaultEnabled: true,
        restDefaultDuration: 90,
        lastRestDuration: 90,
        defaultReps: 10, defaultWeight: 20, defaultRpe: 8,
        newSetValueSource: 'last_set',
        repDurationSeconds: 4
    };
    let cache = null;

    /* ACTIONS */
    function ensureLoaded() {
        if (cache) {
            return cache;
        }
        let stored = null;
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            stored = raw ? JSON.parse(raw) : null;
        } catch (error) {
            console.warn('Préférences illisibles, réinitialisation.', error);
        }
        if (!stored || typeof stored !== 'object') {
            stored = {};
        }
        if (stored.restDefaultDuration == null && stored.defaultTimerDuration != null) {
            stored.restDefaultDuration = stored.defaultTimerDuration;
        }
        cache = {
            ...DEFAULTS,
            ...stored
        };
        cache.restDefaultEnabled = typeof cache.restDefaultEnabled === 'boolean' ? cache.restDefaultEnabled : true;
        cache.restDefaultDuration = sanitizeDuration(cache.restDefaultDuration);
        cache.lastRestDuration = sanitizeDuration(cache.lastRestDuration, cache.restDefaultDuration);
        cache.newSetValueSource = normalizeNewSetValueSource(cache.newSetValueSource);
        const oldSources = stored.newSetSources || {};
        cache.newSetSources = Object.fromEntries(['reps','weight','rpe','rest'].map(field => [
            field, normalizeNewSetValueSource(oldSources[field] ?? (field === 'rest'
                ? (stored.restDefaultEnabled === false ? 'last_set' : 'default') : cache.newSetValueSource))
        ]));
        cache.repDurationSeconds = sanitizeRepDuration(cache.repDurationSeconds);
        return cache;
    }

    function persist() {
        if (!cache) {
            return;
        }
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
        } catch (error) {
            console.warn('Impossible de sauvegarder les préférences.', error);
        }
    }

    function sanitizeDuration(value, fallback = DEFAULTS.restDefaultDuration) {
        const number = Number(value);
        if (!Number.isFinite(number) || number < 0) {
            return fallback;
        }
        return Math.round(number);
    }

    function sanitizeRepDuration(value, fallback = DEFAULTS.repDurationSeconds) {
        const number = Number(value);
        if (!Number.isFinite(number) || number <= 0) {
            return fallback;
        }
        return Math.round(number);
    }

    /* EXPORT */
    const preferences = existing.preferences || {};

    preferences.getAll = function getAll() {
        const data = ensureLoaded();
        return { ...data };
    };

    preferences.getSetVibration = () => ensureLoaded().setVibration !== false;
    preferences.setSetVibration = enabled => {
        ensureLoaded().setVibration = Boolean(enabled);
        persist();
    };

    preferences.getRestDefaultEnabled = function getRestDefaultEnabled() {
        const data = ensureLoaded();
        return Boolean(data.restDefaultEnabled);
    };

    preferences.setRestDefaultEnabled = function setRestDefaultEnabled(enabled) {
        const data = ensureLoaded();
        data.restDefaultEnabled = Boolean(enabled);
        persist();
        return data.restDefaultEnabled;
    };

    preferences.getRestDefaultDuration = function getRestDefaultDuration() {
        const data = ensureLoaded();
        return sanitizeDuration(data.restDefaultDuration);
    };

    preferences.setRestDefaultDuration = function setRestDefaultDuration(seconds) {
        const data = ensureLoaded();
        const sanitized = sanitizeDuration(seconds);
        data.restDefaultDuration = sanitized;
        persist();
        return sanitized;
    };

    preferences.getLastRestDuration = function getLastRestDuration() {
        const data = ensureLoaded();
        return sanitizeDuration(data.lastRestDuration, data.restDefaultDuration);
    };

    preferences.setLastRestDuration = function setLastRestDuration(seconds) {
        const data = ensureLoaded();
        const sanitized = sanitizeDuration(seconds, data.restDefaultDuration);
        data.lastRestDuration = sanitized;
        persist();
        return sanitized;
    };

    preferences.getRestDurationForNewSet = function getRestDurationForNewSet() {
        const data = ensureLoaded();
        const source = data.restDefaultEnabled ? data.restDefaultDuration : data.lastRestDuration;
        return sanitizeDuration(source, data.restDefaultDuration);
    };

    preferences.getNewSetValueSource = function getNewSetValueSource() {
        const data = ensureLoaded();
        return normalizeNewSetValueSource(data.newSetValueSource);
    };

    preferences.setNewSetValueSource = function setNewSetValueSource(value) {
        const data = ensureLoaded();
        data.newSetValueSource = normalizeNewSetValueSource(value);
        persist();
        return data.newSetValueSource;
    };

    preferences.getRepDurationSeconds = function getRepDurationSeconds() {
        const data = ensureLoaded();
        return sanitizeRepDuration(data.repDurationSeconds);
    };

    preferences.setRepDurationSeconds = function setRepDurationSeconds(seconds) {
        const data = ensureLoaded();
        const sanitized = sanitizeRepDuration(seconds);
        data.repDurationSeconds = sanitized;
        persist();
        return sanitized;
    };

    preferences.getDefaultTimerDuration = function getDefaultTimerDuration() {
        return preferences.getRestDefaultDuration();
    };

    preferences.setDefaultTimerDuration = function setDefaultTimerDuration(seconds) {
        return preferences.setRestDefaultDuration(seconds);
    };

    preferences.reset = function reset() {
        cache = null;
        try { localStorage.removeItem(STORAGE_KEY); } catch {}
        ensureLoaded();
        persist();
    };

    function normalizeNewSetValueSource(value) {
        return ['last_session', 'default', 'last_set'].includes(value) ? value : 'last_set';
    }

    preferences.getInstallationSetDefaults = () => ({ reps: 10, weight: 20, rpe: 8, rest: 90 });
    preferences.getSetDefaults = () => {
        const d = ensureLoaded();
        return { reps: d.defaultReps, weight: d.defaultWeight, rpe: d.defaultRpe, rest: d.restDefaultDuration };
    };
    preferences.setSetDefaults = values => {
        const d = ensureLoaded();
        d.defaultReps = Math.max(0, Math.trunc(Number(values.reps) || 0));
        d.defaultWeight = values.weight == null ? null : Math.max(0, Number(values.weight) || 0);
        d.defaultRpe = values.rpe == null ? null : Math.min(10, Math.max(5, Math.round(Number(values.rpe) * 2) / 2));
        d.restDefaultDuration = sanitizeDuration(values.rest);
        persist();
    };
    preferences.getNewSetSources = () => ({ ...ensureLoaded().newSetSources });
    preferences.setNewSetSources = sources => {
        const d = ensureLoaded();
        d.newSetSources = Object.fromEntries(['reps','weight','rpe','rest'].map(field => [field, normalizeNewSetValueSource(sources[field])]));
        persist();
    };
    preferences.resolveNewSet = async (exerciseId, sets = [], dateKey) => {
        const sources = preferences.getNewSetSources();
        const defaults = preferences.getSetDefaults();
        let historyLast, todayLast;
        const reference = {};
        const missing = new Set(Object.keys(defaults).filter(key => sources[key] === 'last_session'));
        const last = sets[sets.length - 1];
        const needsHistory = Object.values(sources).includes('last_session') ||
            (!last && Object.values(sources).includes('last_set'));
        if (exerciseId && needsHistory) {
            const cutoff = dateKey || existing.ymd(new Date());
            if (!dateKey && !last) {
                const today = await db.getSession(cutoff);
                const found = today?.exercises?.find(ex => ex.exercise_id === exerciseId && ex.sets?.length);
                if (found) todayLast = found.sets[found.sets.length - 1];
            }
            for (const previous of await db.previousExerciseSets(exerciseId, cutoff)) {
                historyLast ??= previous[previous.length - 1];
                const sameRank = previous.find((set, i) => Number(set.pos ?? i + 1) === sets.length + 1);
                for (const field of missing) {
                    if (sameRank?.[field] == null) continue;
                    reference[field] = sameRank[field];
                    missing.delete(field);
                }
                if (!missing.size) break;
            }
        }
        const current = last || todayLast;
        return Object.fromEntries(Object.keys(defaults).map(field => {
            const value = sources[field] === 'last_set' ? (current || historyLast)?.[field]
                : sources[field] === 'last_session' ? reference[field] ?? current?.[field] : null;
            return [field, value ?? defaults[field]];
        }));
    };
    existing.preferences = preferences;
    window.App = existing;
})();
