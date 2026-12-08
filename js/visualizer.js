/* ==========================================================================
   visualizer.js
   Animasi morph antar tahap (seperti transisi Morph di PowerPoint) memakai
   anime.js dan algoritma LCS (Longest Common Subsequence) untuk mencocokkan
   karakter yang sama di antara dua tahap berturut-turut.
   ========================================================================== */

const { animate, utils } = window.anime || {};

let HOLD = 1500,
    DUR = 950;

/** State pemutaran animasi langkah. */
const ST = { fr: [], i: 0, cur: [], tm: 0, play: true };

/** Pecah HTML frame menjadi daftar token karakter beserta kelas warnanya (.u/.v). */
function toks(html) {
    const d = document.createElement("div");
    d.innerHTML = html;
    const o = [];
    (function walk(n, cls) {
        n.childNodes.forEach((k) => {
            if (k.nodeType === 3) {
                for (const ch of k.textContent) o.push({ ch, c: cls });
            } else {
                walk(k, k.className || cls);
            }
        });
    })(d, "");
    return o;
}

/** Longest Common Subsequence: mencocokkan indeks karakter lama -> baru. */
function lcs(a, b) {
    const n = a.length,
        m = b.length,
        t = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
            t[i][j] =
                a[i] === b[j]
                    ? t[i + 1][j + 1] + 1
                    : Math.max(t[i + 1][j], t[i][j + 1]);
        }
    }
    const mp = new Map();
    let i = 0,
        j = 0;
    while (i < n && j < m) {
        if (a[i] === b[j]) {
            mp.set(j, i);
            i++;
            j++;
        } else if (t[i + 1][j] >= t[i][j + 1]) i++;
        else j++;
    }
    return mp;
}

/** Hitung posisi (x, y) tiap karakter pada elemen pengukur tersembunyi #lay. */
function layoutTokens(tk) {
    const L = document.querySelector("#lay");
    L.textContent = "";
    const sp = tk.map((t) => {
        const s = document.createElement("span");
        s.textContent = t.ch;
        L.appendChild(s);
        return s;
    });
    const r0 = L.getBoundingClientRect();
    return sp.map((s) => {
        const r = s.getBoundingClientRect();
        return { x: r.left - r0.left, y: r.top - r0.top };
    });
}

/** Animasikan transisi ke frame ke-i. */
function morph(i) {
    const fr = ST.fr[i],
        tk = toks(fr.m),
        pos = layoutTokens(tk),
        sm = document.querySelector("#sm");

    sm.style.height = document.querySelector("#lay").offsetHeight + "px";

    const idx = tk.map((t, k) => k).filter((k) => tk[k].ch.trim()),
        first = !ST.cur.length,
        mp = lcs(
            ST.cur.map((c) => c.ch),
            idx.map((k) => tk[k].ch),
        ),
        used = new Set(mp.values()),
        next = [];

    // Karakter lama yang tidak terpakai memudar keluar
    ST.cur.forEach((c, o) => {
        if (!used.has(o)) {
            utils.remove(c.el);
            animate(c.el, {
                opacity: 0,
                scale: 0.5,
                duration: DUR * 0.45,
                ease: "inQuad",
                onComplete: () => c.el.remove(),
            });
        }
    });

    // Karakter tetap bergerak mulus ke posisi baru; karakter baru muncul perlahan
    idx.forEach((k, j) => {
        const t = tk[k],
            p = pos[k];
        if (mp.has(j)) {
            const c = ST.cur[mp.get(j)];
            utils.remove(c.el);
            c.el.className = "tk " + t.c;
            animate(c.el, {
                left: p.x + "px",
                top: p.y + "px",
                opacity: 1,
                scale: 1,
                duration: DUR,
                ease: "inOutCubic",
            });
            next.push(c);
        } else {
            const el = document.createElement("span");
            el.className = "tk " + t.c;
            el.textContent = t.ch;
            el.style.left = p.x + "px";
            el.style.top = p.y + "px";
            el.style.opacity = 0;
            sm.appendChild(el);
            animate(el, {
                opacity: 1,
                scale: [0.5, 1],
                delay: first ? j * 28 : DUR * 0.55,
                duration: first ? 350 : DUR * 0.45,
                ease: "outQuad",
            });
            next.push({ ch: t.ch, el });
        }
    });

    ST.cur = next;
    document.querySelector("#sn").textContent = i + 1 + "/" + ST.fr.length + "  ";
    document.querySelector("#st").textContent = fr.h;
    document.querySelector("#sc").textContent = fr.n || "";
    animate("#st,#sc", { opacity: [0, 1], duration: 500, ease: "linear" });

    [...document.querySelector("#sdots").children].forEach((d, k) =>
        d.classList.toggle("on", k === i),
    );
}

/** Putar animasi mulai dari frame ke-i. */
function playStage(i) {
    clearTimeout(ST.tm);
    ST.i = i;
    morph(i);
    if (ST.play) {
        if (i < ST.fr.length - 1) {
            ST.tm = setTimeout(() => playStage(i + 1), DUR + HOLD);
        } else {
            ST.play = false;
            document.querySelector("#pl").innerHTML =
                '<i class="bi bi-arrow-clockwise"></i>';
        }
    }
}

/** Loncat manual ke frame tertentu (jeda otomatis). */
function manualStage(i) {
    ST.play = false;
    document.querySelector("#pl").innerHTML = '<i class="bi bi-play-fill"></i>';
    playStage(Math.max(0, Math.min(ST.fr.length - 1, i)));
}

/** Hentikan dan sembunyikan stage animasi. */
function stopStage() {
    clearTimeout(ST.tm);
    document.querySelector("#stage").hidden = true;
}

/** Mulai animasi morph untuk hasil perhitungan `m`. */
function startStage(m) {
    if (!m) return;
    if (typeof anime === "undefined") {
        document.querySelector("#read").textContent =
            "Pustaka anime.js tidak termuat.";
        return;
    }
    clearTimeout(ST.tm);
    document
        .querySelector("#sm")
        .querySelectorAll(".tk")
        .forEach((e) => e.remove());

    ST.cur = [];
    ST.fr = m.frames.filter((f, i, a) => !i || f.m !== a[i - 1].m);
    ST.play = true;
    document.querySelector("#pl").innerHTML = '<i class="bi bi-pause-fill"></i>';
    const dots = document.querySelector("#sdots");
    dots.innerHTML = "";
    ST.fr.forEach((_, k) => {
        const d = document.createElement("i");
        d.className = "sdot";
        d.onclick = () => manualStage(k);
        dots.appendChild(d);
    });
    document.querySelector("#stage").hidden = false;
    playStage(0);
}
