// Hijri dates by the Umm al-Qura calendar, the one the Kingdom uses. Browsers carry the calendar itself.
const Hijri = (() => {
  const reader = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" });
  const MONTHS = { ar: ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"],
    en: ["Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Thani", "Jumada al-Ula", "Jumada al-Akhirah", "Rajab", "Shaban", "Ramadan", "Shawwal", "Dhu al-Qadah", "Dhu al-Hijjah"] };
  // A day is its number since 1970, so clocks and time zones never move it.
  const of = (n) => { const p = Object.fromEntries(reader.formatToParts(new Date(n * 86400000)).map((x) => [x.type, parseInt(x.value, 10)])); return [p.year || p.relatedYear, p.month, p.day]; };
  const back = (y, m, d) => {
    let n = Math.floor((y - 1390) * 354.367 + (m - 1) * 29.53 + d + 67);
    for (let i = 0; i < 90; i++) {
      const [a, b, c] = of(n), off = (y - a) * 354 + (m - b) * 29 + (d - c);
      if (a === y && b === m && c === d) return n;
      n += Math.abs(off) > 40 ? off : Math.sign((y - a) || (m - b) || (d - c));
    }
    return null;  // that month has no such day
  };
  const say = (n, arabic) => { const [y, m, d] = of(n); return arabic ? `${d} ${MONTHS.ar[m - 1]} ${y}هـ` : `${d} ${MONTHS.en[m - 1]} ${y} AH`; };
  return { of, back, say, MONTHS };
})();
if (typeof module !== "undefined") module.exports = Hijri;
