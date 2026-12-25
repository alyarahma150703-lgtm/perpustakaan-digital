import Link from "next/link"
export const metadata = { title: "Ketentuan Penggunaan | Perpustakaan Digital" }
export default function Page() {
  return (
    <main className="policy stack">
      <Link href="/">Kembali ke katalog</Link>
      <h1>Ketentuan Penggunaan</h1>
      <h2>Peminjaman buku</h2>
      <p>
        Gunakan akun anggota Anda sendiri. Pengajuan menunggu persetujuan pengelola. Setelah disetujui, ambil
        buku di perpustakaan. Masa pinjam untuk pengajuan daring adalah tujuh hari sejak penyerahan. Periksa
        tanggal kembali di Peminjaman Saya.
      </p>
      <h2>Koleksi digital</h2>
      <p>
        Ikuti lisensi dan atribusi yang tercantum pada masing-masing buku. Gunakan akun Google yang Anda pilih
        untuk menyimpan salinan pribadi. Fitur Google Drive bersifat opsional.
      </p>
      <p>
        Jika menemukan kesalahan katalog atau kendala akses, hubungi pengelola di meja layanan perpustakaan.
      </p>
    </main>
  )
}
