import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { instance } = await WebAssembly.instantiate(await readFile(process.argv[2] + '/arithmetic.wasm'));
const { calculate } = instance.exports;
for (let a = 0n; a <= 100n; a++) for (let b = 0n; b <= 100n; b++) {
  const op = (symbol, d = 1n) => calculate(symbol.charCodeAt(0), a, d, b, 1n);
  assert.deepEqual(op('+'), [a + b, 1n]);
  assert.deepEqual(op('-'), [a - b, 1n]);
  assert.deepEqual(op('*'), [a * b, 1n]);
  if (b) {
    const [n,d] = op('/');
    assert(d > 0n && n * b === a * d);
    assert.deepEqual(calculate(42, n,d, b,1n), [a,1n]);
  } else assert.equal(op('/')[1], 0n);
}
console.log('Exact arithmetic and division round trips passed on 10,201 input pairs');

const moduleUrl = name => pathToFileURL(resolve(process.argv[2],name));
const {solve,swap,label} = await import(moduleUrl('math.mjs'));
const plan = input => solve(input, calculate);
const result = input => plan(input).steps.at(-1);
assert.deepEqual(plan('2+3*4').steps.map(s => [s.op, s.value]), [['*',12],['+',14]]);
assert.equal(result('2*(1+(3-1))').value, 6);
assert.deepEqual(plan('2*3+(4+2)').steps.map(s => s.value), [6,6,12]);
assert.equal(result('7/3*3').value, 7);
assert.equal(result('0.1+0.2').value, 0.3);
assert.equal(result('3-5+4').error, 'negative');
assert.equal(result('0/0').error, 'zero');
assert.equal(result('99*2').error, undefined);
assert.equal(result('99*2').value,198);
assert.equal(result('999999*999999').n,999999n**2n);
assert.equal(result('123456/7*7').n,123456n);
assert.equal(swap('50+50*5',2,calculate),'50*5+50');
assert.throws(()=>plan('1234567890123'),RangeError);
assert.equal(label(result('7/3'), {}), 'a bit more than 2');
assert.equal(label(result('7/3'), {fractions:true}), '2⅓');
assert.equal(label(result('1/8'), {}), 'a bit more than 0');
assert.equal(label(result('7/3'), {decimals:true}), '2.333333…');
for (const [input,expected] of [
  ['5/9','around a half'],['9/5','almost 2'],['8/5','around 1 and a half'],
  ['5/2','around 2 and a half'],['1/3','a bit more than 0'],['2/3','almost 1'],
  ['3333/10000','a bit more than 0'],['3334/10000','around a half'],
  ['6666/10000','around a half'],['6667/10000','almost 1'],
  ['9999/10000','almost 1'],['5/9*9','5'],['9/5*5','9']
]) assert.equal(label(result(input),{}),expected,input);
assert.equal(label(result('5/9'),{fractions:true}),'5/9');
assert.equal(label(result('9/5'),{decimals:true}),'1.8');
for (const [input,at,expected] of [
  ['8-3+2',3,'8+2-3'],['8+2-3',3,'8-3+2'],['2+3*4',1,'3*4+2'],
  ['7/3*3',3,'7*3/3'],['7/3',1,null],['3-5',1,null],['2+5-6',3,null],
  ['3*4',1,'4*3'],['(1+2)*4',5,'4*(1+2)'],['4*(1+2)',4,'4*(2+1)']
]) {
  assert.equal(swap(input, at, calculate), expected);
  if (expected) assert.equal(result(input).value, result(expected).value);
}
console.log('Precedence, exact labels, friendly stops and sign-preserving swaps passed');

const {frame} = await import(moduleUrl('picture.mjs'));
const draw = (text,t=1,copy=false)=>frame(result(text),t,copy);
const near = (x,y)=>assert(Math.abs(x-y)<1e-8, x+' != '+y);
for (const text of ['7/3','7/3*3','1/8','0.1+0.2','1/3+2/3','2.5-1.2','8*8','3*4','1/4*5','4/3*2','5/2*1.5','2/3*3/2','6/0.5','1/3-1/3','0*4','2*0','3-3']) {
  for (const copy of [false,true]) {
    const boxes=draw(text,1,copy);
    near(boxes.reduce((sum,b)=>sum+b.w*b.alpha,0),result(text).value);
    for (const box of boxes) assert(box.w>0 && box.w<=1);
  }
}
assert.equal(new Set(draw('8*8').map(b=>b.x)).size,8);
assert.equal(new Set(draw('3*4').map(b=>b.x)).size,3);
assert.equal(new Set(draw('3*4',1,true).map(b=>b.x)).size,4);
const cut = draw('7/3',.5);
for (let group=0;group<3;group++) near(cut.filter(b=>b.group===group).reduce((sum,b)=>sum+b.w,0),7/3);
assert.equal(cut.filter(b=>b.cut).length,2);
assert.equal(draw('3-5').length,0);
assert(draw('7/0',.5).some(b=>b.turn!==0));
assert.equal(draw('3+2',.35).filter(b=>b.color===0).length,3);
assert.equal(draw('3+2',.35)[0].x,draw('3+2')[0].x);
console.log('Cut widths, grouped columns, stops and final pictures passed');
const addition = result('2+3*4');
const twelve = frame(addition.right,1,false);
assert.equal(frame(addition,.16,false,twelve).filter(b=>b.alpha===1).length,12);
assert.equal(draw('1/8')[0].divisions,8);
const rejoin = draw('7/3*3',.99,true);
near(rejoin.reduce((sum,b)=>sum+b.w*b.alpha,0),7);
assert.equal(rejoin.length,7);

