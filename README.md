# TalentaLens ATS — AI-Assisted Applicant Tracking System

TalentaLens ATS merupakan aplikasi **Applicant Tracking System (ATS)** berbasis web yang membantu proses rekrutmen dengan memanfaatkan AI untuk menganalisis kecocokan CV kandidat terhadap persyaratan lowongan pekerjaan.

Sistem memiliki dua antarmuka terpisah berdasarkan route:

- **Portal Kandidat (`/jobs`, `/jobs/:id`)**: Kandidat dapat melihat daftar lowongan, membaca deskripsi dan persyaratan pekerjaan (`must` dan `nice`), serta mengirim lamaran dengan mengunggah CV dalam format PDF. Hasil evaluasi AI tidak ditampilkan kepada kandidat.
- **Portal HR (`/hr`, `/hr/jobs/new`, `/hr/jobs/:id`, `/hr/applications/:id`)**: HR dapat membuat lowongan, melihat daftar kandidat berdasarkan skor kecocokan, memfilter status lamaran, melihat bukti kecocokan setiap requirement, mengubah status kandidat (`new` menjadi `shortlisted` atau `rejected`), serta menjalankan ulang analisis AI apabila sebelumnya gagal.

Skor kecocokan 0–100 dan penilaian persyaratan merupakan hasil bantuan AI, bukan keputusan otomatis atau jaminan akurasi. HR harus memeriksa CV asli dan bukti yang ditampilkan sebelum mengambil keputusan. Model AI yang digunakan untuk analisis tersimpan bersama hasilnya untuk membantu peninjauan.

## Stack Teknologi

| Bagian | Teknologi |
|---|---|
| Frontend | Next.js (App Router), TypeScript, Tailwind CSS |
| Backend | Hono, TypeScript |
| Validasi API | Zod, @hono/zod-validator |
| Database | SQLite |
| ORM | Drizzle ORM |
| Database Driver | better-sqlite3 |
| AI / LLM | Google Gemini API |
| AI SDK | @google/genai |
| PDF Extraction | unpdf |
| Testing | Unit Test & Integration Test |
| Containerization | Docker & Docker Compose |

---

## 1. Persiapan Sebelum Menjalankan Project

Sebelum menjalankan aplikasi, pastikan perangkat sudah memiliki beberapa kebutuhan berikut.

### 1.1 Software yang Dibutuhkan

1. **Node.js versi 22.18 atau lebih baru**

   Download melalui: https://nodejs.org/

   Periksa instalasi melalui terminal:

   ```bash
   node -v
   npm -v
   ```

   Pastikan versi Node.js minimal `v22.18.0`.

2. **Visual Studio Code**

   Download melalui: https://code.visualstudio.com/

   Digunakan untuk membuka folder project, mengedit kode, mengelola file, dan menjalankan terminal.

3. **Git**

   Download melalui: https://git-scm.com/

   Periksa instalasi:

   ```bash
   git --version
   ```

4. **Google AI Studio API Key**

   Digunakan untuk menghubungkan aplikasi dengan Google Gemini API.

   Website: https://aistudio.google.com/

5. **Docker Desktop (Opsional)**

   Digunakan apabila ingin menjalankan aplikasi menggunakan container Docker.

   Download: https://www.docker.com/products/docker-desktop/

### 1.2 Struktur Folder Project

Setelah repository berhasil diunduh, gambaran struktur project adalah sebagai berikut:

```text
talentalens-ats/
│
├── dataset/
│   ├── cvs/
│   │   ├── sample-1.pdf
│   │   ├── sample-2.pdf
│   │   └── ...
│   │
│   └── jobs.json
│
├── src/
│   ├── app/
│   │   ├── jobs/
│   │   ├── hr/
│   │   └── ...
│   │
│   ├── db/
│   │   └── schema.ts
│   │
│   ├── lib/
│   │   └── ats-logic.ts
│   │
│   └── server/
│       ├── api.ts
│       ├── ai.ts
│       ├── pdf.ts
│       └── standalone.ts
│
├── data/
│   └── ats.db
│
├── .env.example
├── .env
├── .gitignore
├── docker-compose.yml
├── Dockerfile
├── drizzle.config.ts
├── package.json
├── package-lock.json
├── server.ts
└── README.md
```

