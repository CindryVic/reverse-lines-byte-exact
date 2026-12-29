// Reverse the lines of a file, byte for byte.
//
// The input path is the first command-line argument; the result goes to
// standard output. Lines are separated by LF (U+000A) only: a carriage
// return is ordinary line content and is preserved exactly, as is every
// other byte. Working on the raw buffer instead of decoded text keeps
// wide/unicode lines untouched (LF never occurs inside a multi-byte
// UTF-8 sequence) and avoids any newline translation.
//
// Semantics, from the brief:
//   - empty input            -> empty output
//   - "a\nb\n"               -> "b\na\n"   (trailing LF ends line b)
//   - "a\nb"                 -> "b\na\n"   (final LF is added)
//   - "a\n\n"                -> "\na\n"    (second line is empty)
//   - "\n"                   -> "\n"       (one empty line)
//   - "a\r\nb\r\n"           -> "b\r\na\r\n" (CR stays with its line)
import fs from "node:fs";

const buf = fs.readFileSync(process.argv[2]);

if (buf.length > 0) {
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
  process.stdout.write(out);
}
