import {
  Decoration, EditorView, StateEffect, StateField, WidgetType,
  defaultKeymap, drawSelection, history, historyKeymap, keymap, placeholder,
} from "../vendor/codemirror.mjs";
import { formatSplit } from "./format-split.mjs";
import { messages } from "./messages.mjs";

const get = (id) => document.getElementById(id);
const root = document.documentElement;
const systemDark = matchMedia("(prefers-color-scheme: dark)");
const themeToggle = get("theme-toggle");
let locale = "zh-CN";
try {
  if (localStorage.getItem("prompt-tokens.language") === "en") locale = "en";
} catch {}

function t(key, ...args) {
  const message = messages[locale][key];
  return typeof message === "function" ? message(...args) : message;
}

function savePreference(key, value) {
  try { localStorage.setItem(`prompt-tokens.${key}`, value); } catch {}
}

function isDark() {
  return root.dataset.theme ? root.dataset.theme === "dark" : systemDark.matches;
}

function updateThemeButton() {
  const dark = isDark();
  themeToggle.setAttribute("aria-pressed", String(dark));
  themeToggle.title = t(dark ? "toLight" : "toDark");
  get("moon").toggleAttribute("hidden", dark);
  get("sun").toggleAttribute("hidden", !dark);
}

function editorLanguageExtensions() {
  return [placeholder(t("placeholder")), EditorView.contentAttributes.of({
    "aria-label": t("editorLabel"), spellcheck: "false",
    autocapitalize: "off", autocomplete: "off", autocorrect: "off",
  })];
}

const editor = get("editor");
const copy = get("copy");
const delimiter = get("delimiter");
const modelFile = get("model-file");
const modelName = get("model-name");
const resetModel = get("reset-model");
const defaultModel = modelName.textContent;
const counts = get("counts");
const activity = get("activity");
const status = get("status");
const idle = get("idle");
const actions = get("inspector-actions");
const jump = get("jump");
const pin = get("pin");
const details = get("details");
const ordinalCurrent = get("ordinal-current");
const ordinalTotal = get("ordinal-total");
const tokenId = get("token-id");
const hexRows = get("hex-rows");
const hexView = get("hex-view");
const utf8 = new TextEncoder();
const spaceSymbols = new Map([[" ", "␠"], ["\t", "⇥"], ["\n", "↵"], ["\r", "␍"]]);
const nonprinting = /[\p{White_Space}\p{Cc}\p{Cf}]/u;
const tokenNote = get("token-note");
const copyDialog = get("copy-dialog");
const copyText = get("copy-text");

// Widgets live in the editor's view only; its document (including undo and
// clipboard) remains plain original text.
class TokenMark extends WidgetType {
  constructor(index, inside) {
    super();
    this.index = index;
    this.inside = inside;
  }

  eq(other) { return this.index === other.index && this.inside === other.inside; }

  toDOM() {
    const element = document.createElement("span");
    element.className = this.inside ? "token-mark inside" : "token-mark";
    element.dataset.index = this.index;
    element.setAttribute("aria-hidden", "true");
    return element;
  }
}

const setMarks = StateEffect.define();
const setFocus = StateEffect.define();
const focusStyle = Decoration.mark({ class: "token-focus" });
const marks = StateField.define({
  create: () => Decoration.none,
  update(value, transaction) {
    // Keep the previous layout until the matching worker reply arrives.
    // Mapping moves surviving marks with the edit instead of clearing a line.
    if (transaction.docChanged) {
      value = transaction.newDoc.length ? value.map(transaction.changes) : Decoration.none;
    }
    for (const effect of transaction.effects) if (effect.is(setMarks)) value = effect.value;
    return value;
  },
  provide: (field) => EditorView.decorations.from(field),
});
const focus = StateField.define({
  create: () => Decoration.none,
  update(value, transaction) {
    if (transaction.docChanged) value = Decoration.none;
    for (const effect of transaction.effects) if (effect.is(setFocus)) value = effect.value;
    return value;
  },
  provide: (field) => EditorView.decorations.from(field),
});

