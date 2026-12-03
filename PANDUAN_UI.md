# Panduan tampilan web kasir

Pembaruan ini menambahkan antarmuka web ke proyek Flask Sistem Informasi Kasir.
Halaman kasir, pengelolaan produk, dan riwayat menggunakan REST API yang sama
dengan pengujian Postman. Seluruh CSS, JavaScript, ikon, dan ilustrasi tersedia
di dalam proyek sehingga tampilan tidak bergantung pada CDN.

## Fitur

- Menu Kasir, Produk, dan Riwayat.
- Pencarian nama/kode produk dan pencarian riwayat transaksi.
- Filter semua produk, stok menipis (1–5 unit), dan stok habis.
- Keranjang dengan pengaturan jumlah dan batas berdasarkan stok.
- Nominal tunai, tombol uang pas, pilihan nominal, dan hitungan kembalian.
- Pembayaran yang kurang dicegah sebelum dikirim; API tetap memvalidasi transaksi.
- Struk transaksi dan tombol Cetak struk yang membuka dialog cetak browser.
- Tambah, ubah, dan hapus produk dengan konfirmasi sebelum penghapusan.
- Ringkasan total penjualan, jumlah transaksi, dan jenis produk yang tersedia.
- Tampilan menyesuaikan layar laptop dan layar kecil.

Ringkasan penjualan mencakup seluruh transaksi yang tersimpan pada proses aplikasi
saat ini, bukan hanya penjualan pada tanggal tertentu. Ilustrasi produk adalah
ilustrasi kategori, bukan foto barang yang diunggah.

## Memasang paket pembaruan

1. Unduh `paket-ui-kasir.zip` dan simpan di folder Downloads.
2. Buka PowerShell pada folder proyek yang berisi `main.py`.
3. Buat branch untuk pembaruan:

```powershell
Set-Location "C:\Users\Alfah\Documents\kompre_erwin\sistem-informasi-kasir"
git switch -c ui-kasir
```

4. Ekstrak ZIP dan jalankan pemasang:

```powershell
Expand-Archive -LiteralPath "$env:USERPROFILE\Downloads\paket-ui-kasir.zip" -DestinationPath "$env:USERPROFILE\Downloads\paket-ui-kasir" -Force
python "$env:USERPROFILE\Downloads\paket-ui-kasir\pasang_ui.py" .
```

Jika ZIP disimpan di folder lain, sesuaikan lokasi ZIP dan folder hasil ekstraknya.
Jika branch `ui-kasir` sudah ada, gunakan `git switch ui-kasir`.

Pemasang memeriksa struktur `main.py` sebelum mengubahnya. Logika produk dan
transaksi tetap berasal dari proyek yang sudah ada. Bagian yang diubah adalah
halaman `/`, impor template, dan pengaturan server untuk Docker. Informasi JSON
beranda sebelumnya tersedia melalui `/api`. README dan Dockerfile yang sudah
ada dipertahankan; Dockerfile dibuat jika belum tersedia.

Berkas yang akan ditimpa dicadangkan ke folder di sebelah folder proyek, bernama
`sistem-informasi-kasir-backup-ui-TANGGAL-JAM`. Lokasi tepatnya dicetak pemasang.
Pemasangan ulang dengan paket yang sama tidak menambahkan route ganda.

## Menjalankan dengan Docker

Pastikan Docker Desktop aktif. Jalankan dari folder proyek:

```powershell
docker build -t sistem-informasi-kasir:2.0 .
docker run -d --name kasir-ui -p 127.0.0.1:5001:5000 sistem-informasi-kasir:2.0
docker ps --filter "name=kasir-ui"
```

Buka **http://localhost:5001/** di Chrome untuk antarmuka web.
Alamat **http://localhost:5001/api/produk** tetap menampilkan JSON API.
Port 5001 adalah port pada laptop; Flask di dalam container memakai port 5000.
Nama `kasir-ui` dan port 5001 harus tersedia saat container pertama kali dibuat.

Container baru menjalankan proses aplikasi baru dengan data awalnya sendiri.
Container kasir yang sebelumnya memakai port 5000 tidak perlu dihentikan.

Jika container UI yang sama sudah ada dan hanya sedang berhenti:

```powershell
docker start kasir-ui
```

Jika aplikasi tidak bisa dibuka, periksa:

```powershell
docker ps -a --filter "name=kasir-ui"
docker logs --tail 40 kasir-ui
```

