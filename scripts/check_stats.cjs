// Contrôles de calcul hors navigateur, uniquement sur données fictives.
const assert = require('node:assert/strict');
let threshold = null;
global.localStorage = { getItem: () => threshold };
global.window = { App: { components: { listCard: {} } } };
global.document = { addEventListener() {} };
require('../state.js');
require('../ui-stats.js');
const { computeMetrics, series } = window.App.stats;
const set = (reps, weight, rpe, done = true) => ({ reps, weight, rpe, done });
assert.equal(computeMetrics([set(8,20,8)]).avgRest, null);
assert.equal(computeMetrics([ {...set(8,20,null),rest:0}, {...set(8,20,9),rest:90},
    {...set(8,20,8),rest:null}, {...set(8,20,5),rest:120}, {...set(8,20,8,false),rest:80} ]).avgRest,45);
const warmup = [set(10,45,6), set(4,40,6.5), set(10,90,10,false)];
const low = computeMetrics(warmup);
assert.equal(low.setCount, 0);
assert.equal(low.avgRpe, null);
assert.equal(low.reps, 0);
assert.equal(low.volume, 0);
assert.equal(low.orm, 60);
assert.equal(low.weight, 45);
assert.equal(low.tenrmReal, 45);
assert.equal(computeMetrics([set(10,45,null)]).tenrm, null);
const sets = [...warmup, set(8,20,7), set(10,null,8)];
const mixed = computeMetrics(sets);
assert.equal(mixed.setCount, 2);
assert.equal(mixed.reps, 18);
assert.equal(mixed.volume, 160);
assert.equal(mixed.avgRpe, 7.5);
const entries = [low, mixed].map((metrics,i) => ({
    metrics, id: 'séance-' + i, dateObj: new Date(2026, 11, 22)
}));
assert.deepEqual(series(entries,'setsWeek').map(p => p.value), [2,2]);
assert.deepEqual(series(entries,'volume').map(p => p.id), ['séance-0','séance-1']);
assert.deepEqual(series(entries,'avgRpe').map(p => p.value), [7.5]);
threshold = '7.5';
assert.equal(computeMetrics(sets).setCount, 1);
assert.equal(computeMetrics(sets).avgRpe, 8);
assert.equal(computeMetrics(sets).volume, 0);
assert.equal(computeMetrics(sets).orm, 60);
threshold = '0';
assert.equal(window.App.getMinTrackedRpe(), 7);
const {comparison} = window.App.stats;
const sample = [7,14,15].map((day,id) => ({id, date:new Date(2026,11,day), value:[6,8,8][id]}));
assert.equal(comparison(sample,0,'weight'), 'Première mesure');
assert.equal(comparison(sample,1,'weight'), '+2 kg vs 07/12');
assert.equal(comparison(sample,2,'weight'), 'Stable vs 14/12');
assert.equal(comparison(sample,2,'setsWeek'), '+2 séries vs sem. précédente');
sample[2].partial = true;
assert.equal(comparison(sample,2,'setsWeek'), 'Semaine partielle');
assert.equal(comparison(sample,3,'orm'), '');
sample[1].value = 5.5;
assert.equal(comparison(sample,1,'avgRpe'), '−0,5 point vs 07/12');
console.log('A0 · calculs des séances, seuil et totaux hebdomadaires vérifiés');

