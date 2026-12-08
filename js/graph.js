/* ==========================================================================
   graph.js
   Mengatur kanvas grafik interaktif JSXGraph:
   - Rentang sumbu Y otomatis (view)
   - Penyesuaian warna mode terang & gelap
   - Kurva f(x) + titik geser garis singgung (mode turunan)
   - Kurva kiri/kanan + titik berlubang/penuh + kemiringan cabang (mode potongan)
   ========================================================================== */

let BD = null;

/** Ambil nilai CSS variable dari :root (otomatis berubah sesuai light/dark theme). */
const getCssColor = (name) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Hitung rentang sumbu Y [yMin, yMax] yang nyaman dilihat dari sampel kurva. */
function computeYRange(curves, xr) {
    const ys = [];
    curves.forEach((c) => {
        const a = Math.max(c.x0, xr[0]),
            b = Math.min(c.x1, xr[1]);
        for (let i = 0; i <= 200; i++) {
            const y = c.f(a + ((b - a) * i) / 200);
            if (isFinite(y)) ys.push(y);
        }
    });
    if (!ys.length) return [-5, 5];
    ys.sort((a, b) => a - b);
    const lo = Math.min(ys[Math.floor(ys.length * 0.04)], 0),
        hi = Math.max(ys[Math.floor(ys.length * 0.96)], 0),
        pad = (hi - lo || 2) * 0.2;
    return [lo - pad, hi + pad];
}

/** Hapus papan grafik lama sebelum menggambar ulang atau ganti mode. */
function clearG() {
    if (BD) {
        JXG.JSXGraph.freeBoard(BD);
        BD = null;
    }
}

/** Perbarui legenda warna di header kartu grafik sesuai mode aktif. */
function updateLegend(kind) {
    const el = document.querySelector("#g-legend");
    if (!el) return;
    if (kind === "d") {
        el.innerHTML =
            '<span><i class="legend-dot" style="background:var(--c1)"></i>f(x)</span>' +
            '<span><i class="legend-dot" style="background:var(--c3)"></i>Garis singgung</span>';
    } else {
        el.innerHTML =
            '<span><i class="legend-dot" style="background:var(--c1)"></i>f₁(x) (x &lt; a)</span>' +
            '<span><i class="legend-dot" style="background:var(--c2)"></i>f₂(x) (x ≥ a)</span>';
    }
}

/** Gambar seluruh papan JSXGraph berdasarkan objek hasil perhitungan `m`. */
function drawBoard(m) {
    clearG();
    updateLegend(m.kind);

    const xr = m.opt.xr,
        yr = computeYRange(m.curves, xr),
        c1 = getCssColor("--c1"),
        c2 = getCssColor("--c2"),
        c3 = getCssColor("--c3"),
        mut = getCssColor("--mut"),
        bg = getCssColor("--g-bg"),
        gGrid = getCssColor("--g-grid"),
        gAxis = getCssColor("--g-axis"),
        gTick = getCssColor("--g-tick"),
        ax = {
            strokeColor: gAxis,
            strokeWidth: 1.5,
            ticks: {
                strokeColor: gAxis,
                majorHeight: 8,
                minorTicks: 0,
                label: { strokeColor: gTick, highlightStrokeColor: gTick },
            },
        };

    BD = JXG.JSXGraph.initBoard("g", {
        boundingbox: [xr[0], yr[1], xr[1], yr[0]],
        axis: true,
        defaultAxes: { x: ax, y: ax },
        grid: {
            strokeColor: gGrid,
            strokeOpacity: 1,
            major: {
                face: "line",
                strokeColor: gGrid,
                strokeOpacity: 1,
                strokeWidth: 1,
            },
            minorElements: 0,
        },
        showCopyright: false,
        keepAspectRatio: false,
        pan: { enabled: true },
        zoom: { wheel: true, needShift: true },
    });

    const B = BD,
        q = { highlight: false, fixed: true },
        readEl = document.querySelector("#read");

    // Garis vertikal asimtot (jika ada penyebut bernilai 0) atau garis sambung x = a
    (m.opt.vlines || []).forEach((v) =>
        B.create(
            "line",
            [
                [v, 0],
                [v, 1],
            ],
            { ...q, strokeColor: mut, dash: 2, strokeWidth: 1.5 },
        ),
    );

    if (m.kind === "d") {
        const cv = B.create("functiongraph", [m.f], {
            ...q,
            strokeColor: c1,
            strokeWidth: 3,
        });
        // Hindari menaruh titik awal tepat di asimtot x = 0
        const vlines = m.opt.vlines || [];
        const x0 = vlines.some((v) => Math.abs(v) < 0.2) ? 1 : 0;
        const y0 = m.f(x0);

        const g = B.create("glider", [x0, isFinite(y0) ? y0 : 0, cv], {
            name: "",
            size: 6,
            fillColor: c3,
            strokeColor: bg,
            strokeWidth: 2,
            highlight: false,
        });

        // Garis singgung dinamis di posisi glider g
        B.create(
            "functiongraph",
            [(x) => m.f(g.X()) + m.df(g.X()) * (x - g.X())],
            { ...q, strokeColor: c3, dash: 2, strokeWidth: 2.2 },
        );

        const up = () => {
            const x = g.X(),
                y = m.f(x),
                k = m.df(x);
            readEl.textContent =
                isFinite(y) && isFinite(k)
                    ? "Geser titik hijau: x = " +
                      x.toFixed(2) +
                      "  |  f(x) = " +
                      y.toFixed(2) +
                      "  |  f′(x) = kemiringan = " +
                      k.toFixed(2)
                    : "x = " + x.toFixed(2) + ": fungsi tidak terdefinisi";
        };
        B.on("update", up);
        up();
    } else {
        // Mode fungsi potongan: cabang kiri (biru) dan kanan (merah)
        m.curves.forEach((c, i) =>
            B.create(
                "functiongraph",
                [c.f, i ? m.av : -1e4, i ? 1e4 : m.av],
                { ...q, strokeColor: i ? c2 : c1, strokeWidth: 3 },
            ),
        );

        const pt = (y, c, open) =>
            B.create("point", [m.av, y], {
                ...q,
                name: "",
                size: 5,
                fillColor: open ? bg : c,
                strokeColor: c,
                strokeWidth: 3,
            });

        pt(m.Lv, c1, true); // Titik berlubang untuk batas kiri (x < a)
        pt(m.Rv, c2, false); // Titik penuh untuk nilai cabang kanan (x >= a)

        // Segmen garis putus-putus penunjuk kemiringan kiri dan kanan di x = a
        B.create(
            "segment",
            [
                [m.av, m.Lv],
                [m.av - 2, m.Lv - 2 * m.mL],
            ],
            { ...q, strokeColor: c1, dash: 2, strokeWidth: 2 },
        );
        B.create(
            "segment",
            [
                [m.av, m.Rv],
                [m.av + 2, m.Rv + 2 * m.mR],
            ],
            { ...q, strokeColor: c2, dash: 2, strokeWidth: 2 },
        );

        readEl.textContent =
            "Garis putus-putus = kemiringan cabang di x = a: kiri " +
            m.sL +
            " (biru), kanan " +
            m.sR +
            " (merah).";
    }
}
