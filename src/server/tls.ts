import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, rmdirSync } from "node:fs";
import { join } from "node:path";
import { isIP } from "node:net";
import { resolveLocalPath } from "../shared/utils/fileLoader.ts";
import { ANDROID_EMULATOR_HOST } from "./constants.ts";

const CERTIFICATE_DAYS = 30;

/**
 * OpenSSL で開発用の自己署名証明書と秘密鍵を生成する。
 *
 * @param dir - 証明書と秘密鍵の出力ディレクトリ
 * @param san - 証明書の接続先として登録するホスト名と IP アドレスの一覧
 * @throws OpenSSL の実行に失敗した場合
 */
function generateCertificate(dir: string, san: string) {
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-sha256",
      "-days",
      String(CERTIFICATE_DAYS),
      "-subj",
      "/CN=localhost",
      "-addext",
      "subjectAltName=" + san,
      "-addext",
      "extendedKeyUsage=serverAuth",
      "-keyout",
      "key.pem",
      "-out",
      "cert.pem",
    ],
    { cwd: dir, stdio: "pipe" }
  );
}

/**
 * プロジェクト専用の開発用証明書を生成する。既存の鍵は上書きしない。
 *
 * @param root - プロジェクトのルートディレクトリ
 * @param ip - 実機接続用に追加する PC の IP アドレス
 * @throws IP アドレスが不正な場合、出力先が既にある場合、または生成に失敗した場合
 */
export function issueCertificate(root: string, ip?: string) {
  if (ip && !isIP(ip)) throw Error("--ip にはPCのIPアドレスを指定してください");
  const dir = join(root, ".certs");
  if (existsSync(dir)) throw Error(".certs が存在するため上書きしません");
  mkdirSync(dir, { mode: 0o700 });
  const san =
    "DNS:localhost,IP:127.0.0.1,IP:::1,IP:" + ANDROID_EMULATOR_HOST + (ip ? ",IP:" + ip : "");
  try {
    generateCertificate(dir, san);
  } catch (error) {
    for (const file of ["key.pem", "cert.pem"]) rmSync(join(dir, file), { force: true });
    rmdirSync(dir);
    throw Error(
      "証明書を生成できませんでした。openssl req -addext が利用できるか確認してください。",
      { cause: error }
    );
  }
  console.log("開発用証明書を生成しました:", join(dir, "cert.pem"));
}

/**
 * プロジェクト内の開発用証明書と秘密鍵を読み込む。
 *
 * @param root - プロジェクトのルートディレクトリ
 * @returns HTTPS サーバーに渡す証明書と秘密鍵
 * @throws 証明書または秘密鍵を読み込めない場合
 */
export function loadCredentials(root: string) {
  return {
    cert: readFileSync(resolveLocalPath(root, ".certs/cert.pem")),
    key: readFileSync(resolveLocalPath(root, ".certs/key.pem")),
  };
}