Catatan: Struktur di atas merupakan gambaran komponen utama. File dan folder lainnya mengikuti implementasi repository.

---

## 2. Cara Menjalankan Project dari Nol (Windows / VS Code)

Bagian ini menjelaskan proses menjalankan aplikasi mulai dari mengunduh repository hingga aplikasi dapat diakses melalui browser.

### Langkah 1 — Download Repository dari GitHub

Buka terminal PowerShell atau CMD, kemudian jalankan:

```bash
git clone <url-repository-github-anda>
```

Masuk ke folder project:

```bash
cd talentalens-ats
```

Jika repository menggunakan nama folder berbeda, sesuaikan perintah `cd` dengan nama folder tersebut.

Alternatif lainnya adalah mengunduh repository melalui GitHub:

1. Buka halaman repository GitHub.
2. Klik tombol **Code**.
3. Pilih **Download ZIP**.
4. Ekstrak file ZIP.
5. Buka folder project hasil ekstraksi.

### Langkah 2 — Buka Project di Visual Studio Code

Dari terminal yang sudah berada di folder project, jalankan:

```bash
code .
```

Jika perintah tersebut tidak tersedia, buka Visual Studio Code secara manual:

1. Jalankan Visual Studio Code.
2. Pilih **File → Open Folder**.
3. Pilih folder `talentalens-ats`.
4. Tunggu sampai seluruh file project muncul pada Explorer.

### Langkah 3 — Install Dependency

Buka terminal di Visual Studio Code melalui:

**Terminal → New Terminal**

Pastikan terminal berada di direktori utama project.

Jalankan:

```bash
npm install
```

Perintah tersebut akan membaca `package.json` dan menginstal seluruh dependency yang diperlukan, termasuk Next.js, Hono, Drizzle ORM, SQLite, Gemini SDK, dan library pendukung lainnya.

Tunggu sampai proses instalasi selesai.

Jika berhasil, folder `node_modules` akan terbentuk secara otomatis.

**Penting:** Jangan menghapus atau mengubah `package-lock.json` tanpa alasan karena file tersebut membantu menjaga konsistensi versi dependency.

### Langkah 4 — Membuat API Key Google Gemini

Aplikasi menggunakan Google Gemini untuk melakukan analisis CV kandidat.

Ikuti langkah berikut:

1. Buka https://aistudio.google.com/
2. Login menggunakan akun Google.
3. Buka menu untuk membuat API Key.
4. Pilih atau buat Google Cloud Project apabila diminta.
5. Generate API Key.
6. Salin API Key yang sudah dibuat.

Simpan API Key tersebut karena akan digunakan pada konfigurasi environment.

Jangan membagikan API Key kepada orang lain atau memasukkannya langsung ke dalam source code frontend.

### Langkah 5 — Membuat File Environment `.env`

Pada folder utama project, cari file:

```text
.env.example
```

Buat salinannya dengan nama:

```text
.env
```

Untuk Windows PowerShell, gunakan:

```powershell
Copy-Item .env.example .env
```

Alternatifnya, buat file `.env` secara manual melalui Visual Studio Code.

Buka file `.env`, kemudian sesuaikan konfigurasi berikut:

```ini
GEMINI_API_KEY=masukkan_api_key_gemini_di_sini
GEMINI_MODEL=gemini-4-hydrogen
DATABASE_URL=./data/ats.db
PORT=3000
```

Keterangan:

| Variabel | Fungsi |
|---|---|
| `GEMINI_API_KEY` | API Key untuk mengakses Google Gemini |
| `GEMINI_MODEL` | Model Gemini yang digunakan untuk analisis CV |
| `DATABASE_URL` | Lokasi penyimpanan database SQLite |
| `PORT` | Port aplikasi saat dijalankan |

