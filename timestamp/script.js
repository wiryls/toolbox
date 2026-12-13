"use strict";

/**
 * 时间戳转换：Unix 时间戳 <-> 本地时间 / UTC / ISO 8601。
 * 无依赖，直接操作 DOM。
 */

const el = (id) => document.getElementById(id);

/** 低于该值的纯数字按秒解释（1e11 秒 ≈ 公元 5138 年，1e11 毫秒 ≈ 1973 年）。 */
const SECONDS_THRESHOLD = 1e11;

/** 匹配纯数字，可带 s / ms 单位后缀。 */
const NUMERIC = /^(-?\d+(?:\.\d+)?)\s*(ms|s)?$/i;

const relativeFmt = new Intl.RelativeTimeFormat("zh-CN", { numeric: "auto" });

const OUT_IDS = ["out-s", "out-ms", "out-iso", "out-local", "out-rel"];

const pad = (n, width = 2) => String(n).padStart(width, "0");

function offsetLabel(date) {
  const minutes = -date.getTimezoneOffset();
  const abs = Math.abs(minutes);
  return `${minutes < 0 ? "-" : "+"}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

function formatLocal(date) {
  const datePart = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const timePart = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  return `${datePart} ${timePart} (UTC${offsetLabel(date)})`;
}

function formatUtc(date) {
  return `${date.toISOString().replace("T", " ").replace(/\.\d+Z$/, "")} UTC`;
}

function relativeLabel(date) {
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const abs = Math.abs(seconds);

  if (abs < 60) return relativeFmt.format(seconds, "second");
  if (abs < 3600) return relativeFmt.format(Math.round(seconds / 60), "minute");
  if (abs < 86400) return relativeFmt.format(Math.round(seconds / 3600), "hour");
  if (abs < 86400 * 30) return relativeFmt.format(Math.round(seconds / 86400), "day");
  if (abs < 86400 * 365) {
    return relativeFmt.format(Math.round(seconds / (86400 * 30)), "month");
  }
  return relativeFmt.format(Math.round(seconds / (86400 * 365)), "year");
}

/**
 * 解析输入，返回 { empty } / { error } / { date, unit }。
 * unit 为数字输入被解释出的单位，用于提示用户。
 */
function parseInput(raw) {
  const text = raw.trim();
  if (!text) return { empty: true };

  const numeric = NUMERIC.exec(text);
  if (numeric) {
    const value = Number(numeric[1]);
    const unit = (numeric[2] || "").toLowerCase();
    const asSeconds = unit === "s" || (!unit && Math.abs(value) < SECONDS_THRESHOLD);
    const date = new Date(asSeconds ? value * 1000 : value);
    if (Number.isNaN(date.getTime())) return { error: "数值超出可表示的日期范围" };
    return { date, unit: asSeconds ? "秒" : "毫秒" };
  }

  const date = new Date(text);
  if (Number.isNaN(date.getTime())) {
    return { error: "无法解析：可试试 1700000000、1700000000000 或 2024-01-01T00:00:00Z" };
  }
  return { date };
}

function renderNow() {
  const now = new Date();
  el("now-epoch").textContent = String(Math.floor(now.getTime() / 1000));
  el("now-local").textContent = formatLocal(now);
  el("now-utc").textContent = formatUtc(now);
  el("now-iso").textContent = now.toISOString();
}

function clearOutputs() {
  for (const id of OUT_IDS) el(id).textContent = "—";
}

function convert() {
  const result = parseInput(el("src").value);

  if (result.empty) {
    clearOutputs();
    el("note").textContent = "";
    return;
  }

  if (result.error) {
    clearOutputs();
    el("note").textContent = result.error;
    return;
  }

  const date = result.date;
  el("note").textContent = result.unit ? `按 ${result.unit} 解释` : "";
  el("out-s").textContent = String(Math.floor(date.getTime() / 1000));
  el("out-ms").textContent = String(date.getTime());
  el("out-iso").textContent = date.toISOString();
  el("out-local").textContent = formatLocal(date);
  el("out-rel").textContent = relativeLabel(date);
}

async function copyText(text, button) {
  const label = button.textContent;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "已复制";
  } catch {
    button.textContent = "复制失败";
  }
  setTimeout(() => {
    button.textContent = label;
  }, 1200);
}

el("src").addEventListener("input", convert);
el("use-now").addEventListener("click", () => {
  el("src").value = String(Math.floor(Date.now() / 1000));
  convert();
});
el("copy-now").addEventListener("click", (event) => {
  copyText(el("now-epoch").textContent, event.currentTarget);
});

renderNow();
setInterval(renderNow, 1000);
convert();
