// Fastest top-10 word frequency in Node.
//
// One pass over the input bytes. Words of one or two letters are
// counted directly in a 702-entry array. Longer words go into a
// custom open-addressing hash table (interleaved Int32Array slots:
// hash, start offset, length, count; count 0 = empty), keyed by the
// word's hash and length and confirmed by exact byte comparison, so
// hash collisions can never merge different words. No word strings
// are allocated except for the final ten. Input is lowercase a-z
// words separated by whitespace; any byte below 'a' separates.
const fs = require('fs');
const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = fs.readdirSync(inDir)[0];
const buf = fs.readFileSync(inDir + '/' + name);
const n = buf.length;

const small = new Int32Array(26 + 676); // len 1: 0..25, len 2: 26..
let cap = n < 65536 ? 16384 : 131072;
let mask = cap - 1;
let tab = new Int32Array(cap * 4);
let used = 0;

function grow() {
  const old = tab;
  const oldCap = cap;
  cap <<= 1;
  mask = cap - 1;
  tab = new Int32Array(cap * 4);
  for (let k = 0; k < oldCap; k++) {
    const o = k * 4;
    if (old[o + 3] === 0) continue;
    let idx = (old[o] & mask) * 4;
    while (tab[idx + 3] !== 0) idx = (idx + 4) & (mask * 4);
    tab[idx] = old[o];
    tab[idx + 1] = old[o + 1];
    tab[idx + 2] = old[o + 2];
    tab[idx + 3] = old[o + 3];
  }
}

let i = 0;
while (i < n) {
  while (i < n && buf[i] < 97) i++;
  if (i >= n) break;
  const start = i;
  let h = 0;
  while (i < n && buf[i] >= 97) {
    h = (Math.imul(h, 33) ^ buf[i]) | 0;
    i++;
  }
  const len = i - start;
  if (len <= 2) {
    small[len === 1 ? buf[start] - 97 : 26 + (buf[start] - 97) * 26 + buf[start + 1] - 97]++;
    i++;
    continue;
  }
  if (used * 4 > cap * 3) grow();
  let idx = (h & mask) * 4;
  for (;;) {
    const c = tab[idx + 3];
    if (c === 0) {
      tab[idx] = h;
      tab[idx + 1] = start;
      tab[idx + 2] = len;
      tab[idx + 3] = 1;
      used++;
      break;
    }
    if (tab[idx] === h && tab[idx + 2] === len) {
      const st = tab[idx + 1];
      let eq = true;
      for (let k = 0; k < len; k++) {
        if (buf[st + k] !== buf[start + k]) { eq = false; break; }
      }
      if (eq) { tab[idx + 3] = c + 1; break; }
    }
    idx = (idx + 4) & (mask * 4);
  }
  i++;
}

// Best ten from the table: count descending, then word ascending
// bytewise (a word that is a prefix of another comes first).
function lexLess(aS, aL, bS, bL) {
  const m = aL < bL ? aL : bL;
  for (let k = 0; k < m; k++) {
    if (buf[aS + k] !== buf[bS + k]) return buf[aS + k] < buf[bS + k];
  }
  return aL < bL;
}
const top = []; // [start, len, count], best first
for (let k = 0; k < cap; k++) {
  const o = k * 4;
  const c = tab[o + 3];
  if (c === 0) continue;
  const st = tab[o + 1];
  const len = tab[o + 2];
  if (top.length === 10) {
    const last = top[9];
    if (c < last[2] || (c === last[2] && !lexLess(st, len, last[0], last[1]))) continue;
  }
  let x = top.length;
  top.push([st, len, c]);
  while (x > 0 && (top[x - 1][2] < c || (top[x - 1][2] === c && lexLess(st, len, top[x - 1][0], top[x - 1][1])))) {
    top[x] = top[x - 1];
    x--;
  }
  top[x] = [st, len, c];
  if (top.length > 10) top.length = 10;
}
// Merge the one- and two-letter words (as strings; at most 702).
const best = top.map((t) => [buf.toString('latin1', t[0], t[0] + t[1]), t[2]]);
for (let k = 0; k < small.length; k++) {
  const c = small[k];
  if (c === 0) continue;
  if (best.length === 10 && c < best[9][1]) continue;
  const w = k < 26
    ? String.fromCharCode(97 + k)
    : String.fromCharCode(97 + ((k - 26) / 26 | 0), 97 + ((k - 26) % 26));
  if (best.length === 10 && c === best[9][1] && w > best[9][0]) continue;
  let x = best.length;
  best.push([w, c]);
  while (x > 0 && (best[x - 1][1] < c || (best[x - 1][1] === c && best[x - 1][0] > w))) {
    best[x] = best[x - 1];
    x--;
  }
  best[x] = [w, c];
  if (best.length > 10) best.length = 10;
}
let out = '';
for (const t of best) out += t[0] + ' ' + t[1] + '\n';
fs.writeFileSync(outDir + '/' + name.slice(0, -2) + 'out', out);
