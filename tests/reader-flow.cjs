const { chromium } = require("playwright")
const assert = require("node:assert/strict")
const base = process.env.TEST_ORIGIN || "http://127.0.0.1:4189"
const title = "Rantau 1 Muara"
const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" })
const seen = (page, text) =>
  page
    .getByText(text, { exact: typeof text === "string" })
    .first()
    .waitFor()
async function run() {
  assert.equal(process.env.RUN_LIVE_LOAN, "yes", "Requires explicit opt-in to create a test transaction")
  assert(/^http:\/\/(localhost|127\.0\.0\.1):[0-9]+$/.test(base))
  const browser = await chromium.launch({ channel: "chrome", headless: true })
  const u = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const a = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  for (const p of [u, a]) {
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
  async function stock(n) {
    await u.goto(base + "/")
    await seen(u, n + " tersedia dari 3")
    await u.getByRole("button", { name: /Rantau 1 Muara/ }).click()
    await seen(u, n + " dari 3 eksemplar tersedia")
    await fit(u)
    console.log("stock", n)
  }
  async function personal(state) {
    await u.goto(base + "/?view=loans")
    await seen(u, state)
    await fit(u)
    console.log("user sees", state)
  }
  async function confirm(p, action) {
    await button(p, action).click()
    await button(p, "Konfirmasi").click()
    await p.getByRole("dialog").waitFor({ state: "hidden" })
  }
  try {
    await Promise.all([login(u, "user"), login(a, "admin")])
    await seen(a, /pengajuan menunggu/)
    await fit(a)
    if (!process.env.RESUME) {
      await stock(3)
      await button(u, "Ajukan Peminjaman").click()
      await seen(u, /Menunggu persetujuan/)
    }
    if (!["ready", "issued", "returned"].includes(process.env.RESUME)) {
      await personal("Menunggu persetujuan")
      await a.reload()
      await a.getByText("1 pengajuan menunggu").click()
      await seen(a, title)
      await fit(a)
      await confirm(a, "Setujui")
      await button(a, /Siap diambil \(1\)/).waitFor()
    }
    if (!["issued", "returned"].includes(process.env.RESUME)) {
      await stock(2)
      await personal("Siap diambil")
      await a.goto(base + "/loans/")
      await button(a, /Siap diambil \(1\)/).click()
      await seen(a, title)
      await confirm(a, "Serahkan buku")
      await button(a, /Siap diambil \(0\)/).waitFor()
    }
    if (process.env.RESUME !== "returned") {
      await stock(2)
      await personal("Dipinjam")
      await a.goto(base + "/loans/")
      await button(a, "Dipinjam").click()
      const row = a.getByRole("row").filter({ hasText: title }).filter({ hasText: "Pengguna Perpustakaan" })
      await button(row, "Kembalikan").click()
      await button(a, "Simpan").click()
      await a.getByRole("dialog").waitFor({ state: "hidden" })
    }
    await personal("Dikembalikan")
    await stock(3)
    await a.goto(base + "/loans/")
    await button(a, "Riwayat").click()
    await seen(a, title)
    await fit(a)
    await u.goto(base + "/dashboard/")
    await seen(u, /khusus admin/)
    console.log("Admin history OK, member dashboard blocked")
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
