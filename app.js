// =====================================================================
//  Frontend (Single Page App) — เรียกข้อมูลจาก API ของ server.js
// =====================================================================
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const app = $('#app');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const courseHref = (id) => `#/course/${encodeURIComponent(id)}`;
const majorHref = (id) => `#/major/${encodeURIComponent(id)}`;
const courseLink = (id, name) => `<a class="code" href="${courseHref(id)}" title="${esc(name || '')}">${esc(id)}</a>`;
const stars = (n) => '★'.repeat(Math.round(n || 0)) + '☆'.repeat(5 - Math.round(n || 0));
const SEM_LABEL = { 1: 'เทอม 1', 2: 'เทอม 2', 3: 'ภาคฤดูร้อน' };
const STATUS_LABEL = { planned: 'วางแผน', studying: 'กำลังเรียน', passed: 'ผ่านแล้ว', failed: 'ไม่ผ่าน' };

async function api(path, opts = {}) {
  const res = await fetch('/api' + path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'เกิดข้อผิดพลาด'), { status: res.status });
  return data;
}

function toast(msg, kind = '') {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast ' + kind;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 2600);
}

const loading = () => (app.innerHTML = '<div class="loading">กำลังโหลด…</div>');
const errorView = (e) => (app.innerHTML = `<div class="empty"><h2>โหลดข้อมูลไม่สำเร็จ</h2><p>${esc(e.message)}</p></div>`);

// prereq rows -> [[{id,name}, ...], ...] (แต่ละ array = 1 กลุ่ม "และ", ระหว่างกลุ่ม = "หรือ")
function toGroups(rows, idKey = 'Course_ID', nameKey = 'Course_Name') {
  const m = new Map();
  for (const r of rows) {
    if (!m.has(r.Prereq_Group)) m.set(r.Prereq_Group, []);
    m.get(r.Prereq_Group).push({ id: r[idKey], name: r[nameKey] });
  }
  return [...m.values()];
}
const groupsText = (groups) => groups.map((g) => g.map((c) => c.id).join(' และ ')).join('  หรือ  ');

// ---------------------------------------------------------------------
//  ผู้ใช้ (เก็บไว้ใน localStorage)
// ---------------------------------------------------------------------
const store = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
let student = store.get('student');

function renderUser() {
  const box = $('#userBox');
  box.innerHTML = student
    ? `<span class="avatar">${esc(student.Username[0].toUpperCase())}</span><span class="uname">${esc(student.Username)}</span><button class="btn ghost small" id="logoutBtn">ออก</button>`
    : `<button class="btn primary small" id="loginBtn">เข้าสู่ระบบ</button>`;
  $('#loginBtn', box)?.addEventListener('click', () => openLogin());
  $('#logoutBtn', box)?.addEventListener('click', () => {
    student = null; store.del('student'); planner.items = []; planner.loadedFor = null;
    renderUser(); route();
  });
}

let afterLogin = null;
function openLogin(cb) {
  afterLogin = cb || null;
  const m = $('#loginModal');
  m.hidden = false;
  $('#registerFields').hidden = true;
  $('#loginError').textContent = '';
  $('#loginForm').reset();
  $('input[name=username]', m).focus();
}
$('#loginModal').addEventListener('click', (e) => {
  if (e.target.id === 'loginModal' || e.target.hasAttribute('data-close')) $('#loginModal').hidden = true;
});
$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const username = f.username.value.trim();
  const reg = $('#registerFields');
  $('#loginError').textContent = '';
  try {
    if (reg.hidden) {
      try {
        student = await api('/students/' + encodeURIComponent(username));
      } catch (err) {
        if (err.status !== 404) throw err;
        reg.hidden = false;
        f.student_id.focus();
        return;
      }
    } else {
      student = await api('/students', { method: 'POST', body: { username, student_id: f.student_id.value.trim(), student_name: f.student_name.value.trim() } });
    }
    store.set('student', student);
    $('#loginModal').hidden = true;
    renderUser();
    toast('สวัสดี ' + student.Student_Name, 'ok');
    if (afterLogin) afterLogin(); else route();
  } catch (err) {
    $('#loginError').textContent = err.message;
  }
});

