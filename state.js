(() => {
    const existing = window.App || {};

    /* STATE */
    existing.EMPHASIS = '#0f62fe';
    existing.el = existing.el || {};
    existing.activeDate = null;
    existing.currentAnchor = null;
    existing.plannedRoutineName = null;
    existing.calendarMonth = null;

    /* WIRE */

    /* ACTIONS */
    const locations = Object.freeze({
        gym: '🏋️ Salle', home: '🏠 Maison', work: '💼 Travail',
        stadium: '🏟️ Stade', forest: '🌲 Forêt', pool: '🏊 Piscine'
    });
    existing.normalizeTrainingLocation = value => Object.prototype.hasOwnProperty.call(locations, value) ? value : null;
    existing.trainingLocationLabel = value => locations[existing.normalizeTrainingLocation(value)] || '';
    existing.locationText = value => existing.trainingLocationLabel(value).replace(/^\S+\s+/, '');
    const locationIcons = { gym:'Dumbbell', home:'House', work:'BriefcaseBusiness', stadium:'Goal', forest:'Trees', pool:'Waves' };
    existing.populateTrainingLocationSelect = (select, value) => {
        if (!select) return;
        if (!select.options.length) {
            select.add(new Option('Lieu', ''));
            for (const [key, label] of Object.entries(locations)) select.add(new Option(label.slice(label.indexOf(' ') + 1), key));
            for (const option of select.options) option.dataset.icon = locationIcons[option.value] || 'MapPin';
        }
        select.value = existing.normalizeTrainingLocation(value) || '';
        existing.components.controls.bindSelect(select);
    };
    const trainingTypes = Object.freeze({
        strength: 'Force', hypertrophy: 'Hypertrophie', endurance: 'Endurance',
        technique: 'Technique', activation: 'Activation', mobility: 'Mobilité',
        rehabilitation: 'Rééducation', recovery: 'Récupération'
    });
    const stopReasons = Object.freeze({
        muscle_fatigue: 'Fatigue musculaire', reps_reached: 'Objectif atteint',
        joint_caution: 'Prudence articulaire', pain: 'Douleur',
        technique_breakdown: 'Dégradation technique', lack_of_time: 'Manque de temps'
    });
    const enumValue = (choices, value) => typeof value === 'string' &&
        Object.prototype.hasOwnProperty.call(choices, value) ? value : null;
    const populateSelect = (select, choices, value, emptyLabel) => {
        if (!select) return;
        if (!select.options.length) {
            select.add(new Option(emptyLabel, ''));
            for (const [key, label] of Object.entries(choices)) select.add(new Option(label, key));
        } else {
            select.options[0].text = emptyLabel;
        }
        select.value = enumValue(choices, value) || '';
        existing.components.controls.bindSelect(select);
    };
    existing.normalizeTrainingType = value => enumValue(trainingTypes, value);
    existing.trainingTypeLabel = value => trainingTypes[existing.normalizeTrainingType(value)] || '';
    existing.populateTrainingTypeSelect = (select, value, emptyLabel = 'Type de séance') =>
        populateSelect(select, trainingTypes, value, emptyLabel);
    existing.normalizeStopReason = value => enumValue(stopReasons, value);
    existing.stopReasonLabel = value => stopReasons[existing.normalizeStopReason(value)] || '';
    existing.populateStopReasonSelect = (select, value) =>
        populateSelect(select, stopReasons, value, 'Non renseigné');
    // Effective type is derived on read only; never write a session default to its exercises.
    existing.effectiveTrainingType = (session, exercise) =>
        existing.normalizeTrainingType(exercise?.training_type) || existing.normalizeTrainingType(session?.training_type);
    existing.executionSymmetryLabel = value => value === true ? 'Dissymétrique' : value === false ? 'Symétrique' : 'Non renseignée';


    /* UTILS */
    /**
     * Formatte une date pour l'interface utilisateur.
     * @param {Date} date Date à afficher.
     * @returns {string} Représentation localisée.
     */
    existing.fmtUI = function fmtUI(date) {
        return date
            .toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: '2-digit' })
            .replace('.', '');
    };

    /**
     * Retourne la clé ISO YYYY-MM-DD.
     * @param {Date} date Date source.
     * @returns {string} Clé normalisée.
     */
    existing.ymd = function ymd(date) {
        return [date.getFullYear(), date.getMonth()+1, date.getDate()]
            .map(n => String(n).padStart(2,'0')).join('-');
    };

    /**
     * Retourne la clé compacte YYYYMMDD pour une séance.
     * @param {Date} date Date source.
     * @returns {string} Clé compacte.
     */
    existing.sessionId = function sessionId(date) {
        return existing.ymd(date).replace(/-/g, '');
    };

    /**
     * Retourne la date ISO complète d'une séance.
     * @param {Date} date Date source.
     * @returns {string} Date ISO 8601.
     */
    existing.sessionISO = function sessionISO(date) {
        return existing.ymd(date) + 'T00:00:00';
    };

    /**
     * Reconstitue une clé YYYY-MM-DD depuis un identifiant compact.
     * @param {string} id Identifiant YYYYMMDD.
     * @returns {string|null} Clé ISO ou `null`.
     */
    existing.sessionDateKeyFromId = function sessionDateKeyFromId(id) {
        if (!id || typeof id !== 'string' || id.length !== 8) {
            return null;
        }
        return `${id.slice(0, 4)}-${id.slice(4, 6)}-${id.slice(6, 8)}`;
    };

    existing.parseSessionDate = value =>
        new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + 'T00:00:00' : value);

    // Les anciennes clés provenaient du jour UTC de minuit local.
    // Conserver les suffixes et les références, même après renommage.
    existing.alignSessionDay = function (row, key) {
        const date = new Date(row.date);
        if (!key) {
            if (!/^\d{8}$/.test(row.id) || !Number.isFinite(date.getTime()) ||
                !/Z$/.test(row.date) || date.getHours() || date.getMinutes() ||
                date.getSeconds() || date.getMilliseconds()) return row;
            key = existing.ymd(date);
            const utcId = date.toISOString().slice(0, 10).replaceAll('-', '');
            if (row.id !== utcId && row.id !== existing.sessionId(date)) return row;
        }
        const id = key.replaceAll('-', '');
        const prefix = value => typeof value === 'string' ? value.replace(/^\d{8}(?=_)/, id) : value;
        row.id = id;
        row.date = key + 'T00:00:00';
        const seen = new Set();
        for (const exercise of row.exercises || []) {
            exercise.id = prefix(exercise.id);
            if (exercise.id && seen.has(exercise.id)) throw Error('Exercice en double le ' + key);
            seen.add(exercise.id);
            exercise.date = row.date;
            for (const set of exercise.sets || []) set.id = prefix(set.id);
        }
        for (const group of row.supersets || []) {
            if (Array.isArray(group.exerciseIds)) group.exerciseIds = group.exerciseIds.map(prefix);
        }
        return row;
    };

    /**
     * Calcule un 1RM estimé à partir du poids et des répétitions.
     * @param {number} weight Charge utilisée.
     * @param {number} reps Répétitions réalisées.
     * @returns {number|null} 1RM estimé ou `null`.
     */
    existing.calculateOrm = function calculateOrm(weight, reps) {
        if (weight == null || weight === '') return null;
        const load = Number(weight);
        const count = Number(reps);
        if (!Number.isFinite(load) || !Number.isFinite(count) || count <= 0) {
            return null;
        }
        return load * (1 + count / 30);
    };

    /**
     * Calcule un 1RM estimé en tenant compte du RPE.
     * @param {number} weight Charge utilisée.
     * @param {number} reps Répétitions réalisées.
     * @param {number} rpe RPE enregistré.
     * @returns {number|null} 1RM estimé ou `null`.
     */
    existing.calculateOrmWithRpe = function calculateOrmWithRpe(weight, reps, rpe) {
        if (weight == null || weight === '') return null;
        const load = Number(weight);
        const count = Number(reps);
        if (!Number.isFinite(load) || !Number.isFinite(count) || count <= 0) {
            return null;
        }
        const rawRpe = rpe == null || rpe === '' ? 8 : Number.isFinite(Number(rpe)) ? Number(rpe) : 10;
        const normalizedRpe = Math.min(10, Math.max(0, rawRpe));
        const repsInReserve = Math.max(0, 9.5 - normalizedRpe);
        return existing.calculateOrm(load, count + repsInReserve);
    };


    /**
     * Seuil minimum de RPE utilisé pour les métriques qui filtrent les séries.
     * @returns {number} Seuil de RPE inclusif.
     */
    existing.getMinTrackedRpe = function getMinTrackedRpe() {
        const value = Number(localStorage.getItem('minTrackedRpe'));
        return value >= 5 && value <= 10 && Number.isInteger(value * 2) ? value : 7;
    };

    /**
     * Retourne la date du jour sans composante horaire.
     * @returns {Date} Date du jour.
     */
    existing.today = function today() {
        return new Date(new Date().toDateString());
    };

    /**
     * Ajoute un nombre de jours à une date.
     * @param {Date} date Date de base.
     * @param {number} delta Nombre de jours à ajouter.
     * @returns {Date} Nouvelle date.
     */
    existing.addDays = function addDays(date, delta) {
        const next = new Date(date);
        next.setDate(next.getDate() + delta);
        return next;
    };

    /**
     * Retourne le lundi de la semaine contenant la date fournie.
     * @param {Date} date Date de base.
     * @returns {Date} Lundi correspondant.
     */
    existing.startOfWeek = function startOfWeek(date) {
        const base = new Date(date);
        const day = base.getDay();
        const diff = (day + 6) % 7;
        base.setDate(base.getDate() - diff);
        return new Date(base.toDateString());
    };

    /**
     * Calcule l'index de jour dans le planning (1..N) pour une date donnée.
     * @param {Date} date Date ciblée.
     * @param {{length?: number, startDate?: string}|null} plan Plan actif.
     * @returns {number|null} Index du jour (1..N) ou `null` si indéterminé.
     */
    existing.getPlanDayIndex = function getPlanDayIndex(date, plan) {
        if (!plan || !(date instanceof Date)) {
            return null;
        }
        const length = Number.parseInt(plan.length, 10);
        if (!Number.isFinite(length) || length < 1) {
            return null;
        }
        const cappedLength = Math.min(28, Math.max(1, length));
        const startDate = plan.startDate
            ? new Date(`${plan.startDate}T00:00:00`)
            : existing.today();
        const start = new Date(startDate.toDateString());
        const target = new Date(date.toDateString());
        const diffMs = target.getTime() - start.getTime();
        const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));
        const offset = ((diffDays % cappedLength) + cappedLength) % cappedLength;
        return offset + 1;
    };

    const VALUE_STATE_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);

    function resolveDefaultValue(element) {
        if (!element) {
            return '';
        }
        if (element.dataset.defaultValue !== undefined) {
            return element.dataset.defaultValue;
        }
        if (element instanceof HTMLSelectElement) {
            const explicitDefault = Array.from(element.options).find((option) => option.defaultSelected);
            if (explicitDefault) {
                return explicitDefault.value;
            }
        }
        if ('defaultValue' in element) {
            return element.defaultValue ?? '';
        }
        return '';
    }

    function normalizeValue(value) {
        if (value == null) {
            return '';
        }
        return String(value);
    }

    /**
     * Met à jour les classes .has-value / .is-default d'un champ.
     * @param {HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement|null} element Champ cible.
     * @returns {void}
     */
    existing.updateValueState = function updateValueState(element) {
        if (!element || !VALUE_STATE_TAGS.has(element.tagName)) {
            return;
        }
        const defaultValue = normalizeValue(resolveDefaultValue(element));
        element.dataset.defaultValue = defaultValue;
        const currentValue = normalizeValue(element.value);
        const hasUserValue = currentValue.trim().length > 0 && currentValue !== defaultValue;
        const isDefault = !hasUserValue;

        element.classList.toggle('has-value', hasUserValue);
        element.classList.toggle('is-default', isDefault);
        if (element.tagName === 'SELECT') existing.components.controls.bindSelect(element);
    };

    /**
     * Ajoute les écouteurs pour suivre le contenu d'un ou plusieurs champs et ajuster les classes.
     * @param {HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement|Array<HTMLElement|null>} targets Champs à suivre.
     * @param {{defaultValue?: string}} [options] Options (valeur par défaut explicite).
     * @returns {void}
     */
    existing.watchValueState = function watchValueState(targets, options = {}) {
        const elements = Array.isArray(targets) ? targets : [targets];
        elements.forEach((element) => {
            if (!element || !VALUE_STATE_TAGS.has(element.tagName)) {
                return;
            }
            const defaultValue =
                options.defaultValue !== undefined
                    ? normalizeValue(options.defaultValue)
                    : normalizeValue(resolveDefaultValue(element));
            element.dataset.defaultValue = defaultValue;
            const handler = () => existing.updateValueState(element);
            const eventName = element instanceof HTMLSelectElement ? 'change' : 'input';
            if (!element.dataset.valueStateWired) {
                element.addEventListener(eventName, handler);
                element.dataset.valueStateWired = '1';
            }
            handler();
        });
    };

    window.App = existing;
})();

