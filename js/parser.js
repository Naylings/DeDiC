/* ==========================================================================
   parser.js
   Mengubah input LaTeX dari MathLive menjadi ekspresi, lalu mem-parse menjadi
   AST (Abstract Syntax Tree) tanpa eval(), serta mengenali struktur fungsi:
   polinomial, hasil kali (u·v), atau hasil bagi (u/v).
   ========================================================================== */

/**
 * Konversi string LaTeX dari <math-field> ke ekspresi infix biasa.
 * Contoh: "\frac{x+1}{x-2}" -> "((x+1)/(x-2))", "4x^{2}" -> "4x^2".
 */
function latexToExpr(raw) {
    let s = String(raw || "").trim();
    if (!s) throw Error("Masukkan fungsi terlebih dahulu.");

    // Normalisasi perintah LaTeX yang umum dihasilkan MathLive
    s = s
        .replace(/\\left/g, "")
        .replace(/\\right/g, "")
        .replace(/\\,|\\:|\\;|\\!|\\ |\\quad|\\qquad/g, "")
        .replace(/\\cdot|\\times/g, "*")
        .replace(/\\div/g, "/")
        .replace(/\\mathrm\{([^}]*)\}/g, "$1")
        .replace(/\\mathit\{([^}]*)\}/g, "$1")
        .replace(/\{,\}/g, ".");

    /** Baca satu argumen: bisa berupa blok {...} bertingkat atau 1 karakter. */
    function readArg(str, idx) {
        while (idx < str.length && str[idx] === " ") idx++;
        if (idx >= str.length) throw Error("Ekspresi belum lengkap.");
        if (str[idx] === "{") {
            let depth = 1,
                j = idx + 1;
            while (j < str.length && depth > 0) {
                if (str[j] === "{") depth++;
                else if (str[j] === "}") depth--;
                j++;
            }
            if (depth !== 0) throw Error("Tanda kurung kurawal belum ditutup.");
            return { val: str.slice(idx + 1, j - 1), next: j };
        }
        return { val: str[idx], next: idx + 1 };
    }

    /** Telusuri LaTeX secara rekursif dari kiri ke kanan. */
    function convert(str) {
        let out = "",
            i = 0;
        while (i < str.length) {
            if (str.startsWith("\\placeholder", i)) {
                throw Error(
                    "Ekspresi belum lengkap (ada kotak kosong yang belum diisi).",
                );
            }
            if (str.startsWith("\\sqrt", i)) {
                throw Error(
                    "Akar (√) belum didukung. Hanya polinomial, hasil kali, dan hasil bagi.",
                );
            }
            if (str.startsWith("\\frac", i)) {
                const num = readArg(str, i + 5);
                const den = readArg(str, num.next);
                if (!num.val.trim() || !den.val.trim()) {
                    throw Error(
                        "Pecahan belum lengkap (isi pembilang dan penyebut).",
                    );
                }
                // Bungkus hasil pecahan dengan kurung luar agar prioritas operator aman
                out +=
                    "((" + convert(num.val) + ")/(" + convert(den.val) + "))";
                i = den.next;
                continue;
            }
            if (str[i] === "^") {
                let j = i + 1;
                while (j < str.length && str[j] === " ") j++;
                if (str[j] === "{") {
                    const exp = readArg(str, j);
                    if (!exp.val.trim()) throw Error("Pangkat belum diisi.");
                    const ce = convert(exp.val);
                    out += /^\d+$/.test(ce) ? "^" + ce : "^(" + ce + ")";
                    i = exp.next;
                    continue;
                }
                out += "^";
                i++;
                continue;
            }
            if (str[i] === "{") {
                const grp = readArg(str, i);
                if (!grp.val.trim()) {
                    throw Error("Ekspresi belum lengkap (ada kotak kosong).");
                }
                out += "(" + convert(grp.val) + ")";
                i = grp.next;
                continue;
            }
            if (str[i] === "\\") {
                const cmd = str.slice(i + 1).match(/^[a-zA-Z]+/);
                if (cmd) {
                    throw Error(
                        "Hanya variabel x dan operasi dasar yang didukung. Ditemukan: \\" +
                            cmd[0],
                    );
                }
            }
            out += str[i++];
        }
        return out;
    }

    return convert(s);
}

