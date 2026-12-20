const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

class Target {
    listeners = {};
    addEventListener(type, cb) { (this.listeners[type] ||= []).push(cb); }
    removeEventListener(type, cb) { this.listeners[type] = (this.listeners[type] || []).filter(fn => fn !== cb); }
    emit(type, extra = {}) {
        const event = { target: this, prevented: false, preventDefault() { this.prevented = true; }, ...extra };
        const results = (this.listeners[type] || []).map(fn => fn(event));
        return { event, results };
    }
}
const viewport = Object.assign(new Target(), { height: 667, offsetTop: 0 });
const alerts = [];
const context = { window: { visualViewport: viewport }, console: { error() {} }, alert: message => alerts.push(message) };
vm.runInNewContext(fs.readFileSync('components/modal-dialog.js', 'utf8'), context);
const modal = context.window.App.components.modalDialog;

function fixture() {
    const form = Object.assign(new Target(), { valid: true, reportValidity() { return this.valid; } });
    const cancel = Object.assign(new Target(), { disabled: false });
    const confirm = Object.assign(new Target(), { disabled: false });
    const body = { scrollTop: 99 };
    const props = {};
    const dialog = Object.assign(new Target(), {
        id: 'test', open: false, returnValue: '',
        style: { setProperty: (k,v) => { props[k]=v; }, removeProperty: k => { delete props[k]; } },
        showModal() { this.open = true; },
        close(action) { this.returnValue = action; this.open = false; this.emit('close'); },
        getBoundingClientRect() { return { left: 10, right: 100, top: 10, bottom: 100 }; },
        querySelector(selector) { return ({'.modal-form': form, '[data-action="cancel"]': cancel, '[data-action="confirm"]': confirm, '.modal-body': body})[selector]; }
    });
    return { dialog, form, cancel, confirm, props, body };
}
async function run() {
    const f = fixture();
    let saved = 0, closed = [], resolveSave, fail = false, rejectValidation = false;
    const controller = modal.bind(f.dialog, {
        onConfirm: async () => {
            saved++;
            if (fail) throw new Error('test');
            if (rejectValidation) return false;
            await new Promise(resolve => { resolveSave = resolve; });
        },
        onClose: action => closed.push(action)
    });
    assert.equal(modal.bind(f.dialog), controller);
    controller.open();
    assert.equal(f.body.scrollTop, 0);
    assert.equal(parseFloat(f.props['--modal-visible-height']), 667 * .85);
    viewport.height = 350; viewport.offsetTop = 42; viewport.emit('resize');
    assert.equal(f.props['--modal-visible-center'], '217px');
    f.cancel.emit('click');
    assert.equal(saved, 0);
    assert.deepEqual(closed, ['cancel']);
    assert.deepEqual(f.props, {});
    controller.open();
    assert.equal(f.dialog.emit('cancel').event.prevented, true);
    assert.equal(saved, 0);
    controller.open();
    f.dialog.emit('click', { clientX: 50, clientY: 50 });
    assert.equal(f.dialog.open, true);
    f.dialog.emit('click', { clientX: 5, clientY: 50 });
    assert.equal(f.dialog.open, false);
    assert.equal(saved, 0);
    controller.open();
    f.form.valid = false;
    await f.confirm.emit('click').results[0];
    assert.equal(saved, 0);
    assert.equal(f.dialog.open, true);
    f.form.valid = true;
    const pending = f.confirm.emit('click').results[0];
    assert.equal(f.confirm.disabled, true);
    assert.equal(f.cancel.disabled, true);
    await f.confirm.emit('click').results[0];
    f.cancel.emit('click');
    assert.equal(saved, 1);
    assert.equal(f.dialog.open, true);
    resolveSave(); await pending;
    assert.equal(f.dialog.open, false);
    assert.equal(closed.at(-1), 'confirm');
    assert.equal(f.confirm.disabled, false);

    controller.open();
    fail = true;
    await f.confirm.emit('click').results[0];
    assert.equal(f.dialog.open, true);
    assert.equal(alerts.length, 1);
    assert.equal(f.cancel.disabled, false);
    fail = false; rejectValidation = true;
    await f.confirm.emit('click').results[0];
    assert.equal(f.dialog.open, true);
    rejectValidation = false;
    const submit = f.form.emit('submit');
    assert.equal(submit.event.prevented, true);
    resolveSave(); await new Promise(setImmediate);
    assert.equal(f.dialog.returnValue, 'confirm');

    // Keep every named UI on the same component contract.
    const html = fs.readFileSync('index.html', 'utf8');
    const ids = ['dlgPreferencesRest','dlgPreferencesRepDuration','dlgPreferencesNewSet','dlgConfirm',
        'dlgSessionComment','dlgRoutineDetails','dlgExecDetails','dlgRoutineMoveDetails','dlgStatsGoal','dlgVolumeEdit'];
    for (const id of ids) {
        const block = html.match(new RegExp('<dialog id="' + id + '"[^>]*>[\\s\\S]*?</dialog>'))[0];
        assert.match(block, /class="[^"]*modal-standard/);
        assert.match(block, /aria-labelledby="/);
        assert.doesNotMatch(block, /modal-close|modal-top/);
        assert.match(block, /class="modal-footer"[\s\S]*class="modal-actions"[^>]*>[\s\S]*data-action="cancel"[^>]*>Annuler<\/button>[\s\S]*data-action="confirm"[^>]*>Confirmer<\/button>/);
    }
    const defaults = html.match(/<dialog id="dlgPreferencesRest"[^>]*>[\s\S]*?<\/dialog>/)[0];
    assert.match(defaults, /class="modal-body"[\s\S]*id="prefDefaultKeyboardHost"[\s\S]*class="modal-footer"/);
    console.log('Dialogues standard : OK (10 structures, annulation, validation, erreur, double clic, viewport)');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
