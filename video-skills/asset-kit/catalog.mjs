// The asset kit: animated line icons, light transitions and sound effects made from the creator's own downloads.
// This file is the committed catalog (ids, meanings, source file names); the media itself is built by `kit.mjs import`
// into assets/EditKit (not in git: the packs come from licensed libraries). Pure data and functions, no I/O.
const normWord = (w) => String(w).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');

// id: words a line can use for it (English and Indonesian). The id is the icon's file name, " (2)" written "-2".
// Left out on purpose: exact duplicates and middle-finger.
const ICONS = `
24-hours: 24 hours daily delivery nonstop seharian jam
3d-cube: cube 3d model render kubus dimensi
abacus: count counting math hitung menghitung sempoa
airplane: flight fly plane pesawat terbang
airplane-1: flight trip plane pesawat liburan
alarm: alarm wake morning deadline bangun pagi telat
alert: alert siren urgent emergency darurat bahaya sirine
ambulance: ambulance emergency hospital darurat ambulans
angry: angry mad marah kesal
angry-1: furious rage marah emosi
angry-2: annoyed upset kesal sebal
antibiotic: virus bacteria germ bug kuman bakteri
arab-woman: woman hijab muslimah perempuan wanita
archery: archery bow aim panah memanah
arm-wrestling: compete versus fight battle rival adu lawan saingan
arrows: options choices compare difference pilihan opsi beda banding
atm: atm withdraw cash tarik tunai uang
award: award win winner champion trophy menang juara piala prestasi
baby-boy: baby child kid bayi anak
baby-stroller: baby parent stroller bayi orangtua
badminton: badminton bulutangkis shuttlecock
ball: football soccer bola sepakbola
bar-chart: ranking compare house property perbandingan peringkat rumah
bar-chart-1: chart comparison grafik perbandingan
bar-chart-2: profit loss chart naik turun untung rugi grafik
bar-chart-3: statistics data chart statistik data angka
barcode: barcode product code produk kode
barcode-scanner: scan scanner barcode pindai kasir
baseball: baseball bat
basketball: basketball score basket skor
basketball-1: basketball basket
blackboard: teach lesson learn class basics abc belajar mengajar kelas dasar pelajaran
blender: blend mix blender campur
blueprint: plan blueprint architecture design rancangan rencana arsitektur
boat: ship cargo kapal
boat-1: boat speed perahu
book: book read reading buku baca membaca
book-1: page pages halaman buku
bookmark: bookmark save favorite simpan favorit penting
books: books library knowledge study buku ilmu pengetahuan belajar perpustakaan
bored: bored boring bosan membosankan
box: box package inside kotak paket isi
break: rest timeout pause istirahat jeda
brick-wall: wall barrier block obstacle tembok penghalang hambatan
bridge: bridge connect between jembatan penghubung
briefcase: business work job career bisnis kerja pekerjaan karier
browser: browser website secure web situs aman
building: office company building kantor perusahaan gedung
cake: cake birthday kue ulangtahun
calculator: calculate cost price budget hitung biaya harga anggaran
calendar: calendar date schedule month week jadwal tanggal kalender bulan minggu
caliper: measure precise precision ukur presisi
camera: surveillance watch cctv awasi kamera
camera-1: cctv monitor security watching dipantau kamera
camper: camper road trip liburan
car: car drive fast mobil cepat
car-insurance: insurance car protect asuransi mobil
cash: money cash pay uang bayar tunai
cash-register: sell sale sales checkout jual jualan penjualan kasir
cashback: cashback refund return earn kembali untung
cashier: cashier service store kasir toko
cd: disc music album musik kaset
chat: chat talk conversation discuss ngobrol bicara diskusi percakapan
check: check vote choose done centang pilih selesai
chemistry: experiment chemistry test eksperimen kimia coba percobaan
chess: strategy chess think strategi catur taktik
chicken: food chicken dinner makan ayam
chip: chip cpu hardware processor cip prosesor
chopping-board: prepare cook persiapan masak
circular-arrows: focus loop repeat ulang fokus
click: click tap press klik tekan pencet
clock: time clock minute hour waktu jam menit
cloud-network: cloud server hosting download awan
clouds: cloud weather awan mendung
cloudy: weather cuaca cerah
cloudy-night: night sleep malam tidur
coffee-cup: coffee break morning kopi santai
cold: cold temperature dingin suhu
complete: complete delivered done order selesai pesanan beres
computer: computer desktop pc komputer
cooking: cook cooking hot masak panas
cooking-1: cook boil recipe masak rebus resep
copy: copy duplicate paste salin duplikat tiru
crane-truck: construction build bangun konstruksi
credit-card: card swipe payment kartu gesek
credit-card-1: card credit subscription kartu kredit langganan
credit-card-2: cards payment billing kartu tagihan
cricket: cricket bat
cruise: cruise vacation holiday liburan pelesir
cry: cry crying tears nangis menangis sedih
customer: customers audience people users team pelanggan orang pengguna tim audiens
cutlery: eat meal restaurant makan restoran
cutting: cut slice reduce potong kurangi
cycling: bike cycling sepeda gowes
cynical: smirk sceptical doubt ragu sinis curiga
deadlift: strong lift gym strength kuat angkat latihan otot
demolition: destroy demolish wreck hancur runtuh bongkar
destination: destination journey route goal tujuan perjalanan rute
diagram: cycle process recycle siklus proses putaran
diagram-1: overlap common combine intersection gabungan irisan persamaan
diamond: valuable premium value quality berharga nilai mahal kualitas
diploma: diploma certificate graduate ijazah sertifikat lulus
dish: dish food hidangan makanan
dna-strand: dna gene identity gen identitas
document: document file files dokumen berkas
donate: donate give charity sedekah donasi memberi
down-arrow: down decrease drop turun bawah menurun
down-left-arrow: down back turun
down-right-arrow: decline falling turun merosot
download: download safe unduh
download-1: download install save unduh pasang
drill: drill tool bor
drop: water drop air tetes
dropper: infusion blood sick infus
eclipse: eclipse sun gerhana matahari
egg: egg hatch born telur menetas lahir
electric-tower: electricity power energy listrik energi daya
email: email verified newsletter surel
emergency-call: call emergency help telepon darurat tolong
euro: euro coins currency koin
ewallet: ewallet digital wallet dompet
exchange: exchange trade swap tukar barter
expand: expand resize bigger perluas besar
export: export exit leave logout keluar ekspor
eye-scan: scan vision eye see mata lihat penglihatan
eyeglasses: glasses read detail kacamata
face-scan: face identity recognition wajah identitas
face-scan-1: faceid unlock biometric wajah
fast-backward: backward rewind previous before mundur sebelumnya dulu
fast-forward: forward next faster maju lanjut percepat
field: map area land peta lahan wilayah
finger-pointing: this look point ini lihat tunjuk
fingerprint-scan: fingerprint biometric identity sidik jari
fire: fire hot viral trending burn api panas viral bakar
first-aid-kit: aid heal obat pertolongan
fitness: dumbbell gym exercise fitness olahraga latihan
fitness-1: barbell workout training latihan olahraga
flask: lab experiment test uji lab percobaan
flow-chart: flowchart structure hierarchy organize struktur alur susunan bagan
folders: archive folders arsip folder
food-scale: weigh scale balance timbang berat seimbang
forklift: warehouse heavy gudang angkut
funnel: funnel filter filtering saring penyaring corong
gift-card: gift voucher free hadiah gratis
gift-card-1: gift bonus present hadiah bonus kado
global-warming: warming climate earth pemanasan iklim bumi
globe-earth: world earth global dunia bumi
goal: goal target peak summit mountain tujuan puncak gunung sukses
goal-1: finish race end selesai garis akhir
goal-2: goal score gol skor
golf: golf
gps: gps maps navigation navigasi peta
greed: greedy rich money kaya serakah duit cuan
grimace: awkward cringe nervous canggung gugup
growing: grow invest investment profit tumbuh investasi untung modal
hacker: hacker hack attack steal cyber peretas bobol serang curi
hammer: tools build repair palu perkakas
hammer-1: hammer fix nail palu paku
handcuffs: arrested illegal crime caught ditangkap ilegal penjara
handshake: deal agree partner collaboration sepakat kerjasama kolaborasi setuju
happy: happy pleased senang bahagia
happy-1: smile happy senyum senang
happy-2: laugh joy gembira bahagia tertawa
hat: chef recipe koki resep
heart: love like heart cinta suka hati
heartbeat: health heartbeat alive life sehat jantung hidup kesehatan
helicopter: helicopter helikopter
helmet: construction safety proyek helm
hit: conflict clash fight konflik bentrok berantem
hitchhiker: thumbs good bagus jempol
home: home house address rumah alamat
hospital: hospital doctor rumahsakit dokter
hot-air-balloon: rise adventure dream naik petualangan mimpi
hourglass: wait waiting time patience tunggu menunggu sabar waktu
html: html code coding website kode ngoding
hydraulic-breaker: drill break bongkar
id: identity profile employee identitas profil karyawan
id-badge: badge member account anggota akun
idea: idea insight solution tips ide solusi inspirasi kepikiran
import: import enter login input masuk impor
in-love: love obsessed cinta suka jatuhcinta
info: info information details informasi detail penjelasan
infographic: categories parts aspects bagian aspek kategori
infographic-elements: steps first second pertama kedua langkah
internet: internet online network web daring jaringan
irish: woman worker perempuan
jetski: jetski sea laut
key: key access password secret kunci akses rahasia
kiss: kiss cium sayang
kitchen-timer: timer minutes timer menit
laborers: worker labor builder pekerja buruh tukang
ladder: ladder climb career tangga naik panjat
laptop: laptop growth analytics laptop analitik
laugh: laugh funny lol ketawa lucu ngakak
left-arrow: back left previous kiri kembali balik
left-arrow-1: undo back return kembali batal
line-chart: trend chart data tren grafik
loading: loading slow wait lag lemot lambat loading
location: location map place lokasi peta tempat
location-1: road way jalan arah
location-3: favorite place tempat favorit
love: love care together sayang peduli bersama
love-1: love like support cinta dukung
mailing: letters inbox messages surat pesan
map: map route direction peta arah
maths: thinking think thought mikir pikir berpikir bayangin
maximize: maximize grow scale maksimal perbesar
measuring-glass: measure portion takaran porsi
measuring-tape: size measure ukuran ukur
medical-book: medical guide medis panduan
medicine: health medical kesehatan medis
medicine-1: medicine bottle obat
medicine-2: herbal remedy jamu herbal
merge: merge combine join gabung satukan
message: message mail letter pesan surat
meteor-rain: stars wish bintang harapan
microphone: microphone podcast voice speak record mikrofon suara rekam bicara
microscope: research analyze science riset penelitian teliti
microscope-1: detail inspect zoom periksa
microwave: microwave heat instan
minimize: minimize shrink smaller kecil perkecil
mixer: mixer mix campur
mixer-truck: cement foundation fondasi semen
money-bag: money rich income salary uang gaji penghasilan duit
mortarboard: graduate education student lulus pendidikan mahasiswa wisuda
mouse: mouse computer cursor kursor
muscle: strong strength power discipline kuat kekuatan otot disiplin
music: music song musik lagu
music-note: melody rhythm nada irama
namaste: thanks grateful pray terimakasih syukur doa
neutral: neutral normal biasa datar
newtons-cradle: effect impact cause consequence dampak akibat sebab efek
night: night sleep dark malam tidur gelap
no: no dont never jangan tidak bukan
noodle: noodle food mie makan
note: note reminder remember catatan ingat pengingat
notebook: write journal notes tulis jurnal catat menulis
notebook-1: checklist agenda planner habit habits routine daftar kebiasaan rutinitas
notebook-2: notebook list buku
notification-bell: notification reminder subscribe notifikasi pemberitahuan
ocean: ocean deep sea laut dalam
okay: okay perfect good oke sempurna mantap
one: one first single number satu pertama
online-security: security firewall network keamanan
online-shopping: shop ecommerce buy store belanja beli toko
oven: oven bake panggang
padlock: locked lock secure terkunci gembok aman
paint-palette: design color art creative desain warna seni kreatif
party: party celebrate pesta rayakan
passport: passport visa abroad paspor
password: password login sandi
password-1: password leak passcode sandi bocor
pay-per-click: ads paid advertising iklan bayar berbayar
payment: payment transaction secure pembayaran transaksi
payment-1: expense spend cost pengeluaran boros biaya
payment-2: loading payment tagihan
pencil: write edit draft pensil tulis edit
pepper: spice bumbu
pharmacy: pharmacy apotek
phone: call phone telepon hubungi nelpon
phone-1: call callback telepon
physics: atom physics science react fisika sains ilmiah
pie-chart: percentage share portion persen persentase bagian
pills: pill pil
pills-1: pills dose obat dosis
ping-pong: pingpong
pipette: sample drop sampel
plier: tool tang
plumbing: pipe leak pipeline pipa bocor
point: you point kamu lu anda tunjuk
police-badge: police law authority polisi hukum
postcard: postcard travel kartupos
powder: powder bedak
presentation: presentation present slides pitch presentasi
printer: print printer cetak
promote: promote marketing announce megaphone promosi pengumuman pemasaran umumkan
protect: protect care keep jaga lindungi
protection: protection system perlindungan sistem
push: stop push hold tahan dorong
push-pin: pin important remember penting tandai
pyramid: pyramid layers foundation level piramida lapisan fondasi tingkat
qr-code: qr scan kode pindai
rain: rain hujan
rain-1: weather hujan cuaca
rainbow: rainbow hope pelangi harapan
rainy: rainy storm home hujan
receipt: receipt bill invoice struk nota tagihan
recipe-book: recipe formula resep rumus
repair-tools: repair fix maintenance troubleshoot perbaiki benerin servis
right-arrow: next right forward kanan lanjut berikutnya
rise: rise fight spirit semangat bangkit lawan
rocket: rocket launch startup fast grow roket luncur cepat
rugby: rugby
sad: sad disappointed sedih kecewa
sad-1: sad hurt sedih sakithati
satellite: satellite signal satelit sinyal
save-money: save saving savings tabung nabung hemat tabungan
scanning: scan observe amati pantau
school: school sekolah
scissors: cut trim potong gunting
search: search find google research cari mencari temukan riset
settings: settings configure system setup pengaturan atur sistem
share: share spread bagikan sebar
shield: shield safe verified protect aman perisai terlindungi
shield-1: shield defense pertahanan
shipping: deliver product package kirim produk paket
shipping-1: distribute spread distribusi sebar
shopping: checkout order phone pesan
shopping-1: bag purchase buy beli belanja
shopping-basket: basket groceries keranjang
shopping-cart: cart buy keranjang beli
shopping-cart-1: cart store keranjang toko
shovel: dig deeper gali dalami
shuffle: random mix change acak ganti
shy: shy surprised malu bengong
sick: sick tired sakit capek lelah
signposts: direction decision path arah keputusan pilihan
skyline: city urban kota
slide: slide swipe scroll geser gulir
slow-cooker: slow slowly pelan perlahan
smartphone: phone mobile app hp ponsel aplikasi
smartphone-1: mobile banking transfer bayar
smile: relieved lega tenang
snow: snow salju
snow-1: freeze salju beku
social-care: help support care bantu peduli tolong
social-media: social media network community follower sosmed komunitas pengikut
spy: spy watch privacy mata-mata intip privasi
steamer: steam kukus
steps: steps process workflow order langkah proses tahap urutan alur
stethoscope: diagnose doctor check diagnosa periksa dokter
stock: stock stocks trading market saham pasar trading
stop: stop halt berhenti setop stop
storm: storm trouble crisis badai krisis masalah
street: street intersection jalan
sun: sun bright day matahari cerah siang
sunny: sunny home cerah
sunrise: sunrise new begin beginning terbit awal mulai baru
sunset: sunset terbenam sore
support: support service cs bantuan layanan
surf: surf wave selancar ombak
surgical-mask: mask masker
surprised: surprised shocked wow kaget terkejut
syringe: injection vaccine suntik vaksin
t-junction: choice split either pilihan cabang
tap: tap water keran air
target: target focus aim accurate sasaran fokus tepat
taxi: taxi ride taksi
teacher-desk: desk workspace meja kerja
tech-support: helpdesk technical teknis bantuan
tennis: tennis tenis
test-tube: test sample uji
thumbs-down: bad dislike worse jelek buruk
thumbs-up: good great like recommend bagus keren rekomendasi
thunder: fast energy power instant kilat cepat energi instan
ticket: ticket event tiket acara
timeline: roadmap milestones timeline tahapan peta
timeline-1: timeline history sejarah kronologi
toaster: toaster toast roti
tongue-out: joking fun bercanda seru
tongue-out-1: crazy silly gila konyol
train: train rail kereta
trash: trash delete remove garbage waste sampah hapus buang
travel: travel world trip jalan-jalan keliling
truck: truck delivery truk kirim
truck-1: truck haul truk
turn-down: turn down belok
turn-left: turn left belok kiri
turn-right: turn right belok kanan
turn-up: turn up belok naik
tv: tv watch show nonton acara televisi
two: two second dua kedua
umbrella: umbrella protect payung
university: university bank institution kampus bank universitas lembaga
up-arrow: up increase naik atas meningkat
up-left-arrow: up naik
up-right-arrow: growth increase naik tumbuh
upload: upload publish post unggah posting
user: user account privacy pengguna akun data
verified: verified correct right done true benar betul selesai
verified-1: quality best guaranteed terbaik kualitas terjamin
video: video content film konten
video-camera: film record shoot content rekam syuting konten
view: view views see aware awareness visible sadar lihat terlihat tayangan
volleyball: volleyball voli
vomiting: disgusted sick jijik mual
wallet: wallet budget money dompet uang
warehouse: warehouse storage gudang
warning: warning careful mistake risk danger awas hati-hati salah kesalahan risiko bahaya
wave: hello hi bye halo hai dadah
wheelchair: disability accessibility difabel
wind: wind blow angin
windy: windy angin
wink: wink kedip rahasia
wink-1: playful iseng
workplace: workspace desk office meja kantor
workplace-1: remote freelance kerja
worldwide: worldwide global everywhere dunia global
worried: worried anxious stress panic cemas khawatir stres panik takut
x-ray: inside body dalam tubuh
zigzag-arrow: complicated long ribet rumit panjang
zigzag-arrow-1: volatile naik-turun
zoom: fullscreen wide lebar penuh
zoom-1: small little tiny sedikit kecil dikit
zoom-in: closer detail zoom perbesar dekat`;