`GEMINI_MODEL` bersifat opsional dan menggunakan `gemini-4-hydrogen` apabila tidak ditentukan. Model ini menggunakan thinking level `low`; model cadangan menyesuaikan thinking level yang didukung. Analisis dijalankan satu per satu untuk mengurangi lonjakan permintaan. Jika layanan padat atau model lambat, implementasi beralih ke model cadangan dan mengulang permintaan dengan jeda bertahap.

Untuk pengujian lokal, model dapat diubah sesuai model yang tersedia pada akun Google AI Studio, misalnya:

```ini
GEMINI_MODEL=gemini-4-hydrogen
```

Gunakan nama model yang benar-benar tersedia dan didukung oleh API.

**Perhatian:**

- Jangan menggunakan tanda kutip pada nilai environment kecuali memang diperlukan.
- Jangan mengunggah file `.env` ke GitHub.
- Pastikan `.env` sudah masuk ke `.gitignore`.
- Jangan memasukkan API Key Gemini ke dalam file frontend atau variabel environment publik seperti `NEXT_PUBLIC_*`.

### Langkah 6 — Menjalankan Aplikasi

Setelah dependency berhasil diinstal dan file `.env` selesai dikonfigurasi, jalankan:

```bash
npm run dev
```

Tunggu hingga terminal menampilkan informasi bahwa server sudah berjalan.

Buka browser dan akses:

```text
http://localhost:3000
```

Untuk langsung membuka halaman tertentu:

**Portal Kandidat:**

```text
http://localhost:3000/jobs
```

**Portal HR:**

```text
http://localhost:3000/hr
```

**Halaman Pembuatan Lowongan:**

```text
http://localhost:3000/hr/jobs/new
```

Apabila aplikasi berhasil dijalankan, halaman utama TalentaLens ATS akan tampil di browser.

Untuk menghentikan server, tekan:

```text
Ctrl + C
```

pada terminal yang sedang menjalankan aplikasi.

---

## 3. Bootstrap Database dan Data Awal

TalentaLens ATS menggunakan SQLite dengan Drizzle ORM sebagai pengelola database.

Pada saat aplikasi pertama kali dijalankan, sistem melakukan bootstrap tabel database secara otomatis.

Database secara default disimpan pada:

```text
data/ats.db
```

Apabila database masih kosong, sistem juga melakukan seed data awal berupa:

- 2 lowongan pekerjaan dari `dataset/jobs.json`.
- 8 CV PDF sampel dari folder `dataset/cvs/`.

Data tersebut digunakan untuk membantu pengujian fitur ATS tanpa harus membuat seluruh data secara manual.

### Tabel Database

Terdapat tiga tabel utama:

**1. jobs**

Menyimpan informasi lowongan pekerjaan, seperti judul, deskripsi, dan informasi pekerjaan lainnya.

**2. job_requirements**

Menyimpan persyaratan lowongan yang dibedakan menjadi:

- `must`: Persyaratan utama yang wajib diperhatikan.
- `nice`: Persyaratan tambahan yang menjadi nilai lebih.

**3. applications**

Menyimpan informasi lamaran kandidat, seperti:

- Informasi kandidat.
- Teks CV hasil ekstraksi PDF (`cv_text`).
- Status lamaran.
- Status analisis AI.
- Skor kecocokan.
- Ringkasan hasil analisis.
- Profil kandidat dalam format JSON.
- Bukti penilaian setiap requirement.
- Pesan error apabila analisis gagal.

---

## 4. Cara Menggunakan Aplikasi

### 4.1 Portal Kandidat

Akses:

```text
http://localhost:3000/jobs
```

Langkah penggunaan:

