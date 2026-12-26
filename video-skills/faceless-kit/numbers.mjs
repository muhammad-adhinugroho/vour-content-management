// Numbers in a text, so that a number on the screen can be checked against what was said or attached.

/** Every number in a text, in digits or in Indonesian or English words: "dua puluh lima" is 25, "100 juta" is 100 and 100000000. */
const ONES = { nol: 0, kosong: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11, zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const TIMES = { puluh: 10, ratus: 100, hundred: 100 }, GREAT = { ribu: 1e3, thousand: 1e3, rb: 1e3, juta: 1e6, million: 1e6, jt: 1e6, miliar: 1e9, billion: 1e9, triliun: 1e12, trillion: 1e12 };
export function numbersIn(text) {
  const out = new Set(); let sum = 0, part = null;
  const end = () => { if (part !== null) { out.add(part); out.add(sum + part); } else if (sum) out.add(sum); sum = 0; part = null; };
  for (const raw of String(text).toLowerCase().split(/[\s/–—-]+/)) {
    const digits = /^[^\d\p{L}]*(\d[\d.,]*)/u.exec(raw)?.[1].replace(/[.,]+$/, ''), word = raw.replace(/[^\p{L}]/gu, '');
    if (digits) {
      end();
      // 1.200 and 1,200 are thousands, 4,5 and 4.5 a fraction
      part = /^\d{1,3}([.,]\d{3})+$/.test(digits) ? Number(digits.replace(/[.,]/g, '')) : Number(digits.replace(',', '.')); if (Number.isNaN(part)) part = null; else out.add(part);
      if (GREAT[word]) { out.add(part * GREAT[word]); end(); }
    } else if (word in ONES) part = part !== null && part >= 20 && part % 10 === 0 && ONES[word] < 10 ? part + ONES[word] : part !== null && part >= 100 && part % 100 === 0 ? part + ONES[word] : (end(), ONES[word]);
    else if (word === 'belas' && part !== null) part = part - (part % 10) + 10 + (part % 10);
    else if (word === 'seratus') part = 100; else if (word === 'seribu') { sum += 1000; part = null; out.add(1000); }
    else if (TIMES[word] && part !== null) { const last = TIMES[word] === 10 ? part % 10 : part; part = part - last + last * TIMES[word]; }
    else if (GREAT[word] && part !== null) { out.add(part); sum += part * GREAT[word]; out.add(sum); part = null; }
    else if (!/^(dan|and|koma)$/.test(word)) end();
  }
  end(); return out;
}

/** What is measured in a text, a number with its unit, in digits or in words: "dua kali", "3 jam", "Rp50.000" -> [{text, key: '2 kali'}]. */
const UNIT = { '%': '%', persen: '%', percent: '%', detik: 's', second: 's', seconds: 's', menit: 'min', minute: 'min', minutes: 'min', jam: 'h', hour: 'h', hours: 'h', hari: 'd', day: 'd', days: 'd', minggu: 'w', week: 'w', weeks: 'w', bulan: 'mo', month: 'mo', months: 'mo', tahun: 'y', year: 'y', years: 'y', kali: 'x', x: 'x', times: 'x', token: 'tok', tokens: 'tok', rupiah: 'rp', dolar: '$', dollar: '$', dollars: '$' };
export function measured(text) {
  const out = [], all = String(text).toLowerCase().replace(/(rp|\$)\s*(\d[\d.,]*)/g, (_, c, n) => ` ${n.replace(/[.,]$/, '')} ${c === '$' ? 'dolar' : 'rupiah'} `).replace(/(\d)\s*(%|x\b|[a-z])/g, '$1 $2').split(/\s+/).map((w) => w.replace(/^[^\p{L}\d%]+|[^\p{L}\d%]+$/gu, '')).filter(Boolean);
  all.forEach((w, i) => {
    const unit = Object.hasOwn(UNIT, w) && UNIT[w]; if (!unit) return;
    for (let k = Math.min(5, i); k > 0; k--) { const part = all.slice(i - k, i), n = [...numbersIn(part.join(' '))]; if (n.length && part.every((x) => numbersIn(x).size || /^(puluh|belas|ratus|ribu|juta|miliar|hundred|thousand|million|billion)$/.test(x))) { out.push({ text: [...part, w].join(' '), key: `${Math.max(...n)} ${unit}` }); break; } }
  });
  return out;
}
