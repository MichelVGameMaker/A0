// Test the shared event handlers with a deterministic animation clock.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const handlers = {};
const motion = {matches:false};
const listen = (type, fn) => { handlers[type] = fn; };
const window = {App:{}, addEventListener:listen};
const document = {addEventListener:listen, querySelectorAll:()=>[]};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../components/controls.js'),'utf8'), {
  window, document, matchMedia:()=>motion, getComputedStyle:el=>el.last.frames.at(-1)
});
const {cancelledRelease} = window.App.components.controls;
function button(role) {
  return {
    isConnected:true, offsetWidth:100,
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
  assert(!send('click',b).prevented);
}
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
console.log('A0 · intensités, maintien, sortie, annulation, appuis rapides, clavier et réduction des animations vérifiés');
