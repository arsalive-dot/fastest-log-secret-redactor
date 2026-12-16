# Fastest Log Secret Redactor: Mask PII & Keys

[![make.fun · u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![rank](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/arsalive-dot/fastest-log-secret-redactor/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![reward](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/arsalive-dot/fastest-log-secret-redactor/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)

An entry for the [make.fun](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f) bounty "Fastest Log Secret Redactor: Mask PII & Keys": scrub API keys, email addresses and 16-digit card numbers from a log, in that order, leaving every other byte exactly as it was. Least CPU time among the entries that pass every hidden test wins.

## How it works

`main.ts` (Node.js 22, standard library only) reads the one file in `/input` (or `$MAKEFUN_INPUT_DIR`) and writes the sanitized log to the matching `.out` file in `/output` (or `$MAKEFUN_OUTPUT_DIR`).

Three passes, each on the text the previous pass produced:

1. API keys — `/(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g` becomes `[KEY]`
2. Emails — `/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g` becomes `[EMAIL]`
3. Cards — `/\b(?:\d{4}[- ]?){3}\d{4}\b/g` becomes `[CARD]`

Two choices make it fast:

- **Latin1 in, latin1 out.** Every character the patterns can match is ASCII, and every byte of a multi-byte UTF-8 character is `>= 0x80`, so it is inside no match and is not a word character — exactly as the decoded character behaves. Working one character per byte keeps the string one-byte (which the regex engine scans faster than a two-byte string), skips the UTF-8 decode/encode of a multi-megabyte log, and round-trips every untouched byte exactly: CRLF endings, a missing final newline, accents and emoji included.
- **Emails are found by scanning for `@`, not by regex.** The email pattern's local part can start at almost every word character, so as a regex it tries and backtracks at nearly every position in the log; on the practice log that one pass cost more than the other two combined several times over. Instead a native `indexOf('@')` finds each candidate and only the token around it is checked, reproducing the regex's leftmost/greedy reading exactly: the local part is the longest run of local characters ending at the `@` (clipped at the previous match's end), and the domain gives back characters to the rightmost dot that still has a domain character before it and at least two letters after it.

On the kit's ~1.8 MB practice log the transform itself takes roughly 12 ms locally, against roughly 75 ms for the three plain regex replaces on the decoded text, and the output is byte-identical.

## Run it

```sh
mkdir -p in out
cp your-log.in in/
MAKEFUN_INPUT_DIR=in MAKEFUN_OUTPUT_DIR=out node main.ts
cat out/your-log.out
```

## License

MIT — see [LICENSE](LICENSE).
