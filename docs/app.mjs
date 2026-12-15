import {complete,solve,swap,label,tokens,symbols,words} from './math.mjs';
import {lesson} from './lesson.mjs';
import {play,unlock} from './audio.mjs';

const get = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const equation = get('equation'), message = get('message');
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const announce = text => {get('live').textContent=text;};
let text='3+2', fresh=true, on=true, timer, calculate, prefs, active, building;
const feedback = {
  negative:'Oops! No more blocks.',
  zero:'Can’t divide by zero!'
};
const controls = [...dialog.querySelectorAll('input,select')];
const stage = lesson(get('picture'),get('scene'),announce,highlight,finish);
function preferences() {
  prefs = Object.fromEntries(controls.map(el=>[el.id,el.type==='checkbox'?el.checked:el.value]));
  prefs.still = prefs.motion==='less' || (prefs.motion==='system' && systemMotion.matches);
  document.documentElement.toggleAttribute('data-still',prefs.still);
  const extras = get('extras');
  extras.replaceChildren();
  if (prefs.parens) for (const symbol of '()') extras.append(key(symbol));
  if (prefs.fractions) extras.append(key('⁄','Fraction bar','a⁄b'));
  if (prefs.decimals) extras.append(key('.','Decimal point'));
  extras.hidden = !extras.childElementCount;
}

function expression() {
  active=null;
  equation.replaceChildren();
  let count = 0;
  for (const {raw,start,end} of tokens(text)) {
    const op = symbols[raw];
    const el = document.createElement(op ? 'button' : 'span');
    el.textContent = op || raw;
    el.className = 'term';
    el.dataset.start=start;
    el.dataset.end=end;
    if (op) {
      el.classList.add('operator');
      el.setAttribute('aria-label',words[raw]+', swap neighbors');
      el.onclick=()=>exchange(start,el);
    } else if (/^\d/.test(raw)) el.classList.add(count++%2?'orange':'blue');
    equation.append(el);
  }
  if (!complete(text) || !text) {
    const slot = document.createElement('span');
    slot.className = 'slot term';
    slot.setAttribute('aria-label','Next number');
    equation.append(slot);
  } else if (count>1) {
    const equal = document.createElement('span');
    equal.textContent='=';
    equal.className='term operator';
    equation.append(equal);
  }
  const answer = document.createElement('span');
  answer.id='answer';
  equation.append(answer);
  resize();
}
function resize() {
  equation.style.fontSize='';
  const max = get('stage').clientWidth-42;
  if (equation.scrollWidth > max) {
    const size = parseFloat(getComputedStyle(equation).fontSize);
    equation.style.fontSize=Math.max(25,size*max/equation.scrollWidth*.97)+'px';
  }
  equation.scrollLeft=equation.scrollWidth;
}
window.addEventListener('resize',resize);
function highlight(step) {
  if (step===active) return;
  active=step;
  for (const el of equation.querySelectorAll('[data-start]')) {
    const selected = step && +el.dataset.start>=step.start && +el.dataset.end<=step.end;
    el.classList.toggle('wait',!!step && !selected);
    el.classList.toggle('active',!!selected && +el.dataset.start===step.at);
  }
}
function finish(step) {
  building=false;
  highlight(null);
  if (!complete(text)) return;
  if (step.error) {
    message.dataset.error=({zero:'÷0',negative:'−'})[step.error];
    message.textContent=feedback[step.error];
    announce(message.textContent);
    return;
  }
  if (!step.op) return;
  const answer = get('answer');
  answer.textContent=label(step,prefs);
  answer.classList.toggle('long',answer.textContent.length>4);
  resize();
}
function update(replay=false,delay=0) {
  building=false;
  clearTimeout(timer);
  stage.freeze(!text);
  message.textContent='';
  delete message.dataset.error;
  announce('');
  expression();
  if (!text || !complete(text)) return;
  // Capture the complete expression even if an operator arrives during
  // the debounce. Its picture can finish, but its answer is now stale.
  const input=text;
  building=true;
  const go = () => stage.start(solve(input,calculate).steps,prefs,replay,()=>input===text);
  if (delay) timer=setTimeout(go,delay);
  else go();
}
function shake(el,reason) {
  announce(reason);
  if (!prefs.still) el.animate([0,-8,7,-5,3,0].map(x=>({transform:'translateX('+x+'px)'})),{duration:300});
  play('stop');
}
function exchange(at,el) {
  const next = swap(text,at,calculate);
  if (!next) {
    const why = at===1 && '-/'.includes(text[at]) ? 'That sign cannot go first.' : 'Those steps would need different blocks.';
    shake(el,why);
    return;
  }
  const old = [...equation.children].map(n=>({value:n.textContent,x:n.getBoundingClientRect().left}));
  const focused = document.activeElement===el;
  text=next;
  fresh=true;
  update(true,300);
  if (!prefs.still) for (const n of equation.children) {
    const match = old.find(item => item.value===n.textContent && !item.used);
    if (!match) continue;
    match.used=true;
    const dx = match.x-n.getBoundingClientRect().left;
    if (dx) n.animate([{transform:'translateX('+dx+'px)'},{transform:'translate('+dx/2+'px,'+Math.sign(dx)*10+'px)'},{transform:'none'}],{duration:300});
  }
  if (focused) equation.focus({preventScroll:true});
  announce(tokens(text).map(t=>words[t.raw] || t.raw).join(' '));
}
function press(k) {
  if (!calculate) return;
  const el = Array.from(document.querySelectorAll('[data-key]')).find(n=>n.dataset.key===k);
  if (!el) return;
  el.classList.add('pressed');
  setTimeout(()=>el.classList.remove('pressed'),115);
  if (k==='C') {text=''; fresh=false;}
  else if (k==='Backspace') {text=text.slice(0,-1); fresh=false;}
  else if (k==='=') {
    if (!complete(text)) return shake(el,'Pick another number.');
    fresh=true;
    update(true); return;
  } else {
    let next = fresh && /[0-9.(]/.test(k) ? '' : text;
    const last = next.at(-1), number = tokens(next).at(-1)?.raw || '';
    const open = next.split('(').length-next.split(')').length;
    const refuse = () => shake(el,'Try a different key.');
    if (/\d/.test(k)) {
      if (last===')' || next.replace(/\D/g,'').length>=12) return refuse();
      if (number==='0') next=next.slice(0,-1);
    } else if (symbols[k]) {
      if (!next || last==='(' || last==='.' || last==='⁄') return refuse();
      if (symbols[last]) next=next.slice(0,-1);
    } else if (k==='(') {
      if (open>=4 || (last && !symbols[last] && last!=='(')) return refuse();
    } else if (k===')') {
      if (!open || !/[0-9)]$/.test(next)) return refuse();
    } else if (k==='.' || k==='⁄') {
      if (/[.⁄)]/.test(number)) return refuse();
      if (!/\d$/.test(next)) {
        if (k==='⁄' || next.replace(/\D/g,'').length>=12) return refuse();
        next+='0';
      }
    }
    text=next+k;
    fresh=false;
  }
  play('key',Number(k)||0);
  if (symbols[k] && building) {
    expression();
    announce('');
    return;
  }
  update(false,+prefs.delay);
}
function key(k,name,visual) {
  const el=document.createElement('button');
  el.dataset.key=k;
  el.textContent=visual || symbols[k] || k;
  if (symbols[k] || k==='=') el.className='action';
  el.setAttribute('aria-label',name || words[k] || k);
  el.onclick=()=>press(k);
  return el;
}
const order=['1','2','3','+','4','5','6','-','7','8','9','*','C','0','Backspace','/','='];
for (const k of [...'12345+-C67890*/','Backspace','=']) {
  const el=key(k,({C:'Clear',Backspace:'Delete last', '=':'Equals'})[k]);
  if (k==='Backspace') el.innerHTML='<svg><use href="#erase"/></svg>';
  el.style.setProperty('--order',order.indexOf(k));
  get('keys').append(el);
}

