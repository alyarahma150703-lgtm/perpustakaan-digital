import { useSearchParams } from "next/navigation"
import { Borrow, Personal } from "./circulation"
import type { Circulation } from "@/types/database.types"
import { Edition } from "./edition"
import Link from "next/link"
import { useEffect, useState } from "react"
import { db, type Data } from "@/services/library"
import type { Book } from "@/types/database.types"
import { matches } from "@/validations/library"
import { Brand, Hero, Modal, Cover, OpenFile } from "./common"
export function Catalog({
  data,
  docs,
  info,
  refresh,
}: {
  data: Data
  docs: boolean
  info?: Circulation
  refresh: () => void
}) {
  const view = useSearchParams().get("view")
  const personal = info?.member && !docs && (view === "loans" || view === "profile")
  const [signedIn, setSignedIn] = useState(false)
  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_, session) => setSignedIn(!!session))
    return () => data.subscription.unsubscribe()
  }, [])
  const [q, set] = useState(""),
    [category, filter] = useState(""),
    [selected, select] = useState<Book>()
  const book = data.books.find((b) => b.id === selected?.id)
  const subject = (id: string) => data.categories.find((c) => c.id === id)?.name
  const books = data.books.filter(
    (b) =>
      (!docs || b.open_edition) &&
      b.is_active &&
      b.is_published &&
      (!category || category === b.category_id) &&
      matches(q, b.title, b.author, b.isbn, b.book_code, subject(b.category_id)),
  )
  const documents = data.digital_documents.filter((d) => d.is_published)
  const files = documents.filter((d) => matches(q, d.title, d.description))
  return (
    <div className="public">
      <header>
        <Brand />
        <nav>
          <Link aria-current={!docs && !personal ? "page" : undefined} href="/">
            Katalog
          </Link>
          <a aria-current={docs ? "page" : undefined} href="/digital-library/">
            Perpustakaan Digital
          </a>
          {signedIn && info?.member && (
            <>
              <Link href="/?view=loans" aria-current={view === "loans" ? "page" : undefined}>
                Peminjaman Saya
              </Link>
              <Link href="/?view=profile" aria-current={view === "profile" ? "page" : undefined}>
                Profil
              </Link>
            </>
          )}
          {signedIn ? (
            <button
              type="button"
              onClick={async () => {
                const { error } = await db.auth.signOut({ scope: "local" })
                if (!error) location.replace("/login/")
              }}
            >
              Keluar
            </button>
          ) : (
            <a href="/login/">Masuk</a>
          )}
        </nav>
      </header>
      <main>
        {personal && info ? (
          signedIn && <Personal info={info} refresh={refresh} profile={view === "profile"} />
        ) : (
          <>
            {!docs && <Hero landing />}
            <div id="katalog" className="toolbar">
              <h2>{docs ? "Perpustakaan Digital" : "Katalog Buku"}</h2>
              <input
                type="search"
                aria-label="Cari koleksi"
                placeholder={docs ? "Cari dokumen" : "Judul, penulis, atau kategori"}
                value={q}
                onChange={(e) => set(e.target.value)}
              />
              {!docs && (
                <select aria-label="Kategori" onChange={(e) => filter(e.target.value)}>
                  <option value="">Semua kategori</option>
                  {data.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {docs &&
                files.map((d) => (
                  <article key={d.id} className="card stack">
                    <h2>{d.title}</h2>
                    <p>{d.description}</p>
                    <small>
                      {d.mime_type}
                      {d.file_size !== null && " / " + Math.ceil(d.file_size / 1024) + " KB"}
                    </small>
                    <OpenFile id={d.id} title="Buka di Google Drive" />
                  </article>
                ))}
              {books.map((b) => (
                <button className="card catalog-book" key={b.id} onClick={() => select(b)}>
                  <Cover url={b.cover_url} />
                  <span>
                    <small>{subject(b.category_id)}</small>
                    <strong>{b.title}</strong>
                    {b.author}
                    <em>
                      {b.open_edition
                        ? "Buku digital / " + b.open_edition.pages + " halaman"
                        : b.total_stock
                          ? b.available_stock + " tersedia dari " + b.total_stock
                          : "Stok belum tercatat"}
                    </em>
                  </span>
                </button>
              ))}
            </div>
            {!(docs ? [...files, ...books] : books).length && (
              <p className="empty">
                {q || category
                  ? "Tidak ditemukan. Coba kata kunci lain."
                  : "Belum ada koleksi yang diterbitkan."}
              </p>
            )}
            {book && (
              <Modal title={book.title} close={() => select(undefined)}>
                <div className="stack">
                  <div className="book-detail">
                    <Cover url={book.cover_url} />
                    <dl>
                      {Object.entries({
                        Penulis: book.author,
                        Kategori: subject(book.category_id),
                        Penerbit: book.publisher,
                        "Tahun terbit": book.publication_year,
                        ISBN: book.isbn,
                        "Kode buku": book.book_code,
                      }).map(
                        ([field, value]) =>
                          value && (
                            <div key={field}>
                              <dt>{field}</dt>
                              <dd>{value}</dd>
                            </div>
                          ),
                      )}
                    </dl>
                  </div>
                  {book.description && (
                    <section className="synopsis">
                      <h3>Deskripsi buku</h3>
                      <p>{book.description}</p>
                    </section>
                  )}
                  {book.open_edition ? (
                    <Edition book={book} />
                  ) : (
                    <Borrow book={book} info={signedIn ? info : undefined} refresh={refresh} />
                  )}
                  {documents
                    .filter((d) => d.book_id === book.id)
                    .map((d) => (
                      <OpenFile key={d.id} id={d.id} title={d.title} />
                    ))}
                </div>
              </Modal>
            )}
          </>
        )}
      </main>
      <footer className="library-footer">
        <p>Telusuri koleksi, ajukan peminjaman buku fisik, atau baca dan simpan buku digital ke Google Drive pribadi.</p>
        <Link href="/privasi/">Kebijakan Privasi</Link> · <Link href="/ketentuan/">Ketentuan Penggunaan</Link>
      </footer>
    </div>
  )
}
