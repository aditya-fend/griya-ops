# Pertanyaan Klarifikasi ke HR & Manajemen — Griya Persada Hotel

Daftar pertanyaan untuk menyelaraskan aturan bisnis sebelum implementasi fase lanjutan:

1. **Kebijakan Service Charge & PB1 (10%):**
   - Apakah Service Charge (misal 10%) dikenakan sebelum PB1 (pajak di atas subtotal + service charge), atau keduanya dihitung langsung dari subtotal?
   - Apakah seluruh kategori (`room`, `fnb`, `laundry`) terkena tarif Service Charge & PB1 yang sama?
   - Apakah pembulatan nominal menggunakan `ROUND_HALF_UP` ke 2 desimal atau pembulatan ke ratusan terdekat?
2. **Batas Waktu `no_show` & `pending`:**
   - Pukul berapa sistem Night Audit menandai tamu `confirmed` yang belum check-in sebagai `no_show`?
   - Berapa lama reservasi `pending` bertahan sebelum otomatis dibatalkan/kedaluwarsa?
3. **Shift Staf (`staff_shifts`):**
   - Apakah satu staf boleh memiliki lebih dari satu shift dalam satu hari (split shift), atau tetap dibatasi `UNIQUE(user_id, shift_date)`?
4. **Redaksi PII di `audit_logs`:**
   - Selain `guest_name` dan `guest_phone`, apakah ada data tamu lain yang wajib disamarkan untuk kepatuhan privasi internal hotel?