1. Buka halaman daftar lowongan pekerjaan.
2. Pilih lowongan yang ingin dilamar.
3. Buka detail lowongan.
4. Pelajari deskripsi dan persyaratan pekerjaan.
5. Isi informasi kandidat pada formulir lamaran.
6. Unggah CV dengan format PDF.
7. Kirim lamaran.
8. Sistem memvalidasi file dan mengekstrak teks CV.
9. Lamaran disimpan ke database sebelum proses analisis AI dijalankan.

Kandidat tidak dapat melihat skor kecocokan, evaluasi requirement, maupun hasil analisis internal HR.

### 4.2 Portal HR

Akses:

```text
http://localhost:3000/hr
```

Fitur yang tersedia:

**1. Dashboard HR**

Melihat daftar lowongan pekerjaan dan informasi lamaran kandidat.

**2. Membuat Lowongan Baru**

Akses:

```text
http://localhost:3000/hr/jobs/new
```

HR dapat membuat lowongan baru dengan mengisi informasi pekerjaan dan menentukan persyaratan utama (`must`) serta tambahan (`nice`).

**3. Melihat Kandidat**

Pilih salah satu lowongan untuk melihat kandidat yang telah mengirimkan lamaran.

Daftar kandidat diurutkan berdasarkan skor kecocokan.

**4. Filter Status Lamaran**

HR dapat memfilter kandidat berdasarkan status lamaran yang tersedia.

**5. Detail Analisis Kandidat**

HR dapat melihat informasi kandidat, ringkasan hasil analisis AI, skor kecocokan, serta tabel bukti untuk setiap requirement.

**6. Mengubah Status Kandidat**

Status lamaran dapat diubah melalui alur:

```text
new
 ├── shortlisted
 └── rejected
```

**7. Menjalankan Ulang Analisis AI**

Jika analisis sebelumnya gagal, HR dapat menjalankan ulang proses analisis tanpa meminta kandidat mengunggah CV kembali.

---

## 5. Alur Analisis CV Menggunakan AI

Proses analisis CV dilakukan melalui beberapa tahapan.

1. Kandidat mengunggah CV dalam format PDF.
2. Backend memvalidasi ekstensi file, MIME type, ukuran maksimal 5 MB, dan magic bytes `%PDF-`.
3. Library `unpdf` digunakan untuk mengekstrak teks dari PDF.
4. Sistem memeriksa apakah teks hasil ekstraksi memenuhi kriteria minimum.
5. Apabila dokumen valid, data lamaran disimpan ke SQLite.
6. Backend mengirimkan teks CV dan requirement pekerjaan ke Google Gemini API.
7. Gemini melakukan evaluasi kecocokan kandidat berdasarkan persyaratan lowongan.
8. Hasil analisis dikembalikan dalam format terstruktur menggunakan `responseSchema`.
9. Backend melakukan validasi ulang hasil analisis menggunakan Zod dan guardrail skor.
10. Hasil analisis disimpan ke database.
11. HR dapat melihat skor, ringkasan, profil kandidat, dan bukti kecocokan setiap requirement.

### Status Analisis

| Status | Keterangan |
|---|---|
| `pending` | Analisis sedang menunggu atau diproses |
| `completed` | Analisis berhasil diselesaikan |
| `failed` | Analisis mengalami kegagalan |

Apabila Gemini mengalami timeout, rate limit, atau error, lamaran tetap tersimpan di database.

Backend menerapkan timeout 25 detik untuk setiap percobaan dan retry eksponensial hingga 3 kali sesuai implementasi.

### Keamanan Analisis AI

Untuk mengurangi risiko prompt injection, sistem menerapkan beberapa mekanisme:

- Teks CV ditempatkan dalam delimiter `<candidate_cv_data>`.
- Instruksi sistem meminta model mengabaikan perintah manipulasi skor yang terdapat di dalam CV.
- Hasil keluaran Gemini divalidasi kembali menggunakan Zod.
- Guardrail skor diterapkan melalui `parseAndValidateAnalysisOutput`.

---

## 6. Menjalankan Unit Test dan Integration Test

TalentaLens ATS menyediakan pengujian otomatis untuk memeriksa fungsi utama aplikasi.

