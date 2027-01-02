// Test the shared event handlers with a deterministic animation clock.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const handlers = {};
const motion = {matches:false};
const listen = (type, fn) => { handlers[type] = fn; };
const window = {App:{}, addEventListener:listen};
const styles = fs.readFileSync(path.join(__dirname,'../style.css'),'utf8');
const timing = name => styles.match(new RegExp(name+':([0-9]+ms)'))[1];
assert.equal(timing('--paint-delay'),'40ms');
assert(styles.includes('transition-duration:calc(var(--release-duration) - var(--paint-delay))'));
const document = {documentElement:{getPropertyValue:timing},querySelector:()=>null, addEventListener:listen, querySelectorAll:()=>[]};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../components/controls.js'),'utf8'), {
  window, document, AbortController, A0Icons:{icon:()=>({})}, matchMedia:()=>motion, getComputedStyle:el=>el===document.documentElement ? el : el.last.frames.at(-1)
});
const {cancelledRelease} = window.App.components.controls;
function button(role) {
  return {
    dataset:{}, isConnected:true, offsetWidth:100, clicks:0,
    click() { this.clicks++; },
    getClientRects() { return this.hidden ? [] : [this.getBoundingClientRect()]; },
    matches(selector) { return selector.split(',').includes(role) || selector === 'button'; },
    closest(selector) { return selector.startsWith('button,') || (this.disabled && selector.startsWith(':disabled')) ? this : null; },
    contains(target) { return target === this; },
    getBoundingClientRect:()=>({left:0,right:100,top:0,bottom:44,width:100,height:44}),
    setPointerCapture(id) { this.captured = id; },
    animate(frames, options) {
      this.last = {frames, options, currentTime:options.duration, cancel() { this.cancelled = true; }};
      return this.last;
    }
  };
}
function send(type, target, overrides={}) {
  const event = {type, target, isTrusted:true, button:0, pointerId:1, isPrimary:true, detail:1,
    clientX:50, clientY:22, preventDefault(){ this.prevented=true; },
    stopImmediatePropagation(){ this.stopped=true; }, ...overrides};
  handlers[type](event);
  return event;
}
for (const [role, strength] of [['.major',1],['.inline-keyboard-key',1],['.minor',.75],['.day-cell',.5],['.metric-control-button',.5]]) {
  const b = button(role);
  send('pointerdown', b);
  assert.equal(b.captured,1);
  const down = b.last;
  assert.equal(down.options.duration,75);
  assert.equal(down.options.fill,'forwards');
  assert(down.frames.every(frame=>frame.translate==='0 0px'));
  assert.equal(Number(down.frames.at(-1).scale.split(' ')[1]),1-.09*strength);
  send('pointermove', b, {clientY:1});
  assert.equal(b.last,down);
  assert(!cancelledRelease(send('pointerup', b, {clientY:1})));
  assert.equal(b.last.options.duration,220);
  const frames = b.last.frames;
  assert.deepEqual(Array.from(frames, f=>parseFloat(f.translate.split(' ')[1])),
    [0,5,-2,1,-.5,0].map(y=>y*strength));
  assert.equal(frames[1].filter,'brightness('+(1-.12*strength)+')');
  assert.equal(Number(frames[1].scale.split(' ')[1]),1-.14*strength);
  assert.equal(frames.at(-1).scale,'1 1');
  const click = send('click',b);
  assert.equal(!!click.prevented, role!=='.inline-keyboard-key');
  assert.equal(b.clicks,0);
  b.last.onfinish();
  assert.equal(b.clicks,role==='.inline-keyboard-key'?0:1);
}
for (const role of ['.tab','.modal-context-action','.metric-control-option','.tag','.exec-meta-cell:not(:empty)']) {
  const b = button(role);
  send('pointerdown',b);
  send('pointerup',b);
  assert(send('click',b).stopped);
  assert(send('click',b).stopped);
  assert.equal(b.clicks,0);
  b.last.onfinish();
  assert.equal(b.clicks,1);
}
for (const role of ['.tab','.stats-toggle-btn','.day-cell','.tag','.metric-control-button','.superset-item','.app-check']) {
  const b = button(role);
  const matches = b.matches.bind(b);
  b.matches = selector => matches(selector) || (role==='.app-check' && selector.split(',').includes('input')) ||
    (role==='.superset-item' && selector.includes('[aria-pressed=true]'));
  send('pointerdown',b);
  assert.equal(b.dataset.release,undefined);
  send('pointerup',b);
  assert.equal(b.dataset.release,role==='.app-check'?'live':role==='.superset-item'?'off':'on');
  assert.equal(b.clicks,0);
  b.last.onfinish();
  assert.equal(b.dataset.release,undefined);
  send('pointerdown',b);
  send('pointercancel',b);
  assert.equal(b.dataset.release,undefined);
}
const tab = button('.stats-toggle-btn');
const oldTab = button('.stats-toggle-btn');
tab.parentElement = {querySelector:()=>oldTab};
send('pointerdown',tab);
send('pointerup',tab);
assert.equal(oldTab.dataset.release,'off');
assert.equal(tab.dataset.release,'on');
tab.last.oncancel();
assert.equal(tab.dataset.release,undefined);
assert.equal(oldTab.dataset.release,undefined);
for (const state of ['hidden','disabled','removed']) {
  const b = button('.major');
  send('pointerdown',b);
  send('pointerup',b);
  send('click',b);
  if (state==='removed') b.isConnected=false;
  else b[state]=true;
  b.last.onfinish();
  assert.equal(b.clicks,0);
}
for (const role of ['[data-immediate]','.session-card-set-cell','#navTimer','input']) {
  const b = button(role);
  send('pointerdown',b);
  send('pointerup',b);
  assert(!send('click',b).prevented);
}
const enter=button('.major');
send('keydown',enter,{key:'Enter'});
assert(send('click',enter,{detail:0}).prevented);
send('keyup',enter,{key:'Enter'});
assert.equal(enter.clicks,0);
enter.last.onfinish();
assert.equal(enter.clicks,1);
const key = button('.inline-keyboard-key');
send('pointerdown',key);
send('pointermove',key,{clientX:-1});
assert(cancelledRelease(send('pointerup',key)));
assert.equal(key.last.frames.length,2);
assert(send('click',key).stopped);
send('pointerdown',key);
key.last.currentTime=20;
send('pointerup',key);
assert.equal(key.last.options.duration,220);
assert(!send('click',key).prevented);
const prior=key.last;
send('pointerdown',key);
assert(prior.cancelled);
send('pointercancel',key);
assert.equal(key.last.options.duration,110);
send('keydown',key,{key:' '});
assert.equal(key.last.options.fill,'forwards');
send('keyup',key,{key:' '});
assert.equal(key.last.options.duration,220);
const other=button('.major');
other.disabled=true;
send('pointerdown',other);
assert(!other.last);
other.disabled=false;
motion.matches=true;
send('pointerdown',other);
send('pointerup',other);
assert(!other.last);
assert(!send('click',other).prevented);
// Exercise the real metricControl opening path in both directions.
window.visualViewport = {width:390,height:844,addEventListener() {}};
window.App.components.modalDialog = {show(menu) { menu.open=true; }};
document.createTextNode = text => ({text});
document.createElement = () => ({
  ...button(''), children:[], style:{}, offsetHeight:200, clientHeight:198,
  classList:{toggle(){}}, setAttribute(){}, addEventListener(){}, focus(){},
  append(...items) { this.children.push(...items); },
  replaceChildren(...items) { this.children=items; },
  get childElementCount() {return this.children.length;},
  querySelector() {return null;}
});
for (const top of [40,750]) {
  for (const reduced of [true,false]) {
    motion.matches=reduced;
    const picker=window.App.components.controls.metricControl({
      simple:true,label:'Test',options:[1,2],value:1,format:String
    });
    const [trigger,menu]=picker.children;
    trigger.getBoundingClientRect=()=>({top,bottom:top+44,left:60,width:200});
    trigger.onclick({stopPropagation(){}});
    assert(menu.open);
    assert.equal(menu.style.transformOrigin,top===40?'117px 0px':'117px 200px');
    if (reduced) assert(!menu.last);
    else {
      assert.equal(menu.last.options.duration,220);
      assert.deepEqual(Array.from(menu.last.frames, f=>f.offset),[undefined,.30,.55,.75,.90,undefined]);
      assert.deepEqual(Array.from(menu.last.frames,f=>f.transform),
        ['scaleY(.65)','scaleY(1.02)','scaleY(0.99)','scaleY(1.005)','scaleY(0.9975)','scaleY(1)']);
    }
  }
}
console.log('A0 · déclenchement unique, annulation, clavier, cibles retirées, sélecteurs haut/bas et réduction des animations vérifiés');

