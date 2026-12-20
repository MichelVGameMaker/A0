// Exécution : node tests/functional-regressions.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const storage = new Map();
const routines = [
    {id:'a', name:'Épaules', training_type:'strength', instructions_routine_global:'Ajoutée', moves:[{exerciseId:'press'}]},
    {id:'b', name:'Dos', training_type:'hypertrophy', instructions_routine_global:'Planifiée', moves:[]}
];
const previousSessions = {
    '2026-12-19': {exercises:[{exercise_id:'press',sets:[
        {pos:1,reps:12,weight:25,rpe:7,rest:60,done:true},
        {pos:2,reps:9,weight:27.5,rpe:9,rest:80,done:false}
    ]}]}
};
const db = {
    listSessionDatesWithActivity: async () => Object.keys(previousSessions).map(date=>({date})),
    getSession: async date => previousSessions[date],
    get: async (store,id) => routines.find(r=>r.id===id),
    getAll: async store => store==='exercises' ? [{id:'press',muscleGroup2:'Épaules'}] : routines
};
const context = vm.createContext({window:{App:{components:{listCard:{}},normalizeTrainingLocation: v=>v,
    normalizeTrainingType:v=>v, getMinTrackedRpe:()=>7, getPlannedRoutineIds:async()=>['b'],
    ymd:()=> '2026-12-20'}}, localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    db,document:{addEventListener(){}},console});
vm.runInContext(read('preferences.js'),context);
context.A = context.window.App;
const plain = v => JSON.parse(JSON.stringify(v));
function expose(file,names) {
    const source=read(file);
    for(const name of names) {
        const match = source.match(new RegExp('^    (?:async )?function '+name+'\\([\\s\\S]*?^    }','m'));
        assert(match, name); vm.runInContext(match[0], context);
    }
}
(async () => {
    const prefs=context.A.preferences;
    assert.deepEqual(plain(prefs.getSetDefaults()),{reps:10,weight:20,rpe:8,rest:90});
    prefs.setNewSetSources({reps:'last_set',weight:'last_session',rpe:'default',rest:'last_set'});
    assert.deepEqual(plain(await prefs.resolveNewSet('press',[{pos:1,reps:11,weight:21,rpe:6,rest:99}],'2026-12-20')),
        {reps:11,weight:27.5,rpe:8,rest:99});
    assert.deepEqual(plain(await prefs.resolveNewSet('unknown',[],'2026-12-20')),{reps:10,weight:20,rpe:8,rest:90});
    prefs.setSetDefaults({reps:15,weight:40,rpe:7.5,rest:105});
    assert.equal(prefs.getSetDefaults().rest,105);
    prefs.reset();
    assert.equal(prefs.getSetDefaults().rest,90);
    expose('ui-session.js',['normalizeRoutineAddModifierValue','normalizeRoutineAddModifiers','applyRoutineAddModifiers',
        'isSetEligibleForOrmMean','resolveSessionInstructionsText','buildRoutineFromSession','safeInt','safeIntOrNull','safeFloatOrNull','uid','formatSessionDateLabel']);
    const base=[{reps:10,weight:21,rpe:8}];
    assert.deepEqual(plain(context.applyRoutineAddModifiers(base,{reps:2.5,weight:2.5})[0]),{pos:1,reps:11,weight:22,rpe:8});
    assert.deepEqual(plain(context.applyRoutineAddModifiers(base,{reps:-2.5,weight:-2.5})[0]),{pos:1,reps:9,weight:20,rpe:8});
    assert.equal(context.applyRoutineAddModifiers([{reps:20,weight:20}],{reps:5,weight:5})[0].weight,21);
    assert.equal(context.isSetEligibleForOrmMean({rpe:10,done:false}),false);
    assert.equal(context.isSetEligibleForOrmMean({rpe:8,done:true}),true);
    assert.equal(await context.resolveSessionInstructionsText({exercises:[{routine_id:'a'}]}),'Ajoutée');
    assert.equal(await context.resolveSessionInstructionsText({exercises:[]}),'Planifiée');
    const routine = context.buildRoutineFromSession({date:'2026-12-20',exercises:[
        {id:'e1',exercise_id:'press',sets:[]},{id:'e2',exercise_id:'pull',sets:[]}
    ],supersets:[{id:'ss1',color:'red',exerciseIds:['e1','e2']},{id:'ss2',exerciseIds:['e1']}]},'new');
    assert.equal(routine.supersets.length,1);
    assert.deepEqual(plain(routine.supersets[0].moveIds),plain(routine.moves.map(m=>m.id)));
    expose('ui-session-execution-edit.js',['buildMedalMap','safeInt','safePositiveInt','resolveSetOrm','sanitizeWeight','normalizeWeightKey','isSetEligibleForOrmMeanForSessionEdit']);
    const medalMap=await context.buildMedalMap('press',[
        {pos:1,weight:22,reps:10,orm:29,done:true},
        {pos:2,weight:25,reps:12,orm:35,done:true},
        {pos:3,weight:100,reps:20,orm:150,done:false}
    ],'2026-12-20',[{pos:1,weight:20,reps:8,orm:25}]);
    assert(!medalMap.get(1).includes('weight'));
    assert(medalMap.get(2).includes('weight') && medalMap.get(2).includes('orm'));
    assert.equal(medalMap.get(3).length,0);
    assert.equal(context.isSetEligibleForOrmMeanForSessionEdit({rpe:10,done:false}),false);
    vm.runInContext(read('ui-routines-list.js'),context);
    assert.deepEqual(plain((await context.A.filterRoutines(routines,{search:'epaules',group:'Épaules',type:'strength'})).map(r=>r.id)),['a']);
    assert.equal((await context.A.filterRoutines(routines,{type:'hypertrophy'}))[0].id,'b');
    console.log('Régressions fonctionnelles : OK');
})().catch(err=>{console.error(err);process.exitCode=1;});
