// Three tips from a script, 37 s, nothing attached. The secrets of the second scene are the chapters: each opens with the
// same pendant, and all of them come back, named, before the closing question. Between them every sentence is played: old
// messages pile up and are swept away, one file goes to three sessions, a heavy task tips the scale.
import { code, hub, meter, pendant, pile, slab, stream, terminal, weigh } from './slab.js';

export const scenes = [
  { id: 'limit', say: `Limit **Claude Code** kalian
                       cepat **habis?**`, show: meter({ label: 'Limit', from: 1, to: 0.03, when: 'cepat' }), corners: 'claude-code' },
  { id: 'tiga', say: `Ada **tiga cara**
                      biar lebih awet.`, show: hub('claude-code', ['trash', 'folder', 'brain'], { secret: true }) },

  { id: 'satu', say: `Nomor satu,
                      # clear.`, show: pendant('trash', 'claude-code') },
  { id: 'ketik', say: `Setiap **ganti tugas,**
                       ketik (slash clear,)`, show: slab(terminal([['$ /clear', 'slash']], 'Claude Code')) },
  { id: 'lama', say: `biar **percakapan lama**
                      tidak ikut terkirim lagi.`, show: pile('chat', { when: 'lama', clear: 'tidak' }) },

  { id: 'dua', say: `Nomor dua,
                     # CLAUDE.md.`, show: pendant('folder', 'claude-code') },
  { id: 'tulis', say: `Tulis **aturan proyek** kalian
                       **sekali** di file ini,`, show: slab(code('CLAUDE.md', ['# Aturan proyek', '- Pakai pnpm, bukan npm', '- Jalankan test sebelum commit', '- Komentar kode singkat']), { select: [['Aturan proyek', 'aturan']] }) },
  { id: 'sesi', say: `jadi **tidak perlu diulang**
                      di setiap sesi.`, show: stream('folder', ['clawd', 'clawd-typing', 'clawd-laptop'], { carry: ['document'] }) },

  { id: 'nomor-tiga', say: `Nomor tiga,
                            # pilih model.`, show: pendant('brain', 'claude-code') },
  { id: 'berat', say: `Tugas **ringan** pakai model
                       yang lebih kecil,
                       ---
                       tugas **berat**
                       baru pakai **Opus.**`, show: weigh(['text:Ringan', 'ringan'], ['text:Berat', 'berat'], { heavy: 'right', when: 'Opus' }) },

  { id: 'rangkum', say: `**Clear, CLAUDE.md,**
                         dan pilih model.`, show: hub('claude-code', [['trash', 'Clear'], ['folder', 'CLAUDE.md'], ['brain', 'pilih']], { secret: true }) },
  { id: 'mana', say: `Dari tiga cara ini,
                      mana yang **belum pernah**
                      __kalian coba?__`, corners: '?' },
];
