"use client"
import { Eye, EyeOff } from "lucide-react"
import Link from "next/link"
import { useEffect, useState, useRef } from "react"
import {
  db,
  configured,
  check,
  load,
  type Data,
  message,
} from "@/services/library"
import type { Profile, Stats, Circulation } from "@/types/database.types"
import { Brand } from "./common"
import { Shell } from "./shell"
import { Dashboard } from "./dashboard"
import { Catalog } from "./catalog"
import { Management } from "./management"
export type Page =
  | "home"
  | "login"
  | "register"
  | "dashboard"
  | "books"
  | "members"
  | "loans"
  | "digital-library"
async function activeProfile() {
  const { data, error } = await db.auth.getUser()
  if (error || !data.user)
    throw Error("Masuk dengan akun admin aktif untuk melanjutkan.")
  const profile = check(
    await db.from("profiles").select("*").eq("id", data.user.id).maybeSingle(),
  )
  if (!profile?.is_active) {
    await db.auth.signOut({ scope: "local" })
    throw Error("Akses ditolak. Hubungi pengelola akun.")
  }
  return profile
}
async function admin() {
  const profile = await activeProfile()
  if (profile.role !== "admin")
    throw Error("Halaman ini khusus admin. Silakan kembali ke katalog.")
  return profile
}
function PasswordField({
  id,
  label,
  register,
  error,
}: {
  id: string
  label: string
  register: boolean
  error?: string
}) {
  const [visible, toggle] = useState(false)
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="password-box">
        <input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          required
          autoComplete={register ? "new-password" : "current-password"}
          aria-invalid={!!error}
          aria-describedby={
            error
              ? id + "-error"
              : register && id === "password"
                ? "hint"
                : undefined
          }
        />
        <button
          type="button"
          aria-label={
            (visible ? "Sembunyikan " : "Tampilkan ") + label.toLowerCase()
          }
          onClick={() => toggle(!visible)}
        >
          {visible ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
      {error ? (
        <small id={id + "-error"}>{error}</small>
      ) : register && id === "password" ? (
        <span id="hint">Minimal 8 karakter, termasuk huruf dan angka.</span>
      ) : null}
    </div>
  )
}
function Login({ register }: { register: boolean }) {
  const [err, fail] = useState(""),
    [busy, set] = useState(false),
    [done, finish] = useState(false)
  const [errors, validate] = useState<Record<string, string>>({})
  function checkFields(form: HTMLFormElement) {
    const data = new FormData(form)
    const value = (key: string) => String(data.get(key) ?? "")
    const email = value("email").trim(),
      password = value("password"),
      name = value("name").trim()
    const issues: Record<string, string> = {}
    if (register && name.length < 2)
      issues.name = "Masukkan nama lengkap, minimal 2 karakter."
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      issues.email = "Masukkan alamat email yang valid."
    if (!password) issues.password = "Masukkan kata sandi."
    else if (
      register &&
      (password.length < 8 ||
        !/[a-z]/i.test(password) ||
        !/[0-9]/.test(password))
    )
      issues.password = "Gunakan minimal 8 karakter dengan huruf dan angka."
    if (register && (!value("confirm") || password !== value("confirm")))
      issues.confirm = "Konfirmasi kata sandi harus sama."
    validate(issues)
    return { issues, email, password, name }
  }
  return (
    <main className="login">
      <form
        className="card stack"
        noValidate
        onInput={(e) => {
          fail("")
          if (Object.keys(errors).length) checkFields(e.currentTarget)
        }}
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy || done) return
          const { issues, email, password, name } = checkFields(e.currentTarget)
          const first = Object.keys(issues)[0]
          if (first) {
            document.getElementById(first)?.focus()
            return
          }
          set(true)
          fail("")
          try {
            if (register) {
              const { data, error } = await db.auth.signUp({
                email,
                password,
                options: {
                  data: { full_name: name, registration: "library" },
                  emailRedirectTo: location.origin + "/login/",
                },
              })
              if (error)
                throw Error(
                  error.status === 429
                    ? "Terlalu banyak percobaan. Coba lagi nanti."
                    : error.code === "weak_password"
                      ? "Gunakan kata sandi yang lebih kuat."
                      : "Pendaftaran gagal. Periksa email atau coba masuk jika sudah terdaftar.",
                )
              if (!data.session) {
                finish(true)
                return
              }
            } else {
              const { error } = await db.auth.signInWithPassword({
                email,
                password,
              })
              if (error)
                throw Error(
                  error.code === "email_not_confirmed"
                    ? "Konfirmasi email terlebih dahulu."
                    : "Gagal masuk. Periksa email, kata sandi, dan koneksi.",
                )
            }
            const profile = await activeProfile()
            location.replace(profile.role === "admin" ? "/dashboard/" : "/")
          } catch (e) {
            fail(message(e))
          } finally {
            set(false)
          }
        }}
      >
        <Brand />
        {done ? (
          <>
            <h1>Periksa email kamu</h1>
            <p role="status">
              Untuk akun baru, buka tautan konfirmasi di email sebelum masuk.
              Periksa juga folder spam.
            </p>
            <a href="/login/">Kembali ke halaman masuk</a>
          </>
        ) : (
          <>
            <h1>{register ? "Daftar anggota" : "Masuk ke perpustakaan"}</h1>
            {register && (
              <label>
                Nama lengkap
                <input
                  id="name"
                  name="name"
                  required
                  autoComplete="name"
                  maxLength={100}
                  aria-invalid={!!errors.name}
                />
                {errors.name && <small>{errors.name}</small>}
              </label>
            )}
            <label>
              Email
              <input
                id="email"
                type="email"
                name="email"
                required
                autoComplete={register ? "email" : "username"}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "email-error" : undefined}
              />
            </label>
            {errors.email && <small id="email-error">{errors.email}</small>}
            <PasswordField
              id="password"
              label="Kata sandi"
              register={register}
              error={errors.password}
            />
            {register && (
              <PasswordField
                id="confirm"
                label="Konfirmasi kata sandi"
                register
                error={errors.confirm}
              />
            )}
            {err && <p role="alert">{err}</p>}
            <button className="primary" disabled={busy}>
              {busy ? "Memproses…" : register ? "Buat akun" : "Masuk"}
            </button>
            <p>
              {register ? "Sudah punya akun?" : "Belum punya akun?"}{" "}
              <a href={register ? "/login/" : "/register/"}>
                {register ? "Masuk" : "Daftar"}
              </a>
            </p>
            <Link className="catalog-return" href="/">
              Kembali ke katalog
            </Link>
          </>
        )}
      </form>
    </main>
  )
}
type Model = {
  info?: Circulation
  profile?: Profile
  data: Data
  stats?: Stats
  q: string
}
export function App({ page }: { page: Page }) {
  const refreshNow = useRef<() => void>(() => {})
  const [model, show] = useState<Model>(),
    [error, fail] = useState("")
  useEffect(() => {
    if (!configured || page === "login" || page === "register") return
    let alive = true
    const params = new URLSearchParams(location.search),
      secure =
        page !== "home" && (page !== "digital-library" || params.has("manage"))
    const sub = db.auth.onAuthStateChange((event) => {
      if (!secure && (event === "SIGNED_OUT" || event === "SIGNED_IN"))
        schedule()
      if (secure && event === "SIGNED_OUT") {
        alive = false
        show(undefined)
        fail("Sesi berakhir. Silakan masuk kembali.")
      }
    })
    async function refresh() {
      const profile = secure ? await admin() : undefined
      const signed = secure || !!(await db.auth.getSession()).data.session
      const [data, stats, info] = await Promise.all([
        load(secure),
        page === "dashboard"
          ? db.rpc("get_dashboard_stats").then((r) => check(r) ?? undefined)
          : undefined,
        signed
          ? db.rpc("read_circulation", {}).then((r) => check(r) ?? undefined)
          : undefined,
      ])
      if (alive) {
        show({ info, profile, data, stats, q: params.get("q") || "" })
        fail("")
      }
    }
    let running = false
    let queued = false
    let debounce: ReturnType<typeof setTimeout> | undefined
    let fallback: ReturnType<typeof setInterval> | undefined
    function start() {
      if (!alive) return
      if (running) {
        queued = true
        return
      }
      running = true
      refresh()
        .catch((e) => {
          if (alive) {
            show(undefined)
            fail(message(e))
          }
        })
        .finally(() => {
          running = false
          if (queued) {
            queued = false
            start()
          }
        })
    }
    function schedule() {
      if (!alive || debounce) return
      debounce = setTimeout(() => {
        debounce = undefined
        start()
      }, 120)
    }
    refreshNow.current = schedule
    start()
    function update() {
      if (document.visibilityState === "visible") start()
    }
    window.addEventListener("focus", update)
    // Reconcile after every join to cover events missed while disconnected.
    const channel = db
      .channel("library-" + Math.random().toString(36).slice(2))
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "library_updates" },
        schedule,
      )
      .subscribe((state) => {
        if (!alive) return
        if (state === "SUBSCRIBED") {
          clearInterval(fallback)
          fallback = undefined
          schedule()
        } else if (!fallback) {
          fallback = setInterval(update, 30000)
        }
      })
    window.addEventListener("pageshow", restore)
    function restore(e: PageTransitionEvent) {
      if (e.persisted) start()
    }
    return () => {
      alive = false
      sub.data.subscription.unsubscribe()
      window.removeEventListener("focus", update)
      clearTimeout(debounce)
      clearInterval(fallback)
      void db.removeChannel(channel)
      window.removeEventListener("pageshow", restore)
    }
  }, [page])
  if (!configured)
    return (
      <main role="alert">
        Konfigurasi Supabase belum lengkap. Periksa .env.local dan bangun ulang
        aplikasi.
      </main>
    )
  if (page === "login" || page === "register")
    return <Login register={page === "register"} />
  if (error)
    return (
      <main className="card stack m-8">
        <h1>Halaman tidak dapat dibuka</h1>
        <p role="alert">{error}</p>
        <div className="actions">
          <Link href="/">Katalog</Link>
          <a href="/login/">Masuk</a>
          <button
            className="primary"
            onClick={() => {
              fail("")
              refreshNow.current()
            }}
          >
            Coba lagi
          </button>
        </div>
      </main>
    )
  if (!model)
    return (
      <main role="status" className="skeleton">
        Memuat data…
      </main>
    )
  const { profile, data, stats, q } = model
  if (!profile)
    return (
      <Catalog
        info={model.info}
        refresh={() => refreshNow.current()}
        data={data}
        docs={page === "digital-library"}
      />
    )
  return (
    <Shell page={page} data={data} profile={profile}>
      {stats ? (
        <Dashboard
          pending={
            model.info?.requests.filter((r) => r.state === "pending").length ??
            0
          }
          stats={stats}
        />
      ) : (
        <Management
          requests={model.info?.requests ?? []}
          initial={q}
          data={data}
          kind={
            page === "digital-library"
              ? "digital_documents"
              : (page as "books" | "members" | "loans")
          }
          refresh={() => refreshNow.current()}
        />
      )}
    </Shell>
  )
}
