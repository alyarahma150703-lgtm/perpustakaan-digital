import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { setTimeout as delay } from "node:timers/promises"

const windowsCLI = join(process.env.LOCALAPPDATA || "", "Programs", "DockerDesktop", "resources", "bin", "docker.exe")
const cli = process.platform === "win32" && existsSync(windowsCLI) ? windowsCLI : "docker"
const image = "perpustakaan-digital:demo"
const docker = (...args) => execFileSync(cli, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim()
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID
if (!googleClientId?.endsWith(".apps.googleusercontent.com") || !url || !key?.startsWith("sb_publishable_")) throw Error("Periksa .env.local")
docker("version")
if (!process.argv.includes("--running")) docker("build", "--build-arg", "NEXT_PUBLIC_GOOGLE_CLIENT_ID", "--build-arg", "NEXT_PUBLIC_SUPABASE_URL", "--build-arg", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "-t", image, ".")
const id = process.argv.includes("--running") ? null : docker("run", "--rm", "-d", "-p", "127.0.0.1::8080", image)
try {
  const port = !id ? "8080" : docker("port", id, "8080/tcp").split(":").at(-1)
  const base = "http://127.0.0.1:" + port
  async function get(path) {
    const r = await fetch(base + path, { signal: AbortSignal.timeout(5000) })
    if (!r.ok) throw Error(path + " HTTP " + r.status)
    const bytes = await r.arrayBuffer()
    if (!bytes.byteLength) throw Error("Aset kosong " + path)
    return Buffer.from(bytes)
  }
  for (let i = 0; i < 20; i++) {
    try { await get("/"); break } catch { await delay(500) }
  }
  let scripts = new Set()
  for (const path of ["/", "/login/", "/books/", "/members/", "/loans/", "/dashboard/", "/digital-library/","/simpan/"]) {
    const html = (await get(path)).toString()
    if (!html.includes("<html")) throw Error("HTML tidak valid " + path)
    for (const match of html.matchAll(/src="(\/_next\/static\/[^"]+\.js)"/g)) scripts.add(match[1])
    console.log("OK", path)
  }
  const bundle = (await Promise.all(Array.from(scripts, get))).join("")
  if (!bundle.includes(googleClientId) || !bundle.includes("library_updates") || !bundle.includes(key) || !bundle.includes(url)) throw Error("Konfigurasi build berbeda")
  await get("/fonts/plus-jakarta-sans.woff2")
  await get("/images/google-drive-2026.svg")
  if (!(await get("/ebooks/wikidata.pdf")).subarray(0,5).equals(Buffer.from("%PDF-"))) throw Error("PDF tidak valid")
  await get("/images/shelves.webp")
  console.log("Aset dan konfigurasi sesuai")
} finally {
  if (id) docker("stop", id)
}
