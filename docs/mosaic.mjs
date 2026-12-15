// A range of cells moves as a unit. Each range needs at most three
// rectangles, regardless of how many rows it covers.
const clamp=t=>Math.min(1,Math.max(0,t));
const smooth=t=>clamp(t)**2*(3-2*clamp(t));
export const maxGrid=1_000_000;
export function sizeOf(step) {
  return Math.max(Math.abs(step.left?.value||0),Math.abs(step.right?.value||0),Math.abs(step.value||0));
}
function motion(step,t,copy) {
  const {op,left,right}=step;
  const a=Math.abs(left?.value??0), b=Math.abs(right?.value??0);
  const total=step.error ? 0 : Math.abs(step.value);
  const taking=(op==='+' || op==='-') && (op==='-' ? left.n*right.n>0n : left.n*right.n<0n);
  const shrinking=taking || (op==='/' && b>=1);
  const capacity=shrinking ? (taking && !step.error ? Math.max(a,b) : a) : total;
  // Preserve a product already on screen when the child adds to it.
  const rightFirst=op==='+' && right.op && !left.op;
  const kept=shrinking ? total : rightFirst ? b : op==='+' || op==='-' ? a : 0;
  const moving=capacity-kept;
  const count=op==='*' ? (copy?b:a) : 0;
  const unit=op==='*' ? (copy?a:b) : 1;
  const product=Number.isInteger(count) && Number.isInteger(unit) ? count : 0;
  const shares=op==='/' && Number.isInteger(b) && b>1 ? b-1 : 0;
  const batches=product || shares || Math.ceil(moving/10);
  const beats=Math.max(1,Math.min(6,batches,Math.ceil(moving/30)));
  const end=shrinking ? .74 : 1;
  const p=clamp(t/end);
  const fit=shrinking ? smooth((t-end)/(1-end)) : 0;
  const space=fit===1 ? total : capacity+(total-capacity)*fit;
  return {capacity,kept,beats,batches,product,shares,unit,total,shrinking,taking,space,p};
}

// Trigger a sound when each batch reaches the ground, skipping missed
// beats if several batches land during a single display frame.
export function gridBeat(step,t,copy) {
  const {p,beats}=motion(step,t,copy);
  return Math.floor(p*(beats+1)-1.75);
}

export function gridFrame(step,t,copy) {
  const {op,left}=step;
  if (step.error==='zero' || (op==='*' && step.value===0)) {
    const amount=Math.abs(left.value);
    if (!amount || (!step.error && t>=1)) return [];
    const kick=Math.sin(t*Math.PI);
    return [{grid:true,from:0,to:amount,space:amount,weight:amount,w:1,x:0,y:-kick,
      turn:step.error?4*kick:0,scale:1,color:0,negative:left.n<0n,alpha:1-t*(step.error ? .65 : 1)}];
  }
  const {capacity,kept,beats,batches,product,shares,unit,total,shrinking,taking,space,p}=motion(step,t,copy);
  const runs=[];
  function run(from,to,color,negative,alpha=1,y=0) {
    if (to<=from) return;
    runs.push({grid:true,from,to,space,weight:to-from,w:1,x:0,y,scale:1,turn:0,
      color,negative,alpha});
  }
  const negative=step.n<0n;
  if (kept) run(0,kept,0,negative);
  const boundary=i=>i===beats ? capacity :
    kept+Math.floor(i*batches/beats)*(product?unit:shares?total:10);
  for (let i=0;i<beats;i++) {
    const at=shrinking ? beats-1-i : i;
    const q=clamp((p*(beats+1)-at)/2);
    const amount=shrinking ? 1-smooth(q) : smooth(q);
    const from=boundary(i),to=boundary(i+1);
    if (to<=from || (shrinking && !amount)) continue;
    const lift=Math.sin(Math.PI*q);
    const y=shrinking ? 2*(1-amount)-lift : -1.6*(1-amount)+.2*lift;
    const color=product ? i%5 : shares ? 1+i%4 : op ? 1 : 0;
    run(from,to,color,shrinking ? left.n<0n : negative,amount,y);
    if (taking && (negative || left.n<0n)) {
      // Opposite signs meet in pairs. The original and the incoming
      // amount occupy separate halves until the cancellation.
      const gap=(1-smooth(q))*.6;
      const original=runs.at(-1);
      original.y=-gap;
      original.pair=true;
      run(from,to,1,left.n>=0n,amount,gap);
      runs.at(-1).pair=true;
    }
  }
  return runs;
}