// In the bundled picture, the sum of all the visible weights must match
// the rational. Exercise large operands even when the result is tiny.
for (const expr of ['101','100+1','999+1','88*64','999999*999999','999999999999',
    '999999-999998','500-1','1000/3','1/99999999999','10000/10000',
    '1/99999*99999','999*0','0*99999999999','999/0.01','0.1+100.2']) {
  const answer = result(expr);
  for (const copy of [true,false]) {
    const final = draw(expr,1,copy);
    const visible = final.reduce((sum,b)=>sum+b.w*(b.weight??1)*(b.copies??1)*b.alpha,0);
    assert(Math.abs(visible-answer.value)<=Number.EPSILON*answer.value*2,expr+' drew '+visible);
    for(let i=0;i<=20;i++) {
      const boxes = draw(expr,i/20,copy);
      assert(boxes.length<=100,expr+' allocated too many blocks');
      for(const box of boxes) assert([box.x,box.y,box.w,box.scale,box.alpha].every(Number.isFinite));
    }
  }
}
// Count the actual filled grid area, including partial rows. A single
// numbered box of the same weight would fail this check.
const {render}=await import(moduleUrl('picture.mjs'));
for (const [expr,total] of [['100+1',101],['60+50',110],['150-49',101],
    ['999',999],['1000',1000],['1001',1001],['88*64',5632],['3000/3',1000],
    ...Array.from({length:13},(_,i)=>[String(200*2**i),200*2**i]),['1000000',1000000]]) {
  for (const [width,height] of [[940,190],[292,111]]) {
    const html=render(draw(expr),width,height,{zoom:1,x:0,y:0},1,false);
    assert(!html.includes('<text'),expr);
    const strips=[...html.matchAll(/<rect class="units" x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/g)];
    assert(strips.length<=24,expr);
    assert.equal(strips.reduce((sum,[,,,w,h])=>sum+w*h,0),total,expr);
  }
}
const mid=draw('1000',.51);
assert(mid.some(b=>b.alpha===1) && mid.some(b=>b.alpha<1));
assert.equal(draw('2+300*4',.01)[0].weight,1200);
assert.deepEqual(draw('100+1').map(b=>[b.weight,b.color]),[[100,0],[1,1]]);
assert.equal(draw('60+50').filter(b=>b.color===1).reduce((n,b)=>n+b.weight,0),50);
for (const copy of [false,true]) {
  assert.deepEqual(draw('3*200',1,copy).map(b=>b.weight),copy?[99,99,102,99,99,102]:[200,200,200]);
}
assert.deepEqual(draw('600/3',0).map(b=>b.weight),[200,200,200]);
assert.equal(draw('9999-10000').length,0);
assert(draw('1234567/0',.5).some(b=>b.turn));
console.log('Large arithmetic, place values and bounded scenes passed');

