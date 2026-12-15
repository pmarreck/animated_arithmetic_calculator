import {gridFrame,maxGrid,patterns,renderGrid,sizeOf} from './mosaic.mjs';
// The scene uses block coordinates centered on (0,0). Only projection to
// pixels uses floating point. The answer always comes from the rational.
const colors = [
  ['#54c5ff','#2998fa','#2075de','#2354a4'],
  ['#ffcf4d','#ff9b27','#f58223','#b5521f'],
  ['#ff90cc','#fc68a3','#e24492','#9b397f'],
  ['#8df3aa','#3ad198','#1eb280','#148266'],
  ['#cb9cff','#ad80ff','#9660ea','#6637b3']
];
const smiles = [
  '<path d="M41 55Q50 67 59 55" fill="none" stroke="#282654" stroke-width="4" stroke-linecap="round"/>',
  '<path d="M39 54Q50 56 61 54Q60 68 50 68T39 54"/><path fill="#ff7690" d="M43 63Q50 58 57 63Q51 70 43 63"/>',
  '<path d="M40 53Q50 62 60 53Q59 67 50 67T40 53"/><path fill="#ff7690" d="M45 63Q50 59 55 63Q50 68 45 63"/>'
];
export const defs = `<defs>
  <g id="hollow">
    <rect x="2" y="2" width="96" height="96" rx="19" fill="#af8cff" fill-opacity=".13" stroke="#633db7" stroke-width="4"/>
    <rect x="7" y="7" width="86" height="86" rx="14" fill="none" stroke="#bb9bf8" stroke-width="6"/>
    <rect x="10" y="10" width="80" height="80" rx="11" fill="none" stroke="#8555ce" stroke-width="2"/>
    <path d="M16 8h15M38 8h4" stroke="white" stroke-width="4" stroke-linecap="round"/>
  </g>
  <g id="minusMark">
    <rect x="31" y="18" width="38" height="10" rx="5" fill="#5b32ad"/>
  </g>` + colors.map(([light,main,shade,edge],i) =>
  `<linearGradient id="shine${i}" x2="0" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${main}"/></linearGradient>
   <g id="box${i}">
    <rect x="2" y="2" width="96" height="96" rx="19" fill="${shade}" stroke="${edge}" stroke-width="4"/>
    <rect x="4" y="4" width="92" height="84" rx="16" fill="url(#shine${i})"/>
    <path d="M13 24Q13 13 25 13H37M47 13h3" fill="none" stroke="#fff" opacity=".67" stroke-linecap="round" stroke-width="6"/>
   </g>`).join('') + smiles.map((mouth,i) =>
    `<g id="face${i}" fill="#252450">
     <g fill="#ff8b9d" opacity=".88"><ellipse cx="20" cy="58" rx="7.5" ry="4.3"/><ellipse cx="80" cy="58" rx="7.5" ry="4.3"/></g>
     ${i === 2 ? '<path d="M23 49q6-11 12 0m30 0q6-11 12 0" fill="none" stroke="#252450" stroke-width="4.5" stroke-linecap="round"/>' :
      '<ellipse cx="29" cy="45" rx="5" ry="7.3"/><ellipse cx="71" cy="45" rx="5" ry="7.3"/><g fill="white"><circle cx="30" cy="42" r="1.8"/><circle cx="72" cy="42" r="1.8"/></g>'}
     ${mouth}</g>`).join('') +
    '<path id="spark" d="M0-19Q3-3 15 0Q3 3 0 19Q-3 3-15 0Q-3-3 0-19"/></defs>'+patterns();

