import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { analyze, makeAnalyzer, makeTokenizer } from "./tokenizer.mjs";
import { formatSplit } from "./format-split.mjs";

const configUrl = new URL("../vendor/deepseek-v4.1-flash-1017/tokenizer.json", import.meta.url);
const config = JSON.parse(readFileSync(configUrl, "utf8"));
const tokenizer = makeTokenizer(config);

test("copy uses the chosen delimiter and escapes source collisions", () => {
  const text = "龘🎉";
  const { groups } = analyze(tokenizer, text);
  assert.equal(formatSplit(text, groups, "|"), "龘||🎉||");
  assert.equal(formatSplit("a|\\", [{ end: 3, start: 0, stop: 1 }], "|"), "a\\|\\\\|");
  assert.equal(formatSplit("ab:c", [{ end: 3, start: 0, stop: 1 }, { end: 4, start: 1, stop: 2 }], "::"), "ab\\:::c::");
  assert.equal(formatSplit("a\\~", [{ end: 3, start: 0, stop: 1 }], "\\"), "a~\\~~\\");
  assert.throws(() => formatSplit(text, groups, ""), /分隔符/);
});

test("rejects tokenizer families whose bytes cannot be shown by this editor", () => {
  assert.throws(() => makeTokenizer({ model: { type: "WordPiece" } }), /ByteLevel/);
});

test("incremental analysis agrees with whole input at tricky line breaks", () => {
  const live = makeAnalyzer(tokenizer);
  const prefix = "前一行！\n\n   ";
  const suffix = "\r\n  你好！\n\t- list\n  👨‍👩‍👧‍👦 é|\\\n<|EOT|>";
  for (const middle of ["龘", "", "\n", "!", "\u0301a", "  b", "\u0085\n  Ⅷ"]) {
    const text = prefix + middle + suffix;
    assert.deepEqual(live(text), analyze(tokenizer, text));
  }
  assert.deepEqual(live(""), analyze(tokenizer, ""));
});

test("source text and partial UTF-8 are reported per token", () => {
  const text = "first!\n龘🎉é";
  const result = makeAnalyzer(tokenizer)(text);
  assert.deepEqual(result, analyze(tokenizer, text));
  assert.deepEqual(result.pieces.slice(-6).map(({ from, to, partial, skip }) => [text.slice(from, to), !!partial, skip]), [
    ["龘", true, 0], ["龘", true, 2], ["🎉", true, 0], ["🎉", true, 3], ["e", false, 0], ["́", false, 0],
  ]);
});

test("editing one line encodes only its changed chunk", () => {
  const inputs = [];
  const counted = makeAnalyzer({ ...tokenizer, encoder: {
    encode(text, options) {
      inputs.push(text);
      return tokenizer.encoder.encode(text, options);
    },
    id_to_token: (id) => tokenizer.encoder.id_to_token(id),
  } });
  counted("one!\n  two\n- three\n四");
  inputs.length = 0;
  const text = "one!\n  two 🎉\n- three\n四";
  assert.deepEqual(counted(text), analyze(tokenizer, text));
  assert.deepEqual(inputs, ["  two 🎉\n"]);
});
