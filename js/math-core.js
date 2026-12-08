/* ==========================================================================
   math-core.js
   Aritmetika pecahan eksak (Fr) & operasi polinomial (koefisien pecahan).
   Tujuannya supaya hitungan turunan tidak terkena galat pembulatan desimal.
   ========================================================================== */

/**
 * Faktor Persekutuan Terbesar (FPB) memakai algoritma Euclid.
 * Dipakai untuk menyederhanakan pembilang dan penyebut pecahan.
 */
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));

/**
 * Kelas Fr merepresentasikan bilangan rasional eksak (n / d).
 * Penyebut selalu positif dan pecahan selalu dalam bentuk paling sederhana.
 */
class Fr {
    constructor(n, d = 1) {
        if (d === 0) throw Error("Pembagi nol");
        if (d < 0) {
            n = -n;
            d = -d;
        }
        const g = gcd(n, d) || 1;
        this.n = n / g;
        this.d = d / g;
    }

    add(o) {
        return new Fr(this.n * o.d + o.n * this.d, this.d * o.d);
    }
    sub(o) {
        return new Fr(this.n * o.d - o.n * this.d, this.d * o.d);
    }
    mul(o) {
        return new Fr(this.n * o.n, this.d * o.d);
    }
    div(o) {
        return new Fr(this.n * o.d, this.d * o.n);
    }
    neg() {
        return new Fr(-this.n, this.d);
    }
    isZero() {
        return this.n === 0;
    }
    eq(o) {
        return this.n === o.n && this.d === o.d;
    }
    /** Nilai desimal (dipakai untuk plot grafik & cek numerik). */
    val() {
        return this.n / this.d;
    }
}

/** Pembuat pecahan singkat: F(3, 4) -> 3/4, F(5) -> 5/1. */
const F = (n, d) => new Fr(n, d);

/** Format pecahan ke teks biasa (contoh: −3/4). */
const fs = (f) =>
    (f.n < 0 ? "−" : "") + Math.abs(f.n) + (f.d === 1 ? "" : "/" + f.d);

/** Format pecahan ke LaTeX untuk KaTeX (contoh: -\frac{3}{4}). */
const ftex = (f) => {
    const s = f.n < 0 ? "-" : "";
    const a = Math.abs(f.n);
    return f.d === 1 ? s + a : s + "\\frac{" + a + "}{" + f.d + "}";
};

/* --------------------------------------------------------------------------
   Polinomial: disimpan sebagai array koefisien dari pangkat rendah -> tinggi.
   Contoh: 4x^2 + 3x - 2 disimpan sebagai [F(-2), F(3), F(4)].
   -------------------------------------------------------------------------- */

/** Hapus koefisien nol di pangkat tertinggi (kecuali konstanta 0). */
const trim = (p) => {
    p = p.slice();
    while (p.length > 1 && p[p.length - 1].isZero()) p.pop();
    return p;
};

/** Penjumlahan dua polinomial. */
const padd = (a, b) => {
    const r = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
        r.push((a[i] || F(0)).add(b[i] || F(0)));
    }
    return trim(r);
};

/** Negasi & pengurangan polinomial. */
const pneg = (a) => a.map((c) => c.neg());
const psub = (a, b) => padd(a, pneg(b));

/** Perkalian dua polinomial (konvolusi koefisien). */
const pmul = (a, b) => {
    const r = Array(a.length + b.length - 1)
        .fill(0)
        .map(() => F(0));
    a.forEach((x, i) =>
        b.forEach((y, j) => (r[i + j] = r[i + j].add(x.mul(y)))),
    );
    return trim(r);
};

/** Turunan pertama polinomial menggunakan aturan pangkat: (c·x^k)' = c·k·x^(k-1). */
const pder = (a) =>
    a.length < 2
        ? [F(0)]
        : trim(a.slice(1).map((c, i) => c.mul(F(i + 1))));

/** Evaluasi eksak p(x) menggunakan metode Horner (mengembalikan objek Fr). */
const peval = (a, x) => a.reduceRight((s, c) => s.mul(x).add(c), F(0));

/** Evaluasi numerik p(x) dalam angka desimal JS (untuk grafik). */
const ev = (p, x) => p.reduceRight((s, c) => s * x + c.val(), 0);

/** Derajat polinomial dan pengecekan polinomial nol. */
const deg = (a) => a.length - 1;
const pzero = (a) => a.length === 1 && a[0].isZero();

/* --------------------------------------------------------------------------
   Formatter Teks Unicode (untuk animasi morph) & LaTeX (untuk KaTeX)
   -------------------------------------------------------------------------- */

/** Ubah angka pangkat menjadi superskrip Unicode (misal 2 -> ²). */
const sup = (k) =>
    String(k)
        .split("")
        .map((d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d])
        .join("");

const cs = (a) => (a.d === 1 ? "" + a.n : "(" + a.n + "/" + a.d + ")");

/** Format polinomial ke teks Unicode yang rapi (pangkat tinggi -> rendah). */
function pstr(p) {
    let o = "";
    for (let k = p.length - 1; k >= 0; k--) {
        const c = p[k];
        if (c.isZero() && p.length > 1) continue;
        const ng = c.n < 0,
            a = ng ? c.neg() : c,
            xs = k === 0 ? "" : k === 1 ? "x" : "x" + sup(k);
        const b = k === 0 ? cs(a) : a.eq(F(1)) ? xs : cs(a) + xs;
        o += o === "" ? (ng ? "−" : "") + b : (ng ? " − " : " + ") + b;
    }
    return o || "0";
}

/** Format satu suku c·x^k ke teks Unicode. */
const mono = (c, k) => pstr(Array(k).fill(F(0)).concat([c]));

/** Format polinomial ke string LaTeX untuk dirender oleh KaTeX. */
function ptex(p) {
    let o = "";
    for (let k = p.length - 1; k >= 0; k--) {
        const c = p[k];
        if (c.isZero() && p.length > 1) continue;
        const ng = c.n < 0,
            a = ng ? c.neg() : c,
            xs = k === 0 ? "" : k === 1 ? "x" : "x^{" + k + "}",
            cf = a.d === 1 ? "" + a.n : "\\frac{" + a.n + "}{" + a.d + "}",
            b = k === 0 ? cf : a.eq(F(1)) ? xs : cf + xs;
        o += o === "" ? (ng ? "-" : "") + b : (ng ? "-" : "+") + b;
    }
    return o || "0";
}

/** Format satu suku c·x^k ke string LaTeX. */
const monotex = (c, k) => ptex(Array(k).fill(F(0)).concat([c]));

/** Pembungkus kurung LaTeX otomatis menyesuaikan tinggi isi (\left( ... \right)). */
const par = (t) => "\\left(" + t + "\\right)";

/** Pembungkus warna faktor u (biru) dan v (merah) pada KaTeX (memerlukan trust: true). */
const utex = (t) => "\\htmlClass{u}{" + t + "}";
const vtex = (t) => "\\htmlClass{v}{" + t + "}";

/** Pembungkus warna faktor u dan v pada HTML biasa (untuk stage animasi morph). */
const U = (t) => `<span class="u">${t}</span>`;
const V = (t) => `<span class="v">${t}</span>`;

/** Gabungkan beberapa suku teks sambil merapikan tanda + / −. */
const sj = (a) =>
    a.reduce(
        (s, t, i) =>
            i ? s + (t[0] === "−" ? " − " + t.slice(1) : " + " + t) : t,
        "",
    );
