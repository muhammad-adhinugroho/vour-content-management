# Pelajaran dari gaya AI

Semua masalah yang ditemukan saat gaya AI (`slab`) dipakai untuk video sungguhan pada 25 Desember 2026, sebab aslinya, aturannya, dan pemeriksa yang menjaganya. Baca sebelum mengubah gaya ini atau membuat gaya faceless baru, misalnya Life. Aturan ringkasnya ada di `AGENTS.md` bagian 1.7.

## Pola di balik semuanya

1. **Contoh lebih kuat daripada larangan.** Agen meniru yang ia lihat. Lembar contoh berisi tiga benda berjajar, jadi video penuh benda berjajar, padahal panduannya meminta gambar yang menjelaskan.
2. **Agen hanya sekuat bahannya.** Tautan disimpan sebagai satu tangkapan layar bagian atas. Bukti terbaik ada di bawahnya dan tidak pernah terlihat, jadi agen mengisi dengan simbol.
3. **Gambar diam menyembunyikan kesalahan gerak.** Satu gambar per adegan, diambil saat semuanya sudah tenang, tidak menunjukkan kedipan, poin yang jernih terlalu cepat, atau kartu yang muncul lalu hilang.
4. **"Terlihat bagus" bukan ukuran.** Video pertama dinilai baik, padahal benda mengisi 39% waktunya dan referensi hanya 16%.
5. **Satu keluhan mewakili satu jenis kesalahan.** Pengguna menunjuk ubin Word. Kesalahan yang sama ada di kartu SOP, ikon setiap bab, dan ubin PDF.

## Gambar dan isi

| Yang terlihat | Sebab aslinya | Aturan | Penjaga |
|---|---|---|---|
| Tas dan laptop, roket dan koin: hiasan yang tidak menjelaskan apa pun | Gambar dipilih dari satu kata, bukan dari arti kalimat; lembar contoh mengajarkannya | Tampilkan hal itu sendiri, apa yang dilakukannya, atau apa yang berubah. Dua benda berdampingan dilarang; adegan yang hanya berisi benda diam paling banyak satu dari delapan dan tidak berurutan | `rules()`, `bare()` di `template/plan.js` |
| Komposisi jauh dari referensi | Tidak pernah diukur | Bandingkan pembagian waktu dengan referensi | `shares()` di `scripts/build.mjs`, tercetak di setiap build |
| Daftar folder untuk kalimat tentang tipografi | Agen tidak punya bukti lain | Simpan tautan sebagai tampilan utuh, teks selebar ponsel, dan isi lengkapnya | `apps/engine/src/video/attachments.ts` dan tesnya |
| Beberapa poin tampil sebagai logo berserakan | Tidak ada pelaku | Beberapa hal mengelilingi pelakunya (`hub`) atau menjadi daftar poin di bawah maskot | Panduan, bagian "What to show" |
| Lonceng untuk "save video ini" | Koleksi belum punya benda yang tepat | Bila tidak ada gambar yang tepat, tambah alatnya; jangan pakai yang mirip | Panduan |
| 10% sebagai bilah yang langsung terisi | `meter` dipakai untuk angka yang diucapkan | Angka yang diucapkan memakai `counter` | Panduan |

## Yang terpotong, bertumpuk, atau tidak terbaca

| Yang terlihat | Sebab aslinya | Aturan | Penjaga |
|---|---|---|---|
| Petir dan buku terpangkas di lingkarannya | Gambar digambar 112% dari bingkainya | Gambar, logo, dan kata selalu utuh | `inspect()` di `faceless-kit/checks.js` |
| Logo di belakang tertutup ubin depan | Jarak lebih kecil dari ubinnya | Tidak ada gambar yang menutupi gambar lain atau teks | `inspect()` |
| Kalimat di tangkapan layar terpenggal di kanan | Halaman ditangkap selebar desktop | Yang dibaca memakai tangkapan selebar ponsel | `read()` di `template/visuals.js` |
| Zoom ke baris riwayat commit, bukan judul repo | Memilih huruf tertinggi, padahal selisih tinggi hanya derau pembaca teks | Di antara yang hampir sama besar, judul menang | `spotOf()` dan tesnya |
| Teks lima baris ke bawah | Batasnya 16 kata, bukan baris | Paling banyak tiga baris, daftar empat | `compose()` di `template/type.js` |
| Watermark bersinggungan dengan kata yang sedang naik | Hanya posisi akhir yang dihitung | Jalur gerak juga dihitung | `inspect()` |

Satu pengecualian yang disengaja: di layar pembuka bab, watermark melintas di atas lingkaran maskot. Referensinya juga begitu.

## Waktu dan gerak