get('replay').onclick=()=>{if (complete(text)) {fresh=true;update(true);}};
get('sound').onclick=()=>{
  on=!on; unlock(on);
  get('sound').setAttribute('aria-pressed',on);
  get('sound').querySelector('use').setAttribute('href',on?'#speaker':'#silent');
  if (on) play('key',3);
};
get('settings').onclick=()=>dialog.showModal();
dialog.onclose=()=>{
  preferences();
  if ((!prefs.decimals && text.includes('.')) || (!prefs.fractions && text.includes('⁄')) ||
    (!prefs.parens && text.includes('('))) text='';
  update(true);
};
systemMotion.onchange=()=>{preferences();update(true);};
get('out').onclick=()=>stage.zoom(.8);
get('in').onclick=()=>stage.zoom(1.25);
get('fitView').onclick=()=>stage.zoom(0);
get('random').onclick=()=>{
  const roll = n=>1+Math.floor(Math.random()*n);
  const a=roll(5), b=roll(5);
  const choices=[a+'+'+b,(a+b)+'-'+a,a+'*'+b,(a*b)+'/'+b].filter(option=>option!==text);
  text=choices[roll(choices.length)-1];
  fresh=true;update(true);
};

document.addEventListener('pointerdown',()=>unlock(on),{once:true});
document.addEventListener('keydown',event=>{
  if (dialog.open || event.ctrlKey || event.metaKey || event.altKey) return;
  unlock(on);
  if (event.key==='Enter' && event.target.closest('button')) return;
  const k=({Escape:'C',Delete:'C',Enter:'=',x:'*',X:'*','×':'*','÷':'/','−':'-',c:'C',':':'⁄'})[event.key] || event.key;
  if (['[',']','f','F'].includes(k)) stage.zoom(k==='['?.8:k===']'?1.25:0);
  else if (/^[0-9+*/=.()⁄C-]$/.test(k) || k==='Backspace') press(k);
  else return;
  event.preventDefault();
});
preferences();
try {
  const response = await fetch('./arithmetic.wasm');
  const result = await WebAssembly.instantiate(await response.arrayBuffer());
  calculate=result.instance.exports.calculate;
  update(true);
  document.body.dataset.ready='true';
} catch {
  message.textContent='Couldn’t load math. Please reload.';
}
fetch('./build.json').then(r=>r.json()).then(({revision})=>get('version').textContent='Math Pop! · '+revision);
