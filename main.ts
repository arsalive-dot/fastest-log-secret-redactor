import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

// Fastest log secret redactor for the make.fun bounty
// "Fastest Log Secret Redactor: Mask PII & Keys".
//
// The three passes run in the brief's order, each on the text the
// previous pass produced: API keys, then emails, then cards. Keys
// and cards use the brief's own patterns. The email pattern is the
// slow one as a regex -- its local part can start at almost every
// word character, so the engine tries and backtracks at nearly
// every position in the log -- so emails are found by scanning for
// '@' (a native search) and checking only the token around each
// one, with exactly the regex's leftmost/greedy reading:
//
//   /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/
//
// A match holds exactly one '@'. For a given '@' the local part is
// the longest run of local characters ending there (the leftmost
// start), clipped at the end of the previous match. The domain is
// the longest run of domain characters after the '@'; the regex's
// greedy domain part then gives back characters to the rightmost
// dot that still has at least one domain character before it and
// at least two letters after it, and the match ends after the
// letter run following that dot. If no such dot exists, no start
// for this '@' can match, and the search moves to the next '@'.
//
// The file is read and written as latin1, one character per byte.
// Every character the patterns can match is ASCII, and every byte
// of a multi-byte UTF-8 character is >= 0x80, hence not a word
// character and inside no match -- the same as the decoded
// character. So the matches are identical to working on the
// decoded UTF-8 text, while every untouched byte round-trips
// exactly (CRLF, a missing final newline, emoji, accents) and
// the string stays one-byte, which the regex engine scans faster
// than a two-byte string and which encodes back for almost free.

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Character classes of the email pattern, by byte value.
const LOCAL = new Uint8Array(256);
const DOMAIN = new Uint8Array(256);
const LETTER = new Uint8Array(256);
for (let c = 0; c < 256; c++) {
  const letter = (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
  const digit = c >= 48 && c <= 57;
  LETTER[c] = letter ? 1 : 0;
  // [A-Za-z0-9._%+-]
  LOCAL[c] = letter || digit || c === 46 || c === 95 || c === 37 || c === 43 || c === 45 ? 1 : 0;
  // [A-Za-z0-9.-]
  DOMAIN[c] = letter || digit || c === 46 || c === 45 ? 1 : 0;
}

function redactEmails(s) {
  let at = s.indexOf('@');
  if (at < 0) return s;
  const n = s.length;
  let parts = null;
  let last = 0; // output is copied from here
  let resume = 0; // a match may not start before here
  while (at >= 0) {
    let start = at;
    while (start > resume && LOCAL[s.charCodeAt(start - 1)]) start--;
    if (start < at) {
      const domainStart = at + 1;
      let domainEnd = domainStart;
      while (domainEnd < n && DOMAIN[s.charCodeAt(domainEnd)]) domainEnd++;
      let end = -1;
      for (let p = domainEnd - 1; p > domainStart; p--) {
        if (
          s.charCodeAt(p) === 46 && // '.'
          LETTER[s.charCodeAt(p + 1)] &&
          LETTER[s.charCodeAt(p + 2)]
        ) {
          end = p + 3;
          while (end < n && LETTER[s.charCodeAt(end)]) end++;
          break;
        }
      }
      if (end >= 0) {
        if (!parts) parts = [];
        parts.push(s.slice(last, start), '[EMAIL]');
        last = end;
        resume = end;
        at = s.indexOf('@', end);
        continue;
      }
    }
    at = s.indexOf('@', at + 1);
  }
  if (!parts) return s;
  parts.push(s.slice(last));
  return parts.join('');
}

const name = readdirSync(inputDir)[0];
const text = readFileSync(inputDir + '/' + name, 'latin1');

const redacted = redactEmails(
  text.replace(/(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g, '[KEY]'),
).replace(/\b(?:\d{4}[- ]?){3}\d{4}\b/g, '[CARD]');

writeFileSync(outputDir + '/' + name.slice(0, -3) + '.out', redacted, 'latin1');
