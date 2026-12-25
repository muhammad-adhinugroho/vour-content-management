// Three tips from a script, 37 s, nothing attached. The secrets of the second scene are the chapters: each opens with the
// same pendant, and all of them come back, named, before the closing question.
import { code, draw, fan, hub, meter, object, pendant, slab, terminal } from './slab.js';

// the small model stands in the middle, then makes room for the large one
const models = draw((g, ui) => {
  const small = ui.el(g, 'small', { position: 'absolute', left: 0, top: 0 }), heavy = ui.at('berat');
  ui.badge(small, 'brain', { x: 190, y: 220, d: 210, t: ui.start - 1 });
  ui.badge(g, 'claude', { x: 580, y: 220, d: 370, t: heavy });
  ui.each((t) => { small.style.transform = `translateX(${210 * (t < heavy ? 1 : ui.settle(t - heavy))}px)`; });
}, { w: 800, h: 430, marks: ['brain', 'claude'], sounds: [['berat', 'land']] });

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
                      tidak ikut terkirim lagi.`, show: object(['chat', ['trash', 'tidak']], { when: 'tidak', act: 'shake' }) },

  { id: 'dua', say: `Nomor dua,
                     # CLAUDE.md.`, show: pendant('folder', 'claude-code') },
  { id: 'tulis', say: `Tulis **aturan proyek** kalian
                       **sekali** di file ini,`, show: slab(code('CLAUDE.md', ['# Aturan proyek', '- Pakai pnpm, bukan npm', '- Jalankan test sebelum commit', '- Komentar kode singkat']), { select: [['Aturan proyek', 'aturan']] }) },
  { id: 'sesi', say: `jadi **tidak perlu diulang**
                      di setiap sesi.`, show: fan(['folder'], ['claude-code', 'claude-code', 'claude-code']) },

  { id: 'nomor-tiga', say: `Nomor tiga,
                            # pilih model.`, show: pendant('brain', 'claude-code') },
  { id: 'berat', say: `Tugas **ringan** pakai model
                       yang lebih kecil,
                       ---
                       tugas **berat**
                       baru pakai **Opus.**`, show: models },

  { id: 'rangkum', say: `**Clear, CLAUDE.md,**
                         dan pilih model.`, show: hub('claude-code', [['trash', 'Clear'], ['folder', 'CLAUDE.md'], ['brain', 'pilih']], { secret: true }) },
  { id: 'mana', say: `Dari tiga cara ini,
                      mana yang **belum pernah**
                      __kalian coba?__`, corners: '?' },
];
