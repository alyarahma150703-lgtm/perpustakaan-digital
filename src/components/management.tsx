import { Queue } from "./circulation"
import type { RequestRow } from "@/types/database.types"
import { useEffect, useState } from "react"
import { type Data, type Kind } from "@/services/library"
import { status, matches, dateText } from "@/validations/library"
import { Editor, nouns, type Edit } from "./editor"
import { Badge, Cover, OpenFile } from "./common"
const columns = {
  books: ["Buku", "Kategori", "Stok tersedia", "Status"],
  members: ["Anggota", "Kontak", "Terdaftar", "Status"],
  categories: ["Kategori", "Slug", "Deskripsi"],
  loans: ["Transaksi", "Buku / Anggota", "Pinjam / Tempo", "Status"],
  digital_documents: ["Dokumen", "Format", "Sinkronisasi", "Status"],
}
export function Management({
  requests,
  kind: initialKind,
  data,
  initial,
  refresh,
}: {
  requests: RequestRow[]
  kind: Kind
  data: Data
  initial: string
  refresh: () => void
}) {
  const [kind, change] = useState(initialKind),
    [q, set] = useState(initial),
    [filter, choose] = useState(
      initialKind === "loans" && new URLSearchParams(location.search).get("tab") === "ready"
        ? "Siap diambil"
        : initialKind === "loans" && new URLSearchParams(location.search).get("tab") === "pending"
          ? "Pengajuan"
          : "",
    ),
    [edit, open] = useState<Edit>(),
    [toast, notify] = useState("")
  const [popular, sort] = useState(() => new URLSearchParams(location.search).get("sort") === "popular")
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => notify(""), 2800)
      return () => clearTimeout(timer)
    }
  }, [toast])
  const queue = kind === "loans" && ["Pengajuan", "Siap diambil"].includes(filter)
  const counts = new Map<string, number>()
  for (const l of data.loans) counts.set(l.book_id, (counts.get(l.book_id) || 0) + 1)
  const active = (v: boolean) => (v ? "Aktif" : "Nonaktif"),
    published = (v: boolean) => (v ? "Publik" : "Draf")
  const options =
    kind === "books"
      ? data.categories.map((c) => c.name)
      : kind === "members"
        ? ["Aktif", "Nonaktif"]
        : kind === "loans"
          ? ["Dipinjam", "Dikembalikan", "Terlambat"]
          : kind === "digital_documents"
            ? ["Publik", "Draf"]
            : []
  function actions(id: string, label: string, history = false) {
    return (
      <div className="actions">
        <button onClick={() => open({ id, action: "save", label })}>Ubah</button>
        {kind === "books" && <button onClick={() => open({ id, action: "stock", label })}>Stok</button>}
        {!history && (
          <button className="delete" onClick={() => open({ id, label, action: "delete" })}>
            Hapus
          </button>
        )}
      </div>
    )
  }
  const rows =
    kind === "books"
      ? [...data.books]
          .sort((a, b) => (popular ? (counts.get(b.id) || 0) - (counts.get(a.id) || 0) : 0))
          .map((b) => {
            const name = data.categories.find((c) => c.id === b.category_id)?.name
            if ((filter && name !== filter) || !matches(q, b.book_code, b.title, b.author, b.isbn, name))
              return null
            return (
              <tr key={b.id}>
                <td>
                  <div className="book">
                    <Cover url={b.cover_url} />
                    <div>
                      <b>{b.title}</b>
                      <p>
                        {b.book_code} / {b.author}
                      </p>
                      {popular && <small>{counts.get(b.id) || 0} kali dipinjam</small>}
                    </div>
                  </div>
                </td>
                <td>{name}</td>
                <td>
                  {b.available_stock} / {b.total_stock}
                </td>
                <td>
                  {active(b.is_active)} / {published(b.is_published)}
                </td>
                <td>{actions(b.id, b.title, counts.has(b.id))}</td>
              </tr>
            )
          })
      : kind === "categories"
        ? data.categories
            .filter((c) => matches(q, c.name, c.slug))
            .map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td>{c.slug}</td>
                <td>{c.description}</td>
                <td>
                  {actions(
                    c.id,
                    c.name,
                    data.books.some((b) => b.category_id === c.id),
                  )}
                </td>
              </tr>
            ))
        : kind === "members"
          ? data.members
              .filter(
                (m) =>
                  (!filter || filter === active(m.is_active)) &&
                  matches(q, m.full_name, m.member_number, m.phone, m.email),
              )
              .map((m) => (
                <tr key={m.id}>
                  <td>
                    <b>{m.full_name}</b>
                    <p>{m.member_number}</p>
                  </td>
                  <td>
                    {m.email}
                    <p>{m.phone}</p>
                  </td>
                  <td>{dateText(m.registered_at)}</td>
                  <td>{active(m.is_active)}</td>
                  <td>
                    {actions(
                      m.id,
                      m.full_name,
                      data.loans.some((l) => l.member_id === m.id),
                    )}
                  </td>
                </tr>
              ))
          : kind === "loans"
            ? data.loans.map((l) => {
                const b = data.books.find((b) => b.id === l.book_id),
                  m = data.members.find((m) => m.id === l.member_id)
                if (
                  (filter && status(l) !== filter) ||
                  !matches(q, l.loan_code, m?.full_name, m?.member_number, b?.title, b?.book_code)
                )
                  return null
                return (
                  <tr key={l.id}>
                    <td>
                      {l.loan_code}
                      <p>{l.notes}</p>
                    </td>
                    <td>
                      <b>{b?.title}</b>
                      <p>
                        {m?.member_number} / {m?.full_name}
                      </p>
                    </td>
                    <td>
                      {dateText(l.loan_date)}
                      <p>{dateText(l.due_date)}</p>
                    </td>
                    <td>
                      <Badge text={status(l)} />
                      {l.return_date && <p>{dateText(l.return_date)}</p>}
                    </td>
                    <td>
                      {!l.return_date && (
                        <button
                          onClick={() =>
                            open({
                              id: l.id,
                              action: "return",
                              label: l.loan_code + " / " + b?.title + " / " + m?.full_name,
                            })
                          }
                        >
                          Kembalikan
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })
            : data.digital_documents
                .filter(
                  (d) =>
                    (!filter || filter === published(d.is_published)) &&
                    matches(q, d.title, d.drive_file_id, d.description),
                )
                .map((d) => (
                  <tr key={d.id}>
                    <td>
                      <OpenFile id={d.id} title={d.title} />
                    </td>
                    <td>
                      {d.mime_type}
                      <p>{d.file_size !== null && Math.ceil(d.file_size / 1024) + " KB"}</p>
                    </td>
                    <td>
                      {d.last_synced_at &&
                        new Date(d.last_synced_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}
                    </td>
                    <td>{published(d.is_published)}</td>
                    <td>{actions(d.id, d.title)}</td>
                  </tr>
                ))
  return (
    <div className="manage">
      <div className="toolbar">
        <h1>
          {kind === "loans"
            ? "Peminjaman & Pengembalian"
            : kind === "digital_documents"
              ? "Perpustakaan Digital"
              : "Data " + nouns[kind]}
        </h1>
        {initialKind === "books" && (
          <button
            onClick={() => {
              change(kind === "books" ? "categories" : "books")
              set("")
              choose("")
            }}
          >
            {kind === "books" ? "Kelola Kategori" : "Data Buku"}
          </button>
        )}
        {kind === "digital_documents" && <a href="/digital-library/">Lihat publik</a>}
        <button className="primary" onClick={() => open({ action: "save" })}>
          Tambah {nouns[kind]}
        </button>
      </div>
      <section className="card">
        <div className="toolbar">
          <input
            type="search"
            value={q}
            aria-label="Cari"
            onChange={(e) => set(e.target.value)}
            placeholder={"Cari " + nouns[kind].toLowerCase() + "…"}
          />
          {kind !== "loans" && !!options.length && (
            <select aria-label="Filter" value={filter} onChange={(e) => choose(e.target.value)}>
              <option value="">Semua {kind === "books" ? "kategori" : "status"}</option>
              {options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          )}
          {kind === "books" && (
            <button aria-pressed={popular} onClick={() => sort(!popular)}>
              Terpopuler
            </button>
          )}
        </div>
        {kind === "loans" && (
          <>
            <div className="loan-tabs" aria-label="Status peminjaman">
              {["", "Pengajuan", "Siap diambil", ...options].map((t) => (
                <button key={t} aria-pressed={filter === t} onClick={() => choose(t)}>
                  {t === "Dikembalikan" ? "Riwayat" : t || "Semua transaksi"}
                  {t === "Pengajuan"
                    ? " (" + requests.filter((r) => r.state === "pending").length + ")"
                    : t === "Siap diambil"
                      ? " (" + requests.filter((r) => r.state === "ready").length + ")"
                      : ""}
                </button>
              ))}
            </div>
            <Queue requests={requests} filter={filter} q={q} refresh={refresh} />
          </>
        )}
        {!queue && (
          <>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[...columns[kind], "Tindakan"].map((c) => (
                      <th key={c}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>{rows}</tbody>
              </table>
            </div>
            {!rows.some(Boolean) && filter !== "Dikembalikan" && (
              <p className="empty">
                {q || filter
                  ? "Tidak ada hasil. Ubah pencarian atau filter."
                  : "Belum ada data. Gunakan tombol Tambah untuk memulai."}
              </p>
            )}
          </>
        )}
      </section>
      {edit && (
        <Editor
          kind={kind}
          data={data}
          edit={edit}
          close={() => open(undefined)}
          done={() => {
            open(undefined)
            notify("Perubahan tersimpan")
            refresh()
          }}
        />
      )}
      {toast && (
        <p className="toast" role="status">
          {toast}
        </p>
      )}
    </div>
  )
}
