# XYSOLAR — Explore the Universe

Website astronomi statis dengan 10 galaksi nyata, katalog pilihan objek Tata Surya, pencarian, filter, detail, visual kosmik, support/donasi, dan admin console tersembunyi.

## Deploy
Import repository ini ke Vercel. Framework Preset: **Other**. Build Command kosong, Output Directory `.`.

## Aktifkan admin (wajib di Vercel)
Tambahkan Environment Variables berikut pada Project → Settings → Environment Variables:
- `ADMIN_USERNAME`: username admin (opsional; default `rayy`).\n- `ADMIN_PASSWORD`: password admin kuat pilihan pemilik; masukkan sendiri di Vercel, jangan simpan di GitHub.
- `ADMIN_SESSION_SECRET`: secret acak minimal 32 karakter.
- `GITHUB_TOKEN`: Fine-grained GitHub token untuk repository ini saja, permission **Contents: Read and write**.

Redeploy setelah menyimpan variables. Buka `/xy-admin.html`. Panel memakai cookie HttpOnly + HMAC; token GitHub dan password tidak ditanam dalam frontend. GitHub Pages saja tidak mendukung fungsi admin server ini; gunakan Vercel.

Panel mengubah link support/donasi, deskripsi, teks, dan pengumuman dengan commit ke `site-config.json`. Masukkan URL HTTPS Saweria/Socialbuzz milikmu lewat panel.

## Data & akurasi
10 galaksi adalah objek nyata: Milky Way, Andromeda, Triangulum, Large Magellanic Cloud, Small Magellanic Cloud, Whirlpool, Sombrero, Pinwheel, Black Eye, Cartwheel. Katalog planet/bulan/objek saat ini adalah pilihan objek terverifikasi, bukan inventaris lengkap setiap galaksi. Tidak ada planet ekstragalaksi yang dikarang sebagai fakta. Ilustrasi bukan peta skala presisi.

Sumber: [NASA Science](https://science.nasa.gov/), [NASA Images](https://images.nasa.gov/), [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/), [SIMBAD](https://simbad.cds.unistra.fr/), [ESA](https://www.esa.int/).
