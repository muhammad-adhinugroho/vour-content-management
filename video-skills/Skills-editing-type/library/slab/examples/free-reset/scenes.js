// "Free reset AI 25 Desember", 21 s on the creator's own voice. The two help pages are screenshots of the public pages.
import { becomes, calendar, hub, meter, pick, prompt, slab } from './slab.js';

export const scenes = [
  { id: 'tanggal', say: `Coba guys, **liat ini,**
                         ===
                         di **25 Desember** ini
                         tahun **2026,**`, show: calendar(25, 'Desember', 2026, { when: '25' }) },
  { id: 'serentak', say: `seluruh **provider AI** [[serentak,]]`, show: hub('robot', ['claude', 'openai', 'gemini'], { secret: true }) },
  { id: 'nama', say: `mulai dari **Claude, ChatGPT,**
                      dan juga **Gemini**`, show: pick(['claude', 'openai', 'gemini']) },
  { id: 'reset', say: `itu memberikan
                       [[free reset]]
                       pada **hari ini.**`, show: becomes('hourglass', 'gift', { when: 'free' }) },
  { id: 'cek-claude', say: `(Nah, kalian) coba **cek**
                            pada **Claude** kalian`, show: slab('claude-limit.png', { focus: [['Usage limit best practices', 'cek']], badges: ['claude'] }) },
  { id: 'cek-lain', say: `dan **Gemini** kalian,
                          begitu pun dengan
                          **ChatGPT** kalian.`, show: slab('gemini-limit.png', { focus: [['Gemini Apps limits & feature availability', 'Gemini']], badges: ['gemini', ['openai', 'ChatGPT']] }) },
  { id: 'dua-kali', say: `(Nah, kalian) dengan limit
                          # 2 kali
                          ini pada **Claude,**`, show: meter({ bars: 2, from: 0.04, to: 1, when: '2' }) },
  { id: 'tanya', say: `(kalian mau buat apa nih, guys?)
                       Coba **komen**
                       di bawah ya.`, show: prompt('kalian mau buat apa nih, guys?') },
];
