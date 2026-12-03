# Catatan untuk dosen saya (Bapak Wawan Gunawan)
Saya mengalami masalah pada laptop saya ,sehingga saya harus mengerjakan tugas tersebut di Laptop Temen saya dengan cara Github Colaborasi, Jadi saya git push di laptop saya dan saya git pull di laptop temen saya sampai saya selesai mengerjakan tugas ini, atas perhatian bapak saya ucapkan terima kasih
# NAMA : Erwin Saputra
# NPM  : 2371020069
# SISTEM INFORMASI KASIR SEDERHANA

# Link video Google drive
https://drive.google.com/file/d/1fRPXl9V6YI61UgKKTZVxyIiViIgEJ4RC/view?usp=sharing

Aplikasi Sistem Informasi Kasir Sederhana menggunakan bahasa pemrograman Python dan framework Flask.

## Deskripsi Proyek

Aplikasi ini dibuat untuk membantu proses transaksi penjualan barang, pengelolaan produk, perhitungan pembayaran, dan pencatatan riwayat transaksi.

Proyek ini dibuat sebagai tugas proyek pemrograman dengan penerapan fundamental Python, Object-Oriented Programming (OOP), REST API, JSON, dan Error Handling.

## Fitur Aplikasi

1. Menampilkan daftar produk.
2. Menambahkan produk baru.
3. Mengubah data produk.
4. Menghapus produk.
5. Melakukan transaksi penjualan.
6. Menghitung total pembayaran.
7. Menghitung uang kembalian.
8. Memeriksa ketersediaan stok.
9. Menampilkan riwayat transaksi.

## Teknologi yang Digunakan

- Python
- Flask
- REST API
- JSON
- Git
- GitHub

## Konsep Pemrograman

Aplikasi ini menerapkan:

- Variabel dan tipe data
- Percabangan (if-else)
- Perulangan (for dan while)
- Function
- List dan Dictionary
- Object-Oriented Programming (OOP)
- Encapsulation
- Inheritance
- Error Handling

## Struktur Proyek

```text
kasir-sederhana/
├── main.py
├── requirements.txt
├── .gitignore
└── README.md
```

## Cara Instalasi

1. Clone repository:

```bash
git clone https://github.com/erwinsap567/sistem-informasi-kasir.git
```

2. Masuk ke folder proyek:

```bash
cd sistem-informasi-kasir
```

3. Instal library:

```bash
pip install -r requirements.txt
```

4. Jalankan aplikasi:

```bash
python main.py
```

## REST API Endpoints

| Method | Endpoint | Fungsi |
|---|---|---|
| GET | /api/produk | Melihat daftar produk |
| POST | /api/produk | Menambahkan produk |
| PUT | /api/produk/{kode} | Mengubah produk |
| DELETE | /api/produk/{kode} | Menghapus produk |
| GET | /api/riwayat | Melihat riwayat transaksi |
| POST | /api/transaksi | Membuat transaksi |

Server berjalan pada:

http://127.0.0.1:5000

## Contoh JSON Transaksi

```json
{
  "items": [
    {
      "kode": "P001",
      "jumlah": 2
    }
  ],
  "pembayaran": 10000
}
```

## Catatan

Data produk dan riwayat transaksi saat ini disimpan sementara di memori aplikasi. Data akan kembali ke kondisi awal ketika server dimatikan.

## Pengembang

Nama: Erwin Saputra

Repository GitHub:

https://github.com/erwinsap567/sistem-informasi-kasir

## Tujuan Proyek

Proyek ini dibuat untuk memenuhi tugas proyek pemrograman sekaligus menerapkan konsep pemrograman Python, OOP, REST API, dan pengelolaan kode menggunakan GitHub.

## Menjalankan dengan Docker

### Persiapan

Pastikan Docker Desktop sudah berjalan.
Buka terminal di folder proyek yang berisi Dockerfile.

### Membuat image

```powershell
docker build -t sistem-informasi-kasir:1.0 .
```

### Membuat dan menjalankan container pertama kali

Pastikan port 5000 belum digunakan aplikasi lain, lalu jalankan:

```powershell
docker run -d --name kasir-container -p 5000:5000 sistem-informasi-kasir:1.0
```

### Memeriksa container

```powershell
docker ps -a --filter "name=kasir-container"
```

Jika statusnya `Up`, aplikasi sedang berjalan.

Jika container sudah ada tetapi statusnya `Exited`, jalankan:

```powershell
docker start kasir-container
```

### Mengakses API

Buka [daftar produk](http://localhost:5000/api/produk) di browser.

### Melihat log aplikasi

```powershell
docker logs --tail 30 kasir-container
```

### Menghentikan container

```powershell
docker stop kasir-container
```


### Catatan penyimpanan

Data aplikasi disimpan sementara di memori. Perubahan produk,
stok, dan riwayat transaksi akan kembali ke kondisi awal saat
aplikasi dimulai ulang.
