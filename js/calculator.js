/* ==========================================================================
   calculator.js
   Logika kalkulasi langkah-demi-langkah untuk:
   1. Turunan fungsi f(x) (polinomial, hasil kali, hasil bagi)
   2. Kekontinuan & diferensiabilitas fungsi potongan di titik sambung a
   Setiap fungsi mengembalikan langkah dalam format KaTeX + data grafik/morph.
   ========================================================================== */

/**
 * Hitung turunan f(x) dari string LaTeX input.
 */
function calcD(fxInput) {
    const A = analyze(parse(fxInput)),
        S = [],
        st = (h, tex, note = "") => S.push({ h, tex, note });

    let f,
        df,
        res,
        vl = [],
        FR = [],
        TX = "";

    if (A.type === "poly") {
        const p = A.p,
            d = pder(p);

        st(
            "Bentuk fungsi (polinomial)",
            "f(x) = " + ptex(p),
            "Aturan pangkat: (c·xⁿ)′ = c·n·xⁿ⁻¹",
        );

        for (let k = p.length - 1; k >= 0; k--) {
            if (p[k].isZero() && p.length > 1) continue;
            if (k > 0) {
                st(
                    "Turunkan suku " + mono(p[k], k),
                    par(monotex(p[k], k)) +
                        "' = " +
                        monotex(p[k].mul(F(k)), k - 1),
                );
            } else {
                st("Turunkan konstanta", par(monotex(p[k], 0)) + "' = 0");
            }
        }
        st("Jumlahkan hasil tiap suku", "f'(x) = " + ptex(d));

        // Frame untuk animasi morph
        const T = [];
        for (let k = p.length - 1; k >= 0; k--) {
            if (!(p[k].isZero() && p.length > 1)) T.push([p[k], k]);
        }
        FR = [
            { h: "Fungsi awal", m: "f(x) = " + pstr(p) },
            {
                h: "Beri tanda turunan pada tiap suku",
                m:
                    "f′(x) = " +
                    T.map((t) => "(" + mono(t[0], t[1]) + ")′").join(" + "),
            },
            {
                h: "Aturan pangkat: (c·xⁿ)′ = c·n·xⁿ⁻¹",
                m:
                    "f′(x) = " +
                    sj(
                        T.map((t) =>
                            t[1]
                                ? mono(t[0].mul(F(t[1])), t[1] - 1)
                                : "0",
                        ),
                    ),
            },
            { h: "Sederhanakan", m: "f′(x) = " + pstr(d) },
        ];

        TX = "f'(x) = " + ptex(d);
        res = "f′(x) = " + pstr(d);
        f = (x) => ev(p, x);
        df = (x) => ev(d, x);
    } else if (A.type === "prod") {
        const { u, v } = A,
            du = pder(u),
            dv = pder(v),
            d = padd(pmul(du, v), pmul(u, dv));

        st(
            "Kenali hasil kali f(x) = u · v",
            "f(x) = " +
                utex(par(ptex(u))) +
                "\\cdot" +
                vtex(par(ptex(v))) +
                ", \\quad " +
                utex("u = " + ptex(u)) +
                ", \\quad " +
                vtex("v = " + ptex(v)),
        );
        st(
            "Turunkan tiap faktor (aturan pangkat)",
            utex("u' = " + ptex(du)) + ", \\qquad " + vtex("v' = " + ptex(dv)),
        );
        st(
            "Aturan hasil kali: (uv)′ = u′v + uv′",
            "f'(x) = " +
                utex(par(ptex(du))) +
                vtex(par(ptex(v))) +
                " + " +
                utex(par(ptex(u))) +
                vtex(par(ptex(dv))),
        );
        st(
            "Jabarkan hasil perkalian",
            "f'(x) = " +
                par(ptex(pmul(du, v))) +
                " + " +
                par(ptex(pmul(u, dv))),
        );
        st("Sederhanakan", "f'(x) = " + ptex(d));

        const uu = "(" + pstr(u) + ")",
            vv = "(" + pstr(v) + ")";
        FR = [
            { h: "Fungsi awal: hasil kali u·v", m: "f(x) = " + U(uu) + V(vv) },
            {
                h: "Aturan hasil kali: (uv)′ = u′v + uv′",
                m:
                    "f′(x) = " +
                    U(uu + "′") +
                    V(vv) +
                    " + " +
                    U(uu) +
                    V(vv + "′"),
            },
            {
                h: "Turunkan tiap faktor",
                m:
                    "f′(x) = " +
                    U("(" + pstr(du) + ")") +
                    V(vv) +
                    " + " +
                    U(uu) +
                    V("(" + pstr(dv) + ")"),
            },
            {
                h: "Jabarkan",
                m: "f′(x) = " + sj([pstr(pmul(du, v)), pstr(pmul(u, dv))]),
            },
            { h: "Sederhanakan", m: "f′(x) = " + pstr(d) },
        ];

        TX = "f'(x) = " + ptex(d);
        res = "f′(x) = " + pstr(d);
        f = (x) => ev(u, x) * ev(v, x);
        df = (x) => ev(d, x);
    } else {
        const { u, v } = A,
            du = pder(u),
            dv = pder(v),
            N = psub(pmul(du, v), pmul(u, dv)),
            rt = roots(v),
            num = N.length === 1 ? fs(N[0]) : "(" + pstr(N) + ")",
            den = "(" + pstr(v) + ")²";

        st(
            "Kenali hasil bagi f(x) = u / v",
            "f(x) = \\frac{" +
                utex(ptex(u)) +
                "}{" +
                vtex(ptex(v)) +
                "}, \\quad " +
                utex("u = " + ptex(u)) +
                ", \\quad " +
                vtex("v = " + ptex(v)),
        );
        st(
            "Turunkan pembilang dan penyebut",
            utex("u' = " + ptex(du)) + ", \\qquad " + vtex("v' = " + ptex(dv)),
        );
        st(
            "Aturan hasil bagi: (u/v)′ = (u′v − uv′) / v²",
            "f'(x) = \\frac{" +
                utex(par(ptex(du))) +
                vtex(par(ptex(v))) +
                " - " +
                utex(par(ptex(u))) +
                vtex(par(ptex(dv))) +
                "}{" +
                vtex(par(ptex(v)) + "^{2}") +
                "}",
        );
        st(
            "Jabarkan pembilang",
            "u'v - uv' = " +
                par(ptex(pmul(du, v))) +
                " - " +
                par(ptex(pmul(u, dv))) +
                " = " +
                ptex(N),
        );
        st(
            "Hasil akhir",
            "f'(x) = \\frac{" + ptex(N) + "}{" + par(ptex(v)) + "^{2}}",
        );
        st(
            "Domain (penyebut ≠ 0)",
            rt.length
                ? "v(x) = 0 \\implies x = " + rt.map((r) => r.tex).join(",\\ ")
                : "v(x) \\neq 0 \\quad \\forall x \\in \\mathbb{R}",
            rt.length
                ? "Fungsi dan turunannya tidak terdefinisi pada titik tersebut."
                : "Penyebut tidak pernah nol pada bilangan real, sehingga fungsi terdefinisi di semua x.",
        );

        const uu = "(" + pstr(u) + ")",
            vv = "(" + pstr(v) + ")";
        FR = [
            {
                h: "Fungsi awal: hasil bagi u/v",
                m: "f(x) = " + U(uu) + " / " + V(vv),
            },
            {
                h: "Aturan hasil bagi: (u/v)′ = (u′v − uv′) / v²",
                m:
                    "f′(x) = (" +
                    U(uu + "′") +
                    V(vv) +
                    " − " +
                    U(uu) +
                    V(vv + "′") +
                    ") / " +
                    V(vv + "²"),
            },
            {
                h: "Turunkan pembilang dan penyebut",
                m:
                    "f′(x) = (" +
                    U("(" + pstr(du) + ")") +
                    V(vv) +
                    " − " +
                    U(uu) +
                    V("(" + pstr(dv) + ")") +
                    ") / " +
                    V(vv + "²"),
            },
            {
                h: "Jabarkan pembilang",
                m:
                    "f′(x) = (" +
                    pstr(pmul(du, v)) +
                    " − (" +
                    pstr(pmul(u, dv)) +
                    ")) / " +
                    V(vv + "²"),
            },
            {
                h: "Sederhanakan pembilang",
                m: "f′(x) = " + num + " / " + V(vv + "²"),
                n: rt.length
                    ? "Fungsi dan turunannya tidak terdefinisi di x = " +
                      rt.map((r) => r.s).join(" dan ") +
                      "."
                    : "",
            },
        ];

        TX =
            "f'(x) = \\frac{" +
            ptex(N) +
            "}{\\left(" +
            ptex(v) +
            "\\right)^{2}}" +
            (rt.length
                ? "\\quad(x \\neq " + rt.map((r) => r.tex).join(",\\ ") + ")"
                : "");
        res =
            "f′(x) = " +
            num +
            " / " +
            den +
            (rt.length ? "   (x ≠ " + rt.map((r) => r.s).join(", ") + ")" : "");
        vl = rt.map((r) => r.v);
        f = (x) => ev(u, x) / ev(v, x);
        df = (x) => ev(N, x) / Math.pow(ev(v, x), 2);
    }

    // Verifikasi numerik otomatis dengan metode selisih terpusat
    const vs = [-1.5, 0.5, 2.5]
        .map((x) => {
            const h = 1e-5,
                a = df(x),
                n = (f(x + h) - f(x - h)) / (2 * h);
            return isFinite(a) && isFinite(n)
                ? { x, a, n, ok: Math.abs(a - n) < 1e-3 * (1 + Math.abs(a)) }
                : null;
        })
        .filter(Boolean);

    if (vs.length) {
        st(
            "Verifikasi numerik (selisih terpusat, h = 10⁻⁵)",
            vs
                .map(
                    (v) =>
                        "x = " +
                        v.x +
                        ":\\ f' = " +
                        v.a.toFixed(4) +
                        " \\approx " +
                        v.n.toFixed(4) +
                        (v.ok ? "\\;\\checkmark" : "\\;\\times"),
                )
                .join(", \\quad "),
        );
    }

    return {
        kind: "d",
        tex: TX,
        frames: FR,
        steps: S,
        res,
        cls: "",
        f,
        df,
        curves: [{ f, x0: -6, x1: 6, color: "var(--c1)" }],
        opt: { xr: [-6, 6], vlines: vl },
    };
}