export const ICON_CATALOG = ICONS.trim().split('\n').map((line) => {
  const at = line.indexOf(': ');
  return { id: line.slice(0, at), meanings: [...new Set(line.slice(at + 2).split(' ').map(normWord))] };
});
const ICON_BY_ID = new Map(ICON_CATALOG.map((i) => [i.id, i]));

/**
 * Light transitions: black-ground clips laid over a cut with a screen blend, their brightest frame exactly on the cut.
 * tone 'accent' paints the light in the project accent, 'neutral' keeps it white. sfx: the sound that belongs to it.
 */
export const TRANSITION_CATALOG = [
  { id: 'leak', src: 'FILM BURN/FILM BURN (14).mp4', tone: 'accent', sfx: 'whoosh-air', use: 'a turn in the story: "but then", "ternyata"' },
  { id: 'leak-soft', src: 'FILM BURN/FILM BURN (25).mp4', tone: 'accent', sfx: 'whoosh-soft', use: 'a calm change of subject, a personal line' },
  { id: 'burn', src: 'FILM BURN/FILM BURN (2).mp4', tone: 'accent', sfx: 'whoosh-deep', use: 'a strong promise or claim' },
  { id: 'flare', src: 'Flare (2).mp4', tone: 'accent', sfx: 'whoosh-air', use: 'an answer, an insight arriving' },
  { id: 'film', src: 'Glitch transition/Glitch Transition (1).mov', tone: 'accent', sfx: 'shutter', use: 'looking back: "dulu", "last year"' },
  { id: 'film-strip', src: 'Glitch transition/Glitch Transition (15).mov', tone: 'neutral', sfx: 'shutter', use: 'time passing, a sequence of proofs' },
  { id: 'film-roll', src: 'Best transition (6).mp4', tone: 'neutral', sfx: 'whoosh', use: 'a before and after, 9:16 only by nature' },
  { id: 'flash', src: 'Best transition (3).mp4', tone: 'neutral', sfx: 'flash', use: 'a reveal or a result' },
  { id: 'glitch', src: 'Glitch transition/Glitch Transition (9).mov', tone: 'neutral', sfx: 'glitch', use: 'an error, a bug, a hack, a broken expectation' },
  { id: 'static', src: 'Glitch transition/Glitch Transition (18).mov', tone: 'neutral', sfx: 'static', use: 'losing signal, being cut off, a hard stop' },
  { id: 'scratch', src: 'FILM BURN/FILM BURN (22).mp4', tone: 'accent', sfx: 'whoosh', use: 'a light accent between two quick points' },
];
const TRANSITION_BY_ID = new Map(TRANSITION_CATALOG.map((t) => [t.id, t]));

