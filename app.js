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

/* ---------- Trắc nghiệm ---------- */
let run = null;
function start(list) {
  run = { full: list.length === QUESTIONS.length, i: 0, done: [], list: list.map(q => ({ q, order: orderOf(q), r: q.type === "mc" ? undefined : [], marks: null })) };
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
  app.querySelectorAll("[data-n]").forEach(b => b.onclick = () => start(QUESTIONS.filter(q => b.dataset.n === "all" || q.topic === b.dataset.n)));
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
    if (!s.marks) { s.marks = grade(q, s.r); again("[data-next]"); return; }
    run.i++; run.i < n ? question() : result(); window.scrollTo(0, 0); app.focus({ preventScroll: true });
  };
}
function result() {
  const pts = run.list.reduce((t, s) => t + frac(s.marks), 0), ten = pts / run.list.length * 10;
  const wrong = run.list.filter(s => s.marks.includes(false)).map(s => s.q);
  if (run.full && ten > store.get()) store.set(ten);
  app.innerHTML = `<h2>Kết quả</h2><p class="score">${wrong.length ? fmt(Math.min(ten, 9.9)) : 10}/10</p><p>Em làm đúng hoàn toàn ${run.list.length - wrong.length}/${run.list.length} câu.</p>
  ${wrong.length ? `<p>Các câu cần ôn lại:</p>${wrong.map(q => `<div class="card"><p class="num">Câu ${q.id}</p><p class="q">${esc(q.q)}</p>${q.type === "mc" && !q.essay ? `<p class="ans">${L[q.answer]}. ${esc(q.options[q.answer])}</p>` : answerHTML(q)}<p class="why">${esc(q.why)}</p></div>`).join("")}` : `<p>Em đã trả lời đúng tất cả. Giỏi lắm!</p>`}
  <div class="row">${wrong.length ? `<button class="main" data-w>Làm lại câu sai</button>` : ""}<button data-a>Về trang trắc nghiệm</button></div>`;
  run = null;
  app.querySelector("[data-w]")?.addEventListener("click", () => { start(wrong); window.scrollTo(0, 0); });
  app.querySelector("[data-a]").onclick = () => { intro(); window.scrollTo(0, 0); };
}

function route() {
  const quiz = location.hash === "#thi";
  document.querySelectorAll("nav a").forEach(a => a.getAttribute("href") === (quiz ? "#thi" : "#hoc") ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  quiz ? (run ? question() : intro()) : study();
  window.scrollTo(0, 0);
}
addEventListener("hashchange", route);
route();