Membangun ulang image tidak memperbarui container yang sudah ada. Untuk mencoba
perubahan kode berikutnya tanpa menghapus container lama, gunakan nama dan port
baru, misalnya:

```powershell
docker build -t sistem-informasi-kasir:2.1 .
docker run -d --name kasir-ui-v21 -p 127.0.0.1:5002:5000 sistem-informasi-kasir:2.1
```

Kemudian buka **http://localhost:5002/**.

## Menjalankan langsung dengan Python

Jika port 5000 tersedia, jalankan:

```powershell
python -m pip install -r requirements.txt
python main.py
```

Buka **http://localhost:5000/**. Jika port 5000 sedang dipakai container lain,
gunakan server Flask pada port berbeda:

```powershell
python -m flask --app main run --host 127.0.0.1 --port 5001
```

Buka **http://localhost:5001/**. Pilih port lain jika 5001 juga sudah terpakai.

## Cara memakai aplikasi

### Transaksi

1. Buka menu **Kasir**.
2. Cari produk, lalu klik **Tambah**.
3. Gunakan tombol tambah/kurang pada keranjang untuk mengatur jumlah.
4. Masukkan uang yang diterima atau pilih **Uang pas**.
5. Periksa total dan kembalian, lalu klik **Bayar & simpan** satu kali.
6. Setelah respons API berhasil, struk akan tampil dan stok diperbarui.
7. Klik **Cetak struk** untuk membuka dialog cetak Chrome. Pilih printer atau
   **Save as PDF** sesuai kebutuhan, lalu selesaikan dialog tersebut.

Tombol pembayaran nonaktif saat keranjang kosong, nominal belum benar,
pembayaran kurang, atau aplikasi tidak terhubung. Jika koneksi terputus ketika
menyimpan transaksi, periksa Riwayat terlebih dahulu sebelum mengulang agar
transaksi tidak tercatat dua kali. Setelah memeriksa, kosongkan keranjang untuk
memulai transaksi baru.

### Produk

Buka **Produk**, lalu **Tambah produk**. Gunakan kode unik berupa huruf, angka,
tanda hubung, atau garis bawah. Harga dan stok harus bilangan bulat minimal 0.
Tombol pensil mengubah produk; tombol tempat sampah menampilkan konfirmasi hapus.

### Riwayat

Buka **Riwayat**, cari transaksi berdasarkan nomor atau nama produk, lalu klik
**Lihat struk**. Riwayat yang sudah tersimpan tetap tersedia ketika produk
terkait dihapus dari katalog, selama proses aplikasi belum dimulai ulang.

## Penyimpanan data

Backend saat ini menyimpan produk, stok, dan transaksi di memori. Data kembali
ke kondisi awal ketika proses aplikasi atau container dimulai ulang. UI ini
tidak menambahkan database. Mengisi keranjang saja belum mengurangi stok;
stok berkurang setelah transaksi berhasil disimpan oleh API.

## Pengujian

```powershell
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
```

Tes integrasi memeriksa halaman HTML, aset lokal, kontrak JSON, pengelolaan
produk, transaksi berhasil, penolakan pembayaran/stok tanpa perubahan data,
dan respons 404. Tes memakai objek kasir tersendiri pada proses pengujian.

## Menyimpan perubahan ke GitHub

Setelah tampilan dan transaksi sudah diperiksa:

```powershell
git add main.py templates static Dockerfile PANDUAN_UI.md tests/test_ui.py
git --no-pager diff --staged --stat
git commit -m "feat: tambahkan antarmuka web kasir"
git push -u origin ui-kasir
```

Buat Pull Request dari `ui-kasir` ke `main` melalui GitHub. Periksa file yang
berubah sebelum menggabungkan. Paket ini tidak melakukan commit atau push
otomatis.

## File antarmuka

- `templates/index.html`: struktur halaman dan dialog.
- `static/css/kasir.css`: warna, tata letak, ukuran layar, dan cetak struk.
- `static/js/kasir.js`: interaksi keranjang, formulir, riwayat, dan permintaan API.
- `static/img/`: ikon dan ilustrasi SVG lokal.
- `main.py`: API Flask dan penyajian halaman.
- `tests/test_ui.py`: tes integrasi backend dan penyajian UI.

Dokumentasi teknis: https://flask.palletsprojects.com/en/stable/quickstart/
