// Gera dist/conformance-helper-<versão>.zip só com o que a extensão usa (sem testes, scripts ou lixo do macOS).
import { readFileSync, mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { version } = JSON.parse(readFileSync(resolve(root, "manifest.json"), "utf8"));
const out = resolve(root, "dist", `conformance-helper-${version}.zip`);

mkdirSync(resolve(root, "dist"), { recursive: true });
rmSync(out, { force: true });
// -X: sem atributos extras do macOS; -x: nunca empacota .DS_Store
execFileSync("zip", ["-r", "-X", out, "manifest.json", "_locales", "icons", "src", "-x", "*.DS_Store"], { cwd: root, stdio: "inherit" });
console.log(`\n${out}`);
