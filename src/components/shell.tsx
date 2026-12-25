import { useEffect, useRef, useState } from "react"
import {
  House,
  BookOpen,
  Users,
  ArrowRightLeft,
  Layers,
  Menu,
  Search,
  ChevronDown,
  X,
} from "lucide-react"
import type { Profile } from "@/types/database.types"
import { db, type Data } from "@/services/library"
import { matches } from "@/validations/library"
import { Brand } from "./common"
const nav = [
  ["dashboard", "Dashboard", House],
  ["books", "Data Buku", BookOpen],
  ["members", "Data Anggota", Users],
  ["loans", "Peminjaman", ArrowRightLeft],
  ["digital-library", "Perpustakaan Digital", Layers],
] as const
function Sidebar({ page }: { page: string }) {
  return (
    <aside>
      <Brand />
      <nav>
        {nav.map(([route, label, Icon]) => (
          <a
            aria-current={page === route ? "page" : undefined}
            key={route}
            href={"/" + route + "/" + (route === "digital-library" ? "?manage=1" : "")}
          >
            <Icon />
            {label}
          </a>
        ))}
      </nav>
      <div className="guide">
        <h2>
          Kelola Perpustakaan
          <br />
          Lebih Efisien
        </h2>
        <p>
          Atur koleksi, anggota, dan
          <br />
          transaksi dalam satu platform.
        </p>
        <span aria-disabled="true" title="Panduan belum tersedia">
          Lihat Panduan
        </span>
      </div>
    </aside>
  )
}
export function Shell({
  page,
  profile,
  data,
  children,
}: {
  page: string
  profile: Profile
  data: Data
  children: React.ReactNode
}) {
  const drawer = useRef<HTMLDialogElement>(null),
    input = useRef<HTMLInputElement>(null),
    [q, set] = useState(""),
    [error, fail] = useState("")
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault()
        input.current?.focus()
      }
      if (e.key === "Escape") set("")
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [])
  const results = q.trim()
    ? [
        ...data.books.map((b) => ["books", b.book_code, b.title + " / " + b.author]),
        ...data.members.map((m) => ["members", m.member_number, m.full_name]),
        ...data.loans.map((l) => [
          "loans",
          l.loan_code,
          data.books.find((b) => b.id === l.book_id)?.title +
            " / " +
            data.members.find((m) => m.id === l.member_id)?.full_name,
        ]),
      ]
        .filter(([, code, label]) => matches(q, code, label))
        .slice(0, 8)
    : []
  return (
    <div className="admin">
      <div className="desktop">
        <Sidebar page={page} />
      </div>
      <dialog
        ref={drawer}
        className="drawer"
        aria-label="Navigasi"
        onClick={(e) => {
          if (e.target === drawer.current) drawer.current.close()
        }}
      >
        <button aria-label="Tutup menu" onClick={() => drawer.current?.close()}>
          <X />
        </button>
        <Sidebar page={page} />
      </dialog>
      <header>
        <button className="menu" aria-label="Menu" onClick={() => drawer.current?.showModal()}>
          <Menu />
        </button>
        <div
          className="lookup"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) set("")
          }}
        >
          <Search />
          <input
            type="search"
            ref={input}
            aria-label="Pencarian global"
            placeholder="Cari buku, anggota, atau transaksi..."
            value={q}
            onChange={(e) => set(e.target.value)}
          />
          <kbd>⌘ K</kbd>
          {q.trim() && (
            <div className="popover">
              {results.map(([path, code, label]) => (
                <a key={path + code} href={"/" + path + "/?q=" + encodeURIComponent(code)}>
                  {code} / {label}
                </a>
              ))}
              {!results.length && "Tidak ada hasil"}
            </div>
          )}
        </div>
        <details
          onKeyDown={(e) => {
            if (e.key === "Escape") e.currentTarget.open = false
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false
          }}
        >
          <summary aria-label="Akun admin">
            <b>
              {profile.full_name
                .split(/\s+/)
                .slice(0, 2)
                .map((n) => n[0])
                .join("")}
            </b>
            <span>
              <strong>Admin</strong>
              <br />
              {profile.full_name}
            </span>
            <ChevronDown />
          </summary>
          <div className="popover">
            <button
              onClick={async () => {
                const { error } = await db.auth.signOut({ scope: "local" })
                if (error) fail("Gagal keluar. Coba lagi.")
                else location.replace("/login/")
              }}
            >
              Keluar
            </button>
            {error && <p role="alert">{error}</p>}
          </div>
        </details>
      </header>
      <main>{children}</main>
    </div>
  )
}
