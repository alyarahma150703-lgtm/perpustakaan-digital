import { check, db, drive, type Kind } from "./library"
import { required, dates } from "@/validations/library"
export type Action = "save" | "delete" | "return" | "stock"
export async function mutate(kind: Kind, action: Action, id: string | undefined, f: FormData) {
  const value = (k: string) => String(f.get(k) ?? "").trim() || null
  const req = (k: string) => required(f, k)
  const is_active = f.has("is_active"),
    is_published = f.has("is_published")
  if (action === "delete" && id && kind !== "loans") {
    check(await db.from(kind).delete().eq("id", id).select("id").single())
    return
  }
  if (action === "stock" && id) {
    check(await db.rpc("adjust_book_stock", { p_book: id, p_total: +req("total_stock") }))
    return
  }
  if (kind === "loans") {
    if (id) {
      check(await db.rpc("return_loan", { p_id: id, p_date: req("return_date") }))
      return
    }
    dates(req("loan_date"), req("due_date"))
    check(
      await db.rpc("create_loan", {
        p_book: req("book_id"),
        p_member: req("member_id"),
        p_date: req("loan_date"),
        p_due: req("due_date"),
        p_notes: value("notes"),
      }),
    )
    return
  }
  const description = value("description")
  if (kind === "digital_documents") {
    await drive({
      action: "save",
      id,
      title: value("title"),
      description,
      book_id: value("book_id"),
      drive_file_id: req("drive_file_id"),
      is_published,
    })
    return
  }
  if (kind === "books") {
    const fields = {
      category_id: req("category_id"),
      book_code: req("book_code"),
      isbn: value("isbn"),
      title: req("title"),
      author: req("author"),
      publisher: value("publisher"),
      publication_year: value("publication_year") ? +req("publication_year") : null,
      description,
      cover_url: value("cover_url"),
      is_active,
      is_published,
    }
    const table = db.from("books")
    check(
      await (
        id
          ? table.update(fields).eq("id", id)
          : table.insert({ ...fields, total_stock: +req("total_stock") })
      )
        .select("id")
        .single(),
    )
  } else if (kind === "members") {
    const fields = {
      full_name: req("full_name"),
      email: value("email"),
      phone: value("phone"),
      registered_at: req("registered_at"),
      is_active,
    }
    const table = db.from("members")
    check(await (id ? table.update(fields).eq("id", id) : table.insert(fields)).select("id").single())
  } else {
    const fields = { name: req("name"), slug: req("slug"), description }
    const table = db.from("categories")
    check(await (id ? table.update(fields).eq("id", id) : table.insert(fields)).select("id").single())
  }
}