// The action takes over both painted cells before any asynchronous loading.
motion.matches=false;
const before = button('.day-cell'), after = button('.day-cell');
const group = {querySelector:()=>before,querySelectorAll:()=>[before]};
for (const day of [before,after]) {
  day.classList = new Set();
  day.classList.remove = day.classList.delete;
  day.setAttribute = (key,value)=>day[key]=value;
  day.parentElement = group;
}
before.classList.add('selected');
const closest = after.closest.bind(after);
after.closest = selector=>selector==='.week-strip,.month-grid' ? group : closest(selector);
after.click = () => {
  assert.equal(after.dataset.release,'on');
  assert.equal(before.dataset.release,'off');
  window.App.components.controls.selectDay(after);
};
send('pointerdown',after);
send('pointerup',after);
send('click',after);
assert(before.classList.has('selected'));
after.last.onfinish();
assert.equal(after.dataset.release,undefined);
assert.equal(before.dataset.release,undefined);
assert(after.classList.has('selected') && !before.classList.has('selected'));
assert.equal(after['aria-pressed'],'true');
assert.equal(before['aria-pressed'],'false');

// Dialogs and rows reuse the actual rebound clock. Selector dialogs retain their own reveal.
for (const file of ['modal-dialog','set-row']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../components/'+file+'.js'),'utf8'), {window,document});
}
const vibrationCalls = [];
window.navigator = {vibrate:ms=>vibrationCalls.push(ms)};
const storage = new Map();
function loadPreferences() {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../preferences.js'),'utf8'), {
    window, localStorage:{getItem:key=>storage.get(key), setItem:(key,value)=>storage.set(key,value)}
  });
  return window.App.preferences;
}
assert.equal(loadPreferences().getSetVibration(),true);
for (const reduced of [false,true]) {
  motion.matches=reduced;
  const dialog = Object.assign(button('.modal'), {querySelector:()=>null,showModal(){this.open=true;}});
  const menu = {...dialog, matches:selector=>selector==='.metric-control-menu'};
  const added = button('.set-row'), done = button('.set-row');
  const {modalDialog,setRow} = window.App.components;
  modalDialog.show(dialog);
  modalDialog.show(menu);
  assert(dialog.open && menu.open && !menu.last);
  setRow.added(added);
  setRow.completed(done);
  for (const element of [dialog,added,done]) {
    if (reduced) assert(!element.last);
    else {
      assert.equal(element.last.options.duration,element===done ? 440 : 220);
      assert.deepEqual(Array.from(element.last.frames,f=>f.offset),[undefined,.30,.55,.75,.90,undefined]);
    }
  }
  if (!reduced) {
    assert(dialog.last.frames.every(f=>f.composite==='add'));
    assert.equal(added.last.frames[0].opacity,0);
    assert.equal(done.last.frames.at(-1).filter,'brightness(1)');
    assert(done.last.frames[1].boxShadow.includes('3px var(--emphase)'));
    assert.equal(done.last.frames.at(-1).scale,'1 1');
  }
}

