// Renders every staged still in both languages into the app's public/scenes/ (JPEG, 1.5x).
// Usage: npm run stills            (all)
//        npm run stills -- hero    (one scene)
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const SCENES = ["hero", "contacts", "contact", "tasks", "team", "dashboard", "won"];
const LOCALES = ["ru", "en"];
const only = process.argv.slice(2);
const outDir = path.resolve("..", "public", "scenes");
mkdirSync(outDir, { recursive: true });

for (const scene of only.length ? only : SCENES) {
  for (const locale of LOCALES) {
    const out = path.join(outDir, `${locale}-${scene}.jpg`);
    // Props go through a file: quoting JSON on the Windows command line is unreliable.
    const props = path.join(os.tmpdir(), `closewise-scene-${locale}.json`);
    writeFileSync(props, JSON.stringify({ locale }));
    execFileSync(
      "npx",
      ["remotion", "still", scene, out, `--props=${props}`, "--scale=1.5", "--image-format=jpeg", "--jpeg-quality=88"],
      { stdio: "inherit", shell: process.platform === "win32" },
    );
  }
}
