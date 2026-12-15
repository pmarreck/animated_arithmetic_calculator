const priority = { '+':1, '-':1, '*':2, '/':2 };
export const symbols = { '+':'+', '-':'−', '*':'×', '/':'÷' };
export const words = { '+':'plus', '-':'minus', '*':'times', '/':'divided by' };
export const complete = text => /[0-9)]$/.test(text) &&
  text.split('(').length === text.split(')').length;

// Each parenthesis level outranks all operators outside it. Equal ranks
// reduce left to right. Keep source offsets to highlight the original terms.
export function tokens(text) {
  let depth = 0;
  const row=[];
  for (const {0:raw,index:start} of text.matchAll(/\d+(?:[.⁄]\d*)?|./g)) {
    // A minus in a number slot belongs to the literal. It has no
    // neighbors to swap and binds more tightly than multiplication.
    if (/^\d/.test(raw) && row.at(-1)?.unary) {
      const sign=row.at(-1);
      sign.raw+=raw;
      sign.end+=raw.length;
      continue;
    }
    if (raw === ')') depth--;
    const rank = (priority[raw] || 3) + depth * 3;
    if (raw === '(') depth++;
    const unary=raw==='-' && (!start || !/[\d)]/.test(text[start-1]));
    row.push({raw, start, end:start+raw.length, rank, unary});
  }
  return row;
}

function literal(token, calculate, prefs) {
  const [whole, part] = token.raw.split(/[.⁄]/);
  const ratio = token.raw.includes('⁄');
  const top = BigInt(whole + (!ratio && part || ''));
  const bottom = ratio ? BigInt(part) : 10n ** BigInt(part?.length ?? 0);
  const [n,d] = calculate(47, top, 1n, bottom, 1n);
  return {...token, n,d, value:Number(n)/Number(d), error:problem(n,d,prefs), op:''};
}
function problem(n,d,prefs) {
  if (!d) return 'zero';
  if (n < 0n && !prefs.negatives) return 'negative';
  if (prefs.limitTyped && (n<0n?-n:n)>BigInt(prefs.limit)*d) return 'limit';
}

export function solve(text, calculate, prefs={}) {
  const steps = [];
  if (!complete(text) || !text) return {steps};
  if (text.replace(/\D/g,'').length > 12) throw RangeError('Too many digits');
  const row = [];
  for (const token of tokens(text)) {
    if ('()'.includes(token.raw)) continue;
    if (token.unary && token.raw==='-') {
      // Negating a whole group means taking it from zero. Resolve the
      // group first, then its sign, then the surrounding operations.
      row.push(literal({...token,raw:'0'},calculate,prefs),{...token,rank:token.rank+2});
    } else row.push(priority[token.raw] ? token : literal(token,calculate,prefs));
  }
  if (row.length === 1) return {steps:row};
  while (row.length > 1) {
    let index = 1;
    for (let i = 3; i < row.length; i += 2) if (row[i].rank > row[index].rank) index = i;
    const [left, operator, right] = row.slice(index-1,index+2);
    const op = operator.raw;
    const [n,d] = left.error || right.error ? [0n,1n] :
      calculate(op.charCodeAt(0), left.n,left.d,right.n,right.d);
    const step = {
      op, left, right, n, d, value:Number(n)/Number(d),
      start:left.start, end:right.end, at:operator.start,
      raw:text.slice(left.start,right.end), error:left.error || right.error || problem(n,d,prefs)
    };
    steps.push(step);
    if (step.error) break;
    row.splice(index-1,3,step);
  }
  return {steps};
}

export function swap(text, at, calculate, prefs={}) {
  if (!complete(text)) return null;
  const row = tokens(text);
  const i = row.findIndex(t => t.start === at);
  const center = row[i];
  if (!center || center.unary || !priority[center.raw]) return null;
  // A lower rank delimits this run. A trailing parenthesis has its
  // parent's rank, so a parenthesized product can travel as one term.
  const boundary = t => !t.unary && !/^\d/.test(t.raw) && t.rank <= center.rank;
  const before = row.slice(0,i).reverse().find(boundary);
  const after = row.slice(i+1).find(boundary);
  const first = before?.rank !== center.rank;
  if (first && (center.raw==='/' || (center.raw==='-' && !prefs.negatives))) return null;
  const start = before?.end ?? 0, end = after?.start ?? text.length;
  const left = text.slice(start,at), right = text.slice(at+1,end);
  let next;
  if (first && '+-'.includes(center.raw)) {
    const front = center.raw==='+' ? right : right.startsWith('-') ? right.slice(1) : '-'+right;
    next = text.slice(0,start)+front+(left.startsWith('-') ? left : '+'+left)+text.slice(end);
  } else if (first) {
    next = text.slice(0,start) + right + center.raw + left + text.slice(end);
  } else {
    next = text.slice(0,before.start) + center.raw + right + before.raw + left + text.slice(end);
  }
  const answer = solve(next,calculate,prefs).steps.at(-1);
  const original = solve(text,calculate,prefs).steps.at(-1);
  return !answer.error && !original.error && answer.n === original.n && answer.d === original.d ? next : null;
}

const glyphs = {'1/2':'½','1/3':'⅓','2/3':'⅔','1/4':'¼','3/4':'¾',
  '1/5':'⅕','2/5':'⅖','3/5':'⅗','4/5':'⅘','1/6':'⅙','5/6':'⅚',
  '1/8':'⅛','3/8':'⅜','5/8':'⅝','7/8':'⅞'};
export function label({n,d}, prefs) {
  const negative=n<0n, sign=negative?'−':'';
  if (negative) n=-n;
  const whole = n/d;
  let rest = n%d;
  if (!rest) return sign+whole;
  if (prefs.fractions) {
    const part = glyphs[rest+'/'+d] || rest+'/'+d;
    return sign + (whole ? String(whole) + (part.length > 1 ? ' ' : '') : '') + part;
  }
  if (!prefs.decimals) {
    // Compare exact thirds before formatting. Only the words are approximate.
    if (3n*rest<=d) return negative ? 'a bit less than '+(whole ? sign+whole : '0') : 'a bit more than '+whole;
    if (3n*rest>=2n*d) return 'almost '+sign+(whole+1n);
    if (!whole) return negative ? 'around negative one half' : 'around a half';
    return 'around '+sign+whole+' and a half';
  }
  let digits = '';
  while (rest && digits.length < 6) {
    digits += (rest*10n)/d;
    rest = rest*10n%d;
  }
  return sign + whole + '.' + digits + (rest ? '…' : '');
}
