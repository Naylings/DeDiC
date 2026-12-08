/* ==========================================================================
   app.js
   Penghubung utama UI:
   - Konfigurasi MathLive & keyboard virtual khusus kalkulus
   - Render hasil akhir dan daftar langkah memakai KaTeX
   - Pengaturan tab mode, tombol aksi, contoh cepat, tema gelap/terang, & resize
   ========================================================================== */

const $ = (s) => document.querySelector(s);

let mode = "d"; // "d" = Turunan f(x), "p" = Fungsi Potongan
let M = null; // Menyimpan hasil perhitungan terakhir untuk grafik & animasi
let activeMf = $("#fx");

/* --------------------------------------------------------------------------
   1. Konfigurasi MathLive & Keyboard Virtual Khusus
   -------------------------------------------------------------------------- */
if (window.MathfieldElement) {
  MathfieldElement.fontsDirectory = "vendor/mathlive/fonts";
  MathfieldElement.soundsDirectory = null; // Matikan suara ketikan
}

if (window.mathVirtualKeyboard) {
  window.mathVirtualKeyboard.layouts = [
    {
      label: "Kalkulator",
      tooltip: "Keyboard rumus turunan",
      rows: [
        [
          { latex: "x" },
          { latex: "x^{2}" },
          {
            insert: "#@^{#?}",
            latex: "\\square^{\\square}",
            tooltip: "Pangkat",
          },
          {
            insert: "\\frac{#@}{#?}",
            latex: "\\frac{\\square}{\\square}",
            tooltip: "Pecahan",
          },
          "(",
          ")",
        ],
        [
          "7",
          "8",
          "9",
          { latex: "+", key: "+" },
          { latex: "-", key: "-" },
          "[backspace]",
        ],
        [
          "4",
          "5",
          "6",
          { latex: "\\cdot", key: "*", label: "×", tooltip: "Kali" },
          "[left]",
          "[right]",
        ],
        [
          "1",
          "2",
          "3",
          "0",
          ".",
          {
            label: "Hitung ↵",
            class: "action primary",
            command: "commit",
          },
        ],
      ],
    },
  ];
}

/* --------------------------------------------------------------------------
   2. Render Hasil Akhir & Daftar Langkah dengan KaTeX
   -------------------------------------------------------------------------- */
const katexStepOpts = {
  displayMode: false,
  trust: true,
  strict: false,
  throwOnError: false,
};

function renderOutput(model) {
  const out = $("#out");
  out.innerHTML = "";

  // Kartu hasil akhir di bagian atas
  const resCard = document.createElement("div");
  resCard.className = "res mb-3 " + model.cls;
  resCard.innerHTML =
    `<div class="res-title">${model.cls === "bad" ? "Kesimpulan" : "Hasil Akhir"}</div>` +
    (model.tex ? '<div class="res-tex" id="rt"></div>' : "") +
    `<div class="res-sub">${model.res}</div>`;
  out.appendChild(resCard);

  if (model.tex) {
    katex.render(model.tex, $("#rt"), {
      displayMode: true,
      trust: true,
      strict: false,
      throwOnError: false,
    });
  }

  // Judul daftar langkah
  const hdr = document.createElement("div");
  hdr.className = "small fw-semibold mb-2 text-uppercase";
  hdr.style.color = "var(--mut)";
  hdr.style.letterSpacing = "0.04em";
  hdr.textContent = "Langkah-langkah Penyelesaian";
  out.appendChild(hdr);

  // Tiap langkah dirender dengan \displaystyle agar pecahan & pangkat proporsional
  model.steps.forEach((s, idx) => {
    const card = document.createElement("div");
    card.className = "step";

    const top = document.createElement("div");
    top.className = "d-flex align-items-center gap-2 mb-1";
    const num = document.createElement("span");
    num.className = "step-num";
    num.textContent = idx + 1;
    const h = document.createElement("div");
    h.className = "h";
    h.textContent = s.h;
    top.append(num, h);
    card.appendChild(top);

    if (s.tex) {
      const m = document.createElement("div");
      m.className = "m";
      katex.render("\\displaystyle " + s.tex, m, katexStepOpts);
      card.appendChild(m);
    }
    if (s.note) {
      const n = document.createElement("div");
      n.className = "note";
      n.textContent = s.note;
      card.appendChild(n);
    }
    out.appendChild(card);
  });

  drawBoard(model);
}

/* --------------------------------------------------------------------------
   3. Event Tombol Hitung, Kontrol Animasi, & MathLive
   -------------------------------------------------------------------------- */
$("#go").onclick = () => {
  stopStage();
  try {
    M =
      mode === "d"
        ? calcD($("#fx").value)
        : calcP($("#f1").value, $("#f2").value, $("#pa").value);
    renderOutput(M);
    $("#viz").disabled = false;
  } catch (e) {
    M = null;
    $("#viz").disabled = true;
    clearG();
    $("#read").textContent = "";
    $("#out").innerHTML =
      `<div class="res err"><i class="bi bi-exclamation-triangle-fill me-2"></i>${e.message}</div>`;
  }
};

$("#viz").onclick = () => startStage(M);
$("#pv").onclick = () => manualStage(ST.i - 1);
$("#nx").onclick = () => manualStage(ST.i + 1);
$("#pl").onclick = () => {
  if (ST.play) {
    ST.play = false;
    clearTimeout(ST.tm);
    $("#pl").innerHTML = '<i class="bi bi-play-fill"></i>';
  } else {
    ST.play = true;
    $("#pl").innerHTML = '<i class="bi bi-pause-fill"></i>';
    playStage(ST.i >= ST.fr.length - 1 ? 0 : ST.i + 1);
  }
};
$("#spd").onchange = (e) => {
  const k = +e.target.value;
  DUR = 950 * k;
  HOLD = 1500 * k;
};

