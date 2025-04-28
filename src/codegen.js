function toPascalCase(name) {
  const cleaned = String(name || "Root")
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim();
  if (!cleaned) return "Item";
  return cleaned
    .split(" ")
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .join("");
}

function toSnakeCase(name) {
  return String(name)
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase() || "field";
}

function mergeObjectShapes(items) {
  const allKeys = new Set();
  for (const item of items) {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      Object.keys(item).forEach((k) => allKeys.add(k));
    }
  }
  const merged = {};
  for (const key of allKeys) {
    const present = items.filter((it) => it && typeof it === "object" && key in it);
    const nullable = present.length < items.length || present.some((it) => it[key] === null);
    const sample = present.find((it) => it[key] !== null)?.[key] ?? null;
    merged[key] = { sample, nullable };
  }
  return merged;
}

export function generateTypeScript(value, rootName = "Root") {
  const blocks = [];

  function inferType(node, hint) {
    if (node === null) return "unknown | null";
    if (Array.isArray(node)) {
      if (!node.length) return "unknown[]";
      if (node.every((x) => x && typeof x === "object" && !Array.isArray(x))) {
        const ifaceName = toPascalCase(hint + "Item");
        emitInterface(ifaceName, mergeObjectShapes(node));
        return `${ifaceName}[]`;
      }
      const types = [...new Set(node.map((x) => inferType(x, hint)))];
      return types.length === 1 ? `${types[0]}[]` : `(${types.join(" | ")})[]`;
    }
    if (typeof node === "object") {
      const ifaceName = toPascalCase(hint);
      const shape = Object.fromEntries(
        Object.entries(node).map(([k, v]) => [k, { sample: v, nullable: v === null }])
      );
      emitInterface(ifaceName, shape);
      return ifaceName;
    }
    return typeof node;
  }

  function emitInterface(name, shape) {
    const lines = [`export interface ${name} {`];
    for (const [k, info] of Object.entries(shape)) {
      const prop = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : `"${k}"`;
      const base = info.sample === null ? "unknown" : inferType(info.sample, k);
      const opt = info.nullable ? "?" : "";
      const nullSuffix = info.nullable && !base.includes("null") ? " | null" : "";
      lines.push(`  ${prop}${opt}: ${base}${nullSuffix};`);
    }
    lines.push("}");
    blocks.push(lines.join("\n"));
  }

  if (Array.isArray(value)) {
    const t = inferType(value, rootName);
    blocks.push(`export type ${toPascalCase(rootName)} = ${t};`);
  } else if (value && typeof value === "object") {
    const shape = Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, { sample: v, nullable: v === null }])
    );
    emitInterface(toPascalCase(rootName), shape);
  }
  return blocks.join("\n\n");
}

export function generatePydantic(value, rootName = "Root") {
  const blocks = [];

  function inferType(node, hint) {
    if (node === null) return "Any | None";
    if (Array.isArray(node)) {
      if (!node.length) return "list[Any]";
      if (node.every((x) => x && typeof x === "object" && !Array.isArray(x))) {
        const clsName = toPascalCase(hint + "Item");
        emitModel(clsName, mergeObjectShapes(node));
        return `list[${clsName}]`;
      }
      const types = [...new Set(node.map((x) => inferType(x, hint)))];
      return `list[${types.join(" | ")}]`;
    }
    if (typeof node === "object") {
      const clsName = toPascalCase(hint);
      const shape = Object.fromEntries(
        Object.entries(node).map(([k, v]) => [k, { sample: v, nullable: v === null }])
      );
      emitModel(clsName, shape);
      return clsName;
    }
    if (typeof node === "boolean") return "bool";
    if (typeof node === "number") return Number.isInteger(node) ? "int" : "float";
    return "str";
  }

  function emitModel(name, shape) {
    const lines = [`class ${name}(BaseModel):`];
    const entries = Object.entries(shape);
    if (!entries.length) {
      lines.push("    pass");
    } else {
      for (const [k, info] of entries) {
        const field = toSnakeCase(k);
        const base = info.sample === null ? "Any" : inferType(info.sample, k);
        if (info.nullable) {
          lines.push(`    ${field}: ${base.includes("None") ? base : base + " | None"} = None`);
        } else {
          lines.push(`    ${field}: ${base}`);
        }
      }
    }
    blocks.push(lines.join("\n"));
  }

  const header = "from typing import Any\nfrom pydantic import BaseModel";
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const shape = Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, { sample: v, nullable: v === null }])
    );
    emitModel(toPascalCase(rootName), shape);
  } else if (Array.isArray(value)) {
    inferType(value, rootName);
  }
  return [header, ...blocks].join("\n\n");
}
