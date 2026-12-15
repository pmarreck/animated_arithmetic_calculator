// Construct valid problems directly, including when the random source
// keeps returning the same number. No retries or invalid intermediate sums.
export function surprise(prefs,previous,random=Math.random) {
  const limit=Number(prefs.limit);
  const roll=n=>1+Math.floor(random()*n);
  const a=roll(limit-1), b=roll(limit-a);
  const x=1+roll(Math.floor(Math.sqrt(limit))-1);
  const y=1+roll(Math.floor(limit/x)-1);
  const single=[a+'+'+b,(a+b)+'-'+a,x+'*'+y,(x*y)+'/'+x];
  // Reserve space for another operation before choosing the factors.
  const k=1+roll(Math.floor(Math.sqrt(limit-1))-1);
  const m=1+roll(Math.floor((limit-1)/k)-1);
  const extra=roll(Math.min(limit-k*m,9999));
  const mixed=[extra+'+'+k+'*'+m,k+'*'+m+'-'+roll(Math.min(k*m,9999)),
    (x*y)+'/'+x+'+'+roll(limit-y),a+'+'+b+'-'+roll(a+b)];
  if (prefs.negatives) {
    single.push(a+'-'+(a+b),'-'+x+'*'+y);
    mixed.push(k+'-'+k+'*'+m);
  }
  if (prefs.parens) {
    const part=roll(x-1);
    mixed.push('('+part+'+'+(x-part)+')*'+y);
  }
  if (prefs.decimals) single.push((a-1)+'.'+roll(9)+'+0.'+roll(9));
  if (prefs.fractions) {
    const d=[2,3,4,5,8][roll(5)-1];
    single.push(roll(d-1)+'⁄'+d+'+'+roll(d-1)+'⁄'+d);
  }
  const choices=roll(3)===1 ? mixed : single;
  const valid=choices.filter(s=>s!==previous && s.replace(/\D/g,'').length<=12);
  return valid[roll(valid.length)-1];
}
