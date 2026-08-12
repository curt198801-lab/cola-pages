// ===== 一建学习博客 · 交互逻辑 =====
"use strict";

const SECTIONS = ["home", "contract", "material", "safety", "cost", "quality", "energy", "schedule", "mnemonics", "quiz"];

// 进度：localStorage 保存已掌握口诀、自测记录
const store = {
  get mastered() {
    try { return JSON.parse(localStorage.getItem("yijian-mastered") || "[]"); }
    catch (e) { return []; }
  },
  setMastered(ids) { localStorage.setItem("yijian-mastered", JSON.stringify(ids)); },
  get quizLog() {
    try { return JSON.parse(localStorage.getItem("yijian-quiz") || "{}"); }
    catch (e) { return {}; }
  },
  setQuizLog(log) { localStorage.setItem("yijian-quiz", JSON.stringify(log)); }
};

// ---------- 导航 ----------
function navTo(id) {
  if (!SECTIONS.includes(id)) id = "home";
  document.querySelectorAll("section.page").forEach(s => (s.style.display = "none"));
  const el = document.getElementById("page-" + id);
  if (el) el.style.display = "block";
  document.querySelectorAll("nav.main a").forEach(a => {
    a.classList.toggle("active", a.dataset.section === id);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ---------- 口诀卡片渲染 ----------
function renderMnemonics() {
  const tagClass = { "合同管理": "tag-contract", "材料·危大": "tag-material", "施工安全": "tag-safety", "成本管理": "tag-cost", "质量管理": "tag-qa", "建筑节能": "tag-energy", "进度管理": "tag-schedule" };
  const targets = [
    ["合同管理", "mn-list-contract"],
    ["材料·危大", "mn-list-material"],
    ["施工安全", "mn-list-safety"],
    ["成本管理", "mn-list-cost"],
    ["质量管理", "mn-list-qa"],
    ["建筑节能", "mn-list-energy"],
    ["进度管理", "mn-list-schedule"]
  ];
  targets.forEach(([sec, elId]) => {
    const container = document.getElementById(elId);
    if (!container) return;
    container.innerHTML = "";
    MNEMONICS.filter(m => m.section === sec).forEach(m => {
      const card = document.createElement("div");
      card.className = "mn-card";
      card.id = "mn-" + m.id;

      const meta = document.createElement("div");
      meta.className = "meta";
      const tag = document.createElement("span");
      tag.className = "tag " + (tagClass[m.section] || "tag-safety");
      tag.textContent = m.section;
      meta.appendChild(tag);
      const mastered = store.mastered.includes(m.id);
      const btn = document.createElement("button");
      btn.className = "master-btn";
      btn.textContent = mastered ? "★ 已掌握" : "☆ 标记掌握";
      btn.dataset.id = m.id;
      btn.dataset.mastered = mastered ? "1" : "0";
      btn.addEventListener("click", () => toggleMaster(m.id, btn));
      meta.appendChild(btn);

      const h3 = document.createElement("h3");
      h3.textContent = m.title;

      const kou = document.createElement("div");
      kou.className = "koujue";
      kou.textContent = m.koujue;

      const why = document.createElement("p");
      why.className = "why";
      why.innerHTML = "<b>为什么这样记：</b>" + m.why;

      const ul = document.createElement("ul");
      ul.className = "points";
      m.points.forEach(p => {
        const li = document.createElement("li");
        li.textContent = p;
        ul.appendChild(li);
      });

      card.appendChild(meta);
      card.appendChild(h3);
      card.appendChild(kou);
      card.appendChild(why);
      card.appendChild(ul);
      if (m.examTip) {
        const tip = document.createElement("div");
        tip.className = "tip";
        tip.textContent = m.examTip;
        card.appendChild(tip);
      }
      container.appendChild(card);
    });
  });
}

function toggleMaster(id, btn) {
  let list = store.mastered;
  if (list.includes(id)) {
    list = list.filter(x => x !== id);
    btn.textContent = "☆ 标记掌握";
    btn.dataset.mastered = "0";
  } else {
    list.push(id);
    btn.textContent = "★ 已掌握";
    btn.dataset.mastered = "1";
  }
  store.setMastered(list);
  updateMasteredCount();
}

// ---------- 口诀总表 ----------
function renderTable() {
  const tbody = document.getElementById("mn-table-body");
  tbody.innerHTML = "";
  MNEMONICS.forEach(m => {
    const tr = document.createElement("tr");
    const tdSec = document.createElement("td");
    tdSec.className = "sec";
    tdSec.textContent = m.section;
    const tdTitle = document.createElement("td");
    tdTitle.textContent = m.title;
    const tdK = document.createElement("td");
    tdK.className = "k";
    tdK.textContent = m.koujue;
    tr.appendChild(tdSec);
    tr.appendChild(tdTitle);
    tr.appendChild(tdK);
    tbody.appendChild(tr);
  });
}

// ---------- 自测（双题库：全考点 / 错题重练） ----------
let quizState = { standard: {}, cost: {}, quality: {}, energy: {}, wrong: {} };
const QUIZ_SETS = [
  { key: "standard", list: QUIZ, container: "quiz-list-standard", isWrong: false },
  { key: "cost", list: QUIZ_COST, container: "quiz-list-cost", isWrong: false },
  { key: "quality", list: QUIZ_QUALITY, container: "quiz-list-quality", isWrong: false },
  { key: "energy", list: QUIZ_ENERGY, container: "quiz-list-energy", isWrong: false },
  { key: "schedule", list: QUIZ_SCHEDULE, container: "quiz-list-schedule", isWrong: false },
  { key: "wrong", list: QUIZ_WRONG, container: "quiz-list-wrong", isWrong: true }
];
const SET_MAP = { standard: QUIZ, cost: QUIZ_COST, quality: QUIZ_QUALITY, energy: QUIZ_ENERGY, schedule: QUIZ_SCHEDULE, wrong: QUIZ_WRONG };

const LETTERS = ["A", "B", "C", "D", "E"];

// 一建多选计分：全对 2 分；少选每项 0.5；错选 0 分。单选 1/0。
function computeScore(item, picked) {
  if (item.single) return picked.length === 1 && item.answer.includes(picked[0]) ? 1 : 0;
  const wrongPick = picked.some(p => !item.answer.includes(p));
  if (wrongPick) return 0;
  return picked.length * 0.5;
}

function userResultText(item) {
  const picked = item.userAnswer || [];
  const score = computeScore(item, picked);
  if (item.single) {
    return score === 1 ? "你当时：选对 ✓" : "你当时：选 " + LETTERS[picked[0]] + " —— ✗ 答错（0 分）";
  }
  const wrongPick = picked.some(p => !item.answer.includes(p));
  if (wrongPick) return "你当时：选 " + picked.map(p => LETTERS[p]).join("、") + " —— ✗ 答错（0 分）";
  return "你当时：选 " + picked.map(p => LETTERS[p]).join("、") + " —— △ 漏选（" + score + " 分）";
}

function renderQuiz() {
  QUIZ_SETS.forEach(set => {
    const container = document.getElementById(set.container);
    if (!container) return;
    container.innerHTML = "";
    set.list.forEach((item, i) => {
      const card = document.createElement("div");
      card.className = "quiz-card";
      card.id = "quiz-" + item.id;

      const qno = document.createElement("div");
      qno.className = "qno";
      qno.textContent = (set.isWrong ? "错题 " : "第 ") + (i + 1) + " 题 / 共 " + set.list.length + " 题" + (item.single ? "（单选）" : "（多选）");

      const q = document.createElement("div");
      q.className = "q";
      q.textContent = item.q;

      if (set.isWrong) {
        const tag = document.createElement("div");
        tag.className = "wrong-tag";
        tag.textContent = userResultText(item);
        card.appendChild(tag);
      }

      const opts = document.createElement("div");
      opts.className = "opts";
      item.options.forEach((optText, oi) => {
        const btn = document.createElement("button");
        btn.className = "opt";
        btn.innerHTML = '<span class="letter">' + LETTERS[oi] + "</span><span>" + optText + "</span>";
        btn.addEventListener("click", () => answer(item, oi, card, set.key));
        opts.appendChild(btn);
      });

      const exp = document.createElement("div");
      exp.className = "explain";
      exp.textContent = item.explain;

      card.appendChild(qno);
      card.appendChild(q);
      card.appendChild(opts);
      card.appendChild(exp);
      container.appendChild(card);
    });
  });
}

function answer(item, chosen, card, key) {
  const btns = card.querySelectorAll(".opt");
  const exp = card.querySelector(".explain");
  if (btns[0].disabled) return;
  btns.forEach(b => (b.disabled = true));
  item.answer.forEach(ai => btns[ai].classList.add("correct"));
  if (!item.answer.includes(chosen)) btns[chosen].classList.add("wrong");
  exp.classList.add("show");
  quizState[key][item.id] = computeScore(item, [chosen]);
  saveQuizProgress(key);
}

function saveQuizProgress(key) {
  const state = quizState[key];
  const done = Object.keys(state).length;
  const total = SET_MAP[key].length;
  const score = Object.values(state).reduce((a, b) => a + b, 0);
  const max = SET_MAP[key].reduce((a, q) => a + (q.single ? 1 : 2), 0);
  document.getElementById(key + "-done").textContent = done;
  document.getElementById(key + "-score").textContent = score;
  const banner = document.getElementById(key + "-result");
  if (done === total) {
    const pct = Math.round((score / max) * 100);
    const verdict = pct >= 85 ? "稳了！保持这个状态。" : pct >= 60 ? "不错，再刷一遍错题。" : "别急，回看口诀卡片再来一次。";
    banner.style.display = "block";
    banner.textContent = "🎉 全部完成：" + score + " / " + max + " 分（" + pct + "%）——" + verdict;
  } else {
    banner.style.display = "none";
  }
}

function setQuizTab(key) {
  document.querySelectorAll(".quiz-tab").forEach(b => {
    b.classList.toggle("active", b.dataset.tab === key);
  });
  ["standard", "cost", "quality", "energy", "schedule", "wrong"].forEach(k => {
    document.getElementById("chips-" + k).style.display = k === key ? "flex" : "none";
  });
  document.querySelectorAll(".quiz-panel").forEach(p => {
    p.style.display = p.dataset.panel === key ? "block" : "none";
  });
}

function resetQuiz(key) {
  if (!confirm("确定要清空「" + (key === "standard" ? "全考点自测" : key === "cost" ? "成本管理自测" : key === "quality" ? "质量管理自测" : key === "energy" ? "建筑节能自测" : key === "schedule" ? "进度管理自测" : "错题重练") + "」的作答记录重新开始吗？")) return;
  quizState[key] = {};
  const container = document.getElementById(SET_MAP[key] === QUIZ ? "quiz-list-standard" : SET_MAP[key] === QUIZ_COST ? "quiz-list-cost" : SET_MAP[key] === QUIZ_QUALITY ? "quiz-list-quality" : SET_MAP[key] === QUIZ_ENERGY ? "quiz-list-energy" : SET_MAP[key] === QUIZ_SCHEDULE ? "quiz-list-schedule" : "quiz-list-wrong");
  container.querySelectorAll(".opt").forEach(b => {
    b.disabled = false;
    b.classList.remove("correct", "wrong");
  });
  container.querySelectorAll(".explain").forEach(e => e.classList.remove("show"));
  saveQuizProgress(key);
}

function updateMasteredCount() {
  document.getElementById("mastered-count").textContent = store.mastered.length;
  const total = document.getElementById("mn-total");
  if (total) total.textContent = MNEMONICS.length;
  const qt = document.getElementById("quiz-total");
  if (qt) qt.textContent = QUIZ.length + QUIZ_WRONG.length + QUIZ_COST.length + QUIZ_QUALITY.length + QUIZ_ENERGY.length + QUIZ_SCHEDULE.length;
}

// ---------- 初始化 ----------
document.addEventListener("DOMContentLoaded", () => {
  renderMnemonics();
  renderTable();
  renderQuiz();
  updateMasteredCount();

  document.querySelectorAll("nav.main a").forEach(a => {
    a.addEventListener("click", e => {
      e.preventDefault();
      navTo(a.dataset.section);
    });
  });
  document.querySelectorAll("a[data-goto]").forEach(a => {
    a.addEventListener("click", e => {
      e.preventDefault();
      navTo(a.dataset.goto);
    });
  });

  document.querySelectorAll(".quiz-tab").forEach(b => {
    b.addEventListener("click", () => setQuizTab(b.dataset.tab));
  });
  document.querySelectorAll(".reset-quiz").forEach(b => {
    b.addEventListener("click", () => resetQuiz(b.dataset.target));
  });

  setQuizTab("standard");
  navTo("home");
});
