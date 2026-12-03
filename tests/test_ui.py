"""Uji integrasi antarmuka web dan kontrak API yang dipakai antarmuka."""

import unittest

import main


class IntegrasiKasirTest(unittest.TestCase):
    def setUp(self):
        self.kasir_sebelumnya = main.kasir
        self.testing_sebelumnya = main.app.testing
        main.kasir = main.Kasir("Erwin Saputra")
        main.app.testing = True
        self.client = main.app.test_client()

    def tearDown(self):
        main.kasir = self.kasir_sebelumnya
        main.app.testing = self.testing_sebelumnya

    def produk(self):
        return self.client.get("/api/produk").get_json()["data"]

    def riwayat(self):
        return self.client.get("/api/riwayat").get_json()["data"]

    def test_beranda_html_dan_informasi_api_terpisah(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.mimetype, "text/html")
        html = response.get_data(as_text=True)
        self.assertIn("product-grid", html)
        self.assertIn("kasir.css", html)
        self.assertIn("kasir.js", html)
        self.assertIn("Erwin Saputra", html)

        response = self.client.get("/api")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.mimetype, "application/json")
        self.assertIn("POST /api/transaksi", response.get_json()["endpoint"])

    def test_aset_tampilan_dapat_diakses(self):
        for path, expected_type in [
            ("/static/css/kasir.css", "text/css"),
            ("/static/js/kasir.js", "javascript"),
            ("/static/img/product-noodles.svg", "image/svg+xml"),
        ]:
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertIn(expected_type, response.mimetype)
                self.assertGreater(len(response.data), 0)
                response.close()

    def test_produk_dapat_ditambah_diubah_dan_dihapus(self):
        data = {"kode": "P005", "nama": "Teh Botol", "harga": 6000, "stok": 12}
        response = self.client.post("/api/produk", json=data)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.get_json()["data"], data)
        self.assertIn(data, self.produk())

        response = self.client.put(
            "/api/produk/P005", json={"nama": "Teh Botol Dingin", "harga": 6500, "stok": 10}
        )
        self.assertEqual(response.status_code, 200)
        updated = response.get_json()["data"]
        self.assertEqual(updated["kode"], "P005")
        self.assertEqual(updated["nama"], "Teh Botol Dingin")
        self.assertEqual(updated["harga"], 6500)
        self.assertEqual(updated["stok"], 10)
        self.assertIn(updated, self.produk())

        self.assertEqual(self.client.delete("/api/produk/P005").status_code, 200)
        self.assertNotIn("P005", {item["kode"] for item in self.produk()})

    def test_transaksi_berhasil_mengubah_stok_dan_riwayat(self):
        response = self.client.post("/api/transaksi", json={
            "items": [{"kode": "P001", "jumlah": 2}, {"kode": "P002", "jumlah": 1}],
            "pembayaran": 20000,
        })
        self.assertEqual(response.status_code, 201)
        transaksi = response.get_json()["data"]
        self.assertEqual(transaksi["total"], 11000)
        self.assertEqual(transaksi["pembayaran"], 20000)
        self.assertEqual(transaksi["kembalian"], 9000)
        self.assertEqual(transaksi["nomor_transaksi"], "TRX-001")
        stok = {item["kode"]: item["stok"] for item in self.produk()}
        self.assertEqual(stok["P001"], 48)
        self.assertEqual(stok["P002"], 29)
        self.assertEqual(self.riwayat(), [transaksi])

    def test_pembayaran_kurang_tidak_mengubah_data(self):
        produk_sebelum = self.produk()
        riwayat_sebelum = self.riwayat()
        response = self.client.post("/api/transaksi", json={
            "items": [{"kode": "P001", "jumlah": 1}],
            "pembayaran": 1000,
        })
        self.assertEqual(response.status_code, 400)
        self.assertIn("kurang", response.get_json()["error"])
        self.assertEqual(self.produk(), produk_sebelum)
        self.assertEqual(self.riwayat(), riwayat_sebelum)

    def test_stok_tidak_cukup_tidak_mengubah_data(self):
        produk_sebelum = self.produk()
        response = self.client.post("/api/transaksi", json={
            "items": [{"kode": "P001", "jumlah": 51}],
            "pembayaran": 1000000,
        })
        self.assertEqual(response.status_code, 400)
        self.assertIn("Stok", response.get_json()["error"])
        self.assertEqual(self.produk(), produk_sebelum)
        self.assertEqual(self.riwayat(), [])

    def test_endpoint_tidak_ada_menghasilkan_json_404(self):
        response = self.client.get("/api/tidak-ada")
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.mimetype, "application/json")
        self.assertIn("error", response.get_json())


if __name__ == "__main__":
    unittest.main()