| Yang terlihat | Sebab aslinya | Aturan | Penjaga |
|---|---|---|---|
| Ubin Word jernih sebelum disebut | Hanya nama lengkap "Microsoft Word" yang dikenali; yang tidak dikenali dianggap boleh tampil | Tidak ada yang jernih sebelum disebut. Yang tidak dikenali berarti galat, bukan izin | `namedAt()`, `turns()` di `template/slab.js` |
| Pesan kedua di percakapan muncul satu detik sebelum disebut | Tanpa kata, sembilan jenis gambar memakai waktu cadangan "sebentar setelah potongan" dan tidak memberi tahu siapa pun | Tidak ada waktu cadangan untuk hal yang diungkap: katanya tidak diketahui berarti build berhenti | `due()` di `template/slab.js` |
| Kata berkedip saat diketik | Baris dihitung ulang di setiap huruf | Susun seluruh teks dulu, lalu tampilkan hurufnya satu per satu | `watch()` di `faceless-kit/checks.js` |
| Tanda tanya di kepala maskot dan jumlah bintang repo muncul di awal adegan | `says`, `thinks`, dan `facts` juga punya waktu cadangan | Sama seperti di atas | `due()` |
| Dua baris di atas gambar: kata baris kedua jatuh menembus baris pertama | Semua kata di atas gambar turun dari atas | Baris kedua masuk dari samping | `watch()` dan tesnya |
| Teks lama dan baru bertumpuk | Yang lama masih memudar saat yang baru masuk | Yang lama hilang dulu | `watch()` |
| Kartu "20 tokens", hasil rumus, dan ubin PDF hanya tampil 0,2-0,6 detik | Muncul pada kata terakhir adegan | Poin terakhir berdiri cukup lama; potongan menunggu sebentar | `pointOf()` di `template/plan.js` |
| Nama bab hilang sebelum terbaca | Kalimat berikutnya langsung menyambung | Sama seperti di atas | `HOLD` di `faceless-kit/words.js` |

## Suara dan alat

| Yang terjadi | Sebab aslinya | Aturan | Penjaga |
|---|---|---|---|
| Lima detik suara tidak tertulis | Model suara melompati satu bagian; hanya ada peringatan | Bagian bersuara tanpa kata didengar ulang | `unheard()` di `hear.py` |
| "Claude" menjadi "cloud" | Naskah pengguna tidak dipakai | Ejaan mengikuti naskah; kata yang benar-benar berbeda tetap seperti yang diucapkan | `follow()` di `faceless-kit/voice.py` |
| Teks adegan tertukar setelah build gagal | Catatan keadaan ditulis sebelum build berhasil | Tulis keadaan hanya bersama hasil yang jadi | Tes "a build that fails leaves nothing behind" |
| Status aplikasi macet di "Planning the edit" | Aplikasi mengenali satu bentuk perintah, panduan menyarankan bentuk lain | Panduan dan pembacanya diuji bersama | `apps/engine/test/steps.test.ts` |
| Aplikasi baru memakai kode lama | Mesin lama masih berjalan di port yang sama | Setelah `npm run build`, tutup aplikasi dan mesinnya, baru buka lagi | Aturan 1.7 |

## Model murah

Diuji pada 25 Desember 2026 dengan Gemini Hydrogen, DeepSeek Flash, dan Nemotron Lightning, di salinan proyek. Mereka mengikuti langkah dengan baik, tetapi hanya sekuat pesan yang mereka terima.

