
from flask import Flask, jsonify, request
from flask import render_template
from datetime import datetime


app = Flask(__name__)


# ==============================
# OOP: CLASS PENGGUNA
# ==============================
class Pengguna:
    def __init__(self, nama):
        self.__nama = nama

    @property
    def nama(self):
        return self.__nama


# ==============================
# OOP: CLASS PRODUK
# ==============================
class Produk:
    def __init__(self, kode, nama, harga, stok):
        self.__kode = kode
        self.__nama = nama
        self.__harga = harga
        self.__stok = stok

    @property
    def kode(self):
        return self.__kode

    @property
    def nama(self):
        return self.__nama

    @property
    def harga(self):
        return self.__harga

    @property
    def stok(self):
        return self.__stok

    def kurangi_stok(self, jumlah):
        self.__stok -= jumlah

    def ubah_data(self, data):
        if "nama" in data:
            self.__nama = data["nama"]
        if "harga" in data:
            self.__harga = data["harga"]
        if "stok" in data:
            self.__stok = data["stok"]

    def to_dict(self):
        return {
            "kode": self.kode,
            "nama": self.nama,
            "harga": self.harga,
            "stok": self.stok
        }


# ==============================
# OOP: CLASS KASIR (INHERITANCE)
# ==============================
class Kasir(Pengguna):
    def __init__(self, nama):
        super().__init__(nama)
        self.produk = {
            "P001": Produk("P001", "Indomie Goreng", 3500, 50),
            "P002": Produk("P002", "Aqua 600ml", 4000, 30),
            "P003": Produk("P003", "Roti Coklat", 5000, 20),
            "P004": Produk("P004", "Kopi Sachet", 2000, 40)
        }
        self.riwayat_transaksi = []

    def daftar_produk(self):
        return [p.to_dict() for p in self.produk.values()]

    def tambah_produk(self, kode, nama, harga, stok):
        if kode in self.produk:
            return False

        self.produk[kode] = Produk(kode, nama, harga, stok)
        return True

    def ubah_produk(self, kode, data):
        if kode not in self.produk:
            return False

        self.produk[kode].ubah_data(data)
        return True

    def hapus_produk(self, kode):
        if kode not in self.produk:
            return False

        del self.produk[kode]
        return True

    def buat_transaksi(self, items, pembayaran):
        # Validasi seluruh barang sebelum mengurangi stok
        daftar_item = {}
        for item in items:
            kode = item["kode"]
            jumlah = item["jumlah"]

            if kode not in self.produk:
                return None, "Produk dengan kode " + kode + " tidak ditemukan."

            daftar_item[kode] = daftar_item.get(kode, 0) + jumlah

        for kode, jumlah in daftar_item.items():
            if self.produk[kode].stok < jumlah:
                return None, "Stok produk " + kode + " tidak mencukupi."

        rincian = []
        total = 0

        for kode, jumlah in daftar_item.items():
            produk = self.produk[kode]
            subtotal = produk.harga * jumlah
            total += subtotal

            rincian.append({
                "kode": kode,
                "nama": produk.nama,
                "harga": produk.harga,
                "jumlah": jumlah,
                "subtotal": subtotal
            })

        if pembayaran < total:
            return None, "Uang pembayaran kurang dari total belanja."

        # Stok dikurangi setelah semua validasi berhasil
        for kode, jumlah in daftar_item.items():
            self.produk[kode].kurangi_stok(jumlah)

        transaksi = {
            "nomor_transaksi": "TRX-" + str(len(self.riwayat_transaksi) + 1).zfill(3),
            "tanggal": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "kasir": self.nama,
            "items": rincian,
            "total": total,
            "pembayaran": pembayaran,
            "kembalian": pembayaran - total
        }

        self.riwayat_transaksi.append(transaksi)
        return transaksi, None


# Membuat objek kasir
kasir = Kasir("Erwin Saputra")


# ==============================
# VALIDASI DATA JSON
# ==============================
def ambil_data_json():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return None

    return data


def validasi_produk(data, wajib_lengkap=True):
    if wajib_lengkap:
        kolom = ["kode", "nama", "harga", "stok"]
    else:
        kolom = list(data.keys())

    if wajib_lengkap:
        for kunci in kolom:
            if kunci not in data:
                return "Data " + kunci + " wajib diisi."

    if wajib_lengkap or "kode" in data:
        if not isinstance(data.get("kode"), str) or not data["kode"].strip():
            return "Kode produk harus berupa teks dan tidak boleh kosong."

    if wajib_lengkap or "nama" in data:
        if not isinstance(data.get("nama"), str) or not data["nama"].strip():
            return "Nama produk harus berupa teks dan tidak boleh kosong."

    for kolom_angka in ["harga", "stok"]:
        if kolom_angka in data:
            nilai = data[kolom_angka]
            if type(nilai) is not int or nilai < 0:
                return kolom_angka + " harus berupa bilangan bulat dan tidak boleh negatif."

    if not wajib_lengkap and not any(
        k in data for k in ["nama", "harga", "stok"]
    ):
        return "Minimal satu data produk harus diperbarui."

    return None


# ==============================
# REST API
# ==============================

# Halaman utama API
@app.route("/", methods=["GET"])
def beranda():
    return render_template("index.html", nama_kasir=kasir.nama)


