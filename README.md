# XYSOLAR — Explore the Universe

Website astronomi statis dengan 10 galaksi nyata, katalog pilihan objek astronomi, pencarian, filter, detail, visual kosmik, dan support/donasi.

## Hosting
Import repository ini ke Vercel. Framework Preset: **Other**. Build Command kosong, Output Directory `.`. Vercel hanya digunakan untuk menyajikan file statis.

## Mengelola website
Buka `/xy-admin.html` atau edit [site-config.json](https://github.com/rayy-creator/xysolar/edit/main/site-config.json) langsung di GitHub. GitHub akan meminta autentikasi akun pemilik sebelum menerima commit. Setelah commit, Vercel akan melakukan deployment otomatis.

**Catatan:** karena proyek ini tanpa backend, tidak ada login admin mandiri di halaman website. Jangan menyimpan password atau GitHub Token di file frontend/repository. Keamanan edit diatur oleh autentikasi dan izin akun GitHub.

Konfigurasi yang dapat diubah:
- `supportUrl`: URL HTTPS donasi/support.
- `supportDescription`: deskripsi bagian support.
- `supportText`: teks bantuan.
- `announcement`: pengumuman di website.

## Data & akurasi
10 galaksi yang ditampilkan adalah objek nyata: Milky Way, Andromeda, Triangulum, Large Magellanic Cloud, Small Magellanic Cloud, Whirlpool, Sombrero, Pinwheel, Black Eye, dan Cartwheel. Katalog objek saat ini adalah pilihan terkurasi, bukan inventaris lengkap seluruh objek di 10 galaksi. Tidak ada planet ekstragalaksi yang dikarang sebagai fakta. Ilustrasi bukan peta skala presisi.

Sumber: [NASA Science](https://science.nasa.gov/), [NASA Images](https://images.nasa.gov/), [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/), [SIMBAD](https://simbad.cds.unistra.fr/), [ESA](https://www.esa.int/).
