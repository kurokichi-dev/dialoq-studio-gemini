# Berkontribusi ke Dialoq Studio

Terima kasih sudah mau berkontribusi! Alurnya singkat:

## Cara berkontribusi

1. **Fork** repo ini, lalu clone fork-mu.
2. Buat branch baru dari `main`, misal `fix/nama-perbaikan` atau
   `feat/nama-fitur`.
3. Buat perubahanmu, lalu jalankan sebelum PR:

   ```bash
   bun test        # unit test harus lolos semua
   tsc --noEmit    # typecheck harus bersih
   ```

4. Ajukan **Pull Request ke `main`** dengan deskripsi singkat: apa yang
   diubah dan kenapa.

## Hal-hal yang perlu diperhatikan

- Proyek ini masih **Beta v0.1** — perubahan kecil dan fokus lebih disukai
  daripada refactor besar sekaligus.
- Jangan commit API key, secret, atau file `.env` apa pun.
- API key pengguna (BYOK) tidak pernah disimpan di server — jaga prinsip
  itu di setiap perubahan.
- Kalau ragu, buka issue dulu sebelum menulis kode.
