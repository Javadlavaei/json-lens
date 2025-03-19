const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const URL_RE = /^https?:\/\/\S+$/i;
const IDENT_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

export function tryParseJson(text) {
  const trimmed = (text || "").trim();
  if (!trimmed || (trimmed[0] !== "{" && trimmed[0] !== "[")) {
    return { ok: false, value: null };
  }
  try {
    return { ok: true, value: JSON.parse(trimmed) };
  } catch {
    return { ok: false, value: null };
  }
}

export function formatJsonPath(segments) {
  let out = "$";
  for (const seg of segments) {
    if (typeof seg === "number") {
      out += `[${seg}]`;
    } else if (IDENT_RE.test(seg)) {
      out += `.${seg}`;
    } else {
      out += `['${String(seg).replaceAll("'", "\\'")}']`;
    }
  }
  return out;
}

export function annotateValue(value) {
  if (typeof value === "string") {
    if (HEX_COLOR_RE.test(value)) return { kind: "color", display: value };
    if (URL_RE.test(value)) return { kind: "url", display: value };
    if (ISO_RE.test(value)) {
      const dt = new Date(value);
      if (!Number.isNaN(dt.getTime())) {
        return { kind: "date", display: dt.toISOString().replace("T", " ").slice(0, 19) + " UTC" };
      }
    }
  }
  if (typeof value === "number" && Number.isInteger(value)) {
    if (value >= 1_500_000_000 && value <= 2_200_000_000) {
      return { kind: "epoch", display: new Date(value * 1000).toISOString().slice(0, 19) + " UTC" };
    }
  }
  return null;
}

export function computeStats(value) {
  let keys = 0;
  let arrays = 0;
  let maxDepth = 0;

  function walk(node, depth) {
    if (depth > maxDepth) maxDepth = depth;
    if (Array.isArray(node)) {
      arrays += 1;
      for (const item of node) walk(item, depth + 1);
    } else if (node && typeof node === "object") {
      const entries = Object.entries(node);
      keys += entries.length;
      for (const [, v] of entries) walk(v, depth + 1);
    }
  }

  walk(value, 1);
  return { keys, arrays, maxDepth, bytes: new TextEncoder().encode(JSON.stringify(value)).length };
}
