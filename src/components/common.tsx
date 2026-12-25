import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { X, BookOpen } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import { drive, message } from "@/services/library"
export function Brand() {
  return (
    <Link className="brand" href="/">
      <img alt="" src="/images/book-mark.svg" />
      <span>Perpustakaan Digital</span>
    </Link>
  )
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null),
    reduce = useReducedMotion()
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <motion.section
        initial={reduce ? false : { opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: reduce ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="row">
          <h2>{title}</h2>
          <button aria-label="Tutup" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </motion.section>
    </dialog>
  )
}
const localCovers: Record<string, string> = {
  "https://gpu.id/data-gpu/images/img-book/95203/625202017.jpg": "/covers/9789792248616.jpg",
  "https://gpu.id/data-gpu/images/img-book/95201/625202018.jpg": "/covers/9789792263251.jpg",
  "https://gpu.id/data-gpu/images/img-book/95202/625202019.jpg": "/covers/9789792294736.jpg",
  "https://gpu.id/data-gpu/images/uploads/dirimg_buku/616172002.jpg": "/covers/9786020324784.jpg",
  "https://gpu.id/data-gpu/images/uploads/dirimg_buku/616153002.jpg": "/covers/9786020332956.jpg",
  "https://gpu.id/data-gpu/images/uploads/dirimg_buku/616202010.jpg": "/covers/9786020325798.jpg",
}
export function Cover({ url }: { url: string | null }) {
  const [failed, setFailed] = useState<string[]>([])
  const src = url && [localCovers[url], url].find((path) => path && !failed.includes(path))
  return src ? (
    <img className="cover" src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed((prev) => [...prev, src])} />
  ) : (
    <span className="cover">
      <BookOpen size={20} />
    </span>
  )
}
export function Hero({ landing = false }: { landing?: boolean }) {
  return (
    <section className="hero">
      <h1>
        Perpustakaan
        <br />
        Digital
      </h1>
      <p>
        Akses koleksi fisik dan digital
        <br /> dalam satu platform terintegrasi.
      </p>
      <a href={landing ? "#katalog" : "/"}>
        Lihat Katalog
      </a>
    </section>
  )
}
export function OpenFile({ id, title }: { id: string; title: string }) {
  const [busy, set] = useState(false),
    [error, fail] = useState("")
  return (
    <div>
      <button
        className="link"
        disabled={busy}
        onClick={async () => {
          set(true)
          fail("")
          try {
            const { link } = await drive({ action: "open", id })
            if (!link || !/^https:\/\/(drive|docs)\.google\.com\//.test(link))
              throw Error("Tautan tidak tersedia")
            location.assign(link)
          } catch (e) {
            fail(message(e))
          } finally {
            set(false)
          }
        }}
      >
        {busy ? "Memeriksa…" : title}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
export function Badge({ text }: { text: string }) {
  return (
    <span className="badge" data-state={text}>
      {text}
    </span>
  )
}
