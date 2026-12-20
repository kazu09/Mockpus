import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, unlinkSync } from "node:fs";
import { fixture } from "../helpers/fixture.ts";
import { createSelector } from "../../src/response/selector.ts";
import { readPlan, validateProject } from "../../src/settings/loader.ts";
import { generateSettings } from "../../src/settings/generator.ts";
import { loadProject } from "../../src/openapi/loader.ts";
import { resolveLocalPath } from "../../src/shared/utils/fileLoader.ts";

test("既定値と操作ごとのエラー、シナリオの切り替え", (t) => {
  const { project } = fixture(t);
  assert.equal(validateProject(project).get("POST /users")?.[0]?.status, 201);
  const plan = readPlan(project, "maintenance");
  assert.equal(plan.get("GET /users")?.[0]?.status, 503);
  assert.equal(plan.get("POST /users")?.[0]?.status, 201);
  const { select } = createSelector(project, "demo");
  assert.deepEqual(
    [1, 2, 3, 4].map(() => select("GET /users").status),
    [500, 500, 200, 200]
  );
});
test("不正な変更時は全操作の直前設定を維持し、修正後に反映", (t) => {
  const { project, write } = fixture(t);
  generateSettings(project);
  const { select } = createSelector(project);
  const change = (data: unknown) => write("settings/default.yaml", data);
  change({ "GET /users": { pattern: "empty", delay: 100 } });
  assert.equal(select("GET /users").delay, 100);
  t.mock.method(console, "warn", () => {});
  change({ "GET /users": { status: 401, pattern: "empty" } });
  assert.equal(select("GET /users").pattern, "empty");
  assert.throws(() => validateProject(project), /候補/);
  change({ "GET /users": 401 });
  assert.equal(select("GET /users").status, 401);
});
test("再生成で選択値と既存JSONを保持し、補完用スキーマを生成", (t) => {
  const { root, project, write } = fixture(t);
  generateSettings(project);
  write("settings/default.yaml", { "GET /users": "empty" });
  generateSettings(project);
  assert.equal(readPlan(project).get("GET /users")?.[0]?.pattern, "empty");
  assert.ok(
    JSON.parse(readFileSync(root + "/settings.schema.json", "utf8")).properties["GET /users"]
  );
  const file = root + "/responses/hello/normal.json";
  assert.equal(JSON.parse(readFileSync(file, "utf8")).message, "Hello");
  unlinkSync(file);
  assert.throws(() => loadProject(root));
  loadProject(root, true);
  assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), {});
});
test("プロジェクト外、絶対パス、URLの参照を拒否する", (t) => {
  const { root } = fixture(t);
  for (const path of ["..", "/etc/hosts", "https://example.com/data"])
    assert.throws(() => resolveLocalPath(root, path));
});
test("旧settings.jsonからの移行と個別の遅延優先", (t) => {
  const { project, write } = fixture(t);
  write("settings.json", { list: "empty" });
  write("config.yaml", { global: { delay: 500 } });
  generateSettings(project);
  assert.equal(readPlan(project).get("GET /users")?.[0]?.pattern, "empty");
  write("settings/default.yaml", { "GET /users": { delay: 0 } });
  assert.equal(readPlan(project).get("GET /users")?.[0]?.delay, 0);
  assert.equal(readPlan(project).get("POST /users")?.[0]?.delay, 500);
});

test("同じパスでも別メソッドのエラーは候補に追加しない", (t) => {
  const { project, write, root } = fixture(t);
  generateSettings(project);
  const schema = JSON.parse(readFileSync(root + "/settings.schema.json", "utf8"));
  assert.ok(schema.properties["GET /users"].anyOf[0].enum.includes(401));
  assert.ok(!schema.properties["POST /users"].anyOf[0].enum.includes(401));
  write("settings/default.yaml", { "POST /users": 401 });
  // .* は同じ行の任意の文字列。POST の後に候補の案内が続くことを確認する。
  assert.throws(() => readPlan(project), /POST .*候補/);
});
