// One scene of every kind of picture, with the call that makes it: the source of reference/scenes.jpg (slab.mjs gallery).
// Agents copy what they see here. Every scene has to pass the rules, and to explain its own words.
import { bars, calendar, call, cards, chat, code, compare, counter, fan, files, flow, guess, hub, meter, notes, object, pendant, price, prompt, repo, sheet, site, slab, song, swap, terminal, timeline, trend, versus } from './slab.js';

export const scenes = [
  { id: 's1', label: "slab('page.jpg', { focus, badges })", say: `repo ini **resmi**`, show: slab('page.jpg', { focus: [['Resep kopi yang bisa dibuat', 'repo']], select: [['Resep kopi yang bisa dibuat', 'resmi']], badges: ['github'] }) },
  { id: 's2', label: "versus(before, after)", say: `jawaban **panjang** lawan **singkat**`, show: versus({ title: 'Normal agent', note: '63 tokens', text: 'The reason your React component is re-rendering is likely because you are creating a new object reference on each render cycle.' }, { title: 'Caveman agent', note: '20 tokens', text: 'New object ref each render. Wrap the prop in useMemo.' }, { when: 'lawan' }) },
  { id: 's3', label: "chat([...])", say: `kalian **selalu ulang** hal yang sama`, show: chat([['me', 'Rapikan laporan ini'], ['me', 'Rapikan laporan ini', 'selalu'], ['claude-code', 'Pakai format yang mana?', 'ulang']]) },
  { id: 's4', label: "hub('claude-code', [...])", say: `bikin Word Excel dan **PDF**`, show: hub('claude-code', ['microsoft-word', 'microsoft-excel', 'text:PDF']) },
  { id: 's5', label: "cards([...], { from })", say: `dua **berkas** yang dibaca`, show: cards([{ mark: 'microsoft-word', title: 'Word', text: 'laporan dan surat' }, { mark: 'microsoft-excel', title: 'Excel', text: 'tabel dan rumus' }], { from: 'clawd-raise' }) },
  { id: 's6', label: "* points under a picture", say: `* mulai dari **ide**
* bikin **rencana**
* lalu **tes** dulu`, show: object('clawd-laptop', { h: 420 }) },
  { id: 's7', label: "flow(['card:SOP', 'clawd-typing', ...])", say: `dari SOP jadi **skill** sendiri`, show: flow([['card:SOP kerjamu', 'dari'], ['clawd-typing', 'jadi'], ['card:SKILL.md', 'skill']], { carry: 'document' }) },
  { id: 's8', label: "sheet({ head, rows, total })", say: `pakai **rumus** yang langsung jalan`, show: sheet({ head: ['Pos', 'Biaya'], rows: [['Sewa', 1200000], ['Iklan', 850000]], total: ['Total', '=SUM(B2:B3)'], when: 'pakai', done: 'langsung' }) },
  { id: 's9', label: "site(title, { type, color, layout })", say: `huruf warna dan **tata letak**`, show: site('Kopi pagi, dikirim hangat', { type: 'huruf', color: 'warna', layout: 'dan' }) },
  { id: 's10', label: "site(title, { same: 3 })", say: `semuanya kelihatan **sama** saja`, show: site('Solusi terbaik untuk Anda', { same: 3 }) },
  { id: 's11', label: "bars([...], { lead })", say: `enam puluh tiga lawan **dua puluh**`, show: bars([['Normal', 63, 'enam'], ['Caveman', 20, 'lawan']], { lead: 'Caveman' }) },
  { id: 's12', label: "slab(code(...), { select })", say: `tulis **aturannya** di sini`, show: slab(code('SKILL.md', ['---', 'name: laporan', 'description: format mingguan', '---', '1. Baca data', '2. Isi tabel']), { select: [['name: laporan', 'tulis']] }) },
  { id: 's13', label: "slab(terminal(...))", say: `cukup [[satu perintah]]`, show: slab(terminal([['$ npm install zod', 'cukup']]), { select: [['npm install', 'satu']], badges: ['npm'] }) },
  { id: 's14', label: "slab(repo({...}))", say: `repo ini **open source**`, show: slab(repo({ owner: 'mrdoob', name: 'three.js', about: 'JavaScript 3D Library.', facts: [['license', 'MIT', 'open']] })) },
  { id: 's15', label: "slab(..., { crack })", say: `**tanpa** langganan bulanan`, show: slab(terminal(['$ pay --monthly', 'waiting for payment']), { crack: 'tanpa' }) },
  { id: 's16', label: "hub(..., { secret: true })", say: `empat alat **rahasia** ini`, show: hub('github', ['claude', 'openai', 'gemini', 'cursor'], { secret: true }) },
  { id: 's17', label: "pendant(item, from)", say: `Nomor satu
# Ollama`, show: pendant('ollama', 'github') },
  { id: 's18', label: "fan([...], [...])", say: `jalan di **semua** alat`, show: fan(['deepseek', 'gemini', 'mistral'], ['claude', 'cursor', 'codex']) },
  { id: 's19', label: "swap(from, to)", say: `**ganti** Notion dengan Obsidian`, show: swap('notion', 'obsidian', { when: 'ganti' }) },
  { id: 's20', label: "meter({ label, from, to })", say: `limitnya **penuh** lagi sekarang`, show: meter({ label: 'Limit', from: 0.05, to: 1, when: 'penuh' }) },
  { id: 's21', label: "counter('10%')", say: `kamu baru pakai
===
(10%) potensinya`, show: counter('10%') },
  { id: 's22', label: "price('$20', '$0')", say: `dari dua puluh jadi **nol**`, show: price('$20', '$0', { when: 'jadi', label: 'per bulan' }) },
  { id: 's23', label: "calendar(25, 'Desember', 2026)", say: `rilis **25 Desember** nanti`, show: calendar(25, 'Desember', 2026, { when: '25' }) },
  { id: 's24', label: "notes([...])", say: `limit kalian **habis** lagi`, show: notes([{ mark: 'openai', title: 'limit kalian', text: 'habis' }, { mark: 'claude', title: 'limit kalian', text: 'habis lagi', when: 'habis' }]) },
  { id: 's25', label: "prompt('...')", say: `(buatkan halaman toko kopi)`, show: prompt('buatkan halaman toko kopi') },
  { id: 's26', label: "files([...])", say: `baca **PDF EPUB** dan DOCX`, show: files(['PDF', 'EPUB', 'DOCX']) },
  { id: 's27', label: "object('clawd-wince', { says })", say: `dan dia **bingung** lagi`, show: object('clawd-wince', { says: ['?', 'bingung'], act: 'shake', when: 'bingung' }) },
  { id: 's28', label: "object('clawd', { tags })", say: `tiga **perintah** clear compact`, show: object('clawd', { tags: [['/clear', 'clear'], ['/compact', 'compact']] }) },
  { id: 's29', label: "object('bookmark'), corners", say: `dan **save** video ini`, show: object('bookmark', { when: 'save' }), corners: 'claude' },
  { id: 's30', label: "bare text, ghost, grid", say: `data kalian __tidak keluar__ dari perangkat`, ghost: 'github', grid: true },
  { id: 's31', label: "lists: x v > :icon:", say: `x tanpa login
v langsung jalan
> lanjut kerja`, show: slab(terminal(['$ ollama run qwen'])) },
  { id: 's32', label: "timeline([{ date, title, mark }])", say: `ChatGPT **rilis** lalu Claude menyusul`, show: timeline([{ date: 'Nov 2022', title: 'ChatGPT', mark: 'openai' }, { date: 'Mar 2023', title: 'Claude', mark: 'claude' }]) },
  { id: 's33', label: "trend([...], { label, unit })", say: `pengguna **naik** sampai 100 juta`, show: trend([['Nov 2022', 0], ['Jan 2023', 100, 'sampai']], { label: 'Pengguna', unit: ' juta' }) },
  { id: 's34', label: "compare(columns, rows)", say: `dua **coding** cuma satu bikin gambar`, show: compare(['openai', 'claude'], [['Coding', ['v', 'v'], 'coding'], ['Bikin gambar', ['v', 'x'], 'bikin']]) },
  { id: 's35', label: "guess(text, words)", say: `dia **pilih** Jakarta dulu`, show: guess('Ibu kota Indonesia adalah', ['Jakarta', 'Bandung', 'Medan']) },
  { id: 's36', label: "call(name, { from, end })", say: `angkat atau **tutup** saja teleponnya`, show: call('Anak', { from: 'Nomor tidak dikenal', end: 'tutup' }) },
  { id: 's37', label: "cards([...], { done: 2 })", say: `ketiga kasih **bentuk** yang jelas`, show: cards([{ title: 'Peran', text: 'admin toko kopi' }, { title: 'Konteks', text: 'promo hari Jumat' }, { title: 'Bentuk', text: 'tiga kalimat' }], { done: 2 }) },
  { id: 's38', label: "chat([..., [who, 'hasil.jpg']])", say: `tulis promptnya lalu **hasilnya** begini`, show: chat([['me', 'secangkir kopi di meja, sinar pagi dari jendela'], ['openai', 'kopi-lengkap.jpg', 'hasilnya']]) },
  { id: 's39', label: "versus({ picture }, { picture })", say: `yang biasa lawan yang **lengkap**`, show: versus({ title: 'Prompt biasa', picture: 'kopi-biasa.jpg' }, { title: 'Prompt lengkap', picture: 'kopi-lengkap.jpg' }, { when: 'lawan' }) },
  { id: 's40', label: "song('lagu.wav', { title })", say: `**dengarkan** lagunya sebentar saja ya`, show: song('lagu.wav', { title: 'Hujan sore', when: 'dengarkan' }) },
];