/** Validasi cabang polinomial pada fungsi potongan (maksimal derajat 2). */
function toP(rawLatex, name) {
    const p = toPoly(parse(rawLatex));
    if (deg(p) > 2) {
        throw Error(name + " harus linear atau kuadrat (derajat maksimal 2).");
    }
    return p;
}

/**
 * Hitung kekontinuan dan diferensiabilitas fungsi potongan f1(x) & f2(x) di titik a.
 */
function calcP(f1Input, f2Input, paInput) {
    const f1 = toP(f1Input, "f₁(x)"),
        f2 = toP(f2Input, "f₂(x)"),
        ap = toPoly(parse(paInput));

    if (deg(ap) > 0) throw Error("Titik a harus berupa bilangan.");

    const a = ap[0],
        av = a.val(),
        atex = ftex(a),
        as = fs(a),
        L = peval(f1, a),
        R = peval(f2, a),
        d1 = pder(f1),
        d2 = pder(f2),
        mL = peval(d1, a),
        mR = peval(d2, a),
        cont = L.eq(R),
        S = [],
        st = (h, tex, note = "") => S.push({ h, tex, note }),
        nt = cont ? "" : " (kemiringan cabang)";

    st(
        "Bentuk fungsi potongan",
        "f(x) = \\begin{cases} " +
            utex(ptex(f1)) +
            ", & x < " +
            atex +
            " \\\\ " +
            vtex(ptex(f2)) +
            ", & x \\ge " +
            atex +
            " \\end{cases}",
    );
    st(
        "Nilai f(a) memakai cabang x ≥ a",
        "f(" + atex + ") = " + vtex("f_2(" + atex + ")") + " = " + ftex(R),
    );
    st(
        "Limit kiri",
        "\\lim_{x \\to " +
            atex +
            "^{-}} f(x) = " +
            utex("f_1(" + atex + ")") +
            " = " +
            ftex(L),
    );
    st(
        "Limit kanan",
        "\\lim_{x \\to " +
            atex +
            "^{+}} f(x) = " +
            vtex("f_2(" + atex + ")") +
            " = " +
            ftex(R),
    );
    st(
        "Kekontinuan di x = " + as,
        cont
            ? "f(" +
                  atex +
                  ") = \\lim_{x \\to " +
                  atex +
                  "^{-}} f(x) = \\lim_{x \\to " +
                  atex +
                  "^{+}} f(x) = " +
                  ftex(R)
            : "\\lim_{x \\to " +
                  atex +
                  "^{-}} f(x) = " +
                  ftex(L) +
                  " \\neq " +
                  ftex(R) +
                  " = \\lim_{x \\to " +
                  atex +
                  "^{+}} f(x)",
        cont
            ? "Kontinu di x = " + as
            : "Tidak kontinu di x = " + as + " (ada loncatan).",
    );
    st(
        "Turunan tiap cabang (aturan pangkat)",
        utex("f_1'(x) = " + ptex(d1)) +
            ", \\qquad " +
            vtex("f_2'(x) = " + ptex(d2)),
    );
    st(
        "Turunan kiri" + nt,
        "f'_{-}(" +
            atex +
            ") = " +
            utex("f_1'(" + atex + ")") +
            " = " +
            ftex(mL),
    );
    st(
        "Turunan kanan" + nt,
        "f'_{+}(" +
            atex +
            ") = " +
            vtex("f_2'(" + atex + ")") +
            " = " +
            ftex(mR),
    );

    let res,
        TX = "",
        cls = "";
    if (!cont) {
        TX = "f'(" + atex + ") \\text{ tidak ada}";
        res =
            "Tidak diferensiabel di x = " +
            as +
            ", karena fungsi tidak kontinu.";
        cls = "bad";
    } else if (mL.eq(mR)) {
        TX = "f'(" + atex + ") = " + ftex(mL);
        res =
            "Diferensiabel di x = " +
            as +
            ": kontinu dan turunan kiri = turunan kanan.";
    } else {
        TX =
            "f'_{-}(" +
            atex +
            ") = " +
            ftex(mL) +
            " \\neq " +
            ftex(mR) +
            " = f'_{+}(" +
            atex +
            ")";
        res =
            "Tidak diferensiabel di x = " +
            as +
            " meskipun kontinu (grafik membentuk sudut).";
        cls = "bad";
    }

    const FR = [
        {
            h: "Fungsi potongan",
            m:
                U("f₁(x) = " + pstr(f1)) +
                ",    " +
                V("f₂(x) = " + pstr(f2)) +
                ",    a = " +
                as,
        },
        {
            h: "Limit kiri dan kanan di x = a",
            m:
                U("f₁(" + as + ") = " + fs(L)) +
                ",    " +
                V("f₂(" + as + ") = " + fs(R)),
        },
        {
            h: "Cek kekontinuan",
            m: cont
                ? fs(L) + " = " + fs(R) + "  →  kontinu di x = " + as
                : fs(L) + " ≠ " + fs(R) + "  →  tidak kontinu",
        },
    ];
    if (cont) {
        FR.push(
            {
                h: "Turunkan tiap cabang",
                m:
                    U("f₁′(x) = " + pstr(d1)) +
                    ",    " +
                    V("f₂′(x) = " + pstr(d2)),
            },
            {
                h: "Turunan kiri dan kanan di x = a",
                m:
                    U("f₁′(" + as + ") = " + fs(mL)) +
                    ",    " +
                    V("f₂′(" + as + ") = " + fs(mR)),
            },
            {
                h: "Kesimpulan",
                m: mL.eq(mR)
                    ? fs(mL) + " = " + fs(mR) + "  →  diferensiabel di x = " + as
                    : fs(mL) +
                      " ≠ " +
                      fs(mR) +
                      "  →  tidak diferensiabel (grafik bersudut)",
            },
        );
    } else {
        FR.push({
            h: "Kesimpulan",
            m: "Tidak kontinu  →  tidak diferensiabel di x = " + as,
        });
    }

    const xr = [av - 5, av + 5],
        Lv = L.val(),
        Rv = R.val();

    if (cont) {
        const h = 1e-6,
            qL = (R.val() - ev(f1, av - h)) / h,
            qR = (ev(f2, av + h) - R.val()) / h,
            ok =
                Math.abs(qL - mL.val()) < 1e-3 &&
                Math.abs(qR - mR.val()) < 1e-3;
        st(
            "Verifikasi numerik (h = 10⁻⁶)",
            "\\text{kiri} \\approx " +
                qL.toFixed(4) +
                "\\;(" +
                ftex(mL) +
                "), \\quad \\text{kanan} \\approx " +
                qR.toFixed(4) +
                "\\;(" +
                ftex(mR) +
                ")" +
                (ok ? "\\;\\checkmark" : "\\;\\times"),
        );
    }

    return {
        kind: "p",
        tex: TX,
        frames: FR,
        steps: S,
        res,
        cls,
        cont,
        mL: mL.val(),
        mR: mR.val(),
        av,
        Lv,
        Rv,
        sL: fs(mL),
        sR: fs(mR),
        curves: [
            { f: (x) => ev(f1, x), x0: xr[0], x1: av, color: "var(--c1)" },
            { f: (x) => ev(f2, x), x0: av, x1: xr[1], color: "var(--c2)" },
        ],
        opt: {
            xr,
            vlines: [av],
            pts: [
                { x: av, y: Lv, color: "var(--c1)", open: true },
                { x: av, y: Rv, color: "var(--c2)", open: false },
            ],
        },
    };
}