// ---------------------------------------------------------------------
//  Router
// ---------------------------------------------------------------------
const routes = [
  [/^#?\/?$/, viewHome, 'home'],
  [/^#\/search\/(.+)$/, viewSearch, ''],
  [/^#\/course\/(.+)$/, viewCourse, ''],
  [/^#\/majors$/, viewMajors, 'majors'],
  [/^#\/major\/(.+)$/, viewMajor, 'majors'],
  [/^#\/ge$/, viewGE, 'ge'],
  [/^#\/planner$/, viewPlanner, 'planner'],
];

function route() {
  if (planner.dirty && location.hash !== '#/planner') {
    if (!confirm('แผนยังไม่ได้บันทึก ออกจากหน้านี้เลยไหม? (การแก้ไขที่ยังไม่บันทึกจะหาย)')) {
      history.replaceState(null, '', '#/planner');
      return;
    }
    planner.dirty = false;
    planner.loadedFor = null;   // กลับมาหน้าวางแผนจะโหลดจากฐานข้อมูลใหม่
  }
  const h = location.hash || '#/';
  for (const [re, fn, nav] of routes) {
    const m = h.match(re);
    if (m) {
      $$('.nav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === nav));
      window.scrollTo(0, 0);
      return fn(...m.slice(1).map(decodeURIComponent));
    }
  }
  app.innerHTML = '<div class="empty"><h2>ไม่พบหน้านี้</h2><a href="#/">กลับหน้าแรก</a></div>';
}
window.addEventListener('hashchange', route);

$('#topSearch').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('#topSearchInput').value.trim();
  if (v) location.hash = '#/search/' + encodeURIComponent(v);
});

// ---------------------------------------------------------------------
//  หน้าแรก
// ---------------------------------------------------------------------
let facultiesCache = null;
const getFaculties = async () => (facultiesCache ||= await api('/faculties'));

async function viewHome() {
  loading();
  try {
    const [stats, faculties] = await Promise.all([api('/stats'), getFaculties()]);
    app.innerHTML = `
      <section class="hero">
        <div>
          <h1>อยากเรียนวิชานี้<br>ต้องผ่านอะไรมาก่อน?</h1>
          <p>ค้นหารายวิชาของ มจธ. ดูวิชาบังคับก่อน วางแผนการเรียนรายเทอม และอ่านรีวิวจากรุ่นพี่</p>
          <form class="hero-search" id="heroSearch" autocomplete="off">
            <input type="search" name="q" placeholder="พิมพ์รหัสหรือชื่อวิชา เช่น CPE 231, สถิติ, Database">
            <button class="btn primary">ค้นหา</button>
          </form>
          <div class="hero-links">
            <a class="btn ghost" href="#/planner">วางแผนเทอมของฉัน →</a>
            <a class="btn ghost" href="#/ge">ดูหมวด GE →</a>
          </div>
        </div>
        <div class="stats">
          <div><b>${stats.courses.toLocaleString()}</b><span>รายวิชา</span></div>
          <div><b>${stats.prereqs.toLocaleString()}</b><span>เงื่อนไขวิชาบังคับก่อน</span></div>
          <div><b>${stats.majors}</b><span>สาขาวิชา</span></div>
          <div><b>${stats.reviews}</b><span>รีวิว</span></div>
        </div>
      </section>
      <div class="note-banner">ข้อมูลในเว็บนี้ใช้เพื่อแนะนำการวางแผนเท่านั้น กรุณาตรวจสอบเงื่อนไขจริงกับหลักสูตรและอาจารย์ที่ปรึกษา</div>
      <h2 class="section-title">เลือกดูแผนการเรียนตามสาขา</h2>
      ${facultyGrid(faculties)}`;
    $('#heroSearch').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = e.target.q.value.trim();
      if (v) location.hash = '#/search/' + encodeURIComponent(v);
    });
  } catch (e) { errorView(e); }
}

function facultyGrid(faculties) {
  return `<div class="faculty-grid">${faculties.map((f) => `
    <div class="card faculty">
      <div class="faculty-head"><span class="tag">${esc(f.Faculty_ID)}</span><h3>${esc(f.Faculty_Name)}</h3></div>
      <ul>${f.majors.map((m) => `<li><a href="${majorHref(m.Major_ID)}">${esc(m.Major_Name)}</a><span class="muted">${m.n_courses ? m.n_courses + ' วิชา' : '—'}</span></li>`).join('')}</ul>
    </div>`).join('')}</div>`;
}

async function viewMajors() {
  loading();
  try {
    app.innerHTML = `<h1 class="page-title">แผนการเรียนตามสาขา</h1>${facultyGrid(await getFaculties())}`;
  } catch (e) { errorView(e); }
}

// ---------------------------------------------------------------------
//  ค้นหา
// ---------------------------------------------------------------------
async function viewSearch(text) {
  $('#topSearchInput').value = text;
  loading();
  try {
    const rows = await api('/courses?limit=100&q=' + encodeURIComponent(text));
    app.innerHTML = `
      <h1 class="page-title">ผลการค้นหา “${esc(text)}”</h1>
      <p class="muted">${rows.length >= 100 ? 'แสดง 100 รายการแรก' : `พบ ${rows.length} รายวิชา`}</p>
      ${rows.length ? `<div class="course-list">${rows.map((c) => `
        <a class="course-row" href="${courseHref(c.Course_ID)}">
          <span class="code">${esc(c.Course_ID)}</span>
          <span class="name">${esc(c.Course_Name)}</span>
          <span class="credits">${c.Credits} หน่วยกิต</span>
          ${c.has_prereq ? '<span class="badge warn">มีวิชาบังคับก่อน</span>' : '<span class="badge">ไม่มีวิชาบังคับก่อน</span>'}
        </a>`).join('')}</div>` : '<div class="empty"><p>ไม่พบรายวิชา ลองพิมพ์รหัส เช่น CPE 100 หรือคำในชื่อวิชา</p></div>'}`;
  } catch (e) { errorView(e); }
}

// ---------------------------------------------------------------------
//  หน้ารายวิชา
// ---------------------------------------------------------------------
async function viewCourse(id) {
  loading();
  try {
    const c = await api('/courses/' + encodeURIComponent(id));
    const groups = toGroups(c.prereqs);
    app.innerHTML = `
      <div class="crumbs"><a href="#/">หน้าแรก</a> / รายวิชา</div>
      <section class="course-head card">
        <div>
          <span class="code big">${esc(c.Course_ID)}</span>
          <h1>${esc(c.Course_Name)}</h1>
          <div class="meta">
            <span class="pill">${c.Credits} หน่วยกิต</span>
            ${c.ge.map((g) => `<a class="pill ge" href="#/ge">GE · ${esc(g.Category_Name)}</a>`).join('')}
            ${c.n_ratings ? `<span class="pill star">${stars(c.avg_rating)} ${c.avg_rating} (${c.n_ratings} รีวิว)</span>` : ''}
          </div>
        </div>
        <button class="btn primary" id="addToPlan">+ เพิ่มลงแผนเทอม</button>
      </section>

      <div class="grid-2">
        <section class="card">
          <h2>ต้องผ่านวิชาเหล่านี้ก่อน</h2>
          ${groups.length ? prereqGroupsHTML(groups) : '<p class="ok-text">✓ ไม่มีวิชาบังคับก่อน ลงทะเบียนได้เลย</p>'}
          ${c.chain.length > c.prereqs.length ? `<details class="tree-box"><summary>ดูสายวิชาบังคับก่อนทั้งหมด (ย้อนหลายชั้น)</summary>${prereqTree(c.Course_ID, c.chain)}</details>` : ''}
        </section>
        <section class="card">
          <h2>ผ่านวิชานี้แล้ว เรียนต่อได้</h2>
          ${c.unlocks.length ? `<div class="chips">${c.unlocks.map((u) => `<a class="chip" href="${courseHref(u.Course_ID)}"><b>${esc(u.Course_ID)}</b> ${esc(u.Course_Name)}</a>`).join('')}</div>` : '<p class="muted">ไม่มีวิชาที่ใช้วิชานี้เป็นวิชาบังคับก่อน</p>'}
        </section>
      </div>

      ${c.Description ? `<section class="card"><h2>คำอธิบายรายวิชา</h2><p class="desc">${esc(c.Description)}</p></section>` : ''}

      ${c.majors.length ? `<section class="card"><h2>อยู่ในแผนการเรียนของสาขา</h2>
        <div class="chips">${c.majors.map((m) => `<a class="chip" href="${majorHref(m.Major_ID)}">${esc(m.Major_Name)} <span class="muted">${m.Year ? `ปี ${m.Year} ${SEM_LABEL[m.Semester] || ''}` : 'วิชาเลือก'}</span></a>`).join('')}</div></section>` : ''}

      <section class="card" id="reviews"><h2>รีวิวจากรุ่นพี่</h2><div id="reviewBody" class="loading">กำลังโหลด…</div></section>`;

    $('#addToPlan').addEventListener('click', () => {
      planner.pending = { course_id: c.Course_ID, name: c.Course_Name, credits: c.Credits };
      location.hash = '#/planner';
    });
    loadReviews(c.Course_ID);
  } catch (e) { errorView(e); }
}

function prereqGroupsHTML(groups) {
  return `<div class="groups">${groups.map((g, i) => `
    ${i ? '<div class="or">หรือ</div>' : ''}
    <div class="group">
      <span class="group-label">${groups.length > 1 ? 'ทางเลือก ' + (i + 1) : 'ต้องผ่านทุกวิชา'}</span>
      ${g.map((c, j) => `${j ? '<span class="and">และ</span>' : ''}<a class="chip" href="${courseHref(c.id)}"><b>${esc(c.id)}</b> ${esc(c.name)}</a>`).join('')}
    </div>`).join('')}</div>`;
}

// สายวิชาบังคับก่อนทั้งหมด (จาก recursive CTE) จัดเป็นชั้น: ชั้นลึกสุด = ต้องเรียนก่อนสุด
function prereqTree(rootId, edges) {
  const byCourse = new Map(), names = new Map();
  for (const e of edges) {
    if (!byCourse.has(e.Course_ID)) byCourse.set(e.Course_ID, []);
    byCourse.get(e.Course_ID).push(e.Prerequisite_Course_ID);
    names.set(e.Prerequisite_Course_ID, e.Prereq_Name);
  }
  const depth = new Map([[rootId, 0]]);
  let frontier = [rootId];
  while (frontier.length) {
    const next = [];
    for (const id of frontier) for (const p of byCourse.get(id) || []) {
      if (!depth.has(p)) { depth.set(p, depth.get(id) + 1); next.push(p); }
    }
    frontier = next;
  }
  const max = Math.max(...depth.values());
  const cols = [];
  for (let d = max; d >= 1; d--) {
    const ids = [...depth].filter(([, v]) => v === d).map(([k]) => k).sort();
    cols.push(`<div class="lvl"><div class="lvl-head">${d === max ? 'เรียนก่อนสุด' : `ก่อนหน้า ${d} ขั้น`}</div>${ids.map((id) => `<a class="lvl-item" href="${courseHref(id)}" title="${esc(names.get(id))}"><b>${esc(id)}</b><small>${esc(names.get(id))}</small></a>`).join('')}</div>`);
  }
  cols.push(`<div class="lvl target"><div class="lvl-head">วิชานี้</div><div class="lvl-item"><b>${esc(rootId)}</b></div></div>`);
  return `<p class="muted small">รวมทุกทางเลือก (ทั้ง "และ" / "หรือ") เพื่อให้เห็นลำดับว่าต้องเรียนอะไรก่อน-หลัง</p><div class="levels">${cols.join('<div class="arrow">→</div>')}</div>`;
}

async function loadReviews(courseId) {
  const box = $('#reviewBody');
  if (!box) return;
  try {
    const rows = await api('/courses/' + encodeURIComponent(courseId) + '/reviews');
    const tops = rows.filter((r) => !r.Parent_Review_ID);
    const replies = (id) => rows.filter((r) => r.Parent_Review_ID === id);
    const item = (r, depth) => `
      <div class="review ${depth ? 'reply' : ''}">
        <div class="review-head"><b>${esc(r.Username)}</b> <span class="rid">#${r.Review_ID}</span>
          ${r.Rating ? `<span class="star">${stars(r.Rating)}</span>` : ''}</div>
        <p>${esc(r.Comment)}</p>
        <button class="link-btn" data-reply="${r.Review_ID}">ตอบกลับ</button>
        <div class="reply-slot" id="slot-${r.Review_ID}"></div>
        ${replies(r.Review_ID).map((x) => item(x, depth + 1)).join('')}
      </div>`;
    box.className = '';
    box.innerHTML = `
      ${reviewForm(null)}
      ${tops.length ? tops.slice().reverse().map((r) => item(r, 0)).join('') : '<p class="muted">ยังไม่มีรีวิว เป็นคนแรกที่รีวิววิชานี้</p>'}`;
    bindReviewForm($('form.review-form', box), courseId, null);
    $$('[data-reply]', box).forEach((b) => b.addEventListener('click', () => {
      const slot = $('#slot-' + b.dataset.reply);
      if (slot.innerHTML) { slot.innerHTML = ''; return; }
      slot.innerHTML = reviewForm(Number(b.dataset.reply));
      bindReviewForm($('form', slot), courseId, Number(b.dataset.reply));
    }));
  } catch (e) {
    box.innerHTML = `<p class="error">${esc(e.message)}</p>`;
  }
}

function reviewForm(parentId) {
  if (!student) return parentId ? '<p class="muted">เข้าสู่ระบบก่อนจึงจะตอบกลับได้</p>' : '<p class="muted"><button class="link-btn" data-login>เข้าสู่ระบบ</button> เพื่อเขียนรีวิว</p>';
  return `<form class="review-form">
    ${parentId ? '' : `<div class="rating-input">${[5, 4, 3, 2, 1].map((n) => `<input type="radio" name="rating" id="r${n}" value="${n}"><label for="r${n}" title="${n} ดาว">★</label>`).join('')}</div>`}
    <textarea name="comment" rows="${parentId ? 2 : 3}" placeholder="${parentId ? 'ตอบกลับรีวิวนี้…' : 'เล่าประสบการณ์ เนื้อหา งาน การสอบ…'}" required></textarea>
    <button class="btn primary small">${parentId ? 'ตอบกลับ' : 'โพสต์รีวิว'} ในชื่อ ${esc(student.Username)}</button>
  </form>`;
}

function bindReviewForm(form, courseId, parentId) {
  const loginBtn = $('[data-login]', form?.parentElement || document);
  loginBtn?.addEventListener('click', () => openLogin(() => loadReviews(courseId)));
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const r = await api('/reviews', { method: 'POST', body: {
        username: student.Username, course_id: courseId, parent_review_id: parentId,
        rating: form.rating ? Number(form.rating.value) : null, comment: form.comment.value,
      } });
      toast('โพสต์แล้ว #' + r.Review_ID, 'ok');
      loadReviews(courseId);
    } catch (err) { toast(err.message, 'bad'); }
  });
}

// ---------------------------------------------------------------------
//  หน้าสาขา
// ---------------------------------------------------------------------
async function viewMajor(id) {
  loading();
  try {
    const m = await api('/majors/' + encodeURIComponent(id));
    const plan = m.plan.filter((p) => p.Year);
    const electives = m.plan.filter((p) => !p.Year);
    const years = [...new Set(plan.map((p) => p.Year))].sort();
    const row = (p) => `<tr><td>${courseLink(p.Course_ID, p.Course_Name)}</td><td>${esc(p.Course_Name)}</td><td class="num">${p.Credits}</td><td>${p.has_prereq ? '<span class="badge warn">มีบังคับก่อน</span>' : ''}</td></tr>`;
    app.innerHTML = `
      <div class="crumbs"><a href="#/majors">แผนการเรียน</a> / ${esc(m.Faculty_Name)}</div>
      <section class="course-head card">
        <div><span class="tag">${esc(m.Major_ID)}</span><h1>${esc(m.Major_Name)}</h1><p class="muted">${esc(m.Faculty_Name)}</p></div>
        ${plan.length ? '<button class="btn primary" id="usePlan">ใช้แผนนี้ในตารางของฉัน</button>' : ''}
      </section>
      ${plan.length ? '' : '<div class="empty"><p>ยังไม่มีข้อมูลแผนการเรียนของสาขานี้</p></div>'}
      <div class="year-grid">${years.map((y) => `
        <section class="card year">
          <h2>ปีที่ ${y}</h2>
          ${[1, 2, 3, null].map((s) => {
            const rows = plan.filter((p) => p.Year === y && p.Semester === s);
            if (!rows.length) return '';
            const cr = rows.reduce((a, b) => a + b.Credits, 0);
            return `<h3>${s ? SEM_LABEL[s] : 'อื่น ๆ'} <span class="muted">${cr} หน่วยกิต</span></h3><table class="plan-table">${rows.map(row).join('')}</table>`;
          }).join('')}
        </section>`).join('')}</div>
      ${electives.length ? `<section class="card"><h2>วิชาเลือกของสาขา <span class="muted">(${electives.length} วิชา)</span></h2>
        <div class="chips">${electives.map((p) => `<a class="chip" href="${courseHref(p.Course_ID)}"><b>${esc(p.Course_ID)}</b> ${esc(p.Course_Name)}</a>`).join('')}</div></section>` : ''}
      ${m.jobs.length ? `<section class="card"><h2>อาชีพที่เกี่ยวข้อง</h2><ul class="jobs">${m.jobs.map((j) => `<li>${esc(j.Job_Name)}</li>`).join('')}</ul></section>` : ''}`;
    $('#usePlan')?.addEventListener('click', () => {
      planner.importMajor = m.Major_ID;
      location.hash = '#/planner';
    });
  } catch (e) { errorView(e); }
}

// ---------------------------------------------------------------------
//  หน้า GE
// ---------------------------------------------------------------------
async function viewGE() {
  loading();
  try {
    const cats = await api('/ge');
    const block = (list, title) => `
      <h2 class="section-title">${title}</h2>
      <div class="ge-grid">${list.map((g) => `
        <section class="card ge-card">
          <div class="ge-head"><span class="tag">${esc(g.Category_ID)}</span><h3>${esc(g.Category_Name.replace(/ \(หลักสูตร.*\)$/, ''))}</h3></div>
          <p class="muted">${g.courses.length} วิชา${g.Required_Courses ? ` · วิชาบังคับ/แกน ${g.Required_Courses} วิชา` : ''}</p>
          <div class="chips small">${g.courses.map((c) => `<a class="chip" href="${courseHref(c.Course_ID)}"><b>${esc(c.Course_ID)}</b> ${esc(c.Course_Name.replace(/ \(.*\)$/, ''))}</a>`).join('')}</div>
        </section>`).join('')}</div>`;
    app.innerHTML = `
      <h1 class="page-title">วิชาศึกษาทั่วไป (GE)</h1>
      <div class="note-banner">GE ที่ลงเกินจำนวนที่หมวดกำหนด จะถูกนับเป็นหน่วยกิตวิชาเลือกเสรี</div>
      ${block(cats.filter((c) => !c.Category_ID.startsWith('GEO')), 'หลักสูตรใหม่ 2570')}
      ${block(cats.filter((c) => c.Category_ID.startsWith('GEO')), 'หลักสูตรเดิม')}`;
  } catch (e) { errorView(e); }
}

// ---------------------------------------------------------------------
//  วางแผนเทอม (ลากวิชาใส่ตาราง)  -> บันทึกลงตาราง REGISTERS
// ---------------------------------------------------------------------
const planner = {
  items: [],            // {course_id, name, credits, year, semester, status}
  prereq: new Map(),    // course_id -> groups
  startYear: store.get('startYear', 2567),
  years: 4,
  summer: false,
  dirty: false,
  loadedFor: null,
  pending: null,        // วิชาที่กด "+ เพิ่มลงแผน" มาจากหน้ารายวิชา
  importMajor: null,    // สาขาที่กด "ใช้แผนนี้"
};
const order = (it) => it.year * 10 + it.semester;

async function ensurePrereqs(ids) {
  const need = ids.filter((id) => !planner.prereq.has(id));
  if (!need.length) return;
  for (let i = 0; i < need.length; i += 150) {
    const chunk = need.slice(i, i + 150);
    const rows = await api('/prereqs?ids=' + encodeURIComponent(chunk.join(',')));
    for (const id of chunk) planner.prereq.set(id, toGroups(rows.filter((r) => r.Course_ID === id), 'Prerequisite_Course_ID', 'Prereq_Name'));
  }
}

// ตรวจว่าแต่ละวิชาในแผนผ่านเงื่อนไขหรือยัง: ต้องมีอย่างน้อย 1 กลุ่มที่ทุกวิชาอยู่ในเทอมก่อนหน้าและไม่ได้ "ไม่ผ่าน"
function checkItem(it) {
  const groups = planner.prereq.get(it.course_id) || [];
  if (!groups.length) return null;
  // วิชาแบบโมดูล (รหัส 5 หลัก ชุดเดียวกัน เช่น SDS 23201 -> 23202) เรียนต่อกันในเทอมเดียวกันได้
  const sameModule = (a, b) => {
    const ma = a.match(/^([A-Z]{2,4}) (\d{3})\d{2}$/), mb = b.match(/^([A-Z]{2,4}) (\d{3})\d{2}$/);
    return !!(ma && mb && ma[1] === mb[1] && ma[2] === mb[2]);
  };
  const done = (id) => planner.items.some((x) => x.course_id === id && x.status !== 'failed' &&
    (order(x) < order(it) || (order(x) === order(it) && sameModule(id, it.course_id))));
  if (groups.some((g) => g.every((c) => done(c.id)))) return null;
  const missing = groups.map((g) => g.filter((c) => !done(c.id)));
  missing.sort((a, b) => a.length - b.length);
  return missing.map((g) => g.map((c) => c.id).join(' + ')).join(' หรือ ');
}

async function viewPlanner() {
  if (!student) {
    app.innerHTML = `<div class="empty"><h2>วางแผนการเรียนรายเทอม</h2>
      <p>ลากวิชาใส่แต่ละเทอม ระบบจะเตือนถ้ายังไม่ผ่านวิชาบังคับก่อน แผนจะถูกบันทึกในฐานข้อมูล (ตาราง REGISTERS)</p>
      <button class="btn primary" id="plannerLogin">เข้าสู่ระบบเพื่อเริ่มวางแผน</button></div>`;
    $('#plannerLogin').addEventListener('click', () => openLogin(() => route()));
    return;
  }
  loading();
  try {
    if (planner.loadedFor !== student.Student_ID) {
      const rows = await api(`/students/${encodeURIComponent(student.Student_ID)}/registers`);
      if (rows.length) planner.startYear = Math.min(...rows.map((r) => r.Academic_Year));
      planner.items = rows.map((r) => ({ course_id: r.Course_ID, name: r.Course_Name, credits: r.Credits,
        year: r.Academic_Year - planner.startYear + 1, semester: r.Semester, status: r.Status }));
      planner.loadedFor = student.Student_ID;
      planner.dirty = false;
    }
    if (planner.importMajor) {
      const m = await api('/majors/' + encodeURIComponent(planner.importMajor));
      planner.importMajor = null;
      let added = 0;
      for (const p of m.plan.filter((x) => x.Year && x.Semester)) {
        if (planner.items.some((x) => x.course_id === p.Course_ID)) continue;
        planner.items.push({ course_id: p.Course_ID, name: p.Course_Name, credits: p.Credits, year: p.Year, semester: p.Semester, status: 'planned' });
        added++;
      }
      if (added) planner.dirty = true;
      toast(`นำเข้า ${added} วิชาจาก ${m.Major_Name}`, 'ok');
    }
    if (planner.pending) {
      const p = planner.pending;
      planner.pending = null;
      planner.items.push({ ...p, year: 1, semester: 1, status: 'planned' });
      planner.dirty = true;
      toast(`เพิ่ม ${p.course_id} ไว้ที่ปี 1 เทอม 1 แล้ว ลากไปเทอมที่ต้องการได้`, 'ok');
    }
    await ensurePrereqs([...new Set(planner.items.map((i) => i.course_id))]);
    const faculties = await getFaculties();
    renderPlanner(faculties);
  } catch (e) { errorView(e); }
}

function renderPlanner(faculties) {
  const maxYear = Math.max(planner.years, ...planner.items.map((i) => i.year));
  const showSummer = planner.summer || planner.items.some((i) => i.semester === 3);
  const sems = showSummer ? [1, 2, 3] : [1, 2];
  const warnings = planner.items.map((it) => [it, checkItem(it)]).filter(([, w]) => w);
  const total = planner.items.filter((i) => i.status !== 'failed').reduce((a, b) => a + b.credits, 0);

  app.innerHTML = `
    <div class="planner-top">
      <div>
        <h1 class="page-title">แผนการเรียนของ ${esc(student.Student_Name)}</h1>
        <p class="muted">ลากวิชาจากช่องค้นหาด้านซ้ายลงในเทอม · ลากการ์ดเพื่อย้ายเทอม · รวม ${total} หน่วยกิต</p>
      </div>
      <div class="planner-actions">
        <label>ปีที่เข้าศึกษา <select id="startYear">${Array.from({ length: 13 }, (_, i) => 2560 + i).map((y) => `<option ${y === planner.startYear ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
        <button class="btn primary" id="savePlan" ${planner.dirty ? '' : 'disabled'}>${planner.dirty ? 'บันทึกแผน' : 'บันทึกแล้ว ✓'}</button>
      </div>
    </div>

    <div class="planner">
      <aside class="card sidebar">
        <h3>เพิ่มวิชา</h3>
        <input type="search" id="pSearch" placeholder="ค้นหารหัส/ชื่อวิชา">
        <label class="small muted">หรือคลิกวิชาเพื่อเพิ่มไปที่
          <select id="addTarget">${Array.from({ length: maxYear }, (_, y) => sems.map((s) => `<option value="${y + 1}-${s}" ${planner.addTarget === `${y + 1}-${s}` ? 'selected' : ''}>ปี ${y + 1} ${SEM_LABEL[s]}</option>`).join('')).join('')}</select></label>
        <div id="pResults" class="p-results"><p class="muted small">พิมพ์อย่างน้อย 2 ตัวอักษร แล้วลากวิชาไปวางในเทอม</p></div>
        <h3>นำเข้าแผนจากสาขา</h3>
        <select id="importSel"><option value="">— เลือกสาขา —</option>${faculties.map((f) => `<optgroup label="${esc(f.Faculty_Name)}">${f.majors.filter((m) => m.n_courses).map((m) => `<option value="${esc(m.Major_ID)}">${esc(m.Major_Name)}</option>`).join('')}</optgroup>`).join('')}</select>
        <button class="btn ghost small" id="importBtn">นำเข้า</button>
        <div class="side-tools">
          <button class="btn ghost small" id="toggleSummer">${showSummer ? 'ซ่อน' : 'แสดง'}ภาคฤดูร้อน</button>
          <button class="btn ghost small" id="addYear">+ เพิ่มปี</button>
          <button class="btn ghost small danger" id="clearPlan">ล้างแผน</button>
        </div>
        <div class="legend">
          <span><i class="dot planned"></i>วางแผน</span><span><i class="dot studying"></i>กำลังเรียน</span>
          <span><i class="dot passed"></i>ผ่านแล้ว</span><span><i class="dot failed"></i>ไม่ผ่าน</span>
        </div>
      </aside>

      <div class="board">
        ${warnings.length ? `<div class="warn-box"><b>⚠ ยังไม่ผ่านเงื่อนไขวิชาบังคับก่อน ${warnings.length} วิชา</b>
          <ul>${warnings.map(([it, w]) => `<li>${courseLink(it.course_id, it.name)} (ปี ${it.year} ${SEM_LABEL[it.semester]}) ต้องผ่าน <b>${esc(w)}</b> ในเทอมก่อนหน้า</li>`).join('')}</ul></div>`
        : planner.items.length ? '<div class="ok-box">✓ ทุกวิชาในแผนผ่านเงื่อนไขวิชาบังคับก่อนแล้ว</div>' : ''}
        ${Array.from({ length: maxYear }, (_, y) => y + 1).map((y) => `
          <div class="year-row">
            <div class="year-label">ปี ${y}<small>${planner.startYear + y - 1}</small></div>
            ${sems.map((s) => {
              const its = planner.items.map((it, idx) => [it, idx]).filter(([it]) => it.year === y && it.semester === s);
              const cr = its.reduce((a, [it]) => a + (it.status === 'failed' ? 0 : it.credits), 0);
              return `<div class="term" data-year="${y}" data-sem="${s}">
                <div class="term-head">${SEM_LABEL[s]}<span class="${cr > 22 ? 'over' : ''}">${cr} นก.</span></div>
                ${its.map(([it, idx]) => {
                  const w = checkItem(it);
                  return `<div class="pcard ${it.status} ${w ? 'bad' : ''}" draggable="true" data-idx="${idx}" title="${w ? 'ต้องผ่าน ' + esc(w) + ' ก่อน' : esc(it.name)}">
                    <div class="pcard-top">${courseLink(it.course_id, it.name)}<span>${it.credits} นก.</span>
                      <select data-status="${idx}" title="สถานะ">${Object.entries(STATUS_LABEL).map(([k, v]) => `<option value="${k}" ${k === it.status ? 'selected' : ''}>${v}</option>`).join('')}</select>
                      <button class="x" data-del="${idx}" title="ลบ">×</button></div>
                    <div class="pname">${esc(it.name)}</div>
                    ${w ? `<div class="pwarn">ต้องผ่าน ${esc(w)}</div>` : ''}
                  </div>`;
                }).join('')}
                <div class="drop-hint">วางวิชาที่นี่</div>
              </div>`;
            }).join('')}
          </div>`).join('')}
      </div>
    </div>`;
  bindPlanner(faculties);
}

async function addCourse(c, year, semester, faculties) {
  if (planner.items.some((x) => x.course_id === c.course_id && x.year === year && x.semester === semester)) return toast('มีวิชานี้ในเทอมนี้แล้ว', 'bad');
  const prev = planner.items.find((x) => x.course_id === c.course_id && x.status !== 'failed');
  if (prev && !confirm(`${c.course_id} อยู่ในแผนแล้ว (ปี ${prev.year} ${SEM_LABEL[prev.semester]}) จะเพิ่มอีกครั้งไหม? (เช่น ลงเรียนซ้ำ)`)) return;
  planner.items.push({ ...c, year, semester, status: 'planned' });
  planner.addTarget = `${year}-${semester}`;
  await ensurePrereqs([c.course_id]);
  const keep = $('#pResults').innerHTML, q = $('#pSearch').value;
  changed(faculties);
  $('#pSearch').value = q; $('#pResults').innerHTML = keep;   // คงผลค้นหาไว้ให้เพิ่มวิชาต่อได้
  rebindResults(faculties);
  toast(`เพิ่ม ${c.course_id} ที่ปี ${year} ${SEM_LABEL[semester]}`, 'ok');
}

function changed(faculties) {
  planner.dirty = true;
  renderPlanner(faculties);
}

function rebindResults(faculties) {
  $$('.scard').forEach((el) => {
    el.addEventListener('dragstart', (ev) => ev.dataTransfer.setData('text/plain', 'new:' + el.dataset.course));
    el.addEventListener('click', () => {
      const [year, semester] = $('#addTarget').value.split('-').map(Number);
      addCourse(JSON.parse(el.dataset.course), year, semester, faculties);
    });
  });
}

function bindPlanner(faculties) {
  // ค้นหาวิชาเพื่อลากใส่
  let timer;
  $('#pSearch').addEventListener('input', (e) => {
    clearTimeout(timer);
    const v = e.target.value.trim();
    timer = setTimeout(async () => {
      if (v.length < 2) return;
      const rows = await api('/courses?limit=30&q=' + encodeURIComponent(v));
      $('#pResults').innerHTML = rows.length ? rows.map((c) => `
        <div class="scard" draggable="true" data-course='${esc(JSON.stringify({ course_id: c.Course_ID, name: c.Course_Name, credits: c.Credits }))}'>
          <b>${esc(c.Course_ID)}</b><span>${esc(c.Course_Name)}</span><small>${c.Credits} นก.${c.has_prereq ? ' · มีบังคับก่อน' : ''}</small>
        </div>`).join('') : '<p class="muted small">ไม่พบวิชา</p>';
      rebindResults(faculties);
    }, 250);
  });

  $$('.pcard').forEach((el) => el.addEventListener('dragstart', (ev) => {
    ev.dataTransfer.setData('text/plain', 'move:' + el.dataset.idx);
  }));

  $$('.term').forEach((term) => {
    term.addEventListener('dragover', (ev) => { ev.preventDefault(); term.classList.add('over'); });
    term.addEventListener('dragleave', () => term.classList.remove('over'));
    term.addEventListener('drop', async (ev) => {
      ev.preventDefault();
      term.classList.remove('over');
      const data = ev.dataTransfer.getData('text/plain');
      const year = Number(term.dataset.year);
      const semester = Number(term.dataset.sem);
      if (data.startsWith('move:')) {
        const it = planner.items[Number(data.slice(5))];
        if (!it) return;
        if (planner.items.some((x) => x !== it && x.course_id === it.course_id && x.year === year && x.semester === semester)) return toast('มีวิชานี้ในเทอมนี้แล้ว', 'bad');
        it.year = year; it.semester = semester;
      } else if (data.startsWith('new:')) {
        return addCourse(JSON.parse(data.slice(4)), year, semester, faculties);
      } else return;
      changed(faculties);
    });
  });

  $$('[data-del]').forEach((b) => b.addEventListener('click', () => {
    planner.items.splice(Number(b.dataset.del), 1);
    changed(faculties);
  }));
  $$('[data-status]').forEach((s) => s.addEventListener('change', () => {
    planner.items[Number(s.dataset.status)].status = s.value;
    changed(faculties);
  }));

  $('#addTarget').addEventListener('change', (e) => { planner.addTarget = e.target.value; });
  $('#startYear').addEventListener('change', (e) => {
    planner.startYear = Number(e.target.value);
    store.set('startYear', planner.startYear);
    changed(faculties);
  });
  $('#toggleSummer').addEventListener('click', () => {
    if (planner.summer && planner.items.some((i) => i.semester === 3)) return toast('ย้ายวิชาออกจากภาคฤดูร้อนก่อน', 'bad');
    planner.summer = !planner.summer;
    renderPlanner(faculties);
  });
  $('#addYear').addEventListener('click', () => {
    planner.years = Math.min(planner.years + 1, 8);
    renderPlanner(faculties);
  });
  $('#clearPlan').addEventListener('click', () => {
    if (!planner.items.length || !confirm('ล้างวิชาทั้งหมดในแผน?')) return;
    planner.items = [];
    changed(faculties);
  });
  $('#importBtn').addEventListener('click', () => {
    const v = $('#importSel').value;
    if (!v) return toast('เลือกสาขาก่อน', 'bad');
    planner.importMajor = v;
    viewPlanner();
  });
  $('#savePlan').addEventListener('click', async () => {
    try {
      const items = planner.items.map((it) => ({ course_id: it.course_id, academic_year: planner.startYear + it.year - 1, semester: it.semester, status: it.status }));
      const r = await api(`/students/${encodeURIComponent(student.Student_ID)}/registers`, { method: 'PUT', body: { items } });
      planner.dirty = false;
      toast(`บันทึกแล้ว ${r.saved} วิชา`, 'ok');
      renderPlanner(faculties);
    } catch (e) { toast(e.message, 'bad'); }
  });
}

window.addEventListener('beforeunload', (e) => { if (planner.dirty) { e.preventDefault(); e.returnValue = ''; } });

renderUser();
route();
