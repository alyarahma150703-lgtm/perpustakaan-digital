import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { stripTypeScriptTypes } from "node:module"
import { runInNewContext } from "node:vm"

// Exercise the deployed handler contract without contacting Google or loading secrets.
const source = readFileSync(new URL("../supabase/functions/drive/index.ts", import.meta.url), "utf8")
const code = stripTypeScriptTypes(source.replace(/^import .*supabase-js.*$/m, ""))
const id = "example_file_123"
const link = "https://drive.google.com/file/d/" + id + "/view"

async function scenario({ admin = false, published = true, action = "open", status = 200, file = {} } = {}) {
  let handler, saved, calls = 0
  const db = {
    auth: { getUser: async () => ({ data: { user: admin ? { id: "staff" } : null } }) },
    from(table) {
      const filters = {}
      return {
        select() { return this },
        eq(key, value) { filters[key] = value; return this },
        insert(row) { saved = row; return this },
        single: async () => ({ error: null }),
        maybeSingle: async () => ({
          data: table === "profiles" ? (admin ? { id: "staff" } : null)
            : filters.is_published && !published ? null : { drive_file_id: id }
        })
      }
    }
  }
  runInNewContext(code, {
    AbortSignal, Response, createClient: () => db,
    Deno: { serve(fn) { handler = fn }, env: { get: () => "test-only" } },
    fetch: async (url, options) => {
      calls++
      assert.ok(url.startsWith("https://www.googleapis.com/drive/v3/files/" + id + "?"))
      assert.equal(options.headers["X-Goog-Api-Key"], "test-only")
      return Response.json({ id, name: "Catatan", webViewLink: link, mimeType: "application/pdf", size: "512", ...file }, { status })
    }
  })
  const result = await handler(new Request("https://example.invalid/drive", {
    method: "POST", headers: admin ? { Authorization: "Bearer test" } : {},
    body: JSON.stringify({ id: action === "open" ? "record" : undefined, action, drive_file_id: id })
  }))
  return { status: result.status, data: await result.json(), saved, calls }
}

test("unpublished file blocked before Drive request", async () => {
  const r = await scenario({ published: false })
  assert.equal(r.status, 404)
  assert.equal(r.calls, 0)
})
test("anonymous metadata writes blocked", async () => {
  assert.equal((await scenario({ action: "save" })).status, 403)
})
test("metadata returned by Google is stored for admin", async () => {
  const r = await scenario({ action: "save", admin: true })
  assert.equal(r.status, 200)
  assert.equal(r.saved.title, "Catatan")
  assert.equal(r.saved.file_size, "512")
  assert.equal(r.saved.created_by, "staff")
  assert.equal(r.saved.is_published, false)
})
test("open revalidates file permissions and destination", async () => {
  assert.equal((await scenario()).data.link, link)
  assert.equal((await scenario({ status: 404 })).status, 502)
  assert.equal((await scenario({ status: 403 })).status, 502)
  assert.equal((await scenario({ file: { trashed: true } })).status, 400)
  assert.equal((await scenario({ file: { webViewLink: "https://example.invalid/" } })).status, 400)
})
