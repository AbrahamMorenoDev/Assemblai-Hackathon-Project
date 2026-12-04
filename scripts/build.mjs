import { copyFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const output = resolve(root, "dist");
await mkdir(output, { recursive: true });

for (const file of ["index.html", "assets-intro-building.png", "logo-assemblai.jpg"]) {
  await copyFile(resolve(root, file), resolve(output, file));
}

console.log("Assemblai web assets copied to dist/.");
