const TOPIC = { su: "Lịch sử", dia: "Địa lí" };
const L = "ABCDE";
const app = document.getElementById("app");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const store = { get() { try { return Number(localStorage.getItem("lsdl5-best")) || 0; } catch { return 0; } }, set(v) { try { localStorage.setItem("lsdl5-best", v); } catch {} } };

/* Chấm từng ý: trả về mảng true/false */
function grade(q, r) {
  if (q.type === "mc") return [r === q.answer];
  if (q.type === "multi") return [r.length === q.answer.length && q.answer.every(i => r.includes(i))];
  if (q.type === "match") return q.answer.map((a, i) => r[i] === a);
  if (q.type === "tf") return q.items.map((it, i) => r[i] === it[1]);
  const pool = q.anyOrder.map(i => q.answer[i]);
  return q.answer.map((a, i) => q.anyOrder.includes(i)
    ? pool.includes(r[i]) && q.anyOrder.every(j => j >= i || r[j] !== r[i])
    : r[i] === a);
}
function complete(q, r) {
  if (q.type === "mc") return r !== undefined;
  if (q.type === "multi") return r.length > 0;
  const n = q.type === "tf" ? q.items.length : q.answer.length;
  return Array.from({ length: n }, (_, i) => r[i]).every(v => v !== undefined && v !== "");
}

/* ---------- Học ---------- */
let filter = "all", hide = false;
function answerHTML(q) {
  if (q.essay) return `<ul class="plain">${q.sample.map(s => `<li class="ans">${esc(s)}</li>`).join("")}</ul>`;
  if (q.type === "match") return `<ul class="opts">${q.left.map((l, i) => `<li class="line"><strong>${esc(l)}</strong><br><span class="ans">${esc(q.right[q.answer[i]])}</span></li>`).join("")}</ul>`;
  if (q.type === "tf") return `<ul class="opts">${q.items.map(([t, v, fix]) => `<li class="line ${v ? "ok" : "bad"}"><strong>${v ? "Đ (đúng)" : "S (sai)"}</strong>: ${esc(t)}${fix ? `<br><span class="fix">Sửa lại: ${esc(fix)}</span>` : ""}</li>`).join("")}</ul>`;
  if (q.type === "fill") return q.text.map(t => `<p>${esc(t).replace(/\{(\d+)\}/g, (_, i) => `<span class="ans">${esc(q.answer[i])}</span>`)}</p>`).join("");
  return "";
}
function studyCard(q) {
  const opts = q.type === "mc" && !q.essay
    ? `<ul class="opts">${q.options.map((o, i) => `<li class="opt ${!hide && i === q.answer ? "ok" : ""}" ${i === q.answer ? "data-right" : ""}><b>${L[i]}.</b><span>${esc(o)}</span></li>`).join("")}</ul>` : "";
  return `<article class="card"><p class="num">Câu ${q.id}</p><p class="q">${esc(q.q)}</p>${opts}
  ${hide ? `<div class="row"><button data-show>Xem đáp án</button></div>` : ""}
  <div data-answer ${hide ? "hidden" : ""}>${answerHTML(q)}<p class="why">${esc(q.why)}</p></div></article>`;
}
function study() {
  const list = QUESTIONS.filter(q => filter === "all" || q.topic === filter);
  const btn = (v, t) => `<button data-filter="${v}" aria-pressed="${filter === v}">${t}</button>`;
  app.innerHTML = `<h2>Học 20 câu ôn tập</h2><p class="soft">Đọc câu hỏi, đáp án và lời giải thích. Khi đã nhớ, ẩn đáp án để tự kiểm tra.</p>
  <div class="row">${btn("all", "Tất cả")}${btn("su", "Lịch sử")}${btn("dia", "Địa lí")}<button data-hide aria-pressed="${hide}">Ẩn đáp án</button></div>
  ${list.map(studyCard).join("")}<div class="row"><button class="main" data-go>Làm trắc nghiệm</button></div>`;
  app.querySelectorAll("[data-filter]").forEach(b => b.onclick = () => { filter = b.dataset.filter; study(); });
  app.querySelector("[data-hide]").onclick = () => { hide = !hide; study(); };
  app.querySelector("[data-go]").onclick = () => { location.hash = "thi"; };
  app.querySelectorAll("[data-show]").forEach(b => b.onclick = () => {
    const c = b.closest(".card"); c.querySelector("[data-answer]").hidden = false;
    c.querySelector("[data-right]")?.classList.add("ok"); b.parentNode.remove();
  });
}

