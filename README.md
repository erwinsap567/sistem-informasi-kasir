
# SISTEM INFORMASI KASIR SEDERHANA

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
