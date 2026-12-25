import { copyFileSync, readdirSync, existsSync } from "node:fs"

// Next prefetch requests a flat URL for the nested static page payload.
for (const route of readdirSync("out")) {
  const prefix = `out/${route}/__next.${route}`
  const page = `${prefix}/__PAGE__.txt`
  if (existsSync(page)) copyFileSync(page, `${prefix}.__PAGE__.txt`)
}
