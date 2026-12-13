// refresh.sh, as the Kindle runs it over SSH: no nvm in PATH, an old system node first (like Node 14
// from snap on a VPS). It must pick nvm's Node 22 and send the pages as a tar stream.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dash-refresh-"));
const bin = path.join(tmp, "bin");
const nvm = path.join(tmp, "home", ".nvm", "versions", "node", "v22.0.0", "bin");
fs.mkdirSync(bin, { recursive: true });
fs.mkdirSync(nvm, { recursive: true });
fs.writeFileSync(path.join(bin, "node"), "#!/bin/sh\necho \"SyntaxError: Unexpected token '??='\" >&2\nexit 1\n", { mode: 0o755 });
fs.symlinkSync(process.execPath, path.join(nvm, "node"));

const run = spawnSync("sh", [path.join(root, "refresh.sh")], {
  env: { HOME: path.join(tmp, "home"), PATH: `${bin}:/usr/bin:/bin`, DASHBOARD_CONFIG: path.join(root, "dashboard.config.example.mjs") },
  maxBuffer: 50 * 1024 * 1024,
});
assert.equal(run.status, 0, run.stderr.toString());
const tar = run.stdout.toString("latin1");
for (const page of ["progress-1.png", "pnl-1.png", "crm-1.png"]) assert.ok(tar.includes(page), `${page} in the tar stream`);