const clamp = x => Math.max(0,Math.min(x,1));
const smooth = t => clamp(t)**2*(3-2*clamp(t));
const mix = (a,b,t) => a+(b-a)*t;
const hop = t => Math.sin(Math.PI*clamp(t));
const unit = (x,y,color=0,w=1) => ({x,y,color,w,alpha:1,scale:1,turn:0});
function line(amount, split=amount) {
  const count = Math.ceil(amount);
  const cols = Math.min(10,count);
  const rows = Math.ceil(count/cols);
  const list = [];
  for (let i=0; i<count; i++) {
    const row = Math.floor(i/cols);
    const size = Math.min(cols,amount-row*cols);
    const x = (i%cols - size/2)*1.07;
    const y = (row-(rows-1)/2)*1.05;
    const width = Math.min(1,amount-i);
    const cut = clamp(split-i);
    if (cut > 0) list.push(unit(x,y,0,Math.min(cut,width)));
    if (cut < width) list.push(unit(x+cut,y,1,width-cut));
  }
  return list;
}
function columns(count,height) {
  if (!height || !count) return [];
  const out = [];
  for (let i=0;i<Math.ceil(count);i++) {
    const size = Math.min(1,count-i)*height;
    for (let j=0;j<Math.ceil(size-1e-10);j++) {
      const width = Math.min(1,size-j);
      out.push({...unit((i-(Math.ceil(count)-1)/2)*1.12-.5,
        (height-1)*.515-j*1.03,i%colors.length,width),group:i});
    }
  }
  return out;
}
function tween(a,b,t) {
  const box = {...b};
  for (const key of ['x','y','w','alpha','scale','turn']) box[key]=mix(a[key],b[key],t);
  return box;
}
export function join(from,to,t) {
  if (from[0]?.grid || to[0]?.grid) {
    return (t<.5?from:to).map(b=>({...b,alpha:b.alpha*Math.abs(2*t-1)}));
  }
  const result = [];
  for (let i=0;i<Math.max(from.length,to.length);i++) {
    const a = from[i], b = to[i];
    result.push(tween(a || {...b,alpha:0,y:b.y-.4},b || {...a,alpha:0,y:a.y+.4},smooth(t)));
  }
  return result;
}
function splitBlocks(a,b,t) {
  // Cut along a continuous strip. Fragments retain the original unit's
  // outline and face through a clip, so cuts never manufacture new units.
  if (!a) return [];
  const part = a/b;
  if (t<.08) return Array.from({length:Math.ceil(a)},(_,i)=>unit(i-a/2,0,0,Math.min(1,a-i)));
  const pieces = [];
  const spread = smooth((t-.16)/.24), away = smooth((t-.53)/.4);
  const gap = Math.min(.19,part*.5)*spread;
  for (let group=0;group<Math.ceil(b);group++) {
    const start = part*group, end = Math.min(a,part*(group+1));
    for (let i=Math.floor(start);i<end-1e-10;i++) {
      const offset = Math.max(start-i,0);
      const w = Math.min(end-i,1)-offset;
      if (w<=1e-10) continue;
      const x = i+offset-a/2+(group-(b-1)/2)*gap;
      const box = unit(x+((a-part)/2+(b-1)*gap/2)*away,group ? 1.35*away : 0,0,w);
      box.clip = offset;
      box.group = group;
      box.alpha = group ? 1-away : 1;
      box.tint = group && t>.18;
      box.cut = group && i <= start && t>.08 && t<.75;
      pieces.push(box);
    }
  }
  return pieces;
}
function multiply(a,b,t,copy) {
  if (!a || !b) return join(line(a),[],t);
  const count = copy ? b : a, height = copy ? a : b;
  const array = columns(count,height);
  const base = line(a);
  const groups = Math.ceil(count);
  return array.map(box => {
    const g = box.group;
    const p = clamp((t*(groups+.7)-g)/1.7);
    const source = copy ? base[Math.round((height-1)*.5-box.y/1.03)] : base[g];
    const seed = source || box;
    if (!copy) {
      // Each original unit travels with its growing column.
      const bottom = box.y === (height-1)*.515;
      const start = {...seed, x:box.x, y:(height-1)*.515, color:box.color};
      const grown = tween(start,box,smooth(p));
      grown.alpha = bottom ? 1 : smooth(p*2);
      grown.scale += .09*hop(p);
      return grown;
    }
    const start = {...box,x:array[0].x,alpha:g===0?1:0,w:Math.min(box.w,seed.w)};
    return tween(start,box,smooth(p));
  });
}

