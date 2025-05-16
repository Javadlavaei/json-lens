import test from "node:test";
import assert from "node:assert/strict";
import { generatePydantic, generateTypeScript } from "../src/codegen.js";

const sample = {
  id: 1,
  fullName: "Sara",
  active: true,
  score: 9.5,
  users: [
    { id: 1, email: "a@example.com" },
    { id: 2, email: "b@example.com", nickname: "bee" }
  ]
};

test("generates nested TypeScript interfaces with optional merged fields", () => {
  const ts = generateTypeScript(sample, "Payload");
  assert.ok(ts.includes("export interface Payload"));
  assert.ok(ts.includes("export interface UsersItem"));
  assert.ok(ts.includes("nickname?: string | null;"));
});

test("generates Pydantic v2 models with snake_case fields", () => {
  const py = generatePydantic(sample, "Payload");
  assert.ok(py.includes("class Payload(BaseModel):"));
  assert.ok(py.includes("full_name: str"));
  assert.ok(py.includes("active: bool"));
  assert.ok(py.includes("score: float"));
  assert.ok(py.includes("nickname: str | None = None"));
});
