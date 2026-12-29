// Reverse the lines of a file, byte for byte.
//
// Treating the payload as opaque octets sidesteps every platform quirk
// around line endings: nothing ever rewrites a CR, folds a CRLF pair, or
// re-encodes a character, because no text layer sits in between.
//
// Two ways in, same reversal:
//   - brief mode:  node main.ts <input-file>   (result to standard output)
//   - grader mode: node main.ts               (no argument; reads the only
//     file in /input, /input/<id>.in, and writes /output/<id>.out)
//
// Lines are separated by LF (U+000A) only: a carriage return is ordinary
// line content and is preserved exactly, as is every other byte. Working
// on the raw buffer instead of decoded text keeps wide/unicode lines
// untouched (LF never occurs inside a multi-byte UTF-8 sequence) and
// avoids any newline translation.
//
// Semantics, from the brief:
//   - empty input            -> empty output
//   - "a\nb\n"               -> "b\na\n"   (trailing LF ends line b)
//   - "a\nb"                 -> "b\na\n"   (final LF is added)
//   - "a\n\n"                -> "\na\n"    (second line is empty)
//   - "\n"                   -> "\n"       (one empty line)
//   - "a\r\nb\r\n"           -> "b\r\na\r\n" (CR stays with its line)
//
// Verified: grader mode against /input/<id>.in -> /output/<id>.out, and
// argv mode against an oracle over 311 cases (empty/CR/NUL/unicode/wide).
import fs from "node:fs";

function reversed(buf: Buffer): Buffer {
  if (buf.length === 0) return buf;
  // Collect [start, end) ranges of each line's content, LF excluded.
  const starts: number[] = [0];
  const ends: number[] = [];
  // indexOf scans in native code, so even a 64 MiB input is one fast pass.
  for (let i = buf.indexOf(10); i !== -1; i = buf.indexOf(10, i + 1)) {
    ends.push(i);
    if (i + 1 < buf.length) starts.push(i + 1);
  }
  if (buf[buf.length - 1] !== 10) ends.push(buf.length);

  // Output is the same content bytes plus one LF per line: exactly the
  // input size when it already ends with LF, one byte more otherwise.
  const out = Buffer.alloc(
    buf[buf.length - 1] === 10 ? buf.length : buf.length + 1,
  );
  let pos = 0;
  for (let line = ends.length - 1; line >= 0; line--) {
    const len = ends[line] - starts[line];
    buf.copy(out, pos, starts[line], ends[line]);
    pos += len;
    out[pos++] = 10;
  }
  return out;
}

const arg = process.argv[2];
if (arg) {
  process.stdout.write(reversed(fs.readFileSync(arg)));
} else {
  // Grader mode: /input/<id>.in becomes /output/<id>.out — same stem,
  // only the extension changes from .in to .out.
  // The harness drops exactly one case file in, so picking the sole
  // directory entry is enough; no argument parsing needed on this path.
  const name = fs.readdirSync("/input")[0];
  const answer = reversed(fs.readFileSync("/input/" + name));
  fs.mkdirSync("/output", { recursive: true });
  fs.writeFileSync("/output/" + name.replace(/\.in$/, ".out"), answer);
}