| Yang terjadi | Sebab aslinya | Aturan | Penjaga |
|---|---|---|---|
| Kalimat yang jelas ada di halaman dianggap tidak ada | Pembaca teks membaca "AI" sebagai "Al", kadang memberi huruf Kiril yang tampak sama | Huruf yang mirip dianggap sama; bila tetap tidak ada, pesan menyebut baris yang paling mirip | `findPhrases()`, `notThere()` di `asset-kit/screen.js` |
| Model tersesat ke berkas lain setelah satu argumen lupa ditulis | Yang muncul jejak galat Node | Semua tulisan diperiksa dulu; pesannya memuat tulisan yang benar | `misspelt()` di `template/slab.js` |
| Pilihan yang dikarang tidak berpengaruh dan tidak ada yang tahu | Pilihan asing diabaikan | Pilihan yang tidak dikenal menghentikan build | `misspelt()` |
| Kata contoh `'kata'` disalin mentah ke adegan | Pesan memakai kata pengganti | Contoh di pesan memakai kata sungguhan dari adegan itu, jadi bisa disalin | `withWord()` di `faceless-kit/words.js` |
| Tujuh kali build untuk satu kalimat yang terlewat | Pesan hanya bilang teksnya berbeda | Pesan menyebut apa yang terlewat, terulang, atau tidak pernah diucapkan | `repair()` di `faceless-kit/words.js` |
| Build diulang untuk setiap kesalahan | Build berhenti di kesalahan pertama | Semua kesalahan disebut sekaligus | `refuse()` di `scripts/build.mjs` |
| Halaman yang sama mengisi empat adegan tanpa menunjuk apa pun | Tidak ada aturannya | Halaman harus menunjuk kata yang membuktikan kalimatnya, dan titik yang sama tidak diulang | `template/visuals.js`, `rules()` |
| Kartu kredit, laptop, dan gembok mengisi 44% video | Benda yang "memegang" benda lain dianggap menjelaskan; "terlalu banyak benda" hanya saran | Hanya maskot yang bisa memegang; benda dan maskot paling banyak sepertiga video (referensi paling tinggi 31%) | `bare()`, `rules()` |
| Logo buram sepanjang 4 detik | `secret` tidak punya batas waktu | Harus ada yang jernih dalam 3,6 detik (referensi paling lama 3,4) | `rules()` |
| Halaman teks diam 4-5 detik, penonton tidak tahu harus membaca apa | Di halaman selebar ponsel, `focus` tidak menandai apa pun | Halaman yang diam lebih dari 3,5 detik harus punya kata yang ditandai | `rules()` |
| Dua kartu berisi kalimat yang sama | Isi kartu tidak diperiksa | Setiap kartu mengatakan hal yang khusus | `misspelt()` |
| Model bekerja di folder yang salah selama 12 menit | "no folder" tidak menjelaskan apa yang kurang | Pesan menyebut letak folder proyek yang benar | `slab.mjs` |
| Bukti diambil dari daftar "Archived" | Mesin tidak bisa menilainya | Baca judul di atas kata yang ditunjuk | Panduan, "Before you hand it over" |
| Label diagram terpotong oleh `zoom`, dilaporkan "utuh" | Model tidak melihatnya di gambar kecil | Build menghitungnya dan memberi angka pengganti | `close()` di `template/visuals.js` |
| Tiga model ditolak dengan "terpotong tepi layar" padahal kartunya sedang melayang masuk | Pemeriksa menilai benda yang masih bergerak | Tepi layar hanya diperiksa untuk benda yang sudah diam | `inspect()` di `faceless-kit/checks.js` |
| "10%" tampil di penghitung dan sekali lagi di teks | Hanya saran, jadi dilewati | Yang bisa dipastikan mesin menjadi aturan, bukan saran | `rules()` |
| Draf otomatis melanggar aturan tiga baris | Draf tidak mengenal aturannya | Draf mulai dari keadaan lolos | `pages()` di `scripts/draft.mjs` |

## Topik di luar repo dan skills

Diuji dengan enam naskah: sejarah AI, cara kerja, tips prompt, perbandingan aplikasi, dunia kerja, dan penipuan suara. Referensinya semua membahas alat, jadi gaya ini tidak punya gambar untuk topik lain.

| Yang terlihat | Sebab aslinya | Aturan | Penjaga |
|---|---|---|---|
| Claude dan Gemini menempel di logo ChatGPT untuk "ikut masuk" | Tidak ada gambar untuk urutan waktu | Urutan waktu memakai `timeline`, angka yang berubah memakai `trend` | Panduan, "The topic decides" |
| Batang peluang 59, 8, dan 4 yang dikarang | Tidak ada gambar untuk cara AI menebak | Angka di grafik harus diucapkan atau ada di lampiran; menebak kata memakai `guess` | `numbersIn()` di `faceless-kit/numbers.mjs` |
| "Kata 1", "Kata 2", "Hasil 1" | Contoh kosong dibiarkan | Tulis kata, langkah, atau contoh sungguhan | `misspelt()` |
| Hati untuk "empati", amplop untuk "keputusan" | Kata abstrak digambar | Kata abstrak ditulis, atau tunjukkan contohnya | `scripts/build.mjs` |
| Kalender "Minggu Ini 1" | Kalender dipakai untuk kata "minggu" | Kalender hanya untuk tanggal yang disebut | `misspelt()` |
| Tanda silang: "ChatGPT tidak bisa coding" | Sel tabel diisi supaya terlihat penuh | Silang adalah klaim "tidak bisa": hanya bila diucapkan atau ada di lampiran; selain itu selnya kosong | `scripts/build.mjs` |
| Kalender 25 Desember untuk "bikin jadwal" | Tanggal dikarang | Tanggal di kalender juga harus disebut | `scripts/build.mjs` |
| Kepala robot terpotong di sudut layar | `corners` memotong isinya dengan sengaja | `corners` hanya untuk logo atau `'?'` | `scripts/build.mjs` |
| Satu kartu yang mengulang teks di bawahnya, tiga kali | Tidak ada daftar yang bertahan antaradegan | Semua poin dalam satu daftar yang terus tampil: `done` | `misspelt()` |

## Gambar yang biasa saja, hasil buatan AI, dan pose maskot

