import test from "node:test";
import { existsSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { searchLogs } from "../../src/logger/storage.ts";
import assert from "node:assert/strict";
import { fixture } from "../helpers/fixture.ts";
import { createSelector } from "../../src/response/selector.ts";
import { readPlan } from "../../src/settings/loader.ts";
import { readConfig } from "../../src/config/config.ts";
import { generateSettings } from "../../src/settings/generator.ts";
import { loadProject } from "../../src/openapi/loader.ts";
import { maskSensitiveFields } from "../../src/logger/masking.ts";

test("設定の既定値と不正なポート・ログ設定を検証する", (t) => {
  const { root, write } = fixture(t);
  const { host, port, log } = readConfig(root);
  assert.deepEqual([host, port, log.level, log.save], ["127.0.0.1", 3000, "normal", false]);
  write("config.yaml", { server: { port: 65536 } });
  assert.throws(() => readConfig(root), /port/);
  write("config.yaml", { log: { mask: "pin" } });
  assert.throws(() => readConfig(root), /mask/);
});

test("起動引数、設定、明示的なシナリオ解除を区別する", (t) => {
  const { project, write } = fixture(t);
  write("config.yaml", { scenario: "maintenance" });
  assert.equal(readPlan(project).get("GET /users")?.[0]?.status, 503);
  assert.equal(readPlan(project, "demo").get("GET /users")?.[0]?.status, 500);
  assert.equal(readPlan(project, null).get("GET /users")?.[0]?.status, 200);
});

test("条件は先勝ちで、遅延範囲の上下限が逆なら拒否する", (t) => {
  const { project, write } = fixture(t);
  generateSettings(project);
  write("settings/default.yaml", {
    "GET /users": {
      rules: [
        { when: { query: { page: 2 } }, then: "empty" },
        { when: { headers: { "X-Mode": "error" } }, then: 500 },
      ],
    },
  });
  const { select } = createSelector(project);
  assert.equal(
    select("GET /users", { query: { page: "2" }, headers: { "x-mode": "error" } }).pattern,
    "empty"
  );
  write("settings/default.yaml", { "GET /users": { delay: [2, 1] } });
  assert.throws(() => readPlan(project), /delay/);
});

test("パラメーター名だけ異なる同一メソッドのパスを拒否する", (t) => {
  const { root, write } = fixture(t);
  const operation = (operationId: string) => ({
    get: { operationId, responses: { 204: { description: "ok" } } },
  });
  write("openapi.yaml", {
    openapi: "3.1.0",
    info: { title: "Test", version: "1" },
    paths: {
      "/items/{id}": operation("item"),
      "/items/{key}": operation("other"),
    },
  });
  assert.throws(() => loadProject(root), /重複/);
});

test("ログのマスキングで元の値を変更しない", () => {
  const data = { items: [{ PIN: "dummy", token: "dummy", id: 1 }] };
  assert.deepEqual(maskSensitiveFields(data, ["pin"]), {
    items: [{ PIN: "***", token: "***", id: 1 }],
  });
  assert.equal(data.items[0]?.PIN, "dummy");
});

test("ログ検索では保存先を作成せず、リンク先も参照しない", async (t) => {
  const { root } = fixture(t);
  const directory = join(root, "logs");
  t.mock.method(console, "log", () => {});
  await searchLogs(root, {});
  assert.equal(existsSync(directory), false);
  symlinkSync(join(root, "responses"), directory, "dir");
  await assert.rejects(searchLogs(root, {}), /ログの保存先が不正/);
});
