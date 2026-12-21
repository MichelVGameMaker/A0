(() => {
    const A = (window.App = window.App || {});
    const components = (A.components = A.components || {});

    const refs = {
        dialog: null,
        title: null,
        message: null,
        status: null,
        confirmActions: null,
        confirmButton: null,
        cancelButton: null
    };
    let refsResolved = false;
    let currentMode = 'confirm';

    function ensureRefs() {
        if (refsResolved) {
            return refs;
        }
        refs.dialog = document.getElementById('dlgConfirm');
        if (!refs.dialog) {
            throw new Error('confirmDialog: élément #dlgConfirm introuvable.');
        }
        refs.title = refs.dialog.querySelector('[data-role="confirm-title"]');
        refs.message = refs.dialog.querySelector('[data-role="confirm-message"]');
        refs.status = refs.dialog.querySelector('[data-role="confirm-status"]');
        refs.confirmActions = refs.dialog.querySelector('[data-role="confirm-actions"]');
        refs.confirmButton = refs.confirmActions?.querySelector('[data-action="confirm"]');
        refs.cancelButton = refs.confirmActions?.querySelector('[data-action="cancel"]');
        components.modalDialog.bind(refs.dialog);
        refsResolved = true;
        return refs;
    }

    function setMode(mode) {
        currentMode = mode === 'confirm-only' ? 'confirm-only' : 'confirm';
        if (refs.cancelButton) {
            refs.cancelButton.hidden = currentMode === 'confirm-only';
        }
    }

    function updateContent({ title, message }) {
        if (refs.title) {
            refs.title.textContent = title || 'Confirmation';
        }
        if (refs.message) {
            refs.message.textContent = message || '';
        }
    }

    function updateLabels({ confirmLabel, cancelLabel }) {
        if (refs.confirmButton) {
            const fallback = currentMode === 'confirm-only' ? 'OK' : 'Confirmer';
            refs.confirmButton.textContent = confirmLabel || fallback;
            components.controls.confirmBadge(refs.confirmButton);
        }
        if (refs.cancelButton) {
            refs.cancelButton.textContent = cancelLabel || 'Annuler';
        }
    }

    function updateVariant(variant) {
        const allowed = ['info', 'danger', 'error'];
        const safeVariant = allowed.includes(variant) ? variant : 'info';
        refs.confirmButton?.classList.toggle('danger', safeVariant === 'danger');
        refs.confirmButton?.classList.toggle('major', safeVariant !== 'danger');
        refs.dialog?.classList.remove('confirm-dialog--info', 'confirm-dialog--danger', 'confirm-dialog--error');
        refs.dialog?.classList.add(`confirm-dialog--${safeVariant}`);
        if (!refs.status) {
            return;
        }
        if (safeVariant === 'error') {
            refs.status.textContent = 'Erreur';
            refs.status.hidden = false;
        } else {
            refs.status.textContent = '';
            refs.status.hidden = true;
        }
    }

    async function openDialog(options = {}) {
        ensureRefs();
        const {
            title,
            message,
            mode,
            confirmLabel,
            cancelLabel,
            variant
        } = options;
        if (refs.dialog.open) {
            await new Promise(resolve => {
                refs.dialog.addEventListener('close', resolve, { once: true });
                refs.dialog.close('cancel');
            });
        }
        setMode(mode);
        updateContent({ title, message });
        updateLabels({ confirmLabel, cancelLabel });
        updateVariant(variant);
        return new Promise((resolve) => {
            const onClose = () => {
                refs.dialog.removeEventListener('close', onClose);
                resolve(refs.dialog.returnValue || 'cancel');
            };
            refs.dialog.addEventListener('close', onClose);
            components.modalDialog.open(refs.dialog);
        });
    }

    async function confirm(options = {}) {
        const result = await openDialog({ ...options, mode: 'confirm' });
        return result === 'confirm';
    }

    async function alert(options = {}) {
        await openDialog({ ...options, mode: 'confirm-only' });
        return true;
    }

    components.confirmDialog = {
        confirm,
        alert
    };
})();
