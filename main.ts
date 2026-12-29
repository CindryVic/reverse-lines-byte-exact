// Reverse the lines of a file, byte for byte.
//
// Two ways to run this:
//   (a) node main.ts <input-file>
//       Reads that file and writes the reversed result to stdout.
//   (b) node main.ts            (no argument -- grader mode)
//       Reads the only file in /input, named /input/<id>.in, and writes
//       the result to /output/<id>.out, creating /output if needed.
// Both modes share the exact same byte-level reversal below; only the
// plumbing for getting bytes in and out differs.
//

// I deliberately work on a raw Buffer instead of decoded text: decoding
// could normalise or mangle bytes I have no business touching. The only
// byte with special meaning here is LF (0x0a), the line separator. A CR
// (0x0d) is just ordinary content sitting at the end of a line, so CRLF
// input keeps its CRs attached to their original lines. Wide characters,
// invalid UTF-8, NUL bytes -- all pass through untouched because I never
// interpret them.
//
// Edge cases, as specified:
//   * empty input            -> empty output
//   * missing final LF       -> one LF is added at the end
//   * trailing LF            -> preserved (it is not an extra empty line)
//   * blank lines in between -> kept, and they move with the reversal
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LF = 0x0a;

function reverseLines(data: Buffer): Buffer {
  if (data.length === 0) return Buffer.alloc(0);

  // Collect each line as a slice of the original buffer, without its LF.
  // Slicing (subarray) shares memory, so no byte is ever copied through
  // a string or re-encoded.
  const lines: Buffer[] = [];
  let start = 0;
  for (let i = 0; i < data.length; i++) {
    if (data[i] === LF) {
      lines.push(data.subarray(start, i));
      start = i + 1;
    }
  }
  // Whatever follows the last LF is the final line -- but only if there
  // is something there. If the input ended with LF, start === length and
  // that trailing nothing is the terminator, not another empty line.
  if (start < data.length) {
    lines.push(data.subarray(start));
  }

  // Emit the lines back-to-front, each followed by a single LF. That
  // both preserves a trailing LF and adds one when it was missing.
  //
  // The output size is known up front: exactly the input size, plus one
  // byte if a final LF has to be added. So I allocate a single buffer
  // and copy each line slice into place, instead of building a long
  // list of tiny buffers for Buffer.concat to stitch together -- same
  // bytes out, less allocation churn on files with many lines.
  const out = Buffer.alloc(data.length + (data[data.length - 1] === LF ? 0 : 1));
  let pos = 0;
  for (let i = lines.length - 1; i >= 0; i--) {
    pos += lines[i].copy(out, pos);
    out[pos++] = LF;
  }
  return out;
}

// Pick the mode by whether an argument was given.
const inputPath = process.argv[2];
if (inputPath !== undefined) {
  // Mode (a): node main.ts <input-file>  ->  result on stdout.
  process.stdout.write(reverseLines(readFileSync(inputPath)));
} else {
  // Mode (b), grader mode: no argument. The input directory holds a
  // single file, /input/<id>.in; the answer belongs in /output/<id>.out
  // under the same id. I derive the id from the actual filename rather
  // than assuming anything about its shape, and create /output first
  // because the grader may not have.
  const entries = readdirSync("/input").filter((name) => name.endsWith(".in"));
  const inName = entries[0];
  const id = inName.slice(0, -".in".length);
  const result = reverseLines(readFileSync(join("/input", inName)));
  mkdirSync("/output", { recursive: true });
  writeFileSync(join("/output", `${id}.out`), result);
}