Jalankan perintah berikut pada terminal:

```bash
npm test
```

Pengujian mencakup beberapa bagian:

- Validasi file PDF.
- Validasi input menggunakan Zod.
- Logika dan kalibrasi skor ATS.
- Endpoint API menggunakan Hono.
- Proses lamaran kandidat.
- Proses pengelolaan lowongan dan lamaran HR.

Pengujian endpoint Hono dapat dilakukan menggunakan `app.request()` sehingga tidak harus menjalankan server melalui port TCP.

Apabila pengujian gagal, periksa pesan error yang muncul pada terminal untuk mengetahui bagian yang perlu diperbaiki.

---

## 7. Build dan Production Start

Selain development mode, aplikasi juga dapat dijalankan dalam production mode.

### Langkah 1 — Build Aplikasi

Jalankan:

```bash
npm run build
```

Perintah ini melakukan proses kompilasi dan build aplikasi untuk kebutuhan production.

Pastikan tidak terdapat error selama proses build.

### Langkah 2 — Menjalankan Production Server

Setelah build berhasil, jalankan:

```bash
npm start
```

Aplikasi dapat diakses melalui:

```text
http://localhost:3000
```

Pastikan file `.env` sudah dikonfigurasi dengan benar sebelum menjalankan production server.

---

## 8. Menjalankan Project Menggunakan Docker (Opsional)

Selain menjalankan aplikasi secara lokal, TalentaLens ATS juga mendukung Docker dan Docker Compose.

### Persiapan

Pastikan:

- Docker Desktop sudah terinstal.
- Docker Engine dalam keadaan aktif.
- Docker Compose tersedia.
- File `.env` sudah dibuat dari `.env.example` dan berisi API Key Gemini yang valid.

Jika belum memiliki `.env`, buat dari PowerShell:

```powershell
Copy-Item .env.example .env
```

Isi `GEMINI_API_KEY` di `.env` dengan API key Anda. Simpan key hanya di file `.env` lokal; jangan masukkan API key asli ke README atau unggah file `.env` ke GitHub.

Docker menggunakan SQLite lokal di volume `ats_data` secara default. Variabel `TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN` yang mungkin sudah dipakai untuk deployment tidak otomatis digunakan oleh Docker lokal. Jika memang ingin Docker terhubung ke database Turso, isi `DOCKER_TURSO_DATABASE_URL` dan `DOCKER_TURSO_AUTH_TOKEN` di `.env`; jika tidak, biarkan kosong.

### Langkah 1 — Menjalankan Pertama Kali

Pastikan Docker Desktop sudah terbuka dan status Docker Engine menunjukkan **Running**. Buka PowerShell di direktori utama repository, lalu jalankan:

```powershell
docker compose up --build -d
```

Perintah tersebut membangun image frontend dan backend, membuat jaringan Docker, lalu menjalankan keduanya di latar belakang. Compose menunggu health check backend berhasil sebelum menyalakan frontend. Database disimpan di named volume `ats_data`.

### Langkah 2 — Menjalankan Lagi di Hari Berikutnya

Setiap kali ingin menyalakan aplikasi, pastikan Docker Desktop berjalan, buka PowerShell pada folder project, lalu jalankan:

```powershell
docker compose up -d
```

Jika ada perubahan kode baru dari GitHub, ambil perubahan dan build ulang:

```powershell
git pull
docker compose up --build -d
```

### Langkah 3 — Memastikan Frontend dan Backend Terhubung

Periksa status kedua container:

```powershell
docker compose ps
```

Tunggu sampai kolom status menunjukkan `healthy` untuk backend dan frontend. Jika status belum sehat, lihat log dengan langkah pada bagian berikutnya.

**Frontend:**

```text
http://localhost:3000
```

**Backend health check:**

```text
http://localhost:3001/api/health
```

Health check backend akan menampilkan JSON dengan `"ok": true`. Frontend berkomunikasi dengan backend melalui jaringan internal Docker pada `http://backend:8787`; port `3001` disediakan untuk pemeriksaan dari browser host.

