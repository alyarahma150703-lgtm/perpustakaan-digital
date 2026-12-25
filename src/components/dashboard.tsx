import { useEffect, useRef, useState } from "react"
import { animate, useReducedMotion } from "motion/react"
import {
  CalendarDays,
  ChartColumn,
  BookOpen,
  Users,
  BookMarked,
  Clock,
  Layers,
  LayoutGrid,
  List,
  Trophy,
  type LucideIcon,
} from "lucide-react"
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  AreaChart,
  Area,
} from "recharts"
import type { Stats, Trend } from "@/types/database.types"
import { today, dateText, number, status } from "@/validations/library"
import { Badge, Cover, Hero } from "./common"

function Counter({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null),
    previous = useRef(0),
    reduce = useReducedMotion()
  useEffect(() => {
    const el = ref.current!
    const from = previous.current
    previous.current = value
    if (reduce || matchMedia("(prefers-reduced-motion: reduce)").matches || from === value) {
      el.textContent = number(value)
      return
    }
    const control = animate(from, value, {
      duration: 0.4,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        el.textContent = number(Math.round(v))
      },
    })
    return () => control.stop()
  }, [value, reduce])
  return (
    <strong>
      <span className="sr-only">{number(value)}</span>
      <span aria-hidden ref={ref}>
        {number(value)}
      </span>
    </strong>
  )
}
const metrics = [
  ["titles", "Total Judul Buku", BookOpen],
  ["members", "Total Anggota", Users],
  ["active", "Sedang Dipinjam", BookMarked],
  ["late", "Terlambat", Clock],
] as const
function Metrics({ trend }: { trend: Trend[] }) {
  return (
    <div className="metrics">
      {metrics.map(([key, label, Icon]) => {
        const value = trend.at(-1)![key],
          past = trend.at(-2)![key],
          delta = past ? (value - past) / past : null
        const color = key === "late" ? "#b42318" : "#e8590c"
        return (
          <article key={key} className="card metric">
            <i>
              <Icon />
            </i>
            <div>
              <h2>{label}</h2>
              <Counter value={value} />
            </div>
            {delta !== null && (
              <span
                title="Dibanding akhir bulan lalu"
                className={
                  "badge " +
                  (delta === 0
                    ? "neutral"
                    : (key === "late" || key === "active") === delta > 0
                      ? "red"
                      : "green")
                }
              >
                {delta.toLocaleString("id-ID", {
                  style: "percent",
                  maximumFractionDigits: 1,
                  signDisplay: "exceptZero",
                })}
              </span>
            )}
            <div
              title="Enam bulan terakhir"
              className="spark"
              role="img"
              aria-label={
                "Enam bulan terakhir " +
                trend
                  .slice(-6)
                  .map((t) => t[key])
                  .join(", ")
              }
            >
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  accessibilityLayer={false}
                  data={trend.slice(-6)}
                  margin={{ top: 3, left: 0, right: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id={key} x1="0" x2="0" y1="0" y2="1">
                      <stop stopColor={color} stopOpacity=".28" />
                      <stop offset="1" stopColor={color} stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <YAxis hide domain={["auto", "auto"]} />
                  <Area
                    isAnimationActive={false}
                    dataKey={key}
                    type="monotone"
                    stroke={color}
                    fill={"url(#" + key + ")"}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </article>
        )
      })}
    </div>
  )
}
function Heading({
  icon: Icon,
  title,
  sub,
  children,
}: {
  icon: LucideIcon
  title: string
  sub?: string
  children?: React.ReactNode
}) {
  return (
    <div className="heading">
      <i>
        <Icon />
      </i>
      <div>
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {children}
    </div>
  )
}
function TrendChart({ trend }: { trend: Trend[] }) {
  const [months, set] = useState(6)
  const rows = trend.slice(-months).map((t) => ({
    ...t,
    label: new Date(t.month + "T12:00:00Z").toLocaleDateString("id-ID", {
      month: "short",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }),
  }))
  return (
    <article className="card trend">
      <Heading
        icon={ChartColumn}
        title="Tren Peminjaman & Pengembalian"
        sub={"Perbandingan transaksi " + months + " bulan terakhir"}
      >
        <select aria-label="Periode" value={months} onChange={(e) => set(+e.target.value)}>
          {[3, 6, 12].map((n) => (
            <option value={n} key={n}>
              {n} Bulan Terakhir
            </option>
          ))}
        </select>
      </Heading>
      <div className="plot">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} barGap={4} margin={{ top: 6, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#ebe8e2" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
            <YAxis width={38} allowDecimals={false} axisLine={false} tickLine={false} />
            <Tooltip cursor={{ fill: "#fdf1e7" }} />
            <Bar
              isAnimationActive={false}
              radius={[6, 6, 0, 0]}
              name="Peminjaman"
              dataKey="borrowed"
              fill="#e8590c"
              maxBarSize={30}
            />
            <Bar
              isAnimationActive={false}
              radius={[6, 6, 0, 0]}
              name="Pengembalian"
              dataKey="returned"
              fill="#eadfd4"
              maxBarSize={30}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="legend">
        <span>Peminjaman</span>
        <span>Pengembalian</span>
      </div>
      <div className="sr-only">
        <table>
          <caption>Transaksi bulanan</caption>
          <tbody>
            {rows.map((r) => (
              <tr key={r.month}>
                <th>{r.label}</th>
                <td>{r.borrowed} pinjam</td>
                <td>{r.returned} kembali</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  )
}
function Composition({ s }: { s: Stats }) {
  const categories =
    s.composition.length > 5
      ? [
          ...s.composition.slice(0, 4),
          { name: "Lainnya", value: s.composition.slice(4).reduce((n, c) => n + c.value, 0) },
        ]
      : s.composition
  const data = categories.map((c, i) => ({
    ...c,
    fill: ["#c2410c", "#e8590c", "#f08a4b", "#f5bc95", "#eee4da"][i],
  }))
  return (
    <article className="card">
      <Heading title="Komposisi Koleksi" sub="Berdasarkan kategori buku" icon={Layers} />
      {s.total ? (
        <div className="composition">
          <div className="donut">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  isAnimationActive={false}
                  data={data}
                  dataKey="value"
                  startAngle={90}
                  endAngle={-270}
                  outerRadius="98%"
                  innerRadius="73%"
                  stroke="none"
                />
              </PieChart>
            </ResponsiveContainer>
            <div>
              <b>{number(s.total)}</b>Koleksi
            </div>
          </div>
          <ul>
            {data.map((c, i) => (
              <li key={i}>
                <span style={{ background: c.fill }} />
                {c.name}
                <b>{Math.round((c.value / s.total) * 100)}%</b>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="empty">Belum ada stok buku.</p>
      )}
    </article>
  )
}
function Summary({ s }: { s: Stats }) {
  const borrowed = s.trend.at(-1)?.active ?? 0
  const reserved = Math.max(0, s.total - s.available - borrowed)
  return (
    <article className="card summary">
      <Heading title="Ringkasan Koleksi" icon={LayoutGrid} />
      <div>
        Total Koleksi<b>{number(s.total)}</b>
      </div>
      <div>
        Tersedia<b>{number(s.available)}</b>
      </div>
      <div>
        Dipinjam<b>{number(borrowed)}</b>
      </div>
      {reserved > 0 && (
        <a className="link" href="/loans/?tab=ready">
          {reserved} siap diambil
        </a>
      )}
    </article>
  )
}
export function Dashboard({ stats: s, pending }: { stats: Stats; pending: number }) {
  return (
    <div className="dashboard">
      <div className="date">
        <a className="queue-link" href="/loans/?tab=pending">
          {pending} pengajuan menunggu
        </a>
        <CalendarDays size={21} />
        {dateText(today(), true)}
      </div>
      <div className="top">
        <Hero />
        <Metrics trend={s.trend} />
      </div>
      <div className="middle">
        <TrendChart trend={s.trend} />
        <Composition s={s} />
        <Summary s={s} />
      </div>
      <div className="bottom">
        <article className="card">
          <Heading
            icon={List}
            title="Transaksi Terbaru"
            sub={number(s.transactions) + " transaksi peminjaman dan pengembalian"}
          >
            <a href="/loans/">
              Lihat Semua
            </a>
          </Heading>
          {s.recent.length ? (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Buku</th>
                    <th>Anggota</th>
                    <th>Tanggal</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {s.recent.map((l) => (
                    <tr key={l.loan_code}>
                      <td>
                        <div className="book">
                          <Cover url={l.cover_url} />
                          <div>
                            <b>{l.title}</b>
                            <br />
                            {l.loan_code}
                          </div>
                        </div>
                      </td>
                      <td>
                        <b>{l.member_number}</b>
                        <br />
                        {l.full_name}
                      </td>
                      <td>{dateText(l.return_date || l.loan_date)}</td>
                      <td>
                        <Badge text={status(l)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <a className="empty" href="/loans/">
              Catat peminjaman pertama
            </a>
          )}
        </article>
        <article className="card">
          <Heading
            icon={Trophy}
            title="Buku Paling Banyak Dipinjam"
            sub="Berdasarkan jumlah peminjaman sepanjang waktu"
          >
            <a href="/books/?sort=popular">
              Lihat Semua
            </a>
          </Heading>
          {s.popular.map((b, i) => (
            <div className="rank" key={b.id}>
              <b>{i + 1}</b>
              <Cover url={b.cover_url} />
              <div>
                <strong>{b.title}</strong>
                <progress aria-label={b.title} max={s.popular[0].amount} value={b.amount} />
              </div>
              {number(b.amount)} kali
            </div>
          ))}
          {!s.popular.length && <p className="empty">Belum ada peminjaman.</p>}
        </article>
      </div>
    </div>
  )
}