// Les records utilisent tout le passé, les progrès seulement la dernière variante comparable.
require('../ui-session-execution-edit.js');
const {sessionReport} = window.App.stats;
const workout = (sets, location='gym', extra={}) => ({
    location, training_type:'strength', exercises:[{exercise_id:'A',exercise_name:'Curl',sets,...extra}]
});
const earlier = (date, session) => ({date,session});
const report = (current, past) => sessionReport(current,past,'2026-12-28');
// Historique sans RPE, y compris les anciens exports avec ormRpe à zéro.
const legacy = [{...set(10,45,null),ormRpe:0}, {done:true,reps:14,weight:0}, set(6,20,' ')];
const unscored = computeMetrics(legacy);
assert.equal(unscored.setCount,3);
assert.equal(unscored.reps,30);
assert.equal(unscored.volume,570);
assert.equal(unscored.orm,60);
assert.equal(unscored.tenrmReal,45);
assert.equal(unscored.tenrm,null);
assert.equal(unscored.avgRpe,null);
assert.equal(unscored.rpeCount,0);
assert.deepEqual(report(workout(legacy),[]).metrics,unscored);
threshold = '8';
const combined = computeMetrics([...legacy,set(5,20,7),set(5,20,8),set(10,90,null,false)]);
assert.equal(combined.setCount,4);
assert.equal(combined.volume,670);
assert.equal(combined.rpeCount,1);
assert.equal(combined.avgRpe,8);
assert.equal(computeMetrics([set(10,45,0)]).setCount,0);
threshold = null;
const reference = workout([set(9,20,8),set(8,18,8)]);
const past = [
    earlier('2026-12-19',workout([set(6,22,8)],'home')),
    earlier('2026-12-21',reference),
    earlier('2026-12-26',workout([set(1,10,8)],'gym',{is_asymmetric:true})),
    earlier('2026-12-27',workout([set(1,10,8)],'gym',{training_type:'activation'})),
    earlier('2026-12-28',workout([set(20,99,10)])),
    earlier('2026-12-29',workout([set(20,99,10)]))
];
const snapshot = JSON.stringify(past);
const current = workout([set(10,24,8),set(10,18,6),set(15,100,10,false)]);
const otherPlace = workout([set(6,22,8)],'home');
const unknown = {...otherPlace, training_type:null};
const different = {...otherPlace, training_type:'mobility'};
const priorWeight = (now,prev) => report(now,[earlier('2026-12-27',prev),...past]).items[0].before?.weight;
assert.equal(priorWeight(current,otherPlace),22);
assert.equal(priorWeight(current,unknown),22);
assert.equal(priorWeight({...current,training_type:null},different),22);
assert.equal(priorWeight(current,different),20);
assert.equal(priorWeight(current,workout([set(6,22,8)],'home',{is_asymmetric:false})),20);
const result = report(current,past);
// Le record de répétitions à 18 kg était une série à RPE 6.
assert.equal(result.records,2);
assert.equal(result.items[0].up,1);
assert.equal(result.items[0].rows.length,1);
assert.equal(result.items[0].records.some(r=>r.key==='reps'),false);
assert.equal(result.items[0].records.find(r=>r.key==='weight').prior,22);
assert.equal(result.items[0].before.volume,324);
assert.equal(result.metrics.volume,240);
assert.equal(result.metrics.setCount,1);
assert.equal(report(current,[]).records,0);
assert.equal(report(current,[]).items[0].status,'Première séance');
assert.equal(report(workout([set(9,21,8)]),past).items[0].records.some(r=>r.key==='reps'),false);
assert.equal(report(workout([set(9,21,8)],'gym',{weight_unit:'imperial'}),past).records,0);
assert.equal(report(workout([set(8,21,8)]),past).items[0].count,0);
assert.equal(report(workout([set(9,20,8)]),past).items[0].status,'Stable');
assert.equal(report(workout([set(8,20,8)]),past).items[0].status,'En recul');
assert.equal(report(workout([set(10,20,8),set(7,18,8)]),past).items[0].status,'Résultats mixtes');
assert.equal(report(workout([set(1,10,6,false)]),past).items.length,0);
assert.equal(JSON.stringify(past),snapshot);
console.log('A0 · records et comparaisons de séance vérifiés');

// Les rangs sont recalculés après filtrage de chaque séance, sans modifier la saisie.
threshold = '7.5';
const positioned = (pos,kg,rpe) => ({...set(10,kg,rpe),pos});
const useful = workout([positioned(1,90,7),positioned(3,30,8),positioned(2,40,7.5)]);
const today = workout([positioned(1,95,6),positioned(2,75,7),positioned(3,42,7.5)]);
today.exercises.push(...workout([positioned(1,15,6),positioned(2,30,8)]).exercises);
const useless = workout([positioned(1,100,7),positioned(2,110,6.5),set(10,120,10,false)]);
const history = [earlier('2026-12-27',useless),earlier('2026-12-20',useful)];
const unchanged = JSON.stringify([today,history]);
const filtered = report(today,history);
assert.equal(filtered.items[0].before.weight,40);
assert.equal(filtered.metrics.weight,42);
assert.deepEqual(filtered.items[0].rows.map(({set,prior,change}) =>
    [set.rank, set.weight, prior.weight, change]), [[1,42,40,1],[2,30,30,0]]);
assert.equal(filtered.items[0].records.find(r=>r.key==='weight').prior,40);
assert.equal(report(useless,history).items.length,0);
assert.equal(report(today,history.slice(0,1)).items[0].status,'Première séance');
assert.equal(JSON.stringify([today,history]),unchanged);
threshold = null;
console.log('A0 · rangs efficaces, seuil personnalisé et séances sans référence vérifiés');

// Les records priment sur l'amplitude du gain. Les égalités sont stables.
const exercises = values => ({exercises:values.map(([id,reps,kg]) => ({
    exercise_id:id, exercise_name:id, sets:[set(reps,kg,8)]
}))});
const ordered = exercises([['Z',10,20],['B',10,22],['D',10,26],['C',10,26],['A',11,21],['Y',10,20]]);
ordered.exercises[4].sets.push(set(11,20,8));
const original = JSON.stringify(ordered);
const old = exercises(ordered.exercises.map(ex => [ex.exercise_id,10,20]));
const ranked = report(ordered,[earlier('2026-12-21',old)]);
assert.deepEqual(ranked.items.map(item => item.records.length),[3,2,2,2,0,0]);
assert.deepEqual(ranked.items.map(item => item.name),['A','D','C','B','Z','Y']);
assert.equal(JSON.stringify(ordered),original);
console.log('A0 · classement des records et stabilité des égalités vérifiés');