> Jangan jalankan `npm run dev` bersamaan dengan frontend Docker. Keduanya memakai port 3000. Untuk berpindah ke mode lokal, hentikan Docker terlebih dahulu.

`localhost` hanya tersedia saat komputer, Docker Desktop, dan container menyala. Jika komputer atau container mati, aplikasi lokal tidak dapat diakses. Agar tetap tersedia saat komputer mati, gunakan deployment online.

### Langkah 4 — Melihat Output di Terminal

Untuk mengikuti log frontend dan backend:

```powershell
docker compose logs -f
```

Untuk melihat satu service saja:

```powershell
docker compose logs -f frontend
docker compose logs -f backend
```

Tekan `Ctrl+C` untuk berhenti mengikuti log; container tetap berjalan.

Jika tidak ada output karena container belum berjalan, jalankan `docker compose up -d`, lalu ulangi perintah log.

### Langkah 5 — Restart dan Menghentikan Aplikasi

Restart kedua service:

```powershell
docker compose restart
```

Hentikan sementara container dan jaringan tetap tersedia:

```powershell
docker compose stop
```

Nyalakan kembali container yang dihentikan:

```powershell
docker compose start
```

Atau hentikan sekaligus hapus container dan jaringan (database tetap tersimpan):

```powershell
docker compose down
```

Untuk menjalankan lagi setelah `down`, gunakan `docker compose up -d`. Jangan jalankan `docker compose down -v` jika ingin mempertahankan database; opsi `-v` menghapus volume `ats_data`.

Lokasi database di dalam container adalah `/app/data/ats.db`.

---

## 9. Troubleshooting (Mengatasi Masalah)

Berikut beberapa masalah yang mungkin muncul saat proses instalasi maupun penggunaan aplikasi.

### 9.1 Node.js Tidak Dikenali

Contoh error:

```text
node is not recognized as an internal or external command
```

Solusi:

1. Pastikan Node.js sudah terinstal.
2. Tutup dan buka kembali terminal.
3. Periksa instalasi dengan `node -v`.
4. Jika masih gagal, periksa konfigurasi PATH Windows.

### 9.2 Dependency Gagal Diinstal

Contoh masalah:

```text
npm install failed
```

Solusi:

1. Periksa koneksi internet.
2. Pastikan versi Node.js sudah sesuai.
3. Pastikan `package.json` dan `package-lock.json` tersedia.
4. Periksa pesan error dependency, khususnya `better-sqlite3`.

Apabila `better-sqlite3` harus dikompilasi dari source karena binary prebuilt tidak tersedia, lingkungan Windows mungkin membutuhkan Visual Studio Build Tools dengan C++ build tools serta Python 3.

### 9.3 API Key Gemini Tidak Valid

Contoh error:

```text
API key not valid
```

Solusi:

1. Periksa nilai `GEMINI_API_KEY` di file `.env`.
2. Pastikan tidak ada spasi tambahan.
3. Pastikan API Key berasal dari Google AI Studio.
4. Periksa apakah API Key masih aktif dan memiliki akses API.
5. Restart server setelah mengubah `.env`.

### 9.4 Model Gemini Tidak Tersedia

Jika model yang digunakan tidak tersedia atau tidak didukung, periksa konfigurasi `GEMINI_MODEL`.

Gunakan nama model yang tersedia di Google AI Studio dan sesuai dengan API yang digunakan.

### 9.5 Port 3000 Sudah Digunakan

Contoh error:

```text
Port 3000 is already in use
```

Port 3000 dipakai frontend Docker maupun server lokal `npm run dev`; jalankan salah satu mode pada satu waktu.

Solusi:

