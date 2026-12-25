import Link from "next/link"
import { useState } from "react"
import { check, db, message } from "@/services/library"
import type { Book, Circulation, RequestRow } from "@/types/database.types"
import { dateText, status, matches, today } from "@/validations/library"
import { Modal } from "./common"

type Refresh = { refresh: () => void }
const labels = {
  pending: "Menunggu persetujuan",
  ready: "Siap diambil",
  cancelled: "Dibatalkan",
  rejected: "Ditolak",
}
const actions = {
  request: "Ajukan Peminjaman",
  cancel: "Batalkan pengajuan",
  approve: "Setujui",
  reject: "Tolak",
  issue: "Serahkan buku",
}
type Action = keyof typeof actions
function Commands({
  id,
  options,
  refresh,
  subject,
}: { id: string; options: Action[]; subject: string } & Refresh) {
  const [busy, setBusy] = useState(false),
    [error, fail] = useState(""),
    [choice, choose] = useState<Action>()
  async function run(action: Action, reason?: string) {
    setBusy(true)
    fail("")
    try {
      check(await db.rpc("circulation", { p_action: action, p_id: id, p_reason: reason || null }))
      choose(undefined)
      setBusy(false)
      refresh()
    } catch (e) {
      fail(message(e))
      setBusy(false)
    }
  }
  return (
    <div className="actions">
      {options.map((a) => (
        <button
          type="button"
          key={a}
          disabled={busy}
          className={a === "cancel" || a === "reject" ? "" : "primary"}
          onClick={() => {
            fail("")
            if (a === "request") void run(a)
            else choose(a)
          }}
        >
          {busy ? "Memproses…" : actions[a]}
        </button>
      ))}
      {!choice && error && <p role="alert">{error}</p>}
      {choice && (
        <Modal
          title={actions[choice]}
          close={() => {
            if (!busy) {
              choose(undefined)
              fail("")
            }
          }}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              void run(choice, String(new FormData(e.currentTarget).get("reason") || ""))
            }}
          >
            <strong>{subject}</strong>
            {choice === "reject" ? (
              <label>
                Alasan penolakan
                <input name="reason" required maxLength={300} />
              </label>
            ) : (
              <p>
                {choice === "approve"
                  ? "Satu eksemplar akan disisihkan untuk anggota ini."
                  : choice === "issue"
                    ? "Pastikan buku sudah diserahkan. Masa pinjam 7 hari dimulai hari ini."
                    : "Buku tidak lagi masuk antrean pengajuan."}
              </p>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="actions">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  choose(undefined)
                  fail("")
                }}
              >
                Kembali
              </button>
              <button className="primary" disabled={busy}>
                Konfirmasi
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

export function Borrow({ book, info, refresh }: { book: Book; info?: Circulation } & Refresh) {
  const r = info?.requests.find((r) => r.book_id === book.id && ["pending", "ready"].includes(r.state))
  const loan = info?.loans.find((l) => l.book_id === book.id && !l.return_date)
  return (
    <section className="borrow stack">
      <strong>
        {book.available_stock} dari {book.total_stock} eksemplar tersedia
      </strong>
      <p>Ambil di perpustakaan · Masa pinjam 7 hari sejak pengambilan</p>
      {r || loan ? (
        <Link className="link" href="/?view=loans">
          {r ? labels[r.state] : "Sedang dipinjam"} · Lihat Peminjaman Saya
        </Link>
      ) : !book.available_stock ? (
        <button disabled>Stok habis</button>
      ) : !info ? (
        <a className="link" href="/login/">
          Masuk untuk meminjam
        </a>
      ) : !info.member?.is_active ? (
        <p>Pengajuan khusus anggota aktif.</p>
      ) : (
        <Commands id={book.id} options={["request"]} subject={book.title} refresh={refresh} />
      )}
    </section>
  )
}

function RequestCard({ item: r, admin, refresh }: { item: RequestRow; admin: boolean } & Refresh) {
  return (
    <article className="card loan-row">
      <div>
        <h3>{r.title}</h3>
        {admin && (
          <p>
            {r.name} · {r.number}
          </p>
        )}
        <p>Diajukan {dateText(r.requested)}</p>
      </div>
      <div>
        <strong>{labels[r.state]}</strong>
        {r.reason && <p>{r.reason}</p>}
        {!admin && r.state === "ready" && <p>Ambil di perpustakaan dengan nomor anggota {r.number}.</p>}
      </div>
      {(r.state === "pending" || (admin && r.state === "ready")) && (
        <Commands
          subject={r.title + " · " + r.name + " (" + r.number + ")"}
          id={r.id}
          options={admin ? [r.state === "ready" ? "issue" : "approve", "reject"] : ["cancel"]}
          refresh={refresh}
        />
      )}
    </article>
  )
}

export function Personal({ info, profile, refresh }: { info: Circulation; profile: boolean } & Refresh) {
  const m = info.member
  if (!m) return <p>Keanggotaan tidak tersedia.</p>
  if (profile)
    return (
      <section className="card member-profile stack">
        <h1>Profil</h1>
        <h2>{m.full_name}</h2>
        <p>
          {m.member_number} · {m.is_active ? "Aktif" : "Nonaktif"}
        </p>
        <p>Anggota sejak {dateText(m.registered_at)}</p>
        <Link className="link" href="/?view=loans">
          Peminjaman Saya
        </Link>
      </section>
    )
  return (
    <section className="stack personal">
      <h1>Peminjaman Saya</h1>
      {[false, true].map((history) => {
        const requests = info.requests.filter((r) => ["cancelled", "rejected"].includes(r.state) === history)
        const loans = info.loans.filter((l) => !!l.return_date === history)
        return (
          <section className="stack" key={String(history)}>
            <h2>
              {history ? "Riwayat" : "Pengajuan dan pinjaman aktif"} · {requests.length + loans.length}
            </h2>
            {requests.map((r) => (
              <RequestCard key={r.id} item={r} admin={false} refresh={refresh} />
            ))}
            {loans.map((l) => (
              <article key={l.id} className="card loan-row">
                <div>
                  <h3>{l.title}</h3>
                  <p>
                    {l.loan_code} · Dipinjam {dateText(l.loan_date)}
                  </p>
                </div>
                <div>
                  <strong className={status(l) === "Terlambat" ? "late-text" : ""}>{status(l)}</strong>
                  <p>
                    {l.return_date
                      ? "Kembali " + dateText(l.return_date)
                      : "Jatuh tempo " + dateText(l.due_date)}
                  </p>
                  {!l.return_date && l.due_date < today() && <p>Segera kembalikan buku ke perpustakaan.</p>}
                </div>
              </article>
            ))}
            {!requests.length && !loans.length && (
              <p>{history ? "Belum ada riwayat." : "Belum ada pengajuan atau pinjaman aktif."}</p>
            )}
          </section>
        )
      })}
      <Link className="link" href="/">
        Cari buku di katalog
      </Link>
    </section>
  )
}

export function Queue({
  requests,
  filter,
  q,
  refresh,
}: { requests: RequestRow[]; filter: string; q: string } & Refresh) {
  const list = requests.filter(
    (r) =>
      (filter === "Pengajuan"
        ? r.state === "pending"
        : filter === "Siap diambil"
          ? r.state === "ready"
          : filter === "Dikembalikan" && ["cancelled", "rejected"].includes(r.state)) &&
      matches(q, r.title, r.name, r.number),
  )
  return (
    <div className="stack">
      {list.map((r) => (
        <RequestCard key={r.id} item={r} admin refresh={refresh} />
      ))}
      {!list.length && filter !== "Dikembalikan" && <p className="empty">Tidak ada pengajuan yang sesuai.</p>}
    </div>
  )
}