| Yang terlihat | Sebab aslinya | Aturan | Penjaga |
|---|---|---|---|
| Papan target untuk "pilih sesuai kerjaan", robot menggeleng untuk "ngambil kerjaan", siluet orang untuk "kirim ke orang tua" | Benda sendirian boleh asal tidak terlalu banyak; tidak ada yang memeriksa artinya | Benda sendirian hanya bila ia memang hal yang diucapkan (`ALONE`: kado, buku, HP, dan sejenisnya). Tanda untuk sebuah gagasan ditolak | `strays()` di `scripts/build.mjs`, `ALONE` di `scripts/env.mjs` |
| Setelah ditolak, model memilih benda lain yang sama lemahnya | Pesannya hanya menyebut daftar jenis gambar | Pesan membawa gambar pengganti yang bisa disalin, dengan kata dari kalimat itu; bagian `< >` yang belum diisi ditolak | `propose()` di `template/plan.js`, `misspelt()` |
| Draf otomatis memakai tas kerja untuk "kerjaan" | Draf memilih benda dari satu kata | Draf hanya memakai benda dari `ALONE`; kalimat lain mendapat usulan gambar | `scripts/draft.mjs` |
| "Kerja manual" lawan "Lebih cepat" | Kartu perbandingan boleh berisi slogan | Perbandingan memuat contoh tugas yang sama, angka, atau gambar | `misspelt()` |
| Kotak prompt kosong hampir dua detik, kode terlalu kecil | Hanya saran, jadi dilewati | Menjadi aturan | `rules()`, `misspelt()` |
| Gambar hasil AI terpotong di papan, atau diganti teks "Ini gambarnya" | Papan selalu 380-560 px tingginya, dan percakapan hanya menerima teks | Gambar yang tidak dibaca tampil utuh; hasil bisa menjadi jawaban di `chat` atau berdampingan di `versus` | `isWhole()` di `template/slab.js` |
| Topik musik hanya punya gambar headphone | Lagu tidak bisa dilampirkan maupun diperdengarkan | `song` memutar lagu lampiran dengan gelombang aslinya, pelan di bawah suara. Jeda 2 detik atau lebih dibiarkan untuknya | `played()` di `faceless-kit/mix.py`, `tighten()` di `faceless-kit/voice.py` |
| Hasil yang dilampirkan pengguna tidak muncul di video | Hanya saran | Gambar, rekaman, dan lagu lampiran harus tampil | `scripts/build.mjs` |
| Maskot yang sama terus, atau pose yang tidak sesuai kalimatnya | Panduan hanya menunjuk ke gambar daftar pose, dan model murah tidak selalu melihatnya | Panduan menulis setiap pose dan artinya; pose yang tidak ada di kalimat ditolak dan yang cocok disebutkan | `strays()` |
| "Jeda 3 detik" di naskah hanya 1,6 detik di rekaman, lalu ikut dipotong | Suara buatan memendekkan jeda, dan perapih jeda memotong sisanya | Jeda yang tertulis di naskah dipenuhi panjangnya oleh alat | `rests()` di `faceless-kit/voice.py` |
| "12 tests passed" di terminal, padahal tidak ada yang dijalankan | Hanya grafik yang diperiksa angkanya | Angka di keluaran terminal juga harus diucapkan atau ada di lampiran | `scripts/build.mjs` |
| Daftar jernih di satu adegan lalu buram lagi di adegan berikutnya, atau poin terakhir tidak pernah jernih | `done` ditulis per adegan, tidak ada yang melihat daftarnya sebagai satu kesatuan | Daftar yang berlanjut buram sejak adegan pertama dan jernih semua di adegan terakhir | `makePlan()` dan `rules()` di `template/plan.js` |
| "2 jam" di penghitung dan "dua jam" di teks | Yang dibandingkan hurufnya, bukan angkanya | Satu angka tampil satu kali, juga bila dieja | `scripts/build.mjs` |
| Video dibuka dengan teks saja | Panduan memintanya, tidak ada yang menolak | Adegan pertama selalu punya gambar | `scripts/build.mjs` |
| Layar hampir kosong saat jawaban di percakapan belum keluar | Tempatnya sudah dipesan, isinya belum boleh terlihat | Tiga titik "sedang mengetik" sampai jawabannya datang | `chat` di `template/visuals.js` |
| Kartu "Satu syarat" baru muncul di kata terakhir, jadi 2,5 detik hanya ada teks | Hanya gambar buatan tangan yang diperiksa isinya di awal adegan | Semua gambar sudah ada paling lambat 0,8 detik setelah potongan; yang belum disebut tampil buram | `late()` di `faceless-kit/checks.js` |
| "Alat musik" jernih saat "aplikasi musik" diucapkan | "musiknya" tidak dikenali sebagai "musik", jadi dipakai kata yang lebih awal | Akhiran -nya, -mu, -ku dikenali | `moments()` di `faceless-kit/words.js` |
| "3 jam" lawan "15 menit" dan "dua kali lebih cepat" di kartu perbandingan, padahal tidak ada yang mengukurnya | Hanya angka di grafik dan terminal yang diperiksa | Ukuran di kartu (waktu, persen, harga), angka beserta satuannya, juga harus diucapkan atau ada di lampiran | `scripts/build.mjs` |
| Tanda `---` ikut tampil di layar | Hanya dikenali bila berdiri di barisnya sendiri; di tengah kalimat dianggap kata | Dikenali juga di tengah baris; bentuk lain yang mirip ditolak | `readSay()` di `template/plan.js`, `misspelt()` |
| Gembok di tengah diagram, maskot memakai logonya sendiri | Pusat diagram dan lencana tidak diperiksa | Yang di tengah adalah yang dibicarakan; maskot sudah berarti Claude Code | `strays()` |
| DeepSeek membaca kode empat menit sebelum mulai | Keluaran perintah tidak menyebut langkah berikutnya | Setiap perintah menutup dengan langkah berikutnya | `draft` di `scripts/slab.mjs` |