/* ---------- Thống kê ---------- */
// q[id] = { n: số lần làm, w: số lần chưa đúng hết, d: { ý hoặc đáp án sai: số lần } }
const KEY = "lsdl5-stats";
let stats = loadStats();
function loadStats() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.q && Array.isArray(s.runs)) return s; } catch {}
  return { q: {}, runs: [] };
}
function saveStats() { try { localStorage.setItem(KEY, JSON.stringify(stats)); } catch {} }
function record({ q, r, marks }) {
  stats = loadStats();
  const e = stats.q[q.id] ||= { n: 0, w: 0, d: {} };
  const miss = k => { e.d[k] = (e.d[k] || 0) + 1; };
  e.n++;
  if (marks.includes(false)) {
    e.w++;
    if (q.type === "mc") miss(r);
    else if (q.type === "multi") q.options.forEach((_, i) => { if (r.includes(i) !== q.answer.includes(i)) miss(i); });
    else marks.forEach((m, i) => { if (!m) miss(i); });
  }
  saveStats();
}
// Chia cho n + 1 để câu mới sai 1/1 lần không xếp trên câu sai 4/5 lần
function weakest() {
  const v = q => stats.q[q.id].w / (stats.q[q.id].n + 1);
  return QUESTIONS.filter(q => stats.q[q.id]?.w).sort((a, b) => v(b) - v(a) || a.id - b.id);
}
function missText(q, d) {
  const top = Object.entries(d).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const name = i => q.type === "tf" ? q.items[i][0] : q.type === "match" ? q.left[i] : q.type === "fill" ? `chỗ trống ${+i + 1} (${q.answer[i]})` : q.options[i];
  return `<p class="soft">${q.type === "mc" ? "Hay chọn nhầm" : "Hay sai ở"}:</p><ul class="plain soft">${top.map(([i, n]) => `<li>${esc(name(i))} (${n} lần)</li>`).join("")}</ul>`;
}
function statistics() {
  stats = loadStats();
  const done = QUESTIONS.filter(q => stats.q[q.id]), weak = weakest();
  if (!done.length) {
    app.innerHTML = `<h2>Thống kê</h2><p>Chưa có dữ liệu. Em làm trắc nghiệm trước, rồi quay lại đây để xem câu nào hay sai.</p><div class="row"><button class="main" data-go>Làm trắc nghiệm</button></div>`;
    app.querySelector("[data-go]").onclick = () => { location.hash = "thi"; };
    return;
  }
  const n = done.reduce((t, q) => t + stats.q[q.id].n, 0), w = done.reduce((t, q) => t + stats.q[q.id].w, 0);
  const good = done.filter(q => !stats.q[q.id].w), todo = QUESTIONS.filter(q => !stats.q[q.id]);
  const ids = l => l.map(q => q.id).join(", ");
  app.innerHTML = `<h2>Thống kê</h2>
  <dl class="nums"><div><dt>Lượt trả lời</dt><dd>${n}</dd></div><div><dt>Đúng hoàn toàn</dt><dd>${Math.floor((n - w) / n * 100)}%</dd></div><div><dt>Câu từng làm sai</dt><dd>${weak.length}/20</dd></div></dl>
  <h3>Câu hay làm sai</h3>
  ${weak.length ? `<p class="soft">Câu cần ôn nhất xếp trước. Thanh càng dài là càng hay sai. Câu nhiều ý chỉ cần sai một ý là tính một lần sai.</p>
  <div class="row"><button class="main" data-train>Luyện ${Math.min(5, weak.length)} câu hay sai nhất</button></div>
  <ol class="stat">${weak.map(q => { const e = stats.q[q.id]; return `<li data-id="${q.id}"><div class="top"><span><strong>Câu ${q.id}.</strong> ${esc(q.q)}</span><span>Sai ${e.w}/${e.n} lần</span></div><div class="rate" title="Sai ${Math.round(e.w / e.n * 100)}% số lần làm"><i style="width:${e.w / e.n * 100}%"></i></div>${missText(q, e.d)}</li>`; }).join("")}</ol>` : `<p>Em chưa làm sai câu nào. Giỏi lắm!</p>`}
  ${good.length ? `<p><strong>Chưa sai lần nào:</strong> câu ${ids(good)}.</p>` : ""}${todo.length ? `<p><strong>Chưa làm:</strong> câu ${ids(todo)}.</p>` : ""}
  ${stats.runs.length ? `<h3>Các lần làm gần đây</h3><table><thead><tr><th>Ngày</th><th>Bài</th><th>Điểm</th></tr></thead><tbody>${stats.runs.slice(-10).reverse().map(r => `<tr><td>${new Date(r.t).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</td><td>${esc(r.k)} (${r.c} câu)</td><td>${esc(r.s)}/10</td></tr>`).join("")}</tbody></table>` : ""}
  <p class="soft" style="margin-top:28px">Số liệu chỉ lưu trên trình duyệt của máy này.</p><div class="row" data-reset><button data-ask>Xóa thống kê</button></div>`;
  app.querySelector("[data-train]")?.addEventListener("click", () => { start(weak.slice(0, 5), "Luyện câu hay sai"); location.hash = "thi"; });
  app.querySelector("[data-ask]").onclick = () => {
    const box = app.querySelector("[data-reset]");
    box.innerHTML = `<p style="width:100%;margin:0">Xóa hết thống kê và điểm cao nhất? Không thể lấy lại được.</p><button data-yes>Xóa hết</button><button data-no>Giữ lại</button>`;
    box.querySelector("[data-yes]").onclick = () => { try { localStorage.removeItem(KEY); localStorage.removeItem("lsdl5-best"); } catch {} stats = { q: {}, runs: [] }; statistics(); };
    box.querySelector("[data-no]").onclick = statistics;
    box.querySelector("[data-no]").focus();
  };
}

