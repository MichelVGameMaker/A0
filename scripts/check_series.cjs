// Exécute les modules de production en mode mémoire, sans toucher à la PWA.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const context = vm.createContext({
    window: {},
    localStorage: {getItem: () => null, setItem() {}},
    console: {...console, warn() {}}, structuredClone
});
for (const file of ['state.js', 'db.js', 'preferences.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context, {filename:file});
}
const db = vm.runInContext('db', context);
const prefs = context.window.App.preferences;
(async () => {
    await db.init();
    assert.equal(db.persistent(), false);
    await db.saveSession({date:'2025-01-03',exercises:[{exercise_id:'snapshot',sets:[{done:true,reps:9}]}]});
    const [snapshot] = await db.listSessionDates({includeSessions:true});
    assert.equal(snapshot.session.exercises[0].sets[0].reps,9);
    assert.deepEqual(Object.keys((await db.listSessionDates())[0]),['date']);
    await db.del('sessions',snapshot.session.id);
    const save = (day, sets, exercise_id='x') => db.saveSession({
        date:'2026-12-' + day, exercises:[{exercise_id, sets}]
    });
    const first = {pos:1, reps:12, weight:32, rpe:6, rest:70};
    const defaults = {...prefs.getSetDefaults()};
    const resolve = async (sets=[], date='2026-12-23') => ({...await prefs.resolveNewSet('x',sets,date)});
    prefs.setNewSetSources(Object.fromEntries(Object.keys(defaults).map(k=>[k,'last_session'])));
    assert.deepEqual(await resolve(), defaults);
    const {pos, ...current} = first;
    assert.deepEqual(await resolve([first]), current);
    await save(20,[first,{pos:2,reps:9,weight:25}]);
    await save(21,[first,{pos:2,reps:null,weight:0,rpe:9}]);
    await save(22,[first]);
    await save(23,[{...first,reps:99},{pos:2,reps:99}]);
    await save(24,[first,{pos:2,reps:98}]);
    await save(19,[first,{pos:2,rest:123}],'other');
    assert.deepEqual(await resolve([first]), {reps:9, weight:0, rpe:9, rest:70});
    assert.deepEqual(await resolve([first,{pos:2,reps:4}]), {...defaults,reps:4});
    prefs.setNewSetSources({reps:'last_session',weight:'default',rpe:'last_set',rest:'default'});
    assert.deepEqual(await resolve([first]), {...defaults,reps:9,rpe:6});
    console.log('A0 · historique par rang, champs absents, zéro et replis vérifiés');
})();
