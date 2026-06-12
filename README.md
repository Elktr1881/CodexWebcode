# SkemaMudah — Konsep UI/UX Editor Skematik Elektronika

SkemaMudah adalah prototipe aplikasi web untuk membuat gambar skematik elektronika sederhana. Fokus utamanya adalah pengalaman pemula: memilih komponen, drag-and-drop ke canvas, snap to grid, menghubungkan pin dengan wire, mengubah nilai komponen, dan mengekspor hasil.

## Layout UI

- **Toolbar atas**: aksi dokumen, mode wire, fit view, dan export PNG/SVG/PDF/JSON.
- **Sidebar kiri**: library komponen dengan pencarian dan tooltip pemula.
- **Canvas tengah**: grid besar, snap 20px, komponen draggable, wire ortogonal otomatis, dan pin highlight.
- **Panel kanan**: properties sederhana untuk label, nilai, rotasi, duplikasi, dan hapus.
- **Status bar bawah**: instruksi singkat, posisi cursor, info mode, dan feedback aksi.

## Komponen awal

- Resistor
- Capacitor
- LED
- Diode
- Switch
- Push Button
- Battery
- VCC
- GND
- NPN Transistor
- DC Motor

## Prioritas UX

- UI bersih dan sederhana.
- Drag-and-drop dari sidebar ke canvas.
- Snap to grid agar gambar selalu rapi.
- Pin highlight saat membuat koneksi.
- Wire dibuat dengan klik dua pin dan jalur ortogonal otomatis.
- Properties panel hanya menampilkan opsi penting.
- Tooltip dan status text untuk membantu pemula.
- Warning sederhana tanpa simulasi listrik kompleks.
- Export gambar/data ke PNG, SVG, PDF via print dialog, dan JSON.

## Menjalankan

Buka `index.html` langsung di browser, atau jalankan server statis lokal:

```bash
python3 -m http.server 4173
```

Lalu buka `http://localhost:4173`.
