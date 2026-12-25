// How something works, for people who only use it. Nothing is attached and no product is the subject, so every picture
// is one ordinary example that happens on screen. The idea comes back in the same picture (guess) and turns against the viewer there.
import { cards, chat, guess, object, prompt } from './slab.js';

export const scenes = [
  { id: 'yakin', say: `Kenapa AI bisa **salah,** tapi kedengaran [[yakin banget?]]`,
    show: chat([['me', 'Ibu kota Australia apa?'], ['robot', 'Sydney. Saya yakin 100%.', 'salah']]) },
  { id: 'menebak', say: `Karena AI itu sebenarnya **menebak** (kata berikutnya.)`,
    show: guess('AI menebak kata', ['berikutnya', 'pertama', 'terakhir']) },
  { id: 'jakarta', say: `Kamu **tulis** (ibu kota Indonesia adalah,)
                         ---
                         dia pilih kata yang **paling cocok,** (yaitu Jakarta.)`,
    show: guess('Ibu kota Indonesia adalah', ['Jakarta', 'Bandung', 'Medan']) },
  { id: 'tetap', say: `Masalahnya, kalau dia **nggak tahu,** dia __tetap menebak.__`,
    show: guess('Juara lomba RT kamu tahun lalu adalah', ['Pak Budi', 'Pak Joko', 'Bu Sri'], { when: 'tetap' }) },
  { id: 'nama', say: `Ini yang disebut [[halusinasi.]]`, ghost: 'robot' },
  { id: 'sumber', say: `Jadi lakukan **tiga hal.** (Minta sumbernya,)`,
    show: cards([{ mark: 'chat', title: 'Minta sumbernya', text: '“dari mana datanya?”' }, { mark: 'globe', title: 'Buka tautannya', text: 'halamannya benar ada?' }, { mark: 'checklist', title: 'Cek ulang angkanya', text: 'sama dengan sumbernya?' }], { done: 0 }) },
  { id: 'cek', say: `(buka tautannya, dan cek ulang angkanya) **sebelum** kamu pakai.`,
    show: cards([{ mark: 'chat', title: 'Minta sumbernya', text: '“dari mana datanya?”' }, { mark: 'globe', title: 'Buka tautannya', text: 'halamannya benar ada?' }, { mark: 'checklist', title: 'Cek ulang angkanya', text: 'sama dengan sumbernya?' }], { done: 1 }), cut: 'hard' },
  { id: 'komentar', say: `(Pernah dibohongi AI?) Tulis di **komentar!**`, show: prompt('Pernah dibohongi AI?'), corners: '?' },
];
