import { test } from "node:test"
import assert from "node:assert/strict"
import { today, status, matches, dates, required } from "../src/validations/library.ts"
test("Jakarta midnight", () => assert.equal(today(new Date("2026-01-01T17:00:00Z")), "2026-01-02"))
test("due day inclusive", () => {
  const loan = { due_date: "2026-01-01", return_date: null }
  assert.equal(status(loan, loan.due_date), "Dipinjam")
  assert.equal(status(loan, "2026-01-02"), "Terlambat")
  assert.equal(status({ ...loan, return_date: "2026-01-02" }), "Dikembalikan")
})
test("search", () => {
  assert.ok(matches(" SAINS ", "Judul", "Sains"))
  assert.ok(!matches("fiksi", "Sains"))
})
test("dates", () => {
  assert.throws(() => dates("2026-01-02", "2026-01-01"))
  assert.throws(() => dates("2999-01-01", "2999-01-01"))
  dates(today(), today())
})
test("blank fields", () => {
  const f = new FormData()
  f.set("title", "  ")
  assert.throws(() => required(f, "title"))
})
