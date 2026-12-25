import "./globals.css"
export const metadata = { title: "Perpustakaan Digital", description: "Katalog buku dan dokumen digital" }
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  )
}