// A copy of 2⅓ contains two whole squares and a third. Line up all
// the whole squares, then slide the thirds into the last square.
function reassemble(a,b,value,t) {
  const final = line(value);
  if (t>=.96) return final;
  const parts = multiply(a,b,Math.min(1,t/.68),true);
  const each = Math.floor(a);
  let whole = 0;
  return parts.map(box=>{
    const partial = box.w<1;
    const offset = each*b + box.group*(a-each);
    const slot = partial ? Math.floor(offset+1e-9) : whole++;
    const goal = final[slot];
    if (!goal) return box;
    const clip = partial ? Math.max(0,offset-slot) : 0;
    const target = {...goal,w:box.w,x:goal.x+clip};
    return {...tween(box,target,smooth((t-.68)/.28)),clip};
  });
}

// A place holds at most nine tiles. Crowded scenes stack identical tiles
// with a count badge, so even the largest input needs only one per digit.
function places(whole) {
  const digits = String(whole);
  const stacked = [...digits].reduce((n,x)=>n+Number(x),0)>18;
  const list=[];
  for (let i=0;i<digits.length;i++) {
    const count=Number(digits[i]);
    const power=digits.length-1-i;
    for(let j=0;j<count;j+=stacked?count:1) {
      list.push({weight:10**power,copies:stacked?count:1,color:power%colors.length});
    }
  }
  return list;
}

function layout(tiles) {
  if (!tiles.length) return [];
  const cols = Math.min(tiles.length,9);
  const rows = Math.ceil(tiles.length/cols);
  return tiles.map((tile,i)=>{
    const row = Math.floor(i/cols);
    const width = Math.min(cols,tiles.length-row*cols);
    return {...unit((i%cols-(width-1)/2)*1.16-.5,(row-(rows-1)/2)*1.22),...tile};
  });
}

function bundles({n,d}) {
  if (!d || n<=0n) return [];
  const tiles=places(n/d);
  if (n%d) tiles.push({weight:1,copies:1,w:Number(n%d)/Number(d),divisions:Number(d),parts:n%d});
  return layout(tiles);
}

// Show the operation before trading ten matching blocks for the next
// place. Keep the amount and the number of copies separate.
function largeFrame(step,p,copy,start) {
  const {op,left,right,error}=step;
  const end=bundles(step);
  if (p>=1) return end;
  if (!op) return end.map((box,i)=>{
    const u=clamp(2*p-i/end.length);
    return {...box,y:box.y-hop(u)*.4,alpha:u};
  });
  if (op==='+' || op==='-') {
    const take=op==='-';
    const kept=take?end:start;
    const moving=error?start:bundles(right);
    const row=layout([...kept,...moving].map(({x,y,...tile})=>tile));
    const scene=row.map((box,i)=>{
      if (i<kept.length) return box;
      const u=clamp((p-.15)*2-(i-kept.length)*.45/moving.length);
      const visible=take?1-u:u;
      return {...box,x:box.x+1-visible,y:box.y-hop(u)*.48,alpha:visible,turn:hop(u)*14};
    });
    if (p<.15) return join(start,scene,p/.15);
    return p<.76 ? scene : join(scene,end,(p-.76)/.24);
  }
  if (op==='*') {
    const count=copy?right:left, each=copy?left:right;
    if (!count.n || !each.n) return join(start,[],p);
    if (count.n%count.d || each.n%each.d) return join(start,end,p);
    const groups=places(count.n/count.d);
    const whole=each.n/each.d;
    const tiles=groups.map(({weight,copies},i)=>({
      weight:Number(whole),copies:weight*copies,color:i%colors.length,
      groupLabel:String(whole)
    }));
    const scene=layout(tiles).map((box,i)=>{
      const u=clamp(2*p-i/tiles.length);
      return {...box,x:box.x-(copy?1-u:0),alpha:u,scale:.5+u*.5+.14*hop(u)};
    });
    return p<.72 ? scene : join(scene,end,(p-.72)/.28);
  }
  // One share stays. Show the remaining equal shares in counted batches.
  if (right.n<=right.d || right.n%right.d || !left.n) return join(start,end,p);
  const other=places(right.n/right.d-1n);
  const shares=layout([{copies:1},...other.map(b=>({copies:b.weight*b.copies}))]);
  const away=smooth((p-.43)/.32);
  const scene=shares.map((box,i)=>({...box,share:true,tint:i>0,cut:i>0,
    alpha:i?1-away:1,y:box.y+(i?away:0)}));
  if (p<.28) return join(start,scene,p/.28);
  return p<.75 ? scene : join(scene.slice(0,1),end,(p-.75)/.25);
}