let result;
let displayedCounts;
let active = null;
let activeMark = null;
let pinned = null;
let revision = 0;
let timer;
let worker;
let cancelLoad;
let modelError;
let statusMessage;
let pending;
let busy = false;
let composing = false;

function renderHex({ bytes, from, to, skip }) {
  const hex = bytes.split(" ");
  const rows = document.createDocumentFragment();
  let offset = 0;
  for (const char of view.state.sliceDoc(from, to)) {
    const size = utf8.encode(char).length;
    const count = Math.min(size - skip, hex.length - offset);
    const partial = count < size;
    const row = document.createElement("tr");
    row.classList.toggle("partial", partial);
    const position = offset.toString(16).padStart(2, "0");
    const label = spaceSymbols.get(char) ?? (nonprinting.test(char)
      ? `U+${char.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}`
      : /\p{M}/u.test(char) ? `◌${char}` : char);
    for (const [className, text] of [["offset", position], ["glyph", label], ["bytes", hex.slice(offset, offset + count).join(" ")]]) {
      const cell = row.insertCell();
      cell.className = className;
      const code = document.createElement("code");
      code.textContent = text;
      cell.append(code);
    }
    if (partial) row.cells[2].title = t("partialBytes", skip + 1, skip + count, size);
    rows.append(row);
    offset += count;
    skip = 0;
  }
  hexRows.replaceChildren(rows);
  hexView.scrollTop = 0;
}

// Groups have exclusive upper bounds in both text offsets (end) and token indices (stop).
function findGroup(value, bound) {
  const groups = result.groups;
  let low = 0, high = groups.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (groups[mid][bound] > value) high = mid;
    else low = mid + 1;
  }
  return groups[low];
}

function showDetails(index) {
  idle.hidden = index !== null;
  details.hidden = index === null;
  actions.hidden = pinned === null;
  if (index === null) return;
  tokenId.replaceChildren();
  const group = findGroup(index, "stop");
  const piece = result.pieces[index];
  ordinalCurrent.textContent = index + 1;
  ordinalTotal.textContent = ` / ${result.tokens}`;
  for (let i = group.start; i < group.stop; i++) {
    const code = document.createElement("code");
    code.textContent = result.pieces[i].id;
    if (i === index) code.className = "active";
    tokenId.append(code);
  }
  renderHex(piece);
  tokenNote.textContent = t(piece.partial ? "partialNote" : "groupNote");
  tokenNote.hidden = !piece.partial && index - group.start >= group.inside;
}

function forgetToken() {
  activeMark?.classList.remove("active");
  activeMark = active = pinned = null;
  showDetails(null);
}

function showToken(index) {
  if (composing || view.composing) return;
  if (active !== index) {
    activeMark?.classList.remove("active");
    active = index;
    const piece = result?.pieces[index];
    view.dispatch({ effects: setFocus.of(piece
      ? Decoration.set([focusStyle.range(piece.from, piece.to)]) : Decoration.none) });
    activeMark = index === null ? null : editor.querySelector(`.token-mark[data-index="${index}"]`);
    activeMark?.classList.add("active");
  }
  showDetails(index);
}

function tokenAt(event) {
  if (!result?.groups || !view.contentDOM.contains(event.target)) return null;
  const mark = event.target.closest(".token-mark");
  if (mark) return Number(mark.dataset.index);
  const hit = view.posAndSideAtCoords({ x: event.clientX, y: event.clientY });
  if (!hit) return null;
  const offset = hit.pos + (hit.assoc < 0 ? -1 : 0);
  if (offset < 0 || offset >= view.state.doc.length) return null;
  return findGroup(offset, "end")?.start ?? null;
}

// Keep these extension instances unchanged when replacing the editor labels.
const editorExtensions = [
  history(), drawSelection(), keymap.of([
    { key: "Escape", run: () => {
      if (active === null && pinned === null) return false;
      pinned = null;
      showToken(null);
      return true;
    } },
    ...defaultKeymap, ...historyKeymap,
  ]),
  EditorView.lineWrapping, marks, focus,
  EditorView.updateListener.of((update) => {
    if (!update.docChanged) return;
    invalidateResult();
    if (worker && !composing) schedule();
  }),
];
const view = new EditorView({ parent: editor, extensions: editorExtensions });

