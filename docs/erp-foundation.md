# Rancangan fondasi ERP

Status: **rancangan, belum dikerjakan.** Dikerjakan setelah template selesai.

## Tujuan

Template ini mempercepat project: pasang modul, sesuaikan, selesai. Fondasi di bawah membuatnya juga sanggup menjadi dasar ERP, dan memberi project custom data perusahaan yang mereka butuhkan.

Prinsip:

1. **Modul bawaan tidak diedit di project.** Kebutuhan khusus ditambahkan sebagai modul tambahan.
2. **Satu perusahaan tetap bawaan.** Pilihan perusahaan dan cabang tidak terlihat sampai data kedua dibuat.
3. **Fondasi ada di core**, karena modul transaksi bergantung padanya.
4. **Data lama tidak hilang.** Setiap tahap membawa skrip pemindahan data.

## Tahap 0: syarat di template

| Pekerjaan | Isi | Selesai bila |
|---|---|---|
| Scaffold | `npm run module:new <nama>` membuat modul CRUD lengkap dengan tes | Modul hasil scaffold lolos tes tanpa diubah |
| Pintu masuk modul | Modul yang dipakai modul lain punya `server/public.ts` (dan `ui/public.ts` untuk layar); selain itu hanya `contracts.ts` yang boleh diimpor, ditambah `server/schema.ts` antar schema untuk foreign key (dijaga ESLint) | `invoice`, `rental`, `appointment`, `payment` tidak lagi mengimpor repository modul lain |
| Kejadian antar modul | Modul mendaftarkan penangan, misalnya saat invoice terbit; berjalan dalam transaksi yang sama | Pola `invoice/server/settlement.ts` jadi pola umum |
| Versi dan upgrade | `version` di `module.json`, skrip di `upgrades/`, tercatat di tabel `module_versions`, dijalankan `npm run db:upgrade` | Project lama yang memasang modul versi baru mendapat perubahan datanya |

Migrasi skema tetap dibuat per project, seperti sekarang.

## Tahap 1: perusahaan dan cabang

Mengikuti pola Odoo: **cabang adalah perusahaan yang punya induk.** Satu mekanisme melayani keduanya.

| Tabel | Isi utama |
|---|---|
| `companies` | `parent_id` (kosong untuk perusahaan, terisi untuk cabang), kode, nama, nama resmi, bentuk badan usaha, NPWP, status PKP, alamat, logo, mata uang, zona waktu, aktif |
| `user_companies` | perusahaan yang boleh diakses tiap pengguna, dengan satu perusahaan bawaan |

Status: tabel `companies` dan `user_companies`, layar perusahaan, aturan induk dan cabang, pewarisan mata uang, NPWP dan PKP, serta pengelolaan siapa boleh masuk perusahaan mana sudah ada di modul `company`. Perusahaan pertama (`HQ`) dibuat dari Pengaturan oleh migrasi `0026`, dan pengguna memilih perusahaan di header (boleh beberapa sekaligus; yang pertama dipilih menjadi perusahaan utama). Pilihan disimpan di cookie `company` untuk web dan header `x-company` untuk aplikasi, selalu diperiksa terhadap akses pengguna. Admin boleh memakai semua perusahaan aktif, dan selama hanya ada satu perusahaan semua pengguna memakainya. Peran per perusahaan sudah ada: `user_role_links` punya `company_id` (kosong berarti berlaku di semua perusahaan), diatur dari dialog Users di layar perusahaan. Izin dihitung terhadap perusahaan utama permintaan. Peran bertanda `is_admin` hanya berlaku bila diberikan untuk semua perusahaan; yang diberikan untuk satu perusahaan hanya membawa izin-izinnya. Kolom ini memakai `UNIQUE NULLS NOT DISTINCT`, jadi butuh Postgres 15 ke atas. `company_id` sudah ada di dokumen (invoice, rental, appointment; pembayaran mengikuti perusahaan invoice-nya) dan data master (kontak, produk, unit rental, resource appointment; kosong berarti dipakai bersama). Semua daftar dan pencarian memakai filter bersama `companyScope`, dan dokumen hanya boleh memakai data master perusahaannya sendiri atau yang dipakai bersama. Form kontak, produk, unit, dan resource punya pilihan "Only for ..." (muncul bila pengguna punya dua perusahaan atau lebih; bawaannya dipakai bersama). Belum ada: penomoran dokumen per perusahaan (Tahap 2).

Perusahaan dan akses:

- Perusahaan pertama dibuat dari pengaturan yang sekarang (nama, alamat, kontak).
- Cabang mewarisi mata uang, NPWP, dan status PKP induknya selama tidak diisi sendiri.
- Hak akses ke perusahaan **tidak** otomatis memberi akses ke cabangnya; tiap cabang diberikan sendiri.
- Pengguna memilih perusahaan di pojok atas, dan boleh memilih beberapa sekaligus untuk melihat data gabungan.
- Peran bisa dibatasi per perusahaan: `user_role_links` mendapat `company_id` (kosong berarti semua).