export function patterns() {
  let html='<defs>';
  for (const key of [0,1,2,3,4,'negative']) {
    const shape=key==='negative' ? '<use href="#hollow"/><use href="#minusMark"/>' :
      '<use href="#box'+key+'"/>';
    const face=key==='negative' ? '<use href="#face0" transform="translate(5 10) scale(.9)"/>' :
      '<use href="#face'+(key%3)+'"/>';
    for (const detail of ['mini','face']) {
      const id=detail+key;
      html+='<pattern id="cell'+id+'" patternUnits="userSpaceOnUse" width="1" height="1">'+
        '<g transform="translate(.045 .045) scale(.0091)">'+shape+(detail==='face'?face:'')+'</g></pattern>'+
        '<pattern id="field'+id+'" patternUnits="userSpaceOnUse" width="10" height="10">'+
        '<rect width="10" height="10" fill="url(#cell'+id+')"/>'+
        '<rect width="10" height="10" fill="none" stroke="white" stroke-width=".38" stroke-opacity=".8"/></pattern>';
    }
    // Once cells are smaller than a pixel, keep the next level of
    // structure visible. Zooming back in reveals the original units.
    html+='<pattern id="fielddense'+key+'" patternUnits="userSpaceOnUse" width="100" height="100">'+
      '<rect width="100" height="100" fill="url(#fieldmini'+key+')"/>'+
      '<rect width="100" height="100" fill="none" stroke="white" stroke-width="5" stroke-opacity=".76"/></pattern>';
  }
  return html+'</defs>';
}

function strips(from,to,cols) {
  let html='';
  function rect(x,y,w,h) {
    if (w>0 && h>0) html+='<rect class="units" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"/>';
  }
  const row=Math.floor(from/cols), last=Math.floor(to/cols);
  if (row===last) rect(from%cols,row,to-from,1);
  else {
    const skip=from%cols ? 1 : 0;
    if (skip) rect(from%cols,row,cols-from%cols,1);
    rect(0,row+skip,cols,last-row-skip);
    rect(0,last,to%cols,1);
  }
  return html;
}

export function renderGrid(boxes,width,height,view) {
  const space=Math.max(1,boxes[0].space);
  const paired=boxes.some(b=>b.pair);
  const stride=paired?2.3:1;
  const ideal=Math.sqrt(space*width*stride/Math.max(1,height));
  // Favor complete rows of tens for round numbers. For example, 1,000
  // makes a 50 × 20 array on a phone, with ten distinct hundred squares.
  let cols=Math.min(Math.ceil(space),Math.max(10,Math.round(ideal/10)*10));
  if (space>=1000 && space%100===0) {
    for (const c of [10,20,40,50,100,200,400,500,1000,2000]) {
      if (space%(10*c)===0 && Math.abs(Math.log(c/ideal))<.38) {
        cols=c;
        break;
      }
    }
  }
  const rows=Math.ceil(space/cols);
  const size=Math.min(112,Math.min(width*.91/cols,height*.87/(rows*stride))*view.zoom);
  const detail=size>=10?'face':size<1.5?'dense':'mini';
  let html='<g transform="translate('+view.x+' '+view.y+') scale('+size+') translate('+(-cols/2)+' '+(-rows*stride/2)+')">';
  for (const box of boxes) {
    if (!box.alpha) continue;
    const fill='url(#field'+detail+(box.negative?'negative':box.color)+')';
    const dy=paired ? (stride-1)*rows/2+box.y*rows : box.y;
    html+='<g class="block'+(box.negative?' negative':'')+'" data-width="1" data-weight="'+box.weight+
      '" data-copies="1" opacity="'+box.alpha+'" fill="'+fill+'" transform="translate(0 '+dy+') rotate('+box.turn+' '+cols/2+' '+rows/2+')">';
    html+=strips(box.from,box.to,cols);
    html+='</g>';
  }
  return html+'</g>';
}