function magnitude(amount) {
  if (!amount || amount.n>=0n) return amount;
  return {...amount,n:-amount.n,value:-amount.value};
}

function signedTiles(tiles,negative) {
  return tiles.map(tile=>({...tile,negative}));
}

// Treat subtraction as adding the opposite. Align equal amounts in two
// rows, bring each pair together, then center the unpaired blocks.
function cancelPairs(step,t,previous,rewind) {
  const a=magnitude(step.left), b=magnitude(step.right), rest=magnitude(step);
  const smaller=a.n*b.d < b.n*a.d ? a : b;
  const compact=Math.max(a.value,b.value)>maxGrid;
  const tiles=amount=>compact ? bundles(amount) : line(amount.value);
  const pairs=tiles(smaller);
  const start=signedTiles(tiles(a),step.left.n<0n);
  const survivors=signedTiles(tiles(rest),step.n<0n);
  const enter=rewind ? .3 : .15;
  if (t<enter) return join(previous,start,t/enter);
  const p=clamp((t-enter)/(1-enter));
  if (p>=1) return survivors;
  const width=pairs.length+survivors.length;
  const cols=Math.min(10,width);
  const rows=Math.ceil(width/cols);
  const at=(i,row)=>({
    x:(i%cols-(Math.min(cols,width-Math.floor(i/cols)*cols)-1)/2)*1.13-.5,
    y:(Math.floor(i/cols)-(rows-1)/2)*2.55+row*.62
  });
  const remainingRow=(step.n<0n)===(step.left.n<0n) ? -1 : 1;
  const scene=survivors.map((tile,i)=>({...tile,...at(i+pairs.length,remainingRow)}));
  for (const side of [-1,1]) {
    pairs.forEach((tile,i)=>{
      const u=smooth((p-.38-.21*i/pairs.length)/.22);
      scene.push({...tile,...at(i,side*(1-u)),
        negative:side<0 ? step.left.n<0n : step.left.n>0n,
        scale:1-u+.12*hop(u),alpha:1-u});
    });
  }
  if (p<.26) {
    // The first row comes from the left operand. The incoming opposite
    // sign belongs in the second row, even when it has extra units.
    const ordered = [...scene.slice(survivors.length),...scene.slice(0,survivors.length)];
    const row=ordered.filter(tile=>tile.negative===(step.left.n<0n));
    const incoming=ordered.filter(tile=>tile.negative!==(step.left.n<0n));
    return [...join(start,row,p/.26),...join([],incoming,p/.26)];
  }
  return p<.81 ? scene : join(scene.slice(0,survivors.length),survivors,(p-.81)/.19);
}