## Terlalu banyak kartu, dan semuanya abu-abu

Ditemukan pengguna pada lima video dari suaranya sendiri, 26 Desember 2026, dengan tiga referensi pilihannya sebagai pembanding.

| Yang terlihat | Sebab aslinya | Aturan | Penjaga |
|---|---|---|---|
| Hampir setiap penjelasan berupa plat putih berisi kata | Dua puluh dari empat puluh jenis gambar adalah plat, dan saran otomatis build selalu berujung di `cards`, `versus`, atau `chat`. Melarang benda diam membuat agen lari ke kartu | Kalimat diperagakan: cari kata kerjanya, lalu siapa melakukan apa pada apa. Plat paling banyak satu dari enam adegan dan tidak berurutan; sedikitnya seperempat adegan memperagakan sesuatu | `rules()`, `isPlate()` di `template/plan.js`, `ACTING` dan `PLATES` di `template/slab.js` |
| Saran pengganti sama terus | Satu pola untuk semua kalimat | Saran dipilih dari kata kerja kalimatnya ("numpuk" menjadi `pile`, "cek" menjadi `scan`), dan yang sudah terpakai tidak ditawarkan lagi | `PLAYS`, `propose()` di `template/plan.js` |
| Gerakan yang sama diulang tiga kali | Model murah memakai satu gambar untuk semuanya | Satu peragaan paling banyak dua kali dan tidak berurutan | `rules()` |
| Benda, garis, dan diagram abu-abu, videonya terasa datar | Aset dibuat putih-grafit supaya logo menonjol; referensi justru memakai benda berwarna | Semua benda berwarna dari tujuh warna yang sama; halaman, papan, dan teks tetap terang dan netral | `template/colours.js`, `test/models.test.mjs` |
| "Kamu tidur Claude Code tetap kerja Caranya gampang" terbaca satu kalimat | Titik tidak ditampilkan di layar | Satu teks satu kalimat | `rules()` |
| Tujuh dari dua puluh lembar aset keluar dengan latar kotak-kotak | Generator menggambar pola transparan, dan percakapannya meniru lembar yang salah | Lembar seperti itu ditolak; minta ulang di percakapan baru | `alpha_of()` di `scripts/objects.py` |
| "Tenggat waktu" di ubin diagram terlalu kecil untuk dibaca | Hurufnya dikecilkan supaya muat di ubin persegi | Kata lebih dari tiga huruf memakai label selebar katanya; yang tetap terlalu panjang ditolak | `tagged()` di `template/visuals.js` |
| Label kata saling menimpa sebelum terbang, dan hilang sebelum terbaca | Jaraknya tetap, padahal panjang kata berbeda; terbangnya dihitung dari kata itu saja | Disusun per baris menurut lebarnya, dan tinggal sampai kata berikutnya disebut | `collect` di `template/acts.js`, tesnya di `test/plan.test.mjs` |

## Benda gambar terlihat seperti buatan AI

Ditemukan pengguna sesudah bendanya diberi warna, 26 Desember 2026, dengan video lampu sorot buatannya sendiri sebagai pembanding.

