export function formatSplit(input, groups, delimiter) {
  if (!delimiter) throw new Error("请输入分隔符。");
  const first = Array.from(delimiter)[0];
  const escape = first === "\\" ? "~" : "\\";
  let cursor = 0;
  return groups.map(({ end, start, stop }) => {
    let text = "";
    for (const char of input.slice(cursor, end)) {
      // Escape the first character, not just full delimiter matches: even a
      // suffix of the source followed by a marker could mimic a multi-char separator.
      if (char === first || char === escape) text += escape;
      text += char;
    }
    cursor = end;
    return text + delimiter.repeat(stop - start);
  }).join("");
}