assert.deepEqual(vibrationCalls,[45,45]);
const {setRow,controls} = window.App.components;
setRow.completed(button('.set-row'), {preview:true});
window.App.preferences.setSetVibration(false);
assert.equal(loadPreferences().getSetVibration(),false);
motion.matches=false;
const silent = button('.set-row');
setRow.completed(silent);
assert(silent.last);
controls.vibrate(200);
assert.deepEqual(vibrationCalls,[45,45,200]);
window.App.preferences.setSetVibration(true);
delete window.navigator.vibrate;
assert(!controls.canVibrate());
setRow.completed(button('.set-row'));
window.navigator.vibrate = ()=>{throw Error('refused')};
setRow.completed(button('.set-row'));
console.log('A0 · emphase, vibration, préférence persistante, aperçu et navigateur incompatible vérifiés');

// Repeated validation must neither replay feedback nor recreate the row.
const statusRow = button('.set-row');
const statusClasses = new Set(['exec-set-planned']);
statusRow.classList = {
  contains:name=>statusClasses.has(name),
  toggle:(name,on)=>on ? statusClasses.add(name) : statusClasses.delete(name)
};
window.navigator.vibrate=ms=>vibrationCalls.push(ms);
vibrationCalls.length=0;
setRow.setStatus(statusRow,true);
assert(statusClasses.has('exec-set-executed') && !statusClasses.has('exec-set-planned'));
assert.equal(statusRow.dataset.confirmed,'');
const effect=statusRow.last;
setRow.setStatus(statusRow,true);
assert.equal(statusRow.last,effect);
setRow.setStatus(statusRow,false);
assert(statusClasses.has('exec-set-planned') && !statusClasses.has('exec-set-executed'));
assert.equal(statusRow.dataset.confirmed,undefined);
setRow.setStatus(statusRow,true);
assert.notEqual(statusRow.last,effect);
assert.deepEqual(vibrationCalls,[45,45]);