| Yang terlihat | Sebab aslinya | Aturan | Penjaga |
|---|---|---|---|
| Benda berwarna tetapi terasa "AI slop" dan mati | Semuanya gambar jadi dari generator, satu bahan plastik untuk semua benda. Gambar hanya bisa digeser dan dimiringkan; bagiannya tidak bisa bergerak | Benda adalah model 3D dari bahan aslinya, digambar langsung setiap frame, dan punya bagian yang bergerak tepat pada katanya | `template/world.js`, `shapes.js`, `models*.js`; `test/models.test.mjs` menolak yang diam, abu-abu, hilang, atau terpotong |
| Koin jatuh dan kertas terbang terpotong di garis lurus | Kanvasnya pas dengan benda saat diam, padahal bagiannya keluar saat bergerak | Tiap model menyebut ruang yang dibutuhkan geraknya (`room`), dan diuji di lima saat | `test/models.test.mjs` |
| Muka koin berlubang, ujung bintang kusut | Tepi yang dibulatkan lebih besar daripada sudut atau geriginya | Sudut sebuah bentuk paling sedikit sebesar tepi bulatnya (`bevel`); gerigi kecil tanpa tepi bulat | dilihat di `reference/objects.jpg` |
| Logam datar jadi hitam, warna cat memucat | Logam memantulkan bagian studio yang gelap, cat memantulkan jendela yang terlalu terang | Cahaya diubah di satu tempat, lalu semua benda dilihat ulang | `surroundings()` di `template/world.js` |
| Kartu kredit memakai dua lingkaran mirip logo merek | Hiasan ditiru dari kartu asli | Benda tidak memakai tanda merek apa pun | dilihat di `reference/objects.jpg` |
| Gerakan terasa sepi, semua perpindahan berbunyi sama | Satu bunyi dari kit untuk setiap jenis gerakan, dan bendanya sendiri tidak berbunyi | Perpindahan memakai swoosh, dan benda berbunyi pada katanya | `own` dan `things` di `scripts/sounds.json` |
| Efek suara terasa tidak pas: ada yang hampir tak terdengar, ada yang menonjol | Kerasnya disamakan dari puncak gelombang, bukan dari telinga. Bunyi pendek atau bernada tinggi jadi 13 dB lebih pelan daripada swoosh | `db` berarti seberapa keras di samping suara orang, diukur seperti telinga mendengarnya di ponsel. Angkanya meniru video buatan kreator sendiri | `ear()` dan `own_effect()` di `faceless-kit/mix.py`, tesnya di `test/scripts.test.mjs` |
| Bunyi terpotong mendadak, atau baru terdengar setelah gerakannya lewat | Setiap efek dipotong di detik tetap, dan awal berkasnya yang sunyi ikut dihitung | Efek meredup sendiri; yang `at: start` mulai terdengar tepat saat bergerak, yang lain puncaknya jatuh di gerakan. Mengetik, menulis, dan jam berbunyi selama gerakannya (`until`) | `own_effect()`, `test/heard.test.mjs` |
| Centang hijau muncul tepat di kata "salah", "Pertanyaan A" berubah jadi "Pertanyaan B", dan potongan kalimat tampil seolah pilihan (uji Hydrogen dengan `docs/membuat-konten-faceless.md`) | Tulisannya sah, jadi lolos; yang salah maknanya | Centang hanya di kata yang berarti berhasil; label harus benda nyata; `pick` hanya untuk pilihan yang memang disebut | `misspelt()` di `template/slab.js`, tesnya di `test/plan.test.mjs` |
| "Kamu pernah ketipu jawaban AI?" tampil dengan logo ChatGPT, Claude, dan Gemini | Aturan logo hanya tertulis di panduan, dan contoh `chat` di panduannya sendiri memakai logo tanpa disebut | Logo yang tidak disebut dan tidak ada di lampiran ditolak; AI secara umum adalah robot. Contoh di panduan dan galeri ikut diperbaiki | "nobody names" di `scripts/build.mjs`, tesnya di `test/scripts.test.mjs` |
| Efek menutupi kata: 40 dari 295 kata kurang dari 10 dB di atas bunyi di sekitarnya, dan "dan" yang diucapkan pelan hampir hilang | Volume efek diatur terhadap rata-rata suara orang, padahal sebagian kata diucapkan jauh lebih pelan, dan ekor swoosh masuk ke kata pertama adegan berikutnya | Setiap efek turun sendiri sampai 10 dB di bawah kata yang sedang diucapkan, dan kembali penuh di jeda. Musik yang membuat satu kata kurang dari 7 dB di atas semuanya ditolak, dengan angka yang benar di pesannya | `under_words()` dan `closest()` di `faceless-kit/mix.py`, `faceless-kit/test/mix.test.mjs` |
| Empat bunyi dalam setengah detik jadi gaduh | Setiap jenis gerakan memanggil bunyinya sendiri tanpa tahu yang lain | Dalam 0,15 detik hanya satu bunyi, yang paling penting (`rank`) | `chosen()` di `faceless-kit/mix.py` |
| Dokumen yang sedang ditulis berbunyi kertas dibalik, kartu berputar berbunyi mesin kasir | Bunyi dipilih dari nama bendanya | Bunyi dipilih dari yang dilakukan modelnya (`does.txt`). Yang tidak berbunyi tidak diberi bunyi | baris `about` di `scripts/sounds.json` |
| Robot menabrak perisai tiga kali, bunyinya sekali | Bunyi dihitung terpisah dari gerakannya | Gerakan yang berulang dan bunyinya memakai daftar waktu yang sama (`triesOf()`) | `test/heard.test.mjs` |
| Centang di perisai mirip panah: sikunya melebar, tebalnya tidak rata | Bentuknya dibuat dari titik yang dikira-kira | Semua centang 3D memakai `tick()`: tebal sama, lengan panjang dua kali lengan pendek, siku tegak lurus, tergores turun lalu naik | `tick()` di `template/shapes.js`, tesnya di `test/heard.test.mjs` |

