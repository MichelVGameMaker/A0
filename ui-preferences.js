// Préférences des séries : mêmes cellules, clavier et steppers que l’exécution.
(() => {
    const A = window.App;
    const fields = { reps: 'Répétitions', weight: 'Charge', rpe: 'RPE', rest: 'Temps de repos' };
    const choices = { last_set: 'Dernière série', last_session: 'Dernière séance', default: 'Valeur par défaut' };
    const $ = id => document.getElementById(id);
    document.addEventListener('DOMContentLoaded', () => {
        const dialog = $('dlgPreferencesRest'), row = $('prefDefaultRow');
        const keyboardHost = $('prefDefaultKeyboardHost');
        const sourcesDialog = $('dlgPreferencesNewSet'), sourceHost = $('prefNewSetSources');
        const keyboard = A.components.inlineKeyboard || A.components.createInlineKeyboard();
        const editor = A.components.createInlineSetEditor(row);
        const inputs = {
            reps: $('prefDefaultReps'), weight: $('prefDefaultWeight'), rpe: $('prefDefaultRpe'),
            minutes: $('prefRestMinutes'), seconds: $('prefRestSeconds')
        };
        const modals = A.components.modalDialog;
        const vibration = A.TagGroup.binary($('prefSetVibration'), 'Désactivée', 'Activée');
        const supported = A.components.controls.canVibrate();
        const vibrationSummary = $('prefVibrationSummary');
        const refreshVibration = () => {
            const enabled = supported && A.preferences.getSetVibration();
            vibration.setSelection(enabled ? 'on' : 'off');
            vibrationSummary.textContent = !supported ? 'Navigateur incompatible' :
                enabled ? 'Activée' : 'Désactivée';
        };
        refreshVibration();
        if (!supported) {
            $('prefVibrationDetail').textContent = vibrationSummary.textContent;
            vibration.tagElements.forEach(button => { button.disabled = true; });
        }
        const vibrationModal = modals.bind($('dlgVibration'), {
            onConfirm() {
                if (supported) A.preferences.setSetVibration(vibration.getSelection()[0] === 'on');
                refreshVibration();
            }
        });
        $('btnPreferencesVibration').onclick = () => {
            refreshVibration();
            vibrationModal.open();
        };

        const formatRpe = value => value.toLocaleString('fr-FR');
        const refreshThreshold = () => {
            $('prefThresholdSummary').textContent = 'RPE ≥ ' + formatRpe(A.getMinTrackedRpe());
        };
        refreshThreshold();
        let threshold;
        const thresholdModal = modals.bind($('dlgThreshold'), {
            onConfirm() {
                localStorage.setItem('minTrackedRpe', String(threshold));
                A.invalidateStatsCache();
                refreshThreshold();
            }
        });
        $('btnPreferencesThreshold').onclick = () => {
            threshold = A.getMinTrackedRpe();
            $('statsThreshold').replaceChildren(A.components.controls.metricControl({
                label: 'RPE ≥', value: threshold,
                options: Array.from({length: 11}, (_, i) => 5 + i / 2),
                format: formatRpe,
                onSelect(value) { threshold = value; }
            }));
            thresholdModal.open();
        };
        let draft;
        const split = rest => ({minutes: Math.floor(rest / 60), seconds: rest % 60});
        const normalize = () => {
            const read = field => inputs[field].value.trim().replace(',', '.');
            const int = field => Math.max(0, Math.trunc(Number(read(field)) || 0));
            const weight = read('weight'), rpe = read('rpe');
            return { reps: int('reps'), weight: weight === '' ? null : Math.max(0, Number(weight) || 0),
                rpe: rpe === '' ? null : Math.min(10, Math.max(5, Math.round((Number(rpe) || 5) * 2) / 2)),
                rest: int('minutes') * 60 + Math.min(59, int('seconds')) };
        };
        const paint = values => {
            draft = {...values};
            const {minutes, seconds} = split(values.rest);
            inputs.reps.value = values.reps;
            inputs.weight.value = values.weight ?? '';
            inputs.rpe.value = values.rpe ?? '';
            inputs.minutes.value = minutes;
            inputs.seconds.value = String(seconds).padStart(2, '0');
        };
        const refreshSummaries = () => {
            const defaults = A.preferences.getSetDefaults();
            const t = split(defaults.rest);
            $('prefRestSummary').textContent = [defaults.reps + ' reps', (defaults.weight ?? '—') + ' kg',
                'RPE ' + (defaults.rpe ?? '—'), t.minutes + ':' + String(t.seconds).padStart(2,'0')].join(' • ');
            const sources = A.preferences.getNewSetSources();
            $('prefNewSetSummary').textContent = Object.keys(fields).map(field => fields[field] + ' : ' + choices[sources[field]]).join(' • ');
            $('prefRepDurationSummary').textContent = A.preferences.getRepDurationSeconds() + 's par répétition';
        };
        const closeKeyboard = () => {
            if (editor.isOpen()) editor.close();
            for (const input of Object.values(inputs)) input.classList.remove('set-edit-input--active');
        };
        const openField = field => {
            const input = inputs[field]; if (!input) return;
            if (!editor.isOpen()) editor.open(row, {
                values: draft, getValues: () => ({...normalize(), ...split(normalize().rest)}),
                onChange: values => paint(values), onSelectField: openField
            });
            for (const cell of Object.values(inputs)) cell.classList.toggle('set-edit-input--active', cell === input);
            keyboard.attach(input, {host: keyboardHost, revealRow: row, stepperPanel: editor.getStepperPanel(),
                closeOnOutside: false,
                mode: 'input', layout: field === 'reps' ? 'integer' : field === 'rpe' ? 'rpe' :
                    ['minutes','seconds'].includes(field) ? 'time' : 'default',
                splitTimeField: ['minutes','seconds'].includes(field), timeField: field,
                decimalSeparator: ',', onKey: key => {
                    if (key === ':' && ['minutes','seconds'].includes(field)) {
                        openField(field === 'minutes' ? 'seconds' : 'minutes'); return true;
                    }
                    return false;
                },
                getValue: () => input.value,
                onChange: value => {
                    input.value = value;
                    if (field === 'seconds' && Number(value) > 59) input.value = '59';
                    draft = normalize();
                    editor.refreshSteppers();
                },
                actions: [
                    {label: 'défaut', className: 'inline-keyboard-action--emphase-light', close: false,
                        onClick: () => { paint(A.preferences.getInstallationSetDefaults()); editor.refreshSteppers(); }},
                    {label: 'Confirmer', className: 'inline-keyboard-action--emphase inline-keyboard-action--confirm', close: false,
                        onClick: () => { paint(normalize()); closeKeyboard(); }},
                    {label: 'fermer', className: 'inline-keyboard-action--close', close: false, onClick: closeKeyboard}
                ],
                onClose: () => { paint(normalize()); closeKeyboard(); }
            });
        };
        Object.entries(inputs).forEach(([field,input]) => {
            input.addEventListener('click', () => openField(field));
            input.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openField(field);
                }
            });
        });
        $('btnPreferencesRest').addEventListener('click', () => {
            paint(A.preferences.getSetDefaults()); modals.open(dialog);
        });
        modals.bind(dialog, {
            onConfirm: () => { A.preferences.setSetDefaults(normalize()); refreshSummaries(); },
            onClose: closeKeyboard
        });
        $('btnPreferencesNewSet').addEventListener('click', () => {
            const prefs = A.preferences.getNewSetSources();
            sourceHost.replaceChildren();
            Object.entries(fields).forEach(([field,label]) => {
                const group = document.createElement('fieldset');
                group.className = 'pref-source-group radio-group';
                const legend = document.createElement('legend'); legend.textContent = label;
                group.append(legend);
                Object.entries(choices).forEach(([value,text]) => {
                    const option = document.createElement('label'); option.className = 'choice-row';
                    const radio = document.createElement('input');
                    radio.type = 'radio'; radio.className = 'app-check'; radio.name = 'pref-source-' + field;
                    radio.value = value; radio.checked = prefs[field] === value;
                    const span = document.createElement('span'); span.textContent = text;
                    option.append(radio, span); group.append(option);
                });
                sourceHost.append(group);
            });
            modals.open(sourcesDialog);
        });
        modals.bind(sourcesDialog, { onConfirm: () => {
            A.preferences.setNewSetSources(Object.fromEntries(Object.keys(fields).map(field => [field,
                sourceHost.querySelector('input[name="pref-source-' + field + '"]:checked').value])));
            refreshSummaries();
        } });
        const repDialog = $('dlgPreferencesRepDuration');
        $('btnPreferencesRepDuration').addEventListener('click', () => {
            $('prefRepDurationSeconds').value = A.preferences.getRepDurationSeconds(); modals.open(repDialog);
        });
        modals.bind(repDialog, { onConfirm: () => {
            A.preferences.setRepDurationSeconds($('prefRepDurationSeconds').value);
            refreshSummaries();
        } });
        refreshSummaries();
    });
})();