# Informasi REST API
@app.route('/api', methods=['GET'])
def informasi_api():
    return (jsonify({'pesan': 'API Sistem Informasi Kasir Sederhana', 'status': 'Berjalan', 'endpoint': ['GET /api/produk', 'POST /api/produk', 'PUT /api/produk/<kode>', 'DELETE /api/produk/<kode>', 'GET /api/riwayat', 'POST /api/transaksi']}), 200)


# GET: Menampilkan seluruh produk
@app.route("/api/produk", methods=["GET"])
def tampilkan_produk():
    return jsonify({
        "pesan": "Data produk berhasil ditampilkan.",
        "data": kasir.daftar_produk()
    }), 200


# POST: Menambahkan produk
@app.route("/api/produk", methods=["POST"])
def tambah_produk():
    data = ambil_data_json()

    if data is None:
        return jsonify({"error": "Format JSON tidak valid."}), 400

    kesalahan = validasi_produk(data)

    if kesalahan:
        return jsonify({"error": kesalahan}), 400

    kode = data["kode"].strip()

    if kode in kasir.produk:
        return jsonify({"error": "Kode produk sudah digunakan."}), 400

    kasir.tambah_produk(
        kode,
        data["nama"].strip(),
        data["harga"],
        data["stok"]
    )

    return jsonify({
        "pesan": "Produk berhasil ditambahkan.",
        "data": kasir.produk[kode].to_dict()
    }), 201


# PUT: Memperbarui produk
@app.route("/api/produk/<kode>", methods=["PUT"])
def ubah_produk(kode):
    if kode not in kasir.produk:
        return jsonify({"error": "Produk tidak ditemukan."}), 404

    data = ambil_data_json()

    if data is None:
        return jsonify({"error": "Format JSON tidak valid."}), 400

    kesalahan = validasi_produk(data, wajib_lengkap=False)

    if kesalahan:
        return jsonify({"error": kesalahan}), 400

    if "nama" in data:
        data["nama"] = data["nama"].strip()

    kasir.ubah_produk(kode, data)

    return jsonify({
        "pesan": "Produk berhasil diperbarui.",
        "data": kasir.produk[kode].to_dict()
    }), 200


# DELETE: Menghapus produk
@app.route("/api/produk/<kode>", methods=["DELETE"])
def hapus_produk(kode):
    berhasil = kasir.hapus_produk(kode)

    if not berhasil:
        return jsonify({"error": "Produk tidak ditemukan."}), 404

    return jsonify({
        "pesan": "Produk berhasil dihapus."
    }), 200


# GET: Menampilkan riwayat transaksi
@app.route("/api/riwayat", methods=["GET"])
def tampilkan_riwayat():
    return jsonify({
        "pesan": "Riwayat transaksi berhasil ditampilkan.",
        "data": kasir.riwayat_transaksi
    }), 200


# POST: Membuat transaksi
@app.route("/api/transaksi", methods=["POST"])
def buat_transaksi():
    data = ambil_data_json()

    if data is None:
        return jsonify({"error": "Format JSON tidak valid."}), 400

    if "items" not in data or "pembayaran" not in data:
        return jsonify({
            "error": "Data items dan pembayaran wajib diisi."
        }), 400

    items = data["items"]
    pembayaran = data["pembayaran"]

    if not isinstance(items, list) or len(items) == 0:
        return jsonify({
            "error": "Items harus berupa daftar barang dan tidak boleh kosong."
        }), 400

    if type(pembayaran) is not int or pembayaran < 0:
        return jsonify({
            "error": "Pembayaran harus berupa bilangan bulat dan tidak boleh negatif."
        }), 400

    for item in items:
        if not isinstance(item, dict):
            return jsonify({"error": "Format item tidak valid."}), 400

        if "kode" not in item or "jumlah" not in item:
            return jsonify({
                "error": "Setiap item wajib memiliki kode dan jumlah."
            }), 400

        if not isinstance(item["kode"], str) or not item["kode"].strip():
            return jsonify({"error": "Kode produk tidak valid."}), 400

        if type(item["jumlah"]) is not int or item["jumlah"] <= 0:
            return jsonify({
                "error": "Jumlah produk harus berupa bilangan bulat lebih dari 0."
            }), 400

    hasil, kesalahan = kasir.buat_transaksi(items, pembayaran)

    if kesalahan:
        return jsonify({"error": kesalahan}), 400

    return jsonify({
        "pesan": "Transaksi berhasil dilakukan.",
        "data": hasil
    }), 201


# ==============================
# PENANGANAN ERROR
# ==============================
@app.errorhandler(404)
def halaman_tidak_ditemukan(error):
    return jsonify({
        "error": "Endpoint atau data yang diminta tidak ditemukan."
    }), 404


@app.errorhandler(405)
def metode_tidak_diizinkan(error):
    return jsonify({
        "error": "Metode HTTP tidak diizinkan untuk endpoint ini."
    }), 405


@app.errorhandler(500)
def kesalahan_server(error):
    return jsonify({
        "error": "Terjadi kesalahan pada server."
    }), 500


# ==============================
# MENJALANKAN SERVER
# ==============================
if __name__ == "__main__":
    app.run(host='0.0.0.0', port=5000, debug=False)
