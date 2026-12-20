import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { cpSync, readdirSync, mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { createServer } from "node:http";
import { parse, stringify } from "yaml";
import packageInfo from "../../package.json" with { type: "json" };
import { listen } from "../../src/server/runtime.ts";

test(
  "独立した作業領域で作成・2台起動・再起動・個別停止・一括停止",
  { timeout: 20000 },
  async (t) => {
    const cwd = mkdtempSync(join(process.cwd(), ".cli-test-"));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    cpSync("scripts", join(cwd, "scripts"), { recursive: true });
    cpSync("src", join(cwd, "src"), { recursive: true });
    cpSync("package.json", join(cwd, "package.json"));
    mkdirSync(join(cwd, "projects"));
    function cli(...args: string[]) {
      return execFileSync(process.execPath, ["src/index.ts", ...args], {
        cwd,
        encoding: "utf8",
        timeout: 5000,
      });
    }
    async function until(condition: () => boolean) {
      for (let i = 0; i < 100; i++) {
        if (condition()) return;
        await sleep(40);
      }
      assert.fail("CLIの状態が変化しませんでした");
    }
    async function run(project: string) {
      cli("create", "--project", project);
      const root = join(cwd, "projects", project);
      assert.deepEqual(readdirSync(root).sort(), [
        "config.yaml", "openapi.yaml", "paths", "responses", "settings",
      ]);
      for (const directory of ["paths", "responses", "settings"]) {
        assert.deepEqual(readdirSync(join(root, directory)), []);
      }

      // 空のプロジェクトにテスト専用の API を追加してから生成する。
      const specFile = join(root, "openapi.yaml");
      const spec = parse(readFileSync(specFile, "utf8"));
      assert.deepEqual(spec.paths, {});
      spec.paths["/hello"] = { $ref: "./paths/hello.yaml" };
      writeFileSync(specFile, stringify(spec));
      writeFileSync(join(root, "paths/hello.yaml"), `get:
  operationId: hello
  responses:
    "200":
      description: 成功
      content:
        application/json:
          examples:
            normal:
              externalValue: ../responses/hello/normal.json
`);
      cli("generate", "--project", project);
      const responseFile = join(root, "responses/hello/normal.json");
      assert.deepEqual(JSON.parse(readFileSync(responseFile, "utf8")), {});
      writeFileSync(responseFile, JSON.stringify({ message: "Hello" }));
      cli("validate", "--project", project);

      const probe = createServer();
      const port = await listen(probe, 0, "127.0.0.1");
      probe.close();
      const entry = project === "second" ? ["scripts/dev.ts"] : ["src/index.ts", "start"];
      const child = spawn(
        process.execPath,
        [...entry, "--verbose", "--project", project, "--port", String(port)],
        { cwd }
      );
      let log = "";
      child.stdout.on("data", (chunk) => (log += chunk));
      child.stderr.on("data", (chunk) => (log += chunk));
      t.after(() => {
        if (child.exitCode === null) child.kill();
      });
      await until(() => log.includes("Waiting for requests...") || child.exitCode !== null);
      assert.equal(child.exitCode, null, log);
      assert.ok(log.includes(" Mockpus\n"));
      assert.ok(log.includes("   v" + packageInfo.version + "\n"));
      // \/ はパス中の / を表す。起動しただけでは GET /hello の通信ログは出ない。
      assert.doesNotMatch(log, /GET \/hello/);
      assert.ok(log.includes("iOS Simulator     http://localhost:" + port));
      assert.ok(log.includes("Android Emulator  http://10.0.2.2:" + port));
      // 項目名の後ろの + は直前の空白を1文字以上許容する。表示の桁揃えが変わっても照合できる。
      assert.match(log, new RegExp("Project +" + project));
      assert.ok(log.includes("http://localhost:" + port + "/__docs"));
      assert.match(log, /APIs +1\n/);
      assert.match(log, /Log Level +verbose/);
      assert.match(log, /Scenario +none/);
      return {
        child,
        port: String(port),
        log: () => log,
        url: "http://127.0.0.1:" + port + "/hello",
      };
    }
    const a = await run("first");
    const b = await run("second");
    assert.match(cli("status"), /second/);
    // 開発用の監視対象が scripts/ ではなく src/ 配下であることを確認する。
    const source = join(cwd, "src/server/constants.ts");
    writeFileSync(source, readFileSync(source, "utf8") + "\n");
    // [\s\S]* は改行も含む任意の文字列。停止ログの後に再び待ち受けが始まるまで待つ。
    await until(() => /停止:[\s\S]*Waiting for requests/.test(b.log()));
    assert.equal((await fetch(b.url)).status, 200);
    assert.deepEqual(await (await fetch(a.url + "?q=test")).json(), { message: "Hello" });
    await until(() => a.log().includes('"q": "test"'));
    // g で該当する通信をすべて拾い、同じリクエストが二重に記録されていないか調べる。
    assert.equal(a.log().match(/GET \/hello/g)?.length, 1);
    const definition = join(cwd, "projects/first/paths/hello.yaml");
    const settings = join(cwd, "projects/first/settings/hello.yaml");
    // | で並べたエラーコードのいずれも初期設定に含まれないことを確認する。
    assert.doesNotMatch(readFileSync(settings, "utf8"), /401|403|500|503/);
    writeFileSync(definition, readFileSync(definition, "utf8").replace('"200"', '"503"'));
    writeFileSync(settings, "GET /hello: 503\n");
    cli("restart", "--port", a.port);
    // [\s\S]* は改行も含む任意の文字列。停止ログの後に再び待ち受けが始まるまで待つ。
    await until(() => /停止:[\s\S]*Waiting for requests/.test(a.log()));
    assert.equal((await fetch(a.url)).status, 503);
    cli("stop", "--project", "first");
    await until(() => a.child.exitCode === 0);
    assert.equal((await fetch(b.url)).status, 200);
    cli("stop:all");
    await until(() => b.child.exitCode === 0);
  }
);
