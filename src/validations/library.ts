export function today(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(now)
}
export const dateText = (s: string, long = false) =>
  new Date(s + "T12:00:00+07:00").toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: long ? "long" : undefined,
    day: "numeric",
    month: long ? "long" : "short",
    year: "numeric",
  })
export const status = (item: { return_date: string | null; due_date: string }, day = today()) =>
  item.return_date ? "Dikembalikan" : item.due_date < day ? "Terlambat" : "Dipinjam"
export const matches = (q: string, ...fields: unknown[]) =>
  fields.join(" ").toLocaleLowerCase("id").includes(q.trim().toLocaleLowerCase("id"))
export function required(data: FormData, k: string) {
  const v = String(data.get(k) ?? "").trim()
  if (!v) throw Error("Lengkapi kolom wajib.")
  return v
}
export function dates(start: string, end: string) {
  if (start > today() || end < start) throw Error("Periksa tanggal pinjam dan jatuh tempo.")
}
export const number = (n: number) => n.toLocaleString("id-ID")
