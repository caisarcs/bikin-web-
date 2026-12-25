CHECKPOINT F0 - dibuat 20261205-011212 (UTC), sebelum struktur game/raft dipindah.
Isi:
  files/           salinan file yang akan diubah/dihapus oleh F0
  MANIFEST.sha256  hash seluruh file proyek sebelum F0 (kecuali node_modules, backup, data, PROGRESS.md)
  rollback-f0.sh   pemulih otomatis (tambahkan --check untuk cek tanpa mengubah)
Cara rollback:  bash backup/f0-20261205-011212/rollback-f0.sh
Bila F1 sudah dikerjakan, rollback F1 (backup/f1-*) dulu, baru F0.
