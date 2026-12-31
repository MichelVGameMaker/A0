// Comportement commun des dialogues d’édition et de confirmation.
(() => {
    const A = window.App = window.App || {};
    const components = A.components = A.components || {};
    const bindings = new WeakMap();

    // Calendrier, menus et galerie partagent aussi le cycle natif du dialogue.
    function show(dialog) {
        if (!dialog || dialog.open) return;
        dialog.returnValue = '';
        // Never preselect an action when opening a dialog without a heading.
        if (!dialog.autofocus && !dialog.querySelector('[autofocus]')) {
            const target = dialog.querySelector('.modal-title, h1, h2') || dialog.querySelector('form');
            if (target) target.tabIndex = -1;
            (target || dialog).autofocus = true;
        }
        dialog.showModal();
        const body = dialog.querySelector('.modal-body');
        if (body) body.scrollTop = 0;
        // The selector menu has its own anchored reveal. Preserve each dialog's CSS centering.
        if (!dialog.matches('.metric-control-menu')) {
            const frame = (y, w, h) => ({
                transform: `translateY(${y}px) scale(${w},${h})`, composite: 'add'
            });
            components.controls.playRebound(dialog, [
                frame(-18, .83, .70), frame(4, 1.012, .98), frame(-2, .995, 1.01),
                frame(1, 1.003, .996), frame(-.5, 1, 1.002), frame(0, 1, 1)
            ]);
        }
    }

    function bind(dialog, { onConfirm, onClose, autoSave = false } = {}) {
        if (!dialog) return;
        if (bindings.has(dialog)) return bindings.get(dialog);
        const form = dialog.querySelector('.modal-form');
        const cancel = dialog.querySelector('[data-action="cancel"]');
        const confirm = dialog.querySelector('[data-action="confirm"]');
        if (!form || !cancel || (!autoSave && !confirm)) throw new Error('Structure de dialogue standard incomplète : ' + dialog.id);
        let busy = false;
        const viewport = window.visualViewport;
        function fitViewport() {
            // During an iOS viewport transition keep the CSS dimensions until valid.
            if (!dialog.open || !viewport || !(viewport.height > 0) || !Number.isFinite(viewport.offsetTop)) return;
            dialog.style.setProperty('--modal-visible-height', Math.min(viewport.height * 0.85, 640) + 'px');
            dialog.style.setProperty('--modal-visible-center', viewport.offsetTop + viewport.height / 2 + 'px');
        }


        function dismiss() {
            if (!busy) close(dialog);
        }

        async function accept() {
            if (!dialog.open || busy || !form.reportValidity()) return;
            busy = true;
            cancel.disabled = confirm.disabled = true;
            try {
                const result = await onConfirm?.();
                if (result !== false && dialog.open) dialog.close('confirm');
            } catch (error) {
                console.error('Erreur de validation du dialogue ' + dialog.id, error);
                alert('La modification n’a pas été enregistrée. Réessayez ou annulez.');
            } finally {
                busy = false;
                cancel.disabled = confirm.disabled = false;
            }
        }

        cancel.addEventListener('click', dismiss);
        confirm?.addEventListener('click', accept);
        form.addEventListener('submit', event => {
            event.preventDefault();
            if (!autoSave) void accept();
        });
        dialog.addEventListener('cancel', event => {
            event.preventDefault();
            dismiss();
        });
        dialog.addEventListener('click', event => {
            if (event.target !== dialog) return;
            const rect = dialog.getBoundingClientRect();
            if (event.clientX < rect.left || event.clientX > rect.right ||
                event.clientY < rect.top || event.clientY > rect.bottom) dismiss();
        });
        dialog.addEventListener('close', () => {
            viewport?.removeEventListener('resize', fitViewport);
            viewport?.removeEventListener('scroll', fitViewport);
            dialog.style.removeProperty('--modal-visible-height');
            dialog.style.removeProperty('--modal-visible-center');
            onClose?.(dialog.returnValue);
        });

        const controller = {
            open() {
                if (dialog.open) return;
                show(dialog);
                fitViewport();
                viewport?.addEventListener('resize', fitViewport);
                viewport?.addEventListener('scroll', fitViewport);
            },
            cancel: dismiss
        };
        bindings.set(dialog, controller);
        return controller;
    }

    function open(dialog) {
        const controller = bindings.get(dialog);
        if (!controller) throw new Error('Dialogue standard non initialisé : ' + dialog?.id);
        controller.open();
    }

    function close(dialog) {
        if (dialog?.open) dialog.close('cancel');
    }

    components.modalDialog = { bind, open, show, close };
})();
