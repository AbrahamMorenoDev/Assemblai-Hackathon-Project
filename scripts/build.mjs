import { copyFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const output = resolve(root, "dist");
await mkdir(output, { recursive: true });
await mkdir(resolve(output, "assets/works"), { recursive: true });

for (const file of ["index.html", "assets-intro-building.png", "logo-assemblai.jpg"]) {
  await copyFile(resolve(root, file), resolve(output, file));
}

for (const file of ["beach-house.jpg", "casa-dos-pisos.jpg", "edificio-pequeno.jpg"]) {
  await copyFile(resolve(root, "assets/works", file), resolve(output, "assets/works", file));
}

console.log("Assemblai web assets copied to dist/.");