const sfx = (id, src, meanings) => ({ id, src, meanings: meanings.split(' ') });
/** Sounds, trimmed and levelled at import; `hit` (measured then) is the instant that lands on the beat. */
export const SFX_CATALOG = [
  sfx('whoosh-soft', 'SFX/Swoosh/SFX- Swoosh16.mp3', 'swoosh move next'),
  sfx('whoosh', 'SFX/Swoosh/SFX- Swoosh05.mp3', 'whoosh move fast launch rocket roket luncur'),
  sfx('whoosh-air', 'SFX 2/Whoosh/fast-air-flick-blow-SBA-300070113.mp3', 'air turn flick'),
  sfx('whoosh-deep', 'SFX 2/Whoosh/deep-fast-whoosh-SBA-300070871.mp3', 'deep big heavy'),
  sfx('whip', 'SFX 2/Whoosh/cable-whip-whoosh-single-SBA-300156770.mp3', 'whip snap quick'),
  sfx('suck', 'STANDART PACK/Reverse Suction/Copy of Reverse Suction 05.wav', 'reverse pull into'),
  sfx('riser', 'STANDART PACK/Riser/Copy of Riser Short 02.wav', 'rise build tension before'),
  sfx('pop', 'STANDART PACK/Pops/MA_Jaras72_Cute_Little_Pops_1.wav', 'pop appear show'),
  sfx('pop-soft', 'STANDART PACK/Pops/MA_Jaras72_Cute_Little_Pops_5.wav', 'pop small list item'),
  sfx('bubble', 'STANDART PACK/Speech Bubble/MA_ThreeStateAudio_SpeechBubbles_02.wav', 'chat talk speech bubble ngobrol bicara'),
  sfx('click', 'SFX/random/Mouse Click - Sound Effect (HD) (1) Audio Extracted.wav', 'click mouse klik'),
  sfx('tap', 'SFX/Ui Sound/SFX- Ui01.mp3', 'tap touch phone tekan'),
  sfx('key', 'STANDART PACK/Random Mix/keyboard press.mp3', 'keyboard type code ketik kode'),
  sfx('shutter', 'STANDART PACK/Camera/Camera Shutter_01.wav', 'camera photo capture foto rekam'),
  sfx('flash', 'STANDART PACK/Camera/Camera Flash 3.wav', 'flash reveal result'),
  sfx('paper', 'SFX/Paper sounds/Paper Flip 1.wav', 'paper page read document kertas baca dokumen'),
  sfx('rip', 'STANDART PACK/Notepad/MA_Tuttkile_NotepadTearPaper_1.wav', 'tear rip delete buang hapus sobek'),
  sfx('cash', 'STANDART PACK/Random Mix/chaching.mp3', 'money sell sale income uang jual cuan gaji'),
  sfx('ding', 'SFX 2/Alarm/bells-positive-sound-SBA-300462621.mp3', 'idea right bell ide benar'),
  sfx('success', 'STANDART PACK/Random Mix/correct sfx.mp3', 'correct success done win berhasil benar menang selesai'),
  sfx('wrong', 'STANDART PACK/Random Mix/wrong answer.mp3', 'wrong no mistake fail salah gagal jangan'),
  sfx('glitch', 'SFX/Glitch sounds/Fast Glitch 4.mp3', 'glitch error bug hack rusak'),
  sfx('static', 'SFX/Glitch sounds/No Signal Glitch 1.mp3', 'signal lost static putus'),
  sfx('zap', 'SFX 2/ES Electric/ES_Electric Zap 2 - SFX Producer.mp3', 'electric energy fast listrik cepat kilat'),
  sfx('power-up', 'SFX 2/ES Electric/ES_Power Up Ascend 3 - SFX Producer.mp3', 'charge buildup before'),
  sfx('hit', 'STANDART PACK/Hit/Copy of Hit Impact Slam 01.wav', 'impact strong statement keras'),
  sfx('punch', 'STANDART PACK/Random Mix/punch.mp3', 'punch fight pukul lawan'),
  sfx('glass', 'SFX 2/Breaking/glass-break-11-SBA-300001484.mp3', 'break shatter pecah hancur'),
  sfx('lock', 'STANDART PACK/Safety Cable/Safety Cable Fasteners 2.wav', 'lock secure safe kunci aman'),
  sfx('heartbeat', 'STANDART PACK/Loop/MA_Beison_Heartbeats_Loop_5_Single.wav', 'heart fear health jantung takut sehat'),
  sfx('message', 'STANDART PACK/Random Mix/Message sound.mp3', 'message email notification pesan notifikasi'),
];