/**
 * Lexer: memecah string ekspresi menjadi daftar token (angka, variabel x, operator).
 */
function lex(s) {
    s = s
        .replace(/−/g, "-")
        .replace(/[×·]/g, "*")
        .replace(/÷/g, "/")
        .replace(/,/g, ".")
        .replace(
            /[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,
            (m) =>
                "^" + [...m].map((c) => "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c)).join(""),
        )
        .replace(/\s+/g, "");

    const t = [],
        re = /(\d+\.?\d*|\.\d+)|([xX])|([-+*\/^()])/y;
    let i = 0,
        m;
    while (i < s.length) {
        re.lastIndex = i;
        m = re.exec(s);
        if (!m) {
            const w = s.slice(i).match(/^[a-zA-Z]+/);
            throw Error(
                w
                    ? "Hanya variabel x yang didukung (tanpa fungsi seperti sin, log, √). Ditemukan: " +
                          w[0]
                    : "Karakter tidak dikenali: " + s[i],
            );
        }
        t.push(
            m[1] !== undefined
                ? { k: "n", v: m[1] }
                : m[2]
                  ? { k: "x" }
                  : { k: m[3] },
        );
        i = re.lastIndex;
    }
    return t;
}

/**
 * Recursive Descent Parser: mengubah LaTeX/teks menjadi pohon AST.
 * Mendukung perkalian implisit seperti 2x, 3(x+1), dan (x+1)(x-2).
 */
function parse(s) {
    const exprStr = latexToExpr(s);
    if (!exprStr.trim()) throw Error("Masukkan fungsi terlebih dahulu.");
    const t = lex(exprStr);
    let p = 0;
    const pk = () => t[p] && t[p].k;

    // Ubah angka desimal menjadi pecahan eksak Fr (misal 0.25 -> 25/100 -> 1/4)
    const num = (v) => {
        const [a, b = ""] = v.split(".");
        return F(parseInt(a + b), Math.pow(10, b.length));
    };

    function expr() {
        let a = term();
        while (pk() === "+" || pk() === "-") {
            const o = t[p++].k;
            a = { t: o, a, b: term() };
        }
        return a;
    }

    function term() {
        let a = un();
        for (;;) {
            const k = pk();
            if (k === "*" || k === "/") {
                p++;
                a = { t: k, a, b: un() };
            } else if (k === "(" || k === "x") {
                // Perkalian implisit: misalnya 4x atau (2x+1)(x-3)
                a = { t: "*", a, b: un() };
            } else return a;
        }
    }

    function un() {
        if (pk() === "-") {
            p++;
            return { t: "neg", a: un() };
        }
        if (pk() === "+") {
            p++;
            return un();
        }
        return pw();
    }

    function pw() {
        const a = at();
        if (pk() === "^") {
            p++;
            const n = t[p++];
            if (!n || n.k !== "n" || n.v.includes(".")) {
                throw Error("Pangkat harus bilangan bulat tak negatif.");
            }
            const e = parseInt(n.v);
            if (e > 8) throw Error("Pangkat maksimal 8.");
            return { t: "^", a, e };
        }
        return a;
    }

    function at() {
        const k = t[p++];
        if (!k) throw Error("Ekspresi belum lengkap.");
        if (k.k === "n") return { t: "n", v: num(k.v) };
        if (k.k === "x") return { t: "x" };
        if (k.k === "(") {
            const e = expr();
            if (pk() !== ")") throw Error("Tanda kurung belum ditutup.");
            p++;
            return e;
        }
        throw Error("Bentuk ekspresi tidak valid dekat tanda " + k.k);
    }

    const r = expr();
    if (p < t.length) throw Error("Ekspresi tidak valid.");
    return r;
}

/** Evaluasi AST menjadi satu polinomial (koefisien Fr). */
function toPoly(n) {
    switch (n.t) {
        case "n":
            return [n.v];
        case "x":
            return [F(0), F(1)];
        case "neg":
            return pneg(toPoly(n.a));
        case "+":
            return padd(toPoly(n.a), toPoly(n.b));
        case "-":
            return psub(toPoly(n.a), toPoly(n.b));
        case "*":
            return pmul(toPoly(n.a), toPoly(n.b));
        case "/": {
            const b = toPoly(n.b);
            if (pzero(b)) {
                throw Error("Penyebut bernilai nol, fungsi tidak terdefinisi.");
            }
            if (deg(b) > 0) {
                throw Error(
                    "Bentuk tidak didukung: pembagi memuat x hanya boleh di tingkat paling luar (hasil bagi dua polinomial).",
                );
            }
            return pmul(toPoly(n.a), [F(1).div(b[0])]);
        }
        case "^": {
            let r = [F(1)];
            const b = toPoly(n.a);
            for (let i = 0; i < n.e; i++) r = pmul(r, b);
            return r;
        }
    }
}

/** Validasi batas derajat maksimal 2 per faktor/pembilang/penyebut. */
const chk = (p) => {
    if (deg(p) > 2) {
        throw Error("Faktor/pembilang/penyebut berderajat maksimal 2.");
    }
};

/**
 * Klasifikasikan AST teratas menjadi:
 * - "quo"  : hasil bagi u/v (jika penyebut memuat x)
 * - "prod" : hasil kali u·v (jika kedua faktor memuat x)
 * - "poly" : polinomial biasa
 */
function analyze(a) {
    if (a.t === "/") {
        const u = toPoly(a.a),
            v = toPoly(a.b);
        if (pzero(v)) {
            throw Error("Penyebut bernilai nol, fungsi tidak terdefinisi.");
        }
        if (deg(v) > 0) {
            chk(u);
            chk(v);
            return { type: "quo", u, v };
        }
    }
    if (a.t === "*") {
        const u = toPoly(a.a),
            v = toPoly(a.b);
        if (deg(u) > 0 && deg(v) > 0) {
            chk(u);
            chk(v);
            return { type: "prod", u, v };
        }
    }
    return { type: "poly", p: toPoly(a) };
}

/** Cari akar real polinomial penyebut (derajat 1 atau 2) untuk analisis domain. */
function roots(v) {
    const r = [];
    if (deg(v) === 1) {
        r.push(v[0].neg().div(v[1]));
    } else if (deg(v) === 2) {
        const [c, b, a] = v,
            D = b.mul(b).sub(F(4).mul(a).mul(c));
        if (D.n >= 0) {
            const sn = Math.sqrt(D.n),
                sd = Math.sqrt(D.d);
            // Jika diskriminan kuadrat sempurna, pertahankan bentuk pecahan eksak
            if (Number.isInteger(sn) && Number.isInteger(sd)) {
                const s = F(sn, sd),
                    t2 = F(2).mul(a);
                r.push(b.neg().sub(s).div(t2), b.neg().add(s).div(t2));
            } else {
                const q = Math.sqrt(D.val());
                [-1, 1].forEach((g) =>
                    r.push((-b.val() + g * q) / (2 * a.val())),
                );
            }
        }
    }
    const o = r.map((x) =>
        x instanceof Fr
            ? { s: fs(x), tex: ftex(x), v: x.val() }
            : {
                  s: (+x.toFixed(4)).toString(),
                  tex: (+x.toFixed(4)).toString(),
                  v: x,
              },
    );
    return o.filter((x, i) => o.findIndex((y) => y.s === x.s) === i);
}