1. Jika terminal sedang menjalankan `npm run dev`, tekan `Ctrl+C` di terminal tersebut sebelum menyalakan Docker.
2. Jika ingin berpindah dari Docker ke server lokal, jalankan `docker compose down` terlebih dahulu.
3. Jalankan `docker compose ps` untuk melihat container dan port yang sedang dipakai.
4. Jika Docker tetap melaporkan port 3000 terpakai padahal frontend tidak aktif, periksa aplikasi lain atau service Kubernetes Docker Desktop yang mungkin menerbitkan port 3000.

### 9.6 Database SQLite Gagal Dibuka

Periksa:

- Apakah folder `data` tersedia atau dapat dibuat oleh aplikasi.
- Apakah proses aplikasi memiliki izin menulis.
- Apakah `DATABASE_URL` sudah benar.
- Apakah file database sedang dikunci proses lain.

### 9.7 CV Tidak Bisa Diunggah

Periksa beberapa ketentuan berikut:

- File harus berformat PDF.
- Ukuran maksimal 5 MB.
- MIME type harus sesuai.
- File harus memiliki magic bytes `%PDF-`.
- PDF harus memiliki teks yang dapat diekstrak.

PDF hasil scan berupa gambar tanpa lapisan teks dapat ditolak karena sistem belum menggunakan OCR untuk mengekstrak teks gambar.

### 9.8 Analisis AI Gagal

Jika analisis gagal:

1. Periksa koneksi internet.
2. Periksa API Key Gemini.
3. Periksa ketersediaan model.
4. Periksa batas penggunaan API atau rate limit.
5. Periksa log backend.
6. Buka portal HR.
7. Pilih lamaran kandidat yang mengalami kegagalan.
8. Jalankan kembali fitur **Reanalyze**.

Lamaran yang sudah tersimpan tidak perlu diunggah ulang.

---

## 10. Gambaran Arsitektur Sistem

### Frontend

Menggunakan Next.js App Router, TypeScript, dan Tailwind CSS.

Route utama:

| Route | Fungsi |
|---|---|
| `/jobs` | Daftar lowongan kandidat |
| `/jobs/[id]` | Detail lowongan dan formulir lamaran |
| `/hr` | Dashboard HR |
| `/hr/jobs/new` | Membuat lowongan |
| `/hr/jobs/[id]` | Detail lowongan dan daftar kandidat |
| `/hr/applications/[id]` | Detail lamaran dan hasil analisis |

Seluruh pemanggilan API dilakukan melalui `/api/*`. Browser tidak mengakses Gemini API secara langsung.

### Backend

Menggunakan Hono dan TypeScript.

File utama:

- `src/server/api.ts`: Router dan endpoint API.
- `src/server/ai.ts`: Integrasi Gemini dan proses analisis CV.
- `src/server/pdf.ts`: Validasi dan ekstraksi teks PDF.
- `src/server/standalone.ts`: Backend standalone.

Validasi request menggunakan Zod dan `@hono/zod-validator`.

### Database

Menggunakan SQLite dan Drizzle ORM.

Skema database didefinisikan pada:

```text
src/db/schema.ts
```

Ketiga tabel utama adalah `jobs`, `job_requirements`, dan `applications`.

### AI Integration

Menggunakan Google Gemini API melalui package:

```text
@google/genai
```

AI digunakan untuk mengevaluasi kecocokan informasi kandidat dengan requirement pekerjaan berdasarkan teks CV yang sudah diekstrak.

---

## 11. Keputusan Teknis dan Trade-off

### Hono Router yang Terisolasi

Seluruh endpoint API menggunakan Hono melalui `createApiApp` dengan dependency injection database dan analyzer.

Keuntungannya adalah endpoint dapat diuji menggunakan `app.request()` tanpa harus menyalakan server TCP.

Implementasi mendukung mode single-port melalui `server.ts` dan mode backend standalone melalui `standalone.ts`.

### SQLite dan Drizzle ORM

SQLite dipilih agar project dapat langsung dijalankan tanpa konfigurasi database eksternal.

Drizzle ORM membantu pengelolaan skema, relasi, query, dan migrasi database.