// Listener untuk seluruh <math-field>
document.querySelectorAll("math-field").forEach((mf) => {
  mf.addEventListener("focus", () => {
    activeMf = mf;
  });
  mf.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      $("#go").click();
    }
  });
  // Hanya hitung jika commit terjadi saat field masih aktif (bukan saat pindah kolom)
  mf.addEventListener("change", () => {
    if (document.activeElement === mf) $("#go").click();
  });
});

// Kontrol tombol Keyboard Virtual & padding halaman saat keyboard terbuka
if (window.mathVirtualKeyboard) {
  $("#kb-btn").onclick = () => {
    const target =
      activeMf && !activeMf.closest("[hidden]")
        ? activeMf
        : mode === "d"
          ? $("#fx")
          : $("#f1");
    if (window.mathVirtualKeyboard.visible) {
      window.mathVirtualKeyboard.hide();
    } else {
      target.focus();
      window.mathVirtualKeyboard.show();
    }
  };

  window.mathVirtualKeyboard.addEventListener("virtual-keyboard-toggle", () => {
    const vis = window.mathVirtualKeyboard.visible;
    $("#kb-btn").classList.toggle("btn-secondary", vis);
    $("#kb-btn").classList.toggle("btn-outline-secondary", !vis);
  });

  window.mathVirtualKeyboard.addEventListener("geometrychange", (ev) => {
    const h =
      window.mathVirtualKeyboard.visible && ev.detail?.boundingRect
        ? ev.detail.boundingRect.height
        : 0;
    document.body.style.paddingBottom = h ? h + 16 + "px" : "";
  });
}

/* --------------------------------------------------------------------------
   4. Tab Mode & Contoh Cepat (Chips)
   -------------------------------------------------------------------------- */
document.querySelectorAll(".mode-tabs button").forEach((b) => {
  b.onclick = () => {
    mode = b.dataset.t;
    document
      .querySelectorAll(".mode-tabs button")
      .forEach((x) => x.classList.toggle("active", x === b));
    stopStage();
    $("#sd").hidden = mode !== "d";
    $("#sp").hidden = mode !== "p";
    activeMf = mode === "d" ? $("#fx") : $("#f1");
    M = null;
    $("#viz").disabled = true;
    $("#out").innerHTML = "";
    clearG();
    updateLegend(mode);
    $("#read").textContent = "";
  };
});

[
  { tex: "4x^{2}+3x-2", val: "4x^{2}+3x-2" },
  { tex: "(2x+1)(x-3)", val: "(2x+1)(x-3)" },
  { tex: "\\frac{x+1}{x-2}", val: "\\frac{x+1}{x-2}" },
].forEach((item) => {
  const c = document.createElement("button");
  c.type = "button";
  c.className = "chip";
  katex.render(item.tex, c, { throwOnError: false });
  c.onclick = () => {
    $("#fx").value = item.val;
    activeMf = $("#fx");
    $("#go").click();
  };
  $("#cd").appendChild(c);
});

[
  ["x^{2}", "2x-1", "1", "kontinu & mulus"],
  ["x^{2}", "3x-2", "1", "kontinu, ada sudut"],
  ["3x-1", "2x+1", "0", "tidak kontinu"],
].forEach((p) => {
  const c = document.createElement("button");
  c.type = "button";
  c.className = "chip";
  c.textContent = p[3];
  c.onclick = () => {
    $("#f1").value = p[0];
    $("#f2").value = p[1];
    $("#pa").value = p[2];
    activeMf = $("#f1");
    $("#go").click();
  };
  $("#cp").appendChild(c);
});

/* --------------------------------------------------------------------------
   5. Tema Gelap/Terang & Penyesuaian Ukuran Grafik Saat Resize
   -------------------------------------------------------------------------- */
function syncThemeUI() {
  const isDark =
    document.documentElement.getAttribute("data-bs-theme") === "dark";
  $("#theme-ico").className = isDark
    ? "bi bi-sun-fill"
    : "bi bi-moon-stars-fill";
  $("#theme-lbl").textContent = isDark ? "Mode Terang" : "Mode Gelap";
}

$("#theme-btn").onclick = () => {
  const cur =
    document.documentElement.getAttribute("data-bs-theme") === "dark"
      ? "dark"
      : "light";
  const next = cur === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-bs-theme", next);
  try {
    localStorage.setItem("theme", next);
  } catch (e) {}
  syncThemeUI();
  if (M) drawBoard(M);
};

window
  .matchMedia("(prefers-color-scheme: dark)")
  .addEventListener("change", (e) => {
    let saved = null;
    try {
      saved = localStorage.getItem("theme");
    } catch (err) {}
    if (!saved || saved === "auto") {
      document.documentElement.setAttribute(
        "data-bs-theme",
        e.matches ? "dark" : "light",
      );
      syncThemeUI();
      if (M) drawBoard(M);
    }
  });

let resizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const box = $("#g");
    if (BD && box) {
      BD.resizeContainer(box.clientWidth, box.clientHeight);
    }
  }, 120);
});

// Inisialisasi awal saat halaman dibuka
syncThemeUI();
$("#go").click();
