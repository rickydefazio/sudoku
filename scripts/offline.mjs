// Next exports content-hashed JS, CSS and font files. Precache the assets of
// this exact build together so an offline launch never mixes releases.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const assets = readdirSync("out", { recursive: true })
  .map((path) => "/" + path.replaceAll("\\", "/"))
  .filter((path) => /\.(js|css|woff2|webp|png|webmanifest)$/.test(path) && path !== "/sw.js");

const build = readFileSync(".next/BUILD_ID", "utf8").trim();
const worker = readFileSync("scripts/worker.js", "utf8");
writeFileSync(
  "out/sw.js",
  `const version = "sudoku-${build}";\nconst assets = ${JSON.stringify(["/", ...assets])};\n${worker}`,
);