// A period tap must not detach the cell whose release is still running.
function calendarNode() {
  return {
    children:[], dataset:{}, style:{}, classList:{toggle(){}},
    setAttribute(key,value) { this[key]=value; },
    focus(){}, close(){ this.open=false; },
    append(node){ this.children.push(node); },
    replaceChildren(node){ this.children=[node]; },
    querySelectorAll(){ return this.children.filter(item=>item.dataset.date); }
  };
}
const nodes = {};
const calendarState = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../state.js'),'utf8'), {window:calendarState, Date});
const calendarApp = {
  today:()=>new Date(2026,11,1), ymd:calendarState.App.ymd,
  components:{modalDialog:{show(el){ el.open=true; }}}
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../ui-month-calendar.js'),'utf8'), {
  window:{App:calendarApp}, Date,
  document:{getElementById:id=>nodes[id]=calendarNode(),createElement:calendarNode}
});
(async () => {
  let range;
  await calendarApp.openCalendarPicker({mode:'period',demo:true,onSelect:dates=>range=dates});
  const grid = nodes.bigCalendar.children[0];
  const days = grid.querySelectorAll();
  assert.equal(days[0].dataset.date,'2026-11-30');
  assert.equal(days.at(-1).dataset.date,'2027-01-03');
  const day = key => days.find(item => item.dataset.date === key);
  await day('2026-12-03').onclick();
  assert(nodes.calConfirm.disabled);
  await day('2026-11-30').onclick();
  assert.equal(nodes.bigCalendar.children[0],grid);
  assert.equal(days.filter(d=>d['aria-pressed']==='true').length,4);
  await day('2026-12-03').onclick();
  await day('2026-12-03').onclick();
  assert.equal(nodes.bigCalendar.children[0],grid);
  assert(!nodes.calConfirm.disabled);
  nodes.calConfirm.onclick();
  assert.deepEqual(Array.from(range),['2026-12-03','2026-12-03']);
  console.log('A0 · calendrier conservé, ordre inversé et double appui vérifiés');
})().catch(error=>{console.error(error);process.exitCode=1;});
