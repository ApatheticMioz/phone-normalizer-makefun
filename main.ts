import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';

// Calling code -> [trunkPrefix (0 or null), allowed national lengths]
const TABLE: Record<string, [number | null, number[]]> = {
  '1': [null, [10]], '20': [0, [8, 9, 10]], '27': [0, [9]], '30': [null, [10]],
  '31': [0, [9]], '32': [0, [8, 9]], '33': [0, [9]], '34': [null, [9]],
  '39': [null, [6, 7, 8, 9, 10, 11]], '40': [0, [9]], '41': [0, [9]],
  '44': [0, [9, 10]], '45': [null, [8]], '46': [0, [7, 8, 9]], '47': [null, [8]],
  '48': [null, [9]], '49': [0, [6, 7, 8, 9, 10, 11]], '51': [0, [8, 9]],
  '52': [null, [10]], '55': [0, [10, 11]], '56': [null, [9]], '60': [0, [8, 9, 10]],
  '61': [0, [9]], '64': [0, [8, 9, 10]], '65': [null, [8]], '66': [0, [8, 9]],
  '81': [0, [9, 10]], '82': [0, [8, 9, 10]], '84': [0, [9, 10]], '86': [0, [10, 11]],
  '90': [0, [10]], '91': [0, [10]], '92': [0, [9, 10]], '94': [0, [9]],
  '212': [0, [9]], '234': [0, [8, 10]], '254': [0, [9]], '351': [null, [9]],
  '353': [0, [7, 8, 9]], '380': [0, [9]], '420': [null, [9]], '852': [null, [8]],
  '886': [0, [8, 9]], '966': [0, [9]], '971': [0, [8, 9]], '972': [0, [8, 9]],
};

function normalize(line: string): string {
  // Strip one trailing CR (CRLF input); trailing spaces/tabs are noise anyway.
  if (line.endsWith('\r')) line = line.slice(0, -1);

  // Step 1: extension — first letter or '#'.
  let numberPart = line;
  for (let i = 0; i < line.length; i++) {
    const ch = line.charCodeAt(i);
    const isLetter = (ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) || ch === 35;
    if (isLetter) {
      const tail = line.slice(i);
      // Markers, longest first: extension, ext., ext, #, x
      let rest: string | null = null;
      for (const m of ['extension', 'ext.', 'ext', '#', 'x']) {
        if (tail.length >= m.length && tail.slice(0, m.length).toLowerCase() === m) {
          rest = tail.slice(m.length);
          break;
        }
      }
      if (rest === null) return 'INVALID';
      let j = 0;
      while (j < rest.length && (rest[j] === ' ' || rest[j] === '\t')) j++;
      let k = j;
      while (k < rest.length && rest[k] >= '0' && rest[k] <= '9') k++;
      const ndig = k - j;
      if (ndig < 1 || ndig > 6) return 'INVALID';
      let t = k;
      while (t < rest.length && (rest[t] === ' ' || rest[t] === '\t')) t++;
      if (t !== rest.length) return 'INVALID';
      numberPart = line.slice(0, i);
      break;
    }
  }

  // Step 2: characters — digits, one +, noise space/tab/-/./()
  let plus = false;
  let plusIdx = -1;
  let digits = '';
  for (let i = 0; i < numberPart.length; i++) {
    const ch = numberPart[i];
    if (ch >= '0' && ch <= '9') digits += ch;
    else if (ch === '+') {
      if (plus) return 'INVALID';
      plus = true;
      plusIdx = i;
    } else if (ch === ' ' || ch === '\t' || ch === '-' || ch === '.' || ch === '/' || ch === '(' || ch === ')') {
      // noise: drop
    } else return 'INVALID';
  }
  if (digits.length === 0) return 'INVALID';
  if (plus && plusIdx > 0 && /\d/.test(numberPart.slice(0, plusIdx))) return 'INVALID';

  // Step 3: international prefix
  let d = digits;
  if (!plus) {
    if (d.startsWith('00')) d = d.slice(2);
    else if (d.startsWith('011')) d = d.slice(3);
    else if (d[0] === '0') return 'INVALID';
    else if (d.length === 10 && d[0] >= '2' && d[0] <= '9') return '+1' + d;
  }

  // Step 4: calling code (longest match first: 3, 2, 1 digits)
  let code: string | undefined;
  if (d.length >= 3) code = TABLE[d.slice(0, 3)] ? d.slice(0, 3) : undefined;
  if (!code && d.length >= 2) code = TABLE[d.slice(0, 2)] ? d.slice(0, 2) : undefined;
  if (!code && d.length >= 1) code = TABLE[d.slice(0, 1)] ? d.slice(0, 1) : undefined;
  if (!code) return 'INVALID';
  const [trunk, lens] = TABLE[code];
  let national = d.slice(code.length);

  // Step 5: trunk prefix
  if (trunk === 0 && national.startsWith('0')) national = national.slice(1);

  // Step 6: national number checks
  if (!lens.includes(national.length)) return 'INVALID';
  if (national[0] === '0' && code !== '39') return 'INVALID';
  if (code === '1' && (national[0] < '2' || national[0] > '9')) return 'INVALID';
  return '+' + code + national;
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