export const transitionInfo = (id) => TRANSITION_BY_ID.get(id) ?? null;

/**
 * How well an item fits the words: 3 per word equal to its id, 2 per word in its meanings,
 * 1 per word of 4+ letters sharing a 4-letter start with one of them. Returns {score, hits: [word]}.
 */
function score({ id, meanings }, words) {
  let total = 0;
  const hits = [];
  for (const raw of words) {
    const w = normWord(raw);
    const near = () => w.length >= 4 && [id, ...meanings].some((m) => m.length >= 4 && m.slice(0, 4) === w.slice(0, 4));
    const s = !w ? 0 : w === id ? 3 : meanings.includes(w) ? 2 : near() ? 1 : 0;
    if (s) { total += s; hits.push(raw); }
  }
  return { score: total, hits };
}
/** Icons that fit the words, best first: [{id, score, hits, meanings}]. */
export const rankIcons = (words) => ICON_CATALOG.map((icon) => ({ ...icon, ...score(icon, words) }))
  .filter((icon) => icon.score > 0).sort((a, b) => b.score - a.score);

/** The sound an icon makes when it lands: the one sharing most words with it, else a pop. */
export function iconSfx(id) {
  const icon = ICON_BY_ID.get(id);
  const best = icon && SFX_CATALOG.map((s) => ({ id: s.id, n: s.meanings.filter((m) => icon.meanings.includes(m)).length }))
    .sort((a, b) => b.n - a.n)[0];
  return best?.n ? best.id : 'pop';
}