Data:

| Jenis data | `company_id` |
|---|---|
| Dokumen transaksi (invoice, payment, rental, appointment) | Wajib |
| Data master (contact, product) | Opsional: kosong berarti dipakai bersama, terisi berarti milik perusahaan itu |

- Dokumen baru masuk ke perusahaan yang sedang dipilih. Kalau beberapa dipilih, perusahaan utama yang dipakai.
- Dokumen hanya boleh memakai data master milik perusahaannya atau data bersama.
- Repository wajib memfilter lewat satu fungsi bersama. Tiap modul punya tes bahwa data perusahaan A tidak terlihat oleh pengguna perusahaan B.

## Jenis perusahaan

Dua hal berbeda yang sama-sama sering diminta:

**Bentuk badan usaha** (PT, CV, UD, firma, koperasi, yayasan, perorangan). Kolom di `companies`, juga di contact. Dipakai untuk kop dokumen dan data pajak. Daftarnya bisa ditambah per project.

**Bidang usaha** (jasa, retail, rental, klinik, manufaktur). Berupa **profil usaha**: berkas di `presets/` yang menentukan modul yang dipasang, format nomor dokumen, peran bawaan, dan data contoh.

```
npm run preset:apply rental
npm run preset:apply scheduled-service -- --only   # sekaligus mencopot modul lain
```

Available now: `rental` (contact, product, invoice, payment, rental) and `scheduled-service` (contact, product, invoice, payment, appointment). For now a preset only chooses **modules**. Document number formats wait for Stage 2; default roles and demo data come later.

Profil hanya dipakai saat menyiapkan project. Setelah itu tidak ada kode yang bercabang berdasarkan bidang usaha; perbedaan perilaku dibuat sebagai modul tambahan.

## Tahap 2: penomoran dokumen

Sekarang `invoice` dan `payment` masing-masing punya tabel urutan per tahun.

- Satu tabel `document_sequences`: perusahaan, jenis dokumen, periode, nomor terakhir. Cabang punya urutan sendiri karena ia juga perusahaan.
- Format bisa diatur, misalnya `INV-{YYYY}-{0000}` atau `{KODE}/INV/{YY}{MM}/{000}`, dengan `{KODE}` dari perusahaan atau cabangnya.
- Nomor diberikan saat dokumen terbit, dalam transaksi yang sama, seperti sekarang.
- Nomor terakhir di tabel lama dipindahkan, supaya urutan tidak mengulang.

Status: sudah dikerjakan. Tabel `document_sequences` (perusahaan, jenis dokumen, periode, nomor terakhir) menggantikan `invoice_sequences` dan `payment_sequences`, yang tetap ada sampai versi berikutnya menghapusnya. Format disimpan per perusahaan di `companies.number_formats` (kosong memakai format induk, lalu bawaan: `INV-{YYYY}-{0000}` dan `RCP-{YYYY}-{0000}`), dengan token `{KODE}`, `{YYYY}`, `{YY}`, `{MM}`, dan satu penghitung seperti `{0000}`. Penghitung mulai lagi tiap bulan bila format memuat `{MM}`, tiap tahun bila memuat tahun, dan tidak pernah bila tidak ada keduanya. Nomor unik per perusahaan (`UNIQUE(company_id, number)`), jadi dua perusahaan dengan format tanpa `{KODE}` bisa memakai nomor yang sama; sertakan `{KODE}` bila nomor tampil berdampingan. Pembayaran sekarang punya `company_id` sendiri. Versi modul `invoice` dan `payment` naik ke 2; `upgrades/2.ts` melanjutkan urutan dari nomor tertinggi tiap perusahaan, jadi jalankan `db:migrate` lalu `db:upgrade`.

## Tahap 3: jejak perubahan

- Tabel `audit_logs`: perusahaan, entitas, id, aksi, perubahan (JSON), pelaku, waktu.
- Ditulis dari lapisan service, dalam transaksi yang sama.
- Kata sandi dan token tidak pernah dicatat.