Trade-off: SQLite memiliki keterbatasan untuk kebutuhan penulisan konkuren berskala besar atau multi-node dibandingkan database server seperti PostgreSQL.

### Penyimpanan CV dalam Bentuk Teks

Teks hasil ekstraksi CV disimpan dalam kolom `cv_text`.

Keuntungannya adalah proses analisis ulang dapat dilakukan tanpa menyimpan file PDF asli secara permanen dan tanpa meminta kandidat mengunggah ulang CV.

---

## 12. Pengembangan Selanjutnya

Beberapa fitur yang dapat dikembangkan lebih lanjut:

1. **Role-Based Access Control (RBAC)**: Menambahkan autentikasi dan otorisasi agar halaman HR hanya dapat diakses oleh pengguna internal.
2. **Background Job Queue**: Menjalankan analisis CV secara asynchronous menggunakan antrean pekerjaan.
3. **PDF Preview dan Download**: Memungkinkan HR melihat atau mengunduh dokumen CV asli.
4. **Export CSV**: Menambahkan fitur ekspor daftar kandidat yang masuk shortlist.
5. **OCR Support**: Mendukung ekstraksi teks dari CV PDF hasil scan.
6. **Audit Log**: Menyimpan riwayat perubahan status dan aktivitas HR.
7. **Monitoring dan Logging**: Menambahkan pemantauan performa API, kegagalan analisis, dan penggunaan Gemini API.

---

## 13. Ringkasan Perintah Penting

Berikut perintah yang paling sering digunakan selama pengembangan.

| Perintah | Keterangan |
|---|---|
| `node -v` | Memeriksa versi Node.js |
| `npm -v` | Memeriksa versi npm |
| `git clone <url>` | Mengunduh repository |
| `npm install` | Menginstal dependency |
| `npm run dev` | Menjalankan development server |
| `npm test` | Menjalankan pengujian otomatis |
| `npm run build` | Build aplikasi |
| `npm start` | Menjalankan production server |
| `docker compose up --build` | Build dan menjalankan Docker |
| `docker compose ps` | Memeriksa container |
| `docker compose logs -f` | Melihat log container |
| `docker compose restart` | Restart container |
| `docker compose down` | Menghentikan container |

---

## 14. Catatan Keamanan

- API Key Gemini hanya disimpan pada environment backend.
- File `.env` tidak boleh diunggah ke repository publik.
- Validasi file PDF dilakukan sebelum pemrosesan.
- Hasil AI divalidasi ulang sebelum disimpan.
- Teks CV diperlakukan sebagai data tidak tepercaya untuk mengurangi risiko prompt injection.
- Route HR belum menggunakan autentikasi pada implementasi saat ini sehingga aplikasi masih ditujukan untuk kebutuhan pengembangan dan demonstrasi, bukan penggunaan produksi dengan data kandidat sungguhan.
- Data CV merupakan informasi pribadi sehingga penerapan di lingkungan produksi memerlukan pengamanan akses, kebijakan retensi, dan perlindungan data yang sesuai.

## 15. Cara Cek dan Verifikasi Sistem

Setelah aplikasi berjalan, verifikasi fitur utama berikut:

1. Jalankan `npm test` dan `npm run lint` untuk memastikan pengujian dan pemeriksaan TypeScript berhasil.
2. Buka `http://localhost:3000/jobs` untuk portal kandidat dan `http://localhost:3000/hr` untuk portal HR.
3. Kirim lamaran menggunakan PDF berbasis teks yang valid (maksimal 5 MB), lalu periksa hasilnya di portal HR.
4. Jika menggunakan Docker, jalankan `docker compose ps` untuk memastikan container aktif. Data database disimpan pada volume `ats_data`.
5. Jangan gunakan `docker compose down -v` jika ingin mempertahankan data pada volume Docker.

---

**TalentaLens ATS — AI-Assisted Applicant Tracking System**

Built with Next.js, Hono, TypeScript, SQLite, Drizzle ORM, and Google Gemini.
