import { useState } from "react"
import { type Data, type Kind, message } from "@/services/library"
import { mutate, type Action } from "@/services/mutations"
import { today } from "@/validations/library"
import { Modal } from "./common"
export const nouns = {
  books: "Buku",
  categories: "Kategori",
  members: "Anggota",
  loans: "Peminjaman",
  digital_documents: "Dokumen",
}
export type Edit = { action: Action; id?: string; label?: string }
export function Editor({
  kind,
  data,
  edit,
  close,
  done,
}: {
  kind: Kind
  data: Data
  edit: Edit
  close: () => void
  done: () => void
}) {
  const [busy, set] = useState(false),
    [error, fail] = useState(""),
    [date, change] = useState(today())
  const { id, action, label } = edit
  const row: Record<string, unknown> = data[kind].find((x) => x.id === id) ?? {}
  const field = (
    name: string,
    text: string,
    required = false,
    type = "text",
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <label>
      {text}
      {required ? " *" : ""}
      <input
        name={name}
        required={required}
        type={type}
        defaultValue={String(row[name] ?? (type === "date" ? today() : ""))}
        {...props}
      />
    </label>
  )
  const check = (name: string, text: string) => (
    <label className="check">
      <input type="checkbox" name={name} defaultChecked={Boolean(row[name] ?? name === "is_active")} />
      {text}
    </label>
  )
  const select = (name: string, text: string, options: string[][], required = true) => (
    <label>
      {text}
      {required ? " *" : ""}
      <select name={name} required={required} defaultValue={String(row[name] ?? "")}>
        <option value="">{required ? "Pilih " + text.toLowerCase() : "Tanpa kaitan"}</option>
        {options.map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
  const stock = field("total_stock", "Stok total", true, "number", {
    min: Number(row.total_stock ?? 0) - Number(row.available_stock ?? 0),
    max: 2147483647,
  })
  const title =
    action === "return"
      ? "Pengembalian Buku"
      : action === "stock"
        ? "Ubah Stok"
        : (action === "delete" ? "Hapus " : id ? "Ubah " : "Tambah ") + nouns[kind]
  return (
    <Modal
      title={title}
      close={() => {
        if (!busy) close()
      }}
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          set(true)
          fail("")
          try {
            await mutate(kind, action, id, new FormData(e.currentTarget))
            done()
          } catch (e) {
            fail(message(e))
            set(false)
          }
        }}
      >
        {label && <b>{label}</b>}
        {action === "delete" ? (
          <p>
            Tindakan ini tidak dapat dibatalkan.{" "}
            {kind === "digital_documents"
              ? "File asli di Google Drive tetap tersimpan."
              : "Data yang masih dirujuk tidak dapat dihapus."}
          </p>
        ) : action === "return" ? (
          field("return_date", "Tanggal kembali", true, "date", {
            min: String(row.loan_date),
            max: today(),
          })
        ) : action === "stock" ? (
          stock
        ) : (
          <>
            {kind === "books" && (
              <>
                {field("book_code", "Kode buku", true)}
                {field("title", "Judul", true)}
                {field("author", "Penulis", true)}
                {select(
                  "category_id",
                  "Kategori",
                  data.categories.map((c) => [c.id, c.name]),
                )}
                {field("isbn", "ISBN")}
                {field("publisher", "Penerbit")}
                {field("publication_year", "Tahun terbit", false, "number", { min: 1, max: 9999 })}
                {field("cover_url", "URL sampul HTTPS", false, "url", { pattern: "https://.+" })}
                {!id && stock}
              </>
            )}
            {kind === "categories" && (
              <>
                {field("name", "Nama kategori", true)}
                {field("slug", "Slug (contoh ilmu-alam)", true, "text", {
                  pattern: "[a-z0-9]+(-[a-z0-9]+)*",
                })}
              </>
            )}
            {kind === "members" && (
              <>
                {field("full_name", "Nama lengkap", true)}
                {field("phone", "Telepon", false, "tel", { minLength: 5, maxLength: 24 })}
                {field("email", "Email", false, "email")}
                {field("registered_at", "Tanggal daftar", true, "date", { max: today() })}
              </>
            )}
            {kind === "loans" && (
              <>
                {select(
                  "member_id",
                  "Anggota",
                  data.members
                    .filter((m) => m.is_active)
                    .map((m) => [m.id, m.member_number + " / " + m.full_name]),
                )}
                {select(
                  "book_id",
                  "Buku",
                  data.books
                    .filter((b) => b.is_active && b.available_stock > 0)
                    .map((b) => [b.id, b.book_code + " / " + b.title + " (" + b.available_stock + ")"]),
                )}
                {field("loan_date", "Tanggal pinjam", true, "date", {
                  max: today(),
                  onChange: (e) => change(e.target.value),
                })}
                {field("due_date", "Jatuh tempo", true, "date", { min: date })}
                {field("notes", "Catatan")}
              </>
            )}
            {kind === "digital_documents" && (
              <>
                {field("drive_file_id", "ID file Google Drive publik", true, "text", {
                  pattern: "[A-Za-z0-9_\\-]{10,200}",
                })}
                {field("title", "Judul (kosongkan untuk nama dari Drive)")}
                {select(
                  "book_id",
                  "Buku terkait",
                  data.books.map((b) => [b.id, b.title]),
                  false,
                )}
              </>
            )}
            {["books", "categories", "digital_documents"].includes(kind) && (
              <label>
                Deskripsi
                <textarea name="description" defaultValue={String(row.description ?? "")} />
              </label>
            )}
            {["books", "members"].includes(kind) && check("is_active", "Aktif")}
            {["books", "digital_documents"].includes(kind) &&
              check("is_published", "Terbitkan untuk umum")}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="actions justify-end">
          <button type="button" disabled={busy} onClick={close}>
            Batal
          </button>
          <button disabled={busy} className={action === "delete" ? "danger" : "primary"}>
            {busy
              ? "Memproses…"
              : action === "delete"
                ? "Hapus"
                : kind === "digital_documents"
                  ? "Simpan & sinkronkan"
                  : "Simpan"}
          </button>
        </div>
      </form>
    </Modal>
  )
}
