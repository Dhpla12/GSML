import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const releaseRoot = join(root, "release");
const appRoot = join(releaseRoot, "gsml-lab");

const run = (cmd, args) => {
  const result = spawnSync(cmd, args, { cwd: root, stdio: "inherit", shell: false });
  if (result.status !== 0) throw new Error(`${cmd} ${args.join(" ")} failed`);
};

await rm(appRoot, { recursive: true, force: true });
await mkdir(appRoot, { recursive: true });

run(process.execPath, ["scripts/generate-guide-pdf.mjs"]);
run(process.execPath, ["node_modules/typescript/bin/tsc", "-b"]);
run(process.execPath, ["node_modules/vite/bin/vite.js", "build"]);

const javac = spawnSync("javac", ["-version"], { stdio: "ignore" });
if (javac.status === 0) {
  await mkdir(join(root, "backend-java", "out"), { recursive: true });
  run("javac", ["-d", "backend-java/out", "backend-java/src/main/java/com/gsml/lab/GsmlServer.java"]);
}

for (const item of ["dist", "public", "backend-java", "docs", "README.md", "package.json", "package-lock.json"]) {
  await cp(join(root, item), join(appRoot, item), { recursive: true });
}

await writeFile(
  join(appRoot, "RUNNING_GSML.txt"),
  `GSML packaged distribution

Recommended:
1. Install Java 17+.
2. Run: java -cp backend-java/out com.gsml.lab.GsmlServer
3. Open: http://127.0.0.1:8787

Development alternative:
1. Install Node.js 20+.
2. Run: npm install
3. Run: npm run dev

The full guide is in public/GSML_User_Guide.pdf and docs/GSML_User_Guide.md.
`
);

const tar = spawnSync("tar", ["-czf", "gsml-lab.tar.gz", "gsml-lab"], { cwd: releaseRoot, stdio: "inherit" });
if (tar.status === 0) {
  console.log(`Packaged release/gsml-lab.tar.gz`);
} else {
  console.log(`Packaged folder at ${appRoot}`);
}
