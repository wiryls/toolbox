import { Tokenizer } from "../vendor/tokenizers-0.2.0.mjs";

const BYTE_BY_GLYPH = new Map();
const HEX = Array.from({ length: 256 }, (_, byte) => byte.toString(16).padStart(2, "0"));
let extra = 256;
for (let byte = 0; byte < 256; byte++) {
  const literal = (byte >= 33 && byte <= 126) || (byte >= 161 && byte <= 172) || byte >= 174;
  BYTE_BY_GLYPH.set(String.fromCodePoint(literal ? byte : extra++), byte);
}

const utf8 = new TextEncoder();
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export function makeTokenizer(config) {
  const pre = config?.pre_tokenizer;
  const byteLevel = pre?.type === "Sequence" ? pre.pretokenizers?.at(-1) : pre;
  if (config?.model?.type !== "BPE" || byteLevel?.type !== "ByteLevel") {
    throw Object.assign(new Error("Expected a Hugging Face BPE tokenizer with ByteLevel pre-tokenization."), {
      code: "unsupportedTokenizer",
    });
  }
  const encoder = new Tokenizer(config, {});
  const added = new Set(config.added_tokens.map(({ id }) => id));
  return { encoder, added };
}

function rawBytes(key, isAdded) {
  if (isAdded) return utf8.encode(key);
  return Array.from(key, (glyph) => BYTE_BY_GLYPH.get(glyph));
}

// DeepSeek's Split regex can attach LF to punctuation or adjacent whitespace.
// If a new line begins with a non-whitespace character (optionally indented),
// the preceding match ends at LF: the newline alternatives can only consume
// through LF, and take precedence over generic whitespace. The earlier number
// and CJK splits can't bridge LF. This assumes the bundled config, with no
// normalization, whitespace-taking added tokens, or per-chunk prefix.
const restart = /\n(?=[\t ]*\P{White_Space})/gu;

export function makeAnalyzer(tokenizer) {
  let previous = new Map();
  return (input) => {
    const cache = new Map();
    const pieces = [];
    const groups = [];
    let chars = 0;
    let tokens = 0;
    let aligned = true;
    let from = 0;
    function append(end) {
      const text = input.slice(from, end);
      const part = cache.get(text) ?? previous.get(text) ?? analyze(tokenizer, text);
      cache.set(text, part);
      chars += part.chars;
      if (part.groups) {
        for (const piece of part.pieces) pieces.push({ ...piece, from: from + piece.from, to: from + piece.to });
        for (const group of part.groups) groups.push({ end: from + group.end,
          start: tokens + group.start, stop: tokens + group.stop, inside: group.inside });
      } else {
        aligned = false;
      }
      tokens += part.tokens;
      from = end;
    }
    for (const boundary of input.matchAll(restart)) append(boundary.index + 1);
    if (from < input.length) append(input.length);
    previous = cache;
    // As in analyze(), don't expose partial offsets if a chunk didn't align.
    return aligned ? { chars, tokens, pieces, groups }
      : { chars, tokens, groups: null };
  };
}

export function analyze({ encoder, added }, input) {
  const { ids } = encoder.encode(input, { add_special_tokens: false });
  const source = utf8.encode(input);
  const byteEnds = [];
  let byteOffset = 0;
  let aligned = true;
  const pieces = ids.map((id) => {
    const bytes = rawBytes(encoder.id_to_token(id), added.has(id));
    for (const byte of bytes) {
      if (byte === undefined || source[byteOffset] !== byte) aligned = false;
      byteOffset++;
    }
    byteEnds.push(byteOffset);
    return { id, bytes: Array.from(bytes, (byte) => HEX[byte] ?? "??").join(" ") };
  });

  let chars = 0;
  for (const _ of input) chars++;
  // Never guess positions if the token stream doesn't reproduce the original bytes.
  if (!aligned || source.length !== byteOffset) return { chars, tokens: ids.length, groups: null };

  // Token boundaries can fall inside one UTF-8 character, or inside a cluster
  // such as e + combining acute. Render every such mark after the intact glyph.
  const groups = [];
  let next = 0;
  let endByte = 0;
  for (const { segment, index } of graphemes.segment(input)) {
    const start = next;
    let offset = index;
    for (const char of segment) {
      const charStartByte = endByte;
      const point = char.codePointAt(0);
      endByte += point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4;
      // A token may own only some bytes of this code point. Keep the exact
      // source slice it touches and flag incomplete UTF-8 instead of showing �.
      for (; next < pieces.length; next++) {
        const piece = pieces[next];
        const tokenStart = byteEnds[next - 1] ?? 0;
        if (piece.from === undefined) {
          piece.from = offset;
          piece.skip = Math.max(0, tokenStart - charStartByte);
        }
        piece.to = offset + char.length;
        const tokenEnd = byteEnds[next];
        if (tokenStart > charStartByte || tokenEnd < endByte) piece.partial = true;
        if (tokenEnd > endByte) break;
        if (tokenEnd === endByte) { next++; break; }
      }
      offset += char.length;
    }
    if (next !== start) {
      groups.push({ end: index + segment.length, start, stop: next,
        inside: next - start - Number(byteEnds[next - 1] === endByte) });
    }
  }

  return { chars, tokens: ids.length, pieces, groups };
}