function signedFrame(step,t,copy,previous,rewind) {
  const {left,right,op}=step;
  const sum=op==='+' || op==='-';
  const other=op==='-' ? -right.n : right?.n;
  if (sum && left.n*other<0n) return cancelPairs(step,t,previous,rewind);
  // Reuse the same grouping and cutting geometry for both signs. A
  // negative multiplier or divisor reverses the sign halfway through.
  const absolute={...magnitude(step),left:magnitude(left),right:magnitude(right),op:sum?'+':op};
  const tiles=frame(absolute,t,copy,previous,rewind);
  const flip=!sum && right?.n<0n && !step.error;
  const negative=flip && t<.5 ? left.n<0n : step.error ? left.n<0n : step.n<0n;
  return signedTiles(tiles,negative);
}

// A snapshot contains everything needed to pause an edit at any point.
// The next step can reuse its exact positions, including interrupted cuts.
export function frame(step,t,copy,previous=[],rewind=false) {
  const {op,error,value,left,right} = step;
  if (error==='limit') return previous;
  const size=sizeOf(step);
  if (size>100 && (size<=maxGrid || error!=='zero')) {
    if (error==='zero') return gridFrame(step,t,copy);
    if (t>=1 && (error || !value)) return [];
    if (t>=1 && Math.abs(value)<=100) {
      const amount=magnitude(step);
      if (Math.abs(value)<1) return signedTiles(bundles(amount),step.n<0n);
      const end=line(amount.value);
      if (step.d>1n) end.at(-1).divisions=Number(step.d);
      return signedTiles(end,step.n<0n);
    }
    if (size<=maxGrid) return gridFrame(step,t,copy);
    if (t>=1 && Math.abs(value)<=maxGrid) return gridFrame({...step,op:'',left:null,right:null},1,copy);
  }
  if (error!=='negative' && (step.n<0n || left?.n<0n || right?.n<0n)) {
    return signedFrame(step,t,copy,previous,rewind);
  }
  const a = left?.value ?? value, b = right?.value;
  // Route large operands too. A tiny quotient can still require billions
  // of cuts if the unit-by-unit renderer sees its divisor.
  const large = a>100 || b>100 || value>100;
  const start = large ? bundles(left??step) : Number.isFinite(a) ? line(a) : [];
  const enter = previous.length ? (rewind ? .32 : .16) : .15;
  const p = clamp((t-enter)/(1-enter));
  let picture;
  if (error === 'zero') {
    picture = start.map((box,i) => ({...box,
      x:box.x+Math.sin(i*4+1)*hop(p)*1.2,y:box.y-hop(p)*1.3,
      turn:(i%2?-1:1)*hop(p)*55,alpha:1-p*.65}));
  } else if (large) {
    picture=largeFrame(step,p,copy,start);
  } else if (op === '/') {
    picture = b>=1 ? splitBlocks(a,b,p) : join(start,line(value),p);
    if (p>.9 && step.d>1n && b>=1) {
      const last = picture.filter(box=>box.group===0).at(-1);
      if (last) last.divisions = Number(step.d);
    }
  } else if (op === '*') {
    picture = copy && a%1 && Number.isInteger(b) && Number.isInteger(value)
      ? reassemble(a,b,value,p) : multiply(a,b,p,copy);
  } else if (op === '-') {
    const keep = error ? 0 : value;
    picture = line(a,keep).map((box,i,all) => {
      if (!box.color) return box;
      const u = clamp((p*1.45-(all.length-i-1)*.45/Math.max(1,b))/.75);
      return {...box, y:box.y-.7*hop(u)+1.25*u*u,turn:25*u,alpha:1-smooth(u)};
    });
    if (p>.78) picture = join(picture,line(keep),(p-.78)/.22);
  } else {
    // Preserve a product that was built first, even if it occurs on the
    // right. In 2 + 3 × 4 only the two remaining units should fly in.
    const rightFirst = op==='+' && right.op && !left.op;
    const keep = rightFirst ? b : a;
    const add = rightFirst ? a : b;
    const end = line(value,keep);
    picture = end.map((box,i) => {
      if (op && !box.color) return box;
      const u = clamp((p*1.5-(op ? i-Math.floor(keep) : i)*.65/Math.max(1,add || value))/.8);
      return {...box, x:box.x+(op?1.4:0)*(1-smooth(u)),y:box.y-.55*hop(u),
        scale:.5+.5*smooth(u)+.18*hop(u),turn:12*hop(u),alpha:clamp(u*4)};
    });
  }
  if (t>=enter) return picture.filter(box => box.alpha>0);
  const before = previous.length ? previous : start.map(box=>({...box,alpha:0,scale:.5}));
  if (rewind) {
    const anchor = op === '*' ? before.filter(box=>box.color===1) : [];
    if (anchor.length && anchor.length===start.length) {
      const lifting = anchor.map(box=>({...box,y:box.y-.38*hop(t/enter)}));
      const waiting = before.filter(box=>!box.color).map(box=>({...box,alpha:1-smooth(t/enter)}));
      return [...waiting,...join(lifting,start,t/enter)];
    }
    return join(before,picture,t/enter);
  }
  return join(before,picture,t/enter);
}

