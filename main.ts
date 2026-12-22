import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';

// [calling code, trunk prefix (0 or -1 for none), allowed national lengths]
const ROWS: Array<[number, number, number[]]> = [
  [1, -1, [10]], [20, 0, [8, 9, 10]], [27, 0, [9]], [30, -1, [10]],
  [31, 0, [9]], [32, 0, [8, 9]], [33, 0, [9]], [34, -1, [9]],
  [39, -1, [6, 7, 8, 9, 10, 11]], [40, 0, [9]], [41, 0, [9]],
  [44, 0, [9, 10]], [45, -1, [8]], [46, 0, [7, 8, 9]], [47, -1, [8]],
  [48, -1, [9]], [49, 0, [6, 7, 8, 9, 10, 11]], [51, 0, [8, 9]],
  [52, -1, [10]], [55, 0, [10, 11]], [56, -1, [9]], [60, 0, [8, 9, 10]],
  [61, 0, [9]], [64, 0, [8, 9, 10]], [65, -1, [8]], [66, 0, [8, 9]],
  [81, 0, [9, 10]], [82, 0, [8, 9, 10]], [84, 0, [9, 10]], [86, 0, [10, 11]],
  [90, 0, [10]], [91, 0, [10]], [92, 0, [9, 10]], [94, 0, [9]],
  [212, 0, [9]], [234, 0, [8, 10]], [254, 0, [9]], [351, -1, [9]],
  [353, 0, [7, 8, 9]], [380, 0, [9]], [420, -1, [9]], [852, -1, [8]],
  [886, 0, [8, 9]], [966, 0, [9]], [971, 0, [8, 9]], [972, 0, [8, 9]],
];
const BY: Array<[number, number[]] | undefined> = new Array(1000);
for (const [code, trunk, lens] of ROWS) BY[code] = [trunk, lens];

const INVALID = 'INVALID';

function normalize(line: string): string {
  if (line.endsWith('\r')) line = line.slice(0, -1);
  const n = line.length;
  const digs: string[] = [];
  let plus = false;
  let plusDigitBefore = false;
  let numberEnd = n; // end of the number part (start of a valid extension tail)

  for (let i = 0; i < n; i++) {
    const c = line.charCodeAt(i);
    if (c >= 48 && c <= 57) { digs.push(line[i]); continue; }
    if (c === 43) { // '+'
      if (plus) return INVALID;
      plus = true;
      if (digs.length) plusDigitBefore = true;
      continue;
    }
    if (c === 32 || c === 9 || c === 45 || c === 46 || c === 47 || c === 40 || c === 41) continue;
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 35) {
      // Step 1: extension tail from here to end of line.
      let mlen = 0;
      if (c === 35 || c === 120 || c === 88) mlen = 1; // '#' or 'x'
      else if (c === 101 || c === 69) { // 'e'
        const low = line.slice(i, i + 9).toLowerCase();
        if (low === 'extension') mlen = 9;
        else if (line.slice(i, i + 4).toLowerCase() === 'ext.') mlen = 4;
        else if (line.slice(i, i + 3).toLowerCase() === 'ext') mlen = 3;
      }
      if (!mlen) return INVALID;
      let j = i + mlen;
      while (j < n && (line.charCodeAt(j) === 32 || line.charCodeAt(j) === 9)) j++;
      const d0 = j;
      while (j < n && line.charCodeAt(j) >= 48 && line.charCodeAt(j) <= 57) j++;
      const ndig = j - d0;
      if (ndig < 1 || ndig > 6) return INVALID;
      while (j < n && (line.charCodeAt(j) === 32 || line.charCodeAt(j) === 9)) j++;
      if (j !== n) return INVALID;
      numberEnd = i;
      break;
    }
    return INVALID;
  }
  if (plusDigitBefore) return INVALID;
  if (!digs.length) return INVALID;

  let d = digs.join('');
  // Step 3: international prefix.
  if (!plus) {
    if (d.startsWith('00')) d = d.slice(2);
    else if (d.startsWith('011')) d = d.slice(3);
    else if (d[0] === '0') return INVALID;
    else if (d.length === 10 && d[0] >= '2' && d[0] <= '9') return '+1' + d;
  }
  // Step 4: calling code, longest numeric match first.
  // No calling code begins with 0, so a 0 here (e.g. a third zero after a
  // dropped "00", or a 0 after '+') is INVALID.
  if (d[0] === '0') return INVALID;
  let code = -1, entry: [number, number[]] | undefined;
  if (d.length >= 3) {
    const v = (d.charCodeAt(0) - 48) * 100 + (d.charCodeAt(1) - 48) * 10 + (d.charCodeAt(2) - 48);
    entry = BY[v];
    if (entry) code = v;
  }
  if (!entry && d.length >= 2) {
    const v = (d.charCodeAt(0) - 48) * 10 + (d.charCodeAt(1) - 48);
    entry = BY[v];
    if (entry) code = v;
  }
  if (!entry && d.length >= 1) {
    const v = d.charCodeAt(0) - 48;
    entry = BY[v];
    if (entry) code = v;
  }
  if (!entry) return INVALID;
  const [trunk, lens] = entry;
  const codeLen = code >= 100 ? 3 : code >= 10 ? 2 : 1;
  let national = d.slice(codeLen);

  // Step 5: trunk prefix.
  if (trunk === 0 && national.startsWith('0')) national = national.slice(1);

  // Step 6: national number checks.
  if (!lens.includes(national.length)) return INVALID;
  if (national[0] === '0' && code !== 39) return INVALID;
  if (code === 1 && (national[0] < '2' || national[0] > '9')) return INVALID;
  return '+' + d.slice(0, codeLen) + national;
}

const inputFiles = readdirSync('/input');
const id = inputFiles[0].replace(/\.in$/, '');
const text = readFileSync('/input/' + inputFiles[0], 'utf8');
const lines = text.split('\n');
// A trailing newline produces a phantom final empty element that is not a line.
if (lines.length && lines[lines.length - 1] === '') lines.pop();
const out = lines.map(normalize).join('\n') + '\n';
mkdirSync('/output', { recursive: true });
writeFileSync('/output/' + id + '.out', out);
