const { chromium } = require("playwright")
const assert = require("node:assert/strict")
const base = process.env.TEST_ORIGIN || "http://127.0.0.1:4189"
const title = "Hujan"
const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" })
const seen = (page, text) =>
  page
    .getByText(text, { exact: typeof text === "string" })
    .first()
    .waitFor()
async function run() {
  assert.equal(
    process.env.RUN_LIVE_LOAN,
    "yes",
    "Requires explicit opt-in to submit and reject a test request",
  )
  assert(/^http:\/\/(localhost|127\.0\.0\.1):[0-9]+$/.test(base))
  const browser = await chromium.launch({ channel: "chrome", headless: true })
  const u = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const a = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const signals = new Map([
    [u, 0],
    [a, 0],
  ])
  for (const p of [u, a]) {
    p.on("websocket", (ws) => {
      if (!ws.url().includes("/realtime/v1/")) return
      ws.on("framereceived", ({ payload }) => {
        if (String(payload).includes("library_updates") && String(payload).includes("postgres_changes")) {
          signals.set(p, signals.get(p) + 1)
        }
      })
    })
    p.setDefaultTimeout(60000)
    p.on("response", (r) => {
      if (r.status() >= 400 || r.url().includes("/auth/")) console.log(r.status(), new URL(r.url()).pathname)
    })
    p.on("pageerror", (e) => console.log(e.message.slice(0, 120)))
  }
  async function login(p, role) {
    await p.goto(base + "/login/")
    await p.getByLabel("Email").fill(role + "@perpustakaan.example")
    await p.getByLabel("Kata sandi").fill(process.env.TEST_PASSWORD)
    await button(p, "Masuk").click()
    await p.waitForURL(base + (role === "admin" ? "/dashboard/" : "/"))
    console.log(role, "login OK")
  }
  async function fit(p) {
    assert(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      "horizontal overflow " + p.url(),
    )
  }
  async function realtime(receiver, action, expected) {
    const before = signals.get(receiver)
    const start = Date.now()
    await action()
    await receiver
      .getByText(expected, { exact: typeof expected === "string" })
      .first()
      .waitFor({ timeout: 12000 })
    assert(signals.get(receiver) > before, "No Realtime signal for " + expected)
    console.log("Realtime", String(expected), Date.now() - start, "ms")
  }
  try {
    await Promise.all([login(u, "user"), login(a, "admin")])
    await seen(a, /pengajuan menunggu/)
    await fit(a)
    const counter = a.locator(".queue-link")
    const count = parseInt(await counter.innerText())
    if (!process.env.RESUME) {
      await u.getByRole("button", { name: /Hujan/ }).click()
      await button(u, "Ajukan Peminjaman").waitFor()
      await realtime(a, () => button(u, "Ajukan Peminjaman").click(), count + 1 + " pengajuan menunggu")
    }
    await u.goto(base + "/?view=loans")
    await counter.click()
    const item = a
      .getByRole("article")
      .filter({ hasText: title })
      .filter({ hasText: "Pengguna Perpustakaan" })
    async function act(label) {
      await button(item, label).click()
      if (label === "Tolak") await a.getByLabel("Alasan penolakan").fill("Uji Realtime selesai")
      await button(a, "Konfirmasi").click()
    }
    if (process.env.RESUME !== "ready") {
      await item.waitFor()
      await realtime(u, () => act("Setujui"), "Siap diambil")
    }
    await button(a, /Siap diambil/).click()
    await item.waitFor()
    await realtime(u, () => act("Tolak"), "Uji Realtime selesai")
    await fit(u)
    await fit(a)
  } catch (e) {
    for (const p of [u, a]) console.log(p.url())
    throw e
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message.slice(0, 440))
  process.exitCode = 1
})