// Capture IME events so no widgets are applied to text still being composed.
editor.addEventListener("compositionstart", () => { composing = true; }, true);
function finishComposition() {
  if (!composing) return;
  composing = false;
  setTimeout(() => {
    if (!composing && worker && !result) {
      if (pending?.revision === revision) applyResult(pending);
      else schedule();
    }
  }, 45);
}
editor.addEventListener("compositionend", finishComposition, true);
view.contentDOM.addEventListener("blur", finishComposition);

function unpin() {
  pinned = null;
  showToken(null);
  view.focus();
}
pin.addEventListener("click", unpin);
jump.addEventListener("click", () => {
  const piece = result?.pieces[pinned];
  if (!piece) return;
  view.dispatch({ effects: EditorView.scrollIntoView(piece.from, { y: "center" }) });
  // An offscreen widget may be mounted only after the scroll has completed.
  view.requestMeasure({ write: () => {
    activeMark = editor.querySelector(`.token-mark[data-index="${pinned}"]`);
    activeMark?.classList.add("active");
  } });
});
actions.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    unpin();
  }
});

editor.addEventListener("pointermove", (event) => {
  if (pinned !== null || composing || event.buttons || event.pointerType === "touch") return;
  const index = tokenAt(event);
  if (index !== active) showToken(index);
});
editor.addEventListener("pointerleave", () => { if (pinned === null) showToken(null); });
editor.addEventListener("click", (event) => {
  if (composing || !event.target.closest(".token-mark")) return;
  const index = tokenAt(event);
  if (index === null) return;
  pinned = pinned === index ? null : index;
  showToken(index);
});

function invalidateResult() {
  revision++;
  // The old tally and marks are visual only; offsets are no longer usable.
  result = pending = undefined;
  forgetToken();
  updateCopy();
}

function clearResult() {
  invalidateResult();
  displayedCounts = undefined;
  renderCounts();
  view.dispatch({ effects: [setMarks.of(Decoration.none), setFocus.of(Decoration.none)] });
}

function applyResult(data) {
  pending = undefined;
  result = data.result;
  displayedCounts = result && { tokens: result.tokens, chars: result.chars };
  forgetToken();
  const widgets = [];
  for (const { end, start, stop, inside } of result?.groups ?? []) {
    // A boundary after a newline belongs visually to the line it ends.
    const at = view.state.sliceDoc(end - 1, end) === "\n" ? end - 1 : end;
    for (let index = start; index < stop; index++) {
      widgets.push(Decoration.widget({ widget: new TokenMark(index, index - start < inside), side: -1 }).range(at));
    }
  }
  view.dispatch({ effects: [setMarks.of(Decoration.set(widgets)), setFocus.of(Decoration.none)] });
  updateCopy();
  renderCounts();
  if (data.error) setStatus("tokenizeFailed", data.error);
  else setStatus(result?.groups === null ? "unaligned" : null);
}

function send() {
  if (!worker || busy || timer !== undefined || composing) return;
  busy = true;
  worker.postMessage({ revision, text: view.state.doc.toString() });
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    timer = undefined;
    send();
  }, 55);
  setStatus();
}

function renderCounts() {
  counts.textContent = displayedCounts ? t("counts", displayedCounts.tokens, displayedCounts.chars) : "";
}

function renderStatus() {
  const parts = [];
  if (modelError) {
    parts.push(t("loadFailed", modelError.detail ?? t(modelError.key)),
      t(modelError.kept ? "keptModel" : "editorAvailable"));
  }
  const tokenizing = busy || timer !== undefined || pending;
  const phase = cancelLoad ? "loading" : tokenizing ? "tokenizing" : null;
  activity.hidden = !phase;
  if (phase) {
    activity.title = t(phase);
    activity.setAttribute("aria-label", activity.title);
  }
  if (statusMessage) {
    const { key, detail, fallback } = statusMessage;
    parts.push(t(key, detail ?? (fallback && t(fallback))));
  }
  status.textContent = parts.join(" ");
}

