import { createClient } from "@supabase/supabase-js"
import type { Database, Book, Category, Loan, Member, DocumentRow } from "@/types/database.types"
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
export const configured =
  !!url &&
  !!key &&
  key.startsWith("sb_publishable_") &&
  /^https:\/\/[\w-]+\.supabase\.co\/?$|^http:\/\/(localhost|127\.0\.0\.1):54321$/.test(url)
export const db = createClient<Database>(
  configured ? url! : "https://unconfigured.supabase.co",
  configured ? key! : "unconfigured",
  { auth: { detectSessionInUrl: false } },
)
export function check<T>(result: { error: { message: string; code?: string } | null; data: T }) {
  const e = result.error
  if (e)
    throw Error(
      e.code === "23505"
        ? "Kode, ISBN, nama, atau slug sudah digunakan."
        : e.code === "23503"
          ? "Data masih digunakan. Nonaktifkan jika memiliki riwayat."
          : e.code === "42501"
            ? "Akses ditolak. Periksa akun admin."
            : e.code === "23514"
              ? "Isian tidak memenuhi aturan data."
              : e.message,
    )
  return result.data
}
export type Data = {
  books: Book[]
  categories: Category[]
  members: Member[]
  loans: Loan[]
  digital_documents: Omit<DocumentRow, "created_by">[]
}
export type Kind = keyof Data
export async function load(admin: boolean): Promise<Data> {
  async function rows(table: Kind) {
    const list = []
    for (let i = 0; ; i += 500) {
      const query =
        table === "digital_documents"
          ? db
              .from(table)
              .select(
                "id,book_id,title,description,drive_file_id,mime_type,file_size,web_view_link,thumbnail_url,is_published,last_synced_at,created_at,updated_at",
              )
          : db.from(table).select("*")
      const batch = check<unknown[] | null>(
        await query
          .order("created_at", { ascending: false })
          .order("id")
          .range(i, i + 499),
      )!
      list.push(...batch)
      if (batch.length < 500) return list
    }
  }
  const [books, categories, digital_documents, members, loans] = await Promise.all([
    rows("books"),
    rows("categories"),
    rows("digital_documents"),
    admin ? rows("members") : [],
    admin ? rows("loans") : [],
  ])
  return { books, categories, digital_documents, members, loans } as Data
}
export async function drive(body: Record<string, unknown>) {
  const { data, error } = await db.functions.invoke("drive", { body })
  if (error) {
    let detail
    try {
      detail = (await error.context.json()).error
    } catch {}
    throw Error(detail || "Drive tidak dapat dihubungi. Coba lagi.")
  }
  return data as { link?: string }
}
export const message = (e: unknown) => (e instanceof Error ? e.message : "Permintaan gagal. Coba lagi.")
