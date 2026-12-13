import { analyze, makeAnalyzer, makeTokenizer } from "./tokenizer.mjs";

self.onmessage = async ({ data: { file } }) => {
  try {
    let contents;
    if (file) {
      contents = await file.text();
    } else {
      const response = await fetch(new URL("../vendor/deepseek-v4.1-flash-1017/tokenizer.json", import.meta.url));
      if (!response.ok) throw new Error(`tokenizer.json: HTTP ${response.status}`);
      contents = await response.text();
    }
    const tokenizer = makeTokenizer(JSON.parse(contents));
    // This incremental boundary rule is specific to the bundled DeepSeek config.
    const tokenize = file ? (text) => analyze(tokenizer, text) : makeAnalyzer(tokenizer);
    self.onmessage = ({ data: { revision, text } }) => {
      try {
        self.postMessage({ revision, result: tokenize(text) });
      } catch (error) {
        self.postMessage({ revision, error: error.message });
      }
    };
    self.postMessage({ ready: true });
  } catch (error) {
    if (error instanceof SyntaxError) self.postMessage({ errorKey: "invalidJson" });
    else if (error.code === "unsupportedTokenizer") self.postMessage({ errorKey: error.code });
    else self.postMessage({ error: error.message });
  }
};