/* ---------- Trắc nghiệm ---------- */
let run = null;
function start(list, kind) {
  run = { kind, full: list.length === QUESTIONS.length, i: 0, done: [], list: list.map(q => ({ q, order: orderOf(q), r: q.type === "mc" ? undefined : [], marks: null })) };
  question();
}
function orderOf(q) {
  if (q.type === "mc" || q.type === "multi") return shuffle(q.options.map((_, i) => i));
  if (q.type === "match") return shuffle(q.right.map((_, i) => i));
  if (q.type === "fill") return [...new Set(q.answer)].sort((a, b) => a.localeCompare(b, "vi"));
  return [];
}
function intro() {
  const best = store.get();
  app.innerHTML = `<h2>Trắc nghiệm</h2><p>Có 20 câu theo đề ôn tập. Trả lời xong mỗi câu, em bấm “Kiểm tra” để biết đúng hay sai. Câu có nhiều ý được tính điểm theo từng ý.</p>
  <p class="soft">Câu 18, 19, 20 là câu tự luận, ở đây được chuyển thành chọn đáp án.</p>
  ${best ? `<p>Điểm cao nhất của em: <strong>${fmt(best)}/10</strong></p>` : ""}
  <div class="row"><button class="main" data-n="all">Làm cả 20 câu</button><button data-n="su">Chỉ Lịch sử</button><button data-n="dia">Chỉ Địa lí</button></div>`;
  app.querySelectorAll("[data-n]").forEach(b => b.onclick = () => start(QUESTIONS.filter(q => b.dataset.n === "all" || q.topic === b.dataset.n), TOPIC[b.dataset.n] || "Cả đề"));
}
const fmt = n => (Math.round(n * 10) / 10).toString().replace(".", ",");
const frac = m => m.filter(Boolean).length / m.length;

