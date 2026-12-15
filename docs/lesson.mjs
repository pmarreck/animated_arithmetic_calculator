import {frame,render,defs,camera,join} from './picture.mjs';
import {play} from './audio.mjs';
import {label,words} from './math.mjs';
import {gridBeat,maxGrid,sizeOf} from './mosaic.mjs';

export function lesson(picture, scene, announce, highlight, finish) {
  const view = {x:0,y:0,zoom:1};
  let boxes=[], celebration=-1, still=false, id, history=[], pending;
  picture.innerHTML = defs + '<g id="blocks"></g>';
  const group = picture.lastElementChild;
  function paint() {
    const w = scene.clientWidth,h = scene.clientHeight;
    picture.setAttribute('viewBox',[-w/2,-h/2,w,h].join(' '));
    group.innerHTML = render(boxes,w,h,view,celebration,still);
  }
  new ResizeObserver(paint).observe(scene);
  function zoom(factor) {
    view.zoom = factor ? Math.min(boxes[0]?.grid?128:8,Math.max(.5,view.zoom*factor)) : 1;
    if (view.zoom===1) view.x=view.y=0;
    paint();
  }
  const touches = new Map();
  const distance = () => {
    const [a,b] = touches.values();
    return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  };
  scene.onpointerdown = event => {
    scene.setPointerCapture(event.pointerId);
    touches.set(event.pointerId,event);
  };
  scene.onlostpointercapture = event => touches.delete(event.pointerId);
  scene.onpointermove = event => {
    const prev = touches.get(event.pointerId);
    if (!prev) return;
    const before = touches.size===2 && distance();
    touches.set(event.pointerId,event);
    if (before) zoom(distance()/before);
    else if (view.zoom!==1) {
      view.x += event.clientX-prev.clientX;
      view.y += event.clientY-prev.clientY;
      paint();
    }
  };
  function freeze(clear=false) {
    cancelAnimationFrame(id);
    if (clear) {
      boxes=[]; history=[]; pending=null;
      view.x=view.y=0; view.zoom=1;
    }
    celebration=-1;
    paint();
    picture.setAttribute('aria-label','Counting blocks');
  }
  function start(steps, prefs, replay, isCurrent) {
    still = prefs.still;
    if (replay) freeze(true);
    let same = 0;
    while (same<steps.length && history[same]?.raw===steps[same].raw) same++;
    if (same===steps.length) same--;
    const restore = history[same-1];
    let backwards = same<history.length || !!pending;
    history.length = same;
    const length = steps.length-same;
    const duration = Math.min((prefs.cap-(still?0:540))/length,(still ? 680 : 1370)/prefs.speed);
    let index=same, then, prior=boxes, tick=-1;
    const copy = prefs.groups==='copy';
    let framing = camera(steps[index],copy,prior);
    function loop(now) {
      then ??= now;
      const step = steps[index];
      pending = step;
      highlight(step);
      const elapsed = Math.min(1,(now-then)/duration);
      const ratio = still ? Math.floor(elapsed*3)/3 : elapsed;
      view.focus = framing(ratio);
      // A shared completed prefix stays in place. A changed suffix
      // returns to that prefix before its new action starts.
      const resumed=backwards && restore;
      const p=Math.min(1,(resumed ? (ratio-.25)/.75 : ratio)*1.08);
      if (resumed && ratio<.25) {
        boxes = join(prior,restore.boxes,ratio*4);
      } else {
        boxes = frame(step,p,copy,resumed ? restore.boxes : prior,backwards && !restore);
      }
      const size=sizeOf(step);
      const beats = size>100 ? Math.min(8,Math.ceil(size/100)) :
        Math.min(8,Math.ceil(Math.abs(step.op==='*' && !copy ? step.left.value : step.right?.value ?? step.value)));
      const grid=size>100 && size<=maxGrid;
      const beat = grid ? gridBeat(step,p,copy) : Math.floor((elapsed-.15)*beats/.8);
      if (beat>=0 && tick!==beat && (grid || beat<beats) && !step.error) {
        if (size>100) play('thud',size);
        else play(step.op,beat);
        tick=beat;
      }
      paint();
      if (elapsed<1) {
        id=requestAnimationFrame(loop);
        return;
      }
      pending=null;
      const last = index===steps.length-1;
      if (!step.error) history.push({raw:step.raw,boxes,step});
      if (!step.error && isCurrent()) {
        const total = label(step,prefs);
        const term = step.op ? label(step.left,prefs)+' '+words[step.op]+' '+label(step.right,prefs)+' makes ' : '';
        picture.setAttribute('aria-label',total.replace('−','negative ')+' in blocks');
        announce((term+total).replaceAll('−','negative '));
      }
      if (!last) {
        prior=boxes;
        index++;
        framing=camera(steps[index],copy,prior);
        tick=-1; then=now; backwards=false;
        id=requestAnimationFrame(loop);
        return;
      }
      finish(step);
      if (!isCurrent()) return;
      if (step.error) { play('stop'); return; }
      if (step.op) play('win');
      function celebrate(time) {
        celebration = still ? 1 : Math.min(1,(time-now)/540);
        paint();
        if (celebration<1) id=requestAnimationFrame(celebrate);
      }
      celebrate(now);
    }
    id=requestAnimationFrame(loop);
  }
  return {start,freeze,zoom};
}