## Dari gaya Life

Ditemukan saat gaya Life dibangun, 26 Desember 2026.

| Yang terlihat | Sebab aslinya | Aturan | Penjaga |
|---|---|---|---|
| Suara bilang "jam dua pagi", jam di gambar menunjuk pukul sepuluh | Waktu di foto benda tidak ada yang memilih | Benda yang menunjukkan nilai (jam, layar, timbangan) kosong; nilainya digambar kode dari yang diucapkan | `DIALS` di `life/template/life.js` |
| Kliping berisi judul artikel lain | Kata yang sama juga ada di daftar "Baca juga" | Judul diambil dari halaman judulnya dulu, dan potongan yang memuat buktinya didahulukan | `best` di `life/scripts/build.mjs` |
| Judul berita tertimpa ikon menu atau iklan | Situs menaruh lapisan di atas isinya | Judul dipotret sendiri di lapisan teratas browser | `captureHeadline()` di `packages/carousel-engine/src/evidence/capture-web.ts` |
| Baris berita terpotong di kanan pada potongan selebar ponsel | Situs tetap memakai tata letak desktop | Paragrafnya dikembalikan ke lebar ponsel sebelum dipotret; baris yang tetap terpotong ditolak | `captureNarrow()`, `excerpt()` di `life/scripts/news.mjs` |
| Siluet terpotong rapi di paha | Generator gambar berhenti di pinggang | Setiap aset dilihat dari dekat sebelum dipakai, dan diminta ulang dengan "full length" | Panduan, "Files" di `originals/life/SKILL.upstream.md` |
| Tulisan sempat keluar dari kotaknya yang masih terbuka | Kotak dan isinya mulai bersamaan | Isi muncul setelah kotaknya terbuka | `boxes()` di `life/template/visuals.js` |
| "satu buat sisanya": sisa kalimat di layar terbaca lain | Kata di tengah kalimat dipindah ke gambar, dan kata di kiri kanannya jadi menyambung | Kata yang disembunyikan di tengah memerlukan halaman baru; hanya angka yang boleh tetap di antara teksnya | "would be read as one" di `life/scripts/rules.mjs` |
| "Berhenti ngopi" diberi gambar orang berhenti kerja | Kata pemicu gambar terlalu luas | Pemicu ditulis bersama kata penentunya (`berhenti-kerja`), dan artinya yang lain dikecualikan (`!rumah-sakit`) | `words.txt` di `life/assets`, `matches()` di `life/scripts/meaning.mjs` |
| "Rapat sampai sore" ditawari gambar orang pegal | Kata pemicu Inggris (*sore*, *gas*, *fan*) sama tulisannya dengan kata Indonesia lain | Kata pemicu Inggris hanya dipakai bila tidak berarti lain dalam bahasa Indonesia | `test/words.test.mjs` di `life` |
| "januari" huruf kecil dan "berturut turut" di layar, hanya bila dibuat dari Studio | Studio memberi daftar nama tool AI ke model suara. Bila tidak satu pun diucapkan, model berhenti menulis tanda baca dan huruf besar | Transkrip panjang tanpa satu pun tanda baca didengar ulang tanpa daftar itu. Menempelkan naskahnya di kolom naskah membuat ejaannya persis | `bare()` di `faceless-kit/voice.py` |
| "lalu kecilkan Pakai sepatu" terbaca satu kalimat | Titik tidak ditampilkan di layar | Satu teks satu kalimat; kalimat berikutnya memakai halaman atau adegan baru | "full stops are not shown" di `life/scripts/rules.mjs` |
| Siluet baru berwajah putih | Percakapan generator gambar melupakan gaya awalnya setelah banyak lembar lain | Lembar yang benar dilampirkan sebagai acuan di setiap permintaan siluet | Panduan, "Files" di `originals/life/SKILL.upstream.md` |
| Kata besar di layar "Biasanya", padahal kabarnya "belanja besar" | Draf membesarkan kata terpanjang, dan model murah membiarkan drafnya | Draf membesarkan kata isi terakhir, tempat kalimat menyebut hal barunya | `draftScenes()` di `life/scripts/draft.mjs` |
| "45 menit" sempat terbaca "45 jam", dan "7 juta" lolos padahal yang diucapkan "tujuh jam" | Angka diperiksa tanpa satuannya | Angka dibaca bersama skala dan satuannya; angka lama tampil apa adanya sampai yang baru diucapkan | `life/scripts/amounts.mjs`, `counted()` di `life/template/visuals.js` |
| Kliping bertanggal "1 Januari 2027", padahal itu tanggal aturannya mulai berlaku | Tanggal pertama di halaman dianggap tanggal terbit | Tanggal hanya diambil dari baris penulis di bawah judul dan tidak pernah dari masa depan; kalau tidak ada, pengguna ditanya | `dateIn()` di `life/scripts/news.mjs`, `before()` di `life/scripts/rules.mjs` |
| Rekaman ponsel yang berdiri tampil terpotong mendatar | Ponsel menyimpannya rebah dengan catatan "putar" | Catatan putar dibaca sebelum ukurannya dipakai | `turned()` di `life/scripts/build.mjs` |
| Banyak adegan terasa kosong: layar terisi 29%, tiga acuan 36 sampai 62% | Satu gambar kecil di tengah halaman putih, dan sudutnya dibiarkan kosong | Gambar utama sebesar ruangnya, benda topik yang buram di dua sudut, cahaya jendela. Sedikitnya 62% durasi memperlihatkan orang atau benda | `around()` dan `light()` di `life/template/visuals.js`, `SHOWN` di `life/scripts/rules.mjs`; diukur dengan `workspace/life/alat/isi.py` |
| "Lari pagi, nabung, tidur lebih cepat" hanya memperlihatkan orang lari | Satu adegan hanya punya satu gambar, sisanya jadi daftar teks | Kalimat yang menyebut beberapa hal memperlihatkan semuanya, satu per satu pada katanya | `chain`, `several()` di `life/scripts/meaning.mjs` |
| "Kamu bukan malas" memperlihatkan orang malas, "jarang gerak" memperlihatkan orang lari | Kata pemicunya cocok, artinya kebalikan | Yang disangkal dicoret, dan "jarang gerak" punya gambarnya sendiri | `strays()`, `mark` di `life/template/marks.js` |
| "Tanggal sepuluh dompet sudah kosong" memperlihatkan kalender | Kata pertama yang cocok langsung dipakai, padahal tanggal hanya menyebut kapan | Benda lain didahulukan, kalender terakhir | `meant()` di `life/scripts/meaning.mjs` |
| Bunyi perpindahan kalah dari suara orang, terutama zoom dan kabur | Berkasnya bernada rendah, dan kerasnya hanya diukur di pita suara | Bunyi perpindahan hampir sekeras suara di jeda, dan turun sendiri di bawah kata (`mix.py`). Pilih berkas yang juga punya nada tinggi, supaya tetap terdengar setelah diturunkan | `life/scripts/sounds.json`, `life/test/sounds.test.mjs`; diukur dengan `workspace/life/alat/terang.py` |
| Orang rebahan terdengar bernapas, orang berjalan terdengar melangkah; pengguna tidak menginginkannya | Setiap gambar diberi bunyi, termasuk 49 siluet | Orang tidak berbunyi. Benda hanya mengeluarkan bunyinya sendiri, bukan bunyi orang yang memakainya | `heard()` di `life/template/life.js`, "people are silent" di `life/test/sounds.test.mjs` |
| Setiap kata 10 dB di atas efek, tetapi "lakukan" dan "itu" tetap kalah dari centang dan denting | Yang diukur hanya keras keseluruhan. Huruf mati ada di atas 2000 Hz dan jauh lebih pelan daripada vokal | Nada tinggi efek diturunkan tersendiri, 8 dB di bawah huruf mati kata itu. Di jeda tetap penuh | `under_consonants()` di `faceless-kit/mix.py`, `test/mix.test.mjs`; diukur dari berkas jadinya dengan `workspace/life/alat/jelas.py` |
| Benda buram di sudut menindih kata atau nama kreator | Jaraknya dihitung dari posisi awal, padahal benda berputar dan bergeser sampai adegan habis | Ruang dihitung di posisi akhirnya, nama ikut dihindari | `around()` di `life/template/visuals.js` |
| Label dan poin tidak terbaca di ponsel | Ruang di samping gambar hanya cukup untuk huruf kecil | Label daftar berdiri di atas dan bawah gambar; poin memakai ukuran terbesar yang muat | `map()` di `life/template/visuals.js`, `compose()` di `life/template/type.js` |
| Dua render dari kode yang sama berbeda | Browser mengambil frame terlambat saat komputer sibuk, dan huruf yang membesar tidak selalu dirender sama | Bandingkan isi halaman per frame, bukan hanya gambar hasil rendernya | Cara menguji saat alat bersama diubah |

## Menambah pelajaran

Tambah satu baris hanya bila sebabnya sudah terbukti dan penjaganya sudah ada. Pemeriksa baru harus menangkap kesalahan aslinya yang dimunculkan kembali, dan tidak menuduh `examples/` serta video yang sudah benar. Kalau tidak bisa diperiksa mesin, tulis sebagai langkah di "Before you hand it over" pada `originals/slab/SKILL.upstream.md`.
