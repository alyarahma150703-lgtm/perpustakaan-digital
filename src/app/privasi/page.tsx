import Link from "next/link"
export const metadata = { title: "Kebijakan Privasi | Perpustakaan Digital" }
export default function Page() {
  return (
    <main className="policy stack">
      <Link href="/">Kembali ke katalog</Link>
      <h1>Kebijakan Privasi</h1>
      <h2>Data keanggotaan</h2>
      <p>
        Perpustakaan Digital menggunakan Supabase untuk autentikasi serta penyimpanan profil, kontak anggota,
        pengajuan, dan riwayat transaksi. Pengelola mengakses informasi ini untuk melayani peminjaman dan
        pengembalian. Sesi login disimpan di peramban. Keluar dari akun setelah menggunakan perangkat bersama.
      </p>
      <h2>Google Drive</h2>
      <p>
        Saat Anda memilih Simpan ke Google Drive, aplikasi meminta izin drive.file untuk membuat dan mengelola
        file yang Anda gunakan bersama aplikasi. Browser mengirim judul dan isi PDF langsung ke Drive pilihan
        Anda. Aplikasi tidak memindai isi Drive. Token Google dipakai di memori untuk unggahan dan tidak
        disimpan di database perpustakaan.
      </p>
      <p>
        Anda dapat menghapus salinan langsung di Drive dan mencabut izin di{" "}
        <a href="https://myaccount.google.com/connections">koneksi akun Google</a>. Pencabutan izin tidak
        menghapus salinan yang sudah dibuat.
      </p>
      <h2>Layanan dan permintaan data</h2>
      <p>
        Cloudflare menyajikan situs dan memproses permintaan jaringan. Data keanggotaan dan transaksi disimpan
        untuk administrasi perpustakaan. Untuk meninjau, memperbaiki, atau meminta penghapusan data, hubungi
        pengelola di meja layanan perpustakaan.
      </p>
    </main>
  )
}
