(() => {
  const pre = document.querySelector("body > pre");
  if (!pre || document.body.children.length > 2) return;
  const rawText = pre.textContent || "";
  const trimmed = rawText.trim();
  if (!trimmed || (trimmed[0] !== "{" && trimmed[0] !== "[")) return;

  let data;
  try {
    data = JSON.parse(trimmed);
  } catch {
    return;
  }

  chrome.storage.local.get({ enabled: true, theme: "dark" }, (cfg) => {
    if (!cfg.enabled) return;
    mountViewer(data, rawText, pre, cfg.theme);
  });

  function formatPath(segments) {
    let out = "$";
    for (const s of segments) {
      if (typeof s === "number") out += `[${s}]`;
      else if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(s)) out += `.${s}`;
      else out += `['${String(s).replaceAll("'", "\\'")}']`;
    }
    return out;
  }

  function toPascal(s) {
    return String(s || "Root")
      .replace(/[^A-Za-z0-9]+/g, " ")
      .trim()
      .split(" ")
      .filter(Boolean)
      .map((p) => p[0].toUpperCase() + p.slice(1))
      .join("") || "Root";
  }

  function toPydantic(val) {
    const lines = ["from typing import Any", "from pydantic import BaseModel", ""];
    function emit(name, obj) {
      lines.push(`class ${name}(BaseModel):`);
      for (const [k, v] of Object.entries(obj)) {
        const field = k.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
        const t =
          v === null ? "Any | None = None"
          : typeof v === "boolean" ? "bool"
          : typeof v === "number" ? (Number.isInteger(v) ? "int" : "float")
          : typeof v === "string" ? "str"
          : Array.isArray(v) ? "list[Any]"
          : "dict[str, Any]";
        lines.push(`    ${field}: ${t}`);
      }
      lines.push("");
    }
    if (val && typeof val === "object" && !Array.isArray(val)) emit("Root", val);
    else if (Array.isArray(val) && val[0] && typeof val[0] === "object") emit("RootItem", val[0]);
    return lines.join("\n");
  }

  function mountViewer(value, raw, origPre, theme) {
    const isDark = theme !== "light";
    origPre.style.display = "none";
    const style = document.createElement("style");
    style.textContent = `
      body { margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; background: ${isDark ? "#0b1120" : "#f8fafc"}; color: ${isDark ? "#e2e8f0" : "#0f172a"}; }
      .jl-bar { position: sticky; top: 0; display: flex; gap: 8px; align-items: center; padding: 10px 14px; background: ${isDark ? "#111827" : "#e2e8f0"}; border-bottom: 1px solid ${isDark ? "#1f2937" : "#cbd5e1"}; z-index: 9; }
      .jl-bar button, .jl-bar input { padding: 5px 10px; border-radius: 6px; border: 1px solid ${isDark ? "#334155" : "#94a3b8"}; background: ${isDark ? "#0f172a" : "#ffffff"}; color: inherit; font-size: 12px; }
      .jl-bar button { cursor: pointer; }
      .jl-tree { padding: 14px 18px; font-size: 13px; line-height: 1.55; }
      .jl-node { margin-left: 18px; }
      .jl-key { color: ${isDark ? "#7dd3fc" : "#0369a1"}; cursor: pointer; }
      .jl-str { color: ${isDark ? "#86efac" : "#15803d"}; }
      .jl-num { color: ${isDark ? "#fcd34d" : "#b45309"}; }
      .jl-bool { color: ${isDark ? "#c4b5fd" : "#6d28d9"}; }
      .jl-swatch { display: inline-block; width: 10px; height: 10px; border-radius: 2px; border: 1px solid #64748b; margin-right: 4px; vertical-align: middle; }
      .jl-toast { margin-left: auto; font-size: 11px; color: ${isDark ? "#34d399" : "#047857"}; }
    `;
    document.head.appendChild(style);

    const bar = document.createElement("div");
    bar.className = "jl-bar";
    const toggleBtn = document.createElement("button");
    toggleBtn.textContent = "Raw";
    const copyPyBtn = document.createElement("button");
    copyPyBtn.textContent = "Copy Pydantic";
    const copyTsBtn = document.createElement("button");
    copyTsBtn.textContent = "Copy TS";
    const search = document.createElement("input");
    search.placeholder = "Filter keys...";
    const toast = document.createElement("span");
    toast.className = "jl-toast";
    bar.append(toggleBtn, copyPyBtn, copyTsBtn, search, toast);

    const tree = document.createElement("div");
    tree.className = "jl-tree";

    function flash(msg) {
      toast.textContent = msg;
      setTimeout(() => { if (toast.textContent === msg) toast.textContent = ""; }, 2000);
    }

    function renderNode(val, path, query) {
      if (val === null) return Object.assign(document.createElement("span"), { className: "jl-bool", textContent: "null" });
      if (typeof val !== "object") {
        const span = document.createElement("span");
        if (typeof val === "string") {
          span.className = "jl-str";
          if (/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val)) {
            const sw = document.createElement("span");
            sw.className = "jl-swatch";
            sw.style.background = val;
            span.appendChild(sw);
          }
          span.appendChild(document.createTextNode(JSON.stringify(val)));
        } else if (typeof val === "number") {
          span.className = "jl-num";
          span.textContent = String(val);
        } else {
          span.className = "jl-bool";
          span.textContent = String(val);
        }
        return span;
      }

      const wrap = document.createElement("div");
      const entries = Array.isArray(val) ? val.map((v, i) => [i, v]) : Object.entries(val);
      for (const [k, v] of entries) {
        if (query && !String(k).toLowerCase().includes(query) && (typeof v !== "object" ? !String(v).toLowerCase().includes(query) : false)) {
          continue;
        }
        const row = document.createElement("div");
        row.className = "jl-node";
        const keyEl = document.createElement("span");
        keyEl.className = "jl-key";
        keyEl.textContent = typeof k === "number" ? `[${k}]: ` : `${k}: `;
        const nextPath = [...path, k];
        keyEl.title = formatPath(nextPath);
        keyEl.addEventListener("click", () => {
          navigator.clipboard.writeText(formatPath(nextPath));
          flash(`Copied ${formatPath(nextPath)}`);
        });
        row.append(keyEl, renderNode(v, nextPath, ""));
        wrap.append(row);
      }
      return wrap;
    }

    function draw() {
      tree.innerHTML = "";
      tree.appendChild(renderNode(value, [], search.value.trim().toLowerCase()));
    }

    let showingRaw = false;
    toggleBtn.addEventListener("click", () => {
      showingRaw = !showingRaw;
      origPre.style.display = showingRaw ? "block" : "none";
      tree.style.display = showingRaw ? "none" : "block";
      toggleBtn.textContent = showingRaw ? "Tree" : "Raw";
    });
    copyPyBtn.addEventListener("click", () => {
      navigator.clipboard.writeText(toPydantic(value));
      flash(`Copied ${toPascal("Root")} Pydantic model`);
    });
    copyTsBtn.addEventListener("click", () => {
      const target = Array.isArray(value) ? value[0] || {} : value;
      const fields = Object.entries(target).map(([k, v]) => `  ${k}: ${v === null ? "unknown | null" : typeof v};`).join("\n");
      navigator.clipboard.writeText(`export interface Root {\n${fields}\n}`);
      flash("Copied TypeScript interface");
    });
    search.addEventListener("input", draw);

    document.body.prepend(tree);
    document.body.prepend(bar);
    draw();
  }
})();