function body(s) {
  const { q, r, order, marks } = s, dis = marks ? "disabled" : "";
  if (q.type === "mc" || q.type === "multi") {
    const right = i => q.type === "mc" ? i === q.answer : q.answer.includes(i);
    const sel = i => q.type === "mc" ? r === i : r.includes(i);
    return `<div class="opts">${order.map((i, k) => `<button class="opt ${sel(i) ? "sel" : ""} ${marks ? (right(i) ? "ok" : sel(i) ? "bad" : "") : ""}" data-pick="${i}" aria-pressed="${sel(i)}" ${dis}><b>${L[k]}.</b><span>${esc(q.options[i])}</span></button>`).join("")}</div>`;
  }
  if (q.type === "tf") return `<div class="opts">${q.items.map(([t, v, fix], i) => `<div class="line ${marks ? (marks[i] ? "ok" : "bad") : ""}">${esc(t)}
    <div class="tf" role="group" aria-label="Ý ${i + 1}">${[true, false].map(b => `<button data-tf="${i}" data-v="${b}" class="${r[i] === b ? "sel" : ""}" aria-pressed="${r[i] === b}" ${dis}>${b ? "Đúng" : "Sai"}</button>`).join("")}</div>
    ${marks && !marks[i] ? `<span class="fix">Đáp án: ${v ? "Đúng" : "Sai"}</span>` : ""}${marks && fix ? `<div>${esc(fix)}</div>` : ""}</div>`).join("")}</div>`;
  const select = (i, opts, label) => `<select data-sel="${i}" aria-label="${esc(label)}" class="${marks ? (marks[i] ? "ok" : "bad") : ""}" ${dis}><option value="">${q.type === "fill" ? "Chọn từ" : "Chọn nội dung phù hợp"}</option>${opts.map(([v, t]) => `<option value="${esc(v)}" ${r[i] === v ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
  if (q.type === "match") return `<div class="opts">${q.left.map((l, i) => `<div class="line"><strong>${esc(l)}</strong>${select(i, order.map(k => [k, q.right[k]]), l)}${marks && r[i] !== undefined ? `<div class="${marks[i] ? "fix" : ""}">Em chọn: ${esc(q.right[r[i]])}</div>` : ""}${marks && !marks[i] ? `<div class="fix">Đáp án: ${esc(q.right[q.answer[i]])}</div>` : ""}</div>`).join("")}</div>
    ${marks ? "" : `<ul class="plain soft" style="margin-top:14px">${order.map(k => `<li>${esc(q.right[k])}</li>`).join("")}</ul>`}`;
  return `<p class="soft">Một từ có thể dùng nhiều lần.</p>` + q.text.map(t => `<p class="para">${esc(t).replace(/\{(\d+)\}/g, (_, n) => select(+n, order.map(w => [w, w]), "Chỗ trống " + (+n + 1)))}</p>`).join("")
    + (marks && marks.includes(false) ? `<div class="line ok"><strong>Đoạn văn đúng</strong>${answerHTML(q)}</div>` : "");
}
function question() {
  const s = run.list[run.i], { q, marks } = s, n = run.list.length;
  let verdict = "";
  if (marks) {
    const ok = marks.filter(Boolean).length, all = ok === marks.length;
    verdict = `<p class="verdict ${all ? "g" : "r"}">${all ? "Đúng rồi!" : marks.length > 1 ? `Đúng ${ok}/${marks.length} ý.` : "Chưa đúng."}</p><p class="why">${esc(q.why)}</p>`;
  }
  app.innerHTML = `<div class="bar"><i style="width:${(run.i + (marks ? 1 : 0)) / n * 100}%"></i></div><p class="soft">Câu ${run.i + 1} trên ${n}</p>
  <article class="card"><p class="num">${TOPIC[q.topic]}, câu ${q.id} trong đề</p><p class="q">${esc(q.q)}</p>${q.type === "multi" ? `<p class="soft">Chọn ${q.answer.length} đáp án đúng.</p>` : ""}${body(s)}<div role="status">${verdict}</div></article>
  <div class="row"><button class="main" data-next ${marks || complete(q, s.r) ? "" : "disabled"}>${!marks ? "Kiểm tra" : run.i + 1 < n ? "Câu tiếp theo" : "Xem kết quả"}</button></div>`;
  const next = app.querySelector("[data-next]");
  const again = sel => { question(); app.querySelector(sel)?.focus(); };
  app.querySelectorAll("[data-pick]").forEach(b => b.onclick = () => {
    const i = +b.dataset.pick;
    if (q.type === "mc") s.r = i; else s.r = s.r.includes(i) ? s.r.filter(x => x !== i) : [...s.r, i];
    again(`[data-pick="${i}"]`);
  });
  app.querySelectorAll("[data-tf]").forEach(b => b.onclick = () => { s.r[+b.dataset.tf] = b.dataset.v === "true"; again(`[data-tf="${b.dataset.tf}"][data-v="${b.dataset.v}"]`); });
  app.querySelectorAll("[data-sel]").forEach(b => b.onchange = () => {
    s.r[+b.dataset.sel] = b.value === "" ? undefined : q.type === "match" ? +b.value : b.value;
    next.disabled = !complete(q, s.r);
  });
  next.onclick = () => {
    if (!s.marks) { s.marks = grade(q, s.r); record(s); again("[data-next]"); return; }
    run.i++; run.i < n ? question() : result(); window.scrollTo(0, 0); app.focus({ preventScroll: true });
  };
}
function result() {
  const pts = run.list.reduce((t, s) => t + frac(s.marks), 0), ten = pts / run.list.length * 10;
  const wrong = run.list.filter(s => s.marks.includes(false)).map(s => s.q);
  const shown = wrong.length ? fmt(Math.min(ten, 9.9)) : "10";
  if (run.full && ten > store.get()) store.set(ten);
  stats.runs = [...stats.runs, { t: Date.now(), k: run.kind, c: run.list.length, s: shown }].slice(-50); saveStats();
  app.innerHTML = `<h2>Kết quả</h2><p class="score">${shown}/10</p><p>Em làm đúng hoàn toàn ${run.list.length - wrong.length}/${run.list.length} câu.</p>
  ${wrong.length ? `<p>Các câu cần ôn lại:</p>${wrong.map(q => `<div class="card"><p class="num">Câu ${q.id}</p><p class="q">${esc(q.q)}</p>${q.type === "mc" && !q.essay ? `<p class="ans">${L[q.answer]}. ${esc(q.options[q.answer])}</p>` : answerHTML(q)}<p class="why">${esc(q.why)}</p></div>`).join("")}` : `<p>Em đã trả lời đúng tất cả. Giỏi lắm!</p>`}
  <div class="row">${wrong.length ? `<button class="main" data-w>Làm lại câu sai</button>` : ""}<button data-s>Xem thống kê</button><button data-a>Về trang trắc nghiệm</button></div>`;
  run = null;
  app.querySelector("[data-w]")?.addEventListener("click", () => { start(wrong, "Làm lại câu sai"); window.scrollTo(0, 0); });
  app.querySelector("[data-s]").onclick = () => { location.hash = "thongke"; };
  app.querySelector("[data-a]").onclick = () => { intro(); window.scrollTo(0, 0); };
}

function route() {
  const page = ["#thi", "#thongke"].includes(location.hash) ? location.hash : "#hoc";
  document.querySelectorAll("nav a").forEach(a => a.getAttribute("href") === page ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  if (page === "#thongke") statistics(); else if (page === "#thi") run ? question() : intro(); else study();
  window.scrollTo(0, 0);
}
addEventListener("hashchange", route);
route();
