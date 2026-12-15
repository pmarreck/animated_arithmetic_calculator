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
assert.equal(result('99*2').error, 'size');
assert.equal(label(result('7/3'), {}), 'a bit more than 2');
assert.equal(label(result('7/3'), {fractions:true}), '2⅓');
assert.equal(label(result('1/8'), {}), 'a bit more than 0');
assert.equal(label(result('7/3'), {decimals:true}), '2.333333…');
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