function setStatus(key, detail, fallback) {
  statusMessage = key ? { key, detail, fallback } : null;
  renderStatus();
}

function applyLanguage() {
  root.lang = locale;
  for (const element of document.querySelectorAll("[data-i18n]")) {
    element.textContent = t(element.dataset.i18n);
  }
  for (const [data, attr] of [["title", "title"], ["label", "aria-label"]]) {
    for (const element of document.querySelectorAll(`[data-i18n-${data}]`)) {
      element.setAttribute(attr, t(element.getAttribute(`data-i18n-${data}`)));
    }
  }
  updateThemeButton();
  view.dispatch({ effects: StateEffect.reconfigure.of([...editorExtensions, ...editorLanguageExtensions()]) });
  renderCounts();
  renderStatus();
  if (active !== null) {
    const scroll = hexView.scrollTop;
    showDetails(active);
    hexView.scrollTop = scroll;
  }
}

get("language-toggle").addEventListener("click", () => {
  locale = locale === "en" ? "zh-CN" : "en";
  savePreference("language", locale);
  applyLanguage();
});
themeToggle.addEventListener("click", () => {
  root.dataset.theme = isDark() ? "light" : "dark";
  savePreference("theme", root.dataset.theme);
  updateThemeButton();
});
systemDark.addEventListener("change", updateThemeButton);
applyLanguage();
get("preferences").hidden = false;

function updateCopy() {
  copy.disabled = !result?.groups || !result.tokens || delimiter.value === "";
}

delimiter.addEventListener("input", updateCopy);

function loadModel(file) {
  cancelLoad?.();
  modelError = null;
  let next;
  let timeout;
  function cancel() {
    clearTimeout(timeout);
    next?.terminate();
    cancelLoad = undefined;
  }
  function fail(detail, key = "loadHint") {
    if (next && cancelLoad !== cancel) return;
    cancel();
    modelError = { detail: detail || null, key, kept: !!worker };
    setStatus();
  }
  try {
    next = new Worker(new URL("./tokenizer-worker.mjs", import.meta.url), { type: "module" });
    cancelLoad = cancel;
    setStatus();
    timeout = setTimeout(() => fail(null, "loadTimeout"), 10000);
    next.onerror = (event) => fail(event.message);
    next.onmessage = ({ data }) => {
      if (cancelLoad !== cancel) return;
      if (!data.ready) { fail(data.error, data.errorKey); return; }
      clearTimeout(timeout);
      cancelLoad = undefined;
      worker?.terminate();
      worker = next;
      busy = false;
      clearResult();
      modelName.textContent = modelName.title = file?.name ?? defaultModel;
      resetModel.hidden = !file;
      worker.onmessage = ({ data: reply }) => {
        if (worker !== next) return;
        busy = false;
        if (reply.revision !== revision) send();
        else if (composing) pending = reply;
        else applyResult(reply);
      };
      worker.onerror = (event) => {
        if (worker !== next) return;
        next.terminate();
        worker = undefined;
        busy = false;
        clearResult();
        setStatus("tokenizeFailed", event.message || null, "retryModel");
      };
      clearTimeout(timer);
      timer = undefined;
      send();
      setStatus();
    };
    next.postMessage({ file });
  } catch (error) {
    fail(error.message);
  }
}

get("choose-model").addEventListener("click", () => modelFile.click());
modelFile.addEventListener("change", () => {
  const file = modelFile.files[0];
  if (file) loadModel(file);
  modelFile.value = "";
});
resetModel.addEventListener("click", () => loadModel());
loadModel();

copy.addEventListener("click", async () => {
  const copiedRevision = revision;
  if (copy.disabled) return;
  const split = formatSplit(view.state.doc.toString(), result.groups, delimiter.value);
  try {
    await navigator.clipboard.writeText(split);
    if (copiedRevision === revision) setStatus("copied");
  } catch {
    if (copiedRevision !== revision) return;
    copyText.value = split;
    copyDialog.showModal();
    copyText.select();
  }
});