function bounds(boxes) {
  const sx = Math.max(1,...boxes.map(b=>Math.max(Math.abs(b.x),Math.abs(b.x+(b.divisions?1:b.w)))));
  const sy = Math.max(.5,...boxes.map(b=>Math.abs(b.y)+.5));
  return {sx,sy};
}

// Frame the whole lesson, ignoring blocks flying in or out of the scene.
// Recenter on the piece that remains only after the other pieces leave.
export function camera(step,copy,prior) {
  const final = bounds(frame(step,1,copy));
  let focus = final;
  if (step.op==='/' || step.op==='-' || step.error || (copy && step.left?.value%1)
      || step.value>100 || step.left?.value>100 || step.right?.value>100
      || step.n<0n || step.left?.n<0n || step.right?.n<0n) {
    focus = bounds(frame(step,.51,copy));
    if (!prior.length && step.left?.value>100) {
      const opening=bounds(bundles(step.left));
      focus={sx:Math.max(opening.sx,focus.sx),sy:Math.max(opening.sy,focus.sy)};
    }
  }
  const initial = prior.length ? bounds(prior) : focus;
  return t => {
    const enter = smooth(t/.2), settle=smooth((t-.78)/.22);
    const axis = key => mix(mix(initial[key],focus[key],enter),final[key],settle);
    return {sx:axis('sx'),sy:axis('sy')};
  };
}

function tileShape(box,i) {
  const face = '<use href="#face'+[0,1,2,0,1][i%5]+'"/>';
  const base = box.negative ? '<use href="#hollow"/>' : '<use href="#box'+box.color+'"/>';
  const label = box.groupLabel ?? (box.weight>1 ? String(box.weight) : '');
  const inside = box.share
    ? '<path d="M50 6V92" stroke="white" stroke-width="4" stroke-dasharray="6 4"/>'
    : label
      ? `<g transform="translate(14 -1) scale(.72)">${face}</g>
        <text x="50" y="80" text-anchor="middle" font-size="${Math.min(32,136/label.length)}"
          font-weight="700" fill="#24234e">${label}</text>`
      : face;
  const badge = box.copies>1
    ? `<rect x="14" y="-10" width="84" height="30" rx="14" fill="#313765"/>
       <text x="56" y="12" text-anchor="middle" fill="white"
         font-size="${Math.min(25,123/(1+String(box.copies).length))}">×${box.copies}</text>`
    : '';
  if (!box.negative) return base+inside+badge;
  const details = label
    ? `<text x="50" y="69" text-anchor="middle" font-size="${Math.min(32,128/label.length)}" fill="#482994">${label}</text>`
    : `<g transform="translate(5 10) scale(.9)">${face}</g>`;
  return base+details+badge;
}