const signed = text=>solve(text,calculate,{negatives:true}).steps.at(-1);
assert.equal(signed('3-5').error,undefined);
assert(frame(signed('100-300'),1,false).every(b=>b.grid && b.negative));
assert.equal(signed('3-5+4').value,2);
assert.equal(result('3-5+4').error,'negative');
assert.equal(result('-4').error,'negative');
assert.equal(signed('-7/0').error,'zero');
assert.equal(label(signed('3-5'),{}),'−2');
assert.equal(label(signed('7/-3'),{fractions:true}),'−2⅓');
assert.equal(label(signed('-1/8'),{}),'a bit less than 0');
assert.equal(label(signed('-1/2'),{}),'around negative one half');
assert.equal(label(signed('-5/2'),{}),'around −2 and a half');
assert.equal(label(signed('-9/5'),{}),'almost −2');
assert.equal(label(signed('-7/3'),{}),'a bit less than −2');
assert.equal(label(signed('1/-8'),{decimals:true}),'−0.125');
assert.equal(label(signed('-2.5+0.5'),{}),'−2');
assert.equal(label(signed('-1⁄2*-1⁄4'),{fractions:true}),'⅛');
assert.equal(swap('3-5',1,calculate,{negatives:true}),'-5+3');
assert.equal(swap('-5+3',2,calculate,{negatives:true}),'3-5');
assert.equal(swap('2+5-6',3,calculate,{negatives:true}),'2-6+5');
assert.equal(swap('2/-5',1,calculate,{negatives:true}),null);
for (let a=-10;a<=10;a++) for (let b=-10;b<=10;b++) {
  for (const [op,expected] of [['+',a+b],['-',a-b],['*',a*b],['/',a/b]]) {
    if (!b && op==='/') continue;
    const expr=a+op+b;
    const answer=signed(expr);
    assert(!answer.error && answer.d>0n && answer.value===expected,expr);
    for(const copy of [true,false]) {
      const boxes=frame(answer,1,copy);
      near(boxes.reduce((sum,b)=>sum+(b.negative?-1:1)*b.w*b.alpha,0),expected);
      assert(boxes.every(tile=>!!tile.negative===(expected<0)),expr);
    }
  }
}
for(const expr of ['-999999*999999','-101+2','2-500','3000/-2','-0.5-0.25','2*(3-5)','(3-5)/(4-6)','-1⁄3*3','3--5','-3--5']) {
  const step=signed(expr);
  for (let i=0;i<=12;i++) {
    const tiles=frame(step,i/12,false);
    assert(tiles.length<130 && tiles.every(tile=>[tile.w,tile.x,tile.y,tile.alpha].every(Number.isFinite)));
    if (i===12) near(tiles.reduce((s,b)=>s+(b.negative?-1:1)*b.w*(b.weight??1)*(b.copies??1),0),step.value);
  }
}
const pairs=frame(signed('3-5'),.5,false);
assert.equal(pairs.filter(b=>b.negative).length,5);
assert.equal(pairs.filter(b=>!b.negative).length,3);
console.log('Signed expressions, pairs, swaps, signs of fractions and grouped negatives passed');
assert.equal(swap('3-(2+4)',1,calculate,{negatives:true}),'-(2+4)+3');
assert.equal(signed('-(2+4)+3').value,-3);
assert.equal(signed('2*-(1-4)').value,6);

const limited={negatives:true,limitTyped:true,limit:'10'};
for (const expression of ['11','10+1','-10-1','(6+6)-3','12/6','1/0.09','-20+11']) {
  assert.equal(solve(expression,calculate,limited).steps.at(-1).error,'limit',expression);
}
assert.equal(solve('-5-5',calculate,limited).steps.at(-1).n,-10n);
assert.equal(solve('100+1',calculate,{limit:'10'}).steps.at(-1).value,101);
const {surprise} = await import(moduleUrl('surprise.mjs'));
let seed=1209;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
for (const limit of [10,100,1000,10000,100000,1000000]) {
  for (let flags=0;flags<16;flags++) {
    const prefs={limit,negatives:!!(flags&1),parens:!!(flags&2),decimals:!!(flags&4),fractions:!!(flags&8)};
    let prev='',minus=false,largest=0,inputs='',multiple=0,precedence=false;
    for(let i=0;i<180;i++) {
      const expr=surprise(prefs,prev,random);
      assert.notEqual(expr,prev);
      prev=expr;
      inputs+=expr;
      const steps=solve(expr,calculate,prefs).steps;
      assert(steps.length>0);
      if (steps.length>1) multiple++;
      if (!expr.includes('(') && steps[0].op==='*' && steps[1]?.op==='+') precedence=true;
      for(const step of steps) {
        for(const item of [step,step.left,step.right]) {
          assert(!item.error && Math.abs(item.value)<=limit,expr);
          assert(item.n>=0n || prefs.negatives);
          if (!prefs.fractions && !prefs.decimals) assert.equal(item.d,1n);
          largest=Math.max(largest,Math.abs(item.value));
        }
      }
      minus ||= steps.at(-1).n<0n;
    }
    assert(largest>limit*.6);
    assert(multiple>0 && multiple<180 && precedence);
    assert.equal(minus,prefs.negatives);
    assert.equal(inputs.includes('('),prefs.parens);
    assert.equal(inputs.includes('.'),prefs.decimals);
    assert.equal(inputs.includes('⁄'),prefs.fractions);
    for (const op of '+-*/') assert(inputs.includes(op));
  }
}
console.log('17,280 generated problems passed range and option checks');
