// How something works, for people who only use it. Nothing is attached and no product is the subject, so every picture
// is one ordinary example that happens on screen. The idea comes back in the same picture (guess) and turns against the viewer there.
// The only plate with words is the first scene, where the wrong answer itself has to be read.
import { chat, guess, network, prompt, trail } from './slab.js';

export const scenes = [
  { id: 'yakin', say: `Kenapa AI bisa **salah,** tapi kedengaran [[yakin banget?]]`,
    show: chat([['me', 'Ibu kota Australia apa?'], ['robot', 'Sydney. Saya yakin 100%.', 'salah']]) },
  { id: 'menebak', say: `Karena AI itu sebenarnya **menebak** (kata berikutnya.)`,
    show: network({ in: 'text:Kalimatmu', out: 'text:Kata berikutnya', when: 'kata' }) },
  { id: 'jakarta', say: `Kamu **tulis** (ibu kota Indonesia adalah,)
                         ---
                         dia pilih kata yang **paling cocok,** (yaitu Jakarta.)`,
    show: guess('Ibu kota Indonesia adalah', ['Jakarta', 'Bandung', 'Medan']) },
  { id: 'tetap', say: `Masalahnya, kalau dia **nggak tahu,** dia __tetap menebak.__`,
    show: guess('Juara lomba RT kamu tahun lalu adalah', ['Pak Budi', 'Pak Joko', 'Bu Sri'], { when: 'tetap' }) },
  { id: 'nama', say: `Ini yang disebut [[halusinasi.]]`, ghost: 'robot' },
  { id: 'sumber', say: `Jadi lakukan **tiga hal.**
                        ---
                        (Minta sumbernya, buka tautannya, dan cek ulang angkanya) **sebelum** kamu pakai.`,
    show: trail([['chat', 'Minta', { label: 'Minta sumbernya' }], ['globe', 'buka', { label: 'Buka tautannya' }], ['checklist', 'cek', { label: 'Cek angkanya' }]]) },
  { id: 'komentar', say: `(Pernah dibohongi AI?) Tulis di **komentar!**`, show: prompt('Pernah dibohongi AI?'), corners: '?' },
];