export function render(boxes, width, height, view, celebration, reduced) {
  if (boxes[0]?.grid) return renderGrid(boxes,width,height,view);
  const {sx,sy} = view.focus || bounds(boxes);
  const scale = Math.min(112,width*.4/sx,height*.36/sy)*view.zoom;
  let html = '';
  const done = celebration >= 0;
  const size = Math.max(1,scale);
  if (done && boxes.length && view.zoom===1) {
    for (const side of [-1,1]) {
      const dx = Math.min(width*.44, (sx+.52)*size);
      html += `<g transform="translate(${side*dx} 0) scale(${side*Math.min(size/96,1)} ${Math.min(size/96,1)})">
        <use href="#spark" y="-32" fill="#ffbd28"/>
        <use href="#spark" x="39" y="8" fill="#ffcf3c" transform="scale(.72)"/>
        <circle cx="-8" cy="29" r="5" fill="${side===1?'#ff9cbe':'#67d7e8'}"/></g>`;
    }
  }
  if (done && !reduced && celebration < 1) {
    for(let i=0;i<24;i++) {
      const angle = i*2.4;
      const x = Math.cos(angle)*width*(.15+.32*celebration);
      const y = Math.sin(angle)*height*.6*celebration+height*(celebration**2-.5)*.6;
      html += `<rect x="-4" y="-8" width="8" height="16" rx="3" fill="${colors[i%5][0]}" opacity="${1-celebration}" transform="translate(${x} ${y}) rotate(${angle*120+celebration*320})"/>`;
    }
  }
  const remaining = boxes.find(b=>b.divisions);
  const shift = remaining ? -(1-remaining.w)*50 : 0;
  return html+`<g transform="translate(${view.x} ${view.y}) scale(${size/100}) translate(${shift} 0)">`+
    boxes.map((b,i)=>{
      const clip = b.clip || 0;
      const shape = tileShape(b,i);
      const content = b.w<1 || clip ? `<svg width="${b.w*100}" height="100" viewBox="${clip*100} 0 ${b.w*100} 100" preserveAspectRatio="none" overflow="hidden">${shape}</svg>` : shape;
      const guide = b.divisions ? `<g stroke="#8daeda" stroke-width="2" fill="none">
         <rect width="100" height="100" rx="16" stroke-dasharray="5 4" fill="#edf5ff"/>
         ${b.divisions<=16 ? Array.from({length:b.divisions-1},(_,j)=>'<path d="M'+(100*(j+1)/b.divisions)+' 6v88"/>').join('') : ''}
        </g>` : '';
      // Keep the actual clip exact. Name subpixel pieces inside the empty
      // outline so even a nearly invisible sliver is distinguishable from 0.
      const detail = done && b.parts && b.w<.04
        ? `<text x="50" y="45" text-anchor="middle" font-size="${Math.min(19,130/String(b.divisions).length)}" fill="#313765">
            ${b.parts} of<tspan x="50" dy="1.3em">${b.divisions}</tspan></text>` : '';
      const sign = b.negative
        ? '<use href="#minusMark" transform="translate('+
          (b.divisions ? 0 : (b.w-1)*50)+' 0)"/>' : '';
      return `<g class="block${b.negative?' negative':''}" data-width="${b.w}" data-weight="${b.weight??1}" data-copies="${b.copies??1}" opacity="${b.alpha}" transform="translate(${100*b.x} ${100*b.y})">
        <ellipse cx="${50*b.w}" cy="55" rx="${46*b.w}" ry="6" fill="#2c3891" opacity=".12"/>
        <g transform="rotate(${b.turn} 50 0) scale(${b.scale}) translate(0 -50)">
         ${guide}${content}${detail}${sign}
         ${b.tint?`<rect width="${b.w*100}" height="100" fill="#41367d" opacity=".18"/>`:''}
         ${b.cut?'<path d="M0 -9V109" stroke="#f33577" stroke-width="4" stroke-dasharray="7 4"/>':''}
        </g></g>`;
    }).join('')+'</g>';
}