Status, langkah 3a: tabel `audit_logs` (id bigint, `company_id`, `entity`, `entity_id`, `action`, `changes`, `actor_id`, `created_at`) dan helper `recordAudit` di `src/server/audit.ts` sudah ada. Invoice (buat, ubah, hapus draf, terbit, ganti status) dan pembayaran (catat, batalkan) sudah tercatat, dalam transaksi yang sama dengan perubahannya. Pembaruan yang tidak mengubah apa pun tidak menulis baris; hanya field yang berubah yang dicatat sebagai `{dari, ke}`; `updated_at`, `updated_by`, dan field bernama password, token, secret, atau otp tidak pernah dicatat; teks lebih dari 500 karakter dipotong. Indeksnya dua: `(entity, entity_id, created_at)` dan `(company_id, created_at)`. `npm run db:audit-prune -- --months N [--entity x] [--export berkas.jsonl] [--dry-run]` menghapus log yang lebih tua dari N bulan dan tidak menghapus apa pun tanpa `--months`. Langkah 3b: kontak, produk, dan perusahaan (buat, ubah, hapus) juga tercatat, begitu pula perubahan siapa boleh bekerja di sebuah perusahaan dan dengan peran apa (aksi `access`, dicatat sebagai daftar pengguna sebelum dan sesudah, hanya bila berubah). Kategori produk, unit rental, dan resource appointment belum. Langkah 3c: halaman Audit log (`/gundala-admin/d/audit`, izin `menu.audit.view`) dengan filter jenis data, tanggal, dan kata kunci (jenis data, aksi, nama atau email pelaku), serta komponen `AuditTrail` (`@/features/audit`) berupa tombol History yang membuka riwayat satu data, terpasang di daftar invoice, pembayaran, kontak, produk, dan perusahaan. API-nya `GET /audit-logs` dan `GET /audit-logs/entities`, hanya baca. Log yang tampil adalah milik perusahaan yang sedang aktif ditambah log data bersama (tanpa perusahaan). Tanpa tanggal awal hanya 30 hari terakhir yang tampil; riwayat satu data tidak dibatasi tanggal. Daftarnya memakai paginasi halaman biasa (`DataTable`) yang selalu dibatasi rentang tanggal dan perusahaan, bukan kursor. Partisi per bulan ditunda sampai tabel benar-benar besar; tabelnya sudah dirancang supaya bisa dipartisi kemudian.

## Tahap 4: status dan persetujuan

- Tiap jenis dokumen mendeklarasikan status dan perpindahan yang sah di satu tempat.
- Persetujuan bersifat opsional: aturan berisi jenis dokumen, batas nilai, dan peran penyetuju.
- Dikerjakan saat ada modul yang membutuhkannya, misalnya purchasing.

## Tahap 5: data bersama untuk ERP

| Data | Rancangan |
|---|---|
| Kontak | Sudah dikerjakan: modul `contact` dengan flag `is_customer` dan `is_supplier`, menggantikan `customer`. Bentuk badan usaha dan NPWP menyusul di Tahap 1 |
| Pajak | Sudah dikerjakan: modul `tax`, tabel tarif pajak yang dipilih di form invoice, menggantikan angka `tax_rate` yang diketik |
| Satuan | Sudah dikerjakan: modul `uom`, tabel satuan dan konversinya yang dipilih di form produk |
| Mata uang asing | Ditunda sampai ada project yang memerlukan |

Status pajak dan satuan: `taxes` (nama, tarif 0 sampai 100, perusahaan opsional seperti data master lain, satu pajak bawaan per perusahaan, aktif atau tidak) dan `uoms` (nama unik, satuan dasar opsional dengan faktor, misalnya 1 lusin = 12 buah; konversi hanya satu tingkat). Invoice menyimpan `tax_id` dan tetap menyimpan `tax_rate` sebagai salinan tarif saat disimpan, jadi mengubah tarif pajak tidak mengubah invoice yang sudah ada; menghapus pajak mengosongkan `tax_id` tanpa mengubah tarif. API invoice masih menerima `tax_rate` biasa bila tidak ada `tax_id`, sehingga rental dan appointment tidak berubah. Produk menyimpan `unit_id` dan tetap menyimpan nama satuan di `unit`. Versi modul `product` naik ke 2; `upgrades/2.ts` membuat satuan dari teks `unit` yang sudah ada di produk lalu menautkannya, jadi jalankan `db:migrate` lalu `db:upgrade`. Keduanya tercatat di audit log (`tax`, `uom`).

`customer` sudah diganti `contact` sebelum Tahap 1, supaya `company_id` ditambahkan ke satu tabel saja. Kolom `customer_id` di invoice, rental, dan appointment tetap, karena dokumen penjualan memang menunjuk pelanggan; dokumen pembelian nanti memakai `supplier_id`. Beberapa alamat per kontak dan orang kontak di bawah perusahaan ditunda.

## Urutan

```
Tahap 0 → 1 → 2 → 3 → project ERP dibuat di repo terpisah → 4 dan 5 sesuai kebutuhan modul
```

Tahap 1 didahulukan karena menyentuh semua tabel transaksi; makin banyak modul, makin mahal.

## Sudah diputuskan

- Cabang adalah perusahaan yang punya induk, seperti Odoo.
- Data master bisa dipakai bersama atau dimiliki satu perusahaan, ditentukan oleh `company_id`.
- Pelanggan dan pemasok adalah satu modul `contact` dengan peran, seperti `res.partner` di Odoo.
- Profil usaha pertama adalah rental dan jasa dengan jadwal.

## Yang belum diputuskan

(Belum ada.)
