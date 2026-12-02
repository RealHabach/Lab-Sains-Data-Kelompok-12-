# Gojek Competitive Intelligence Dashboard

Dashboard analisis kompetitor (**Gojek vs Grab & Maxim**) dari sudut pandang strategis **Gojek**, dibangun dari dataset 1.338 ulasan terlabeli (`dataset_analyzed.csv`).

## Struktur File (Siap Deploy ke Netlify)
- `index.html` — Struktur utama dashboard
- `styles.css` — Desain editorial modern (Mode Terang & Gelap)
- `app.js` — Logika analitik dinamis, visualisasi Chart.js, ekspor/impor CSV, dan penjelajah ulasan
- `data.js` — Seluruh 1.338 baris ulasan terlabeli yang telah diindeks tema dan sinyal kompetitornya
- `netlify.toml` — Konfigurasi publish & header keamanan Netlify

## Cara Deploy ke Netlify (2 Opsi Mudah)
1. **Netlify Drop (Tanpa Git / Tanpa Build):**
   - Buka https://app.netlify.com/drop
   - Tarik & lepas (*drag-and-drop*) seluruh folder `gojek-competitor-dashboard` ini ke halaman tersebut.
   - Dalam beberapa detik, dashboard langsung online dengan URL HTTPS.
2. **Via GitHub + Netlify:**
   - Upload isi folder ini ke repositori GitHub.
   - Di Netlify pilih **Add new site → Import an existing project**, hubungkan repo, biarkan *Build command* kosong dan *Publish directory* `.` (otomatis terbaca dari `netlify.toml`).
