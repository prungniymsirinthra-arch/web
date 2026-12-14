// =====================================================================
//  CSS222 : ระบบตรวจสอบเงื่อนไขรายวิชาบังคับก่อน
//  Backend: Node.js + Express + MySQL (ฐานข้อมูล course_planner)
// =====================================================================
require('dotenv').config();
const path = require('path');
const express = require('express');
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'course_planner',
  charset: 'utf8mb4',
  allowPublicKeyRetrieval: true,   // MySQL 8 (caching_sha2_password) บน localhost ไม่มี TLS
  // TiDB Cloud / ฐานข้อมูลบน cloud ต้องต่อแบบ SSL: ตั้ง DB_SSL=true
  ssl: process.env.DB_SSL === 'true' ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
  waitForConnections: true,
  connectionLimit: 10,
});

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- helpers ----------
const q = async (sql, params = []) => (await pool.query(sql, params))[0];

const api = (fn) => (req, res) =>
  fn(req, res).catch((e) => {
    if (!e.status) console.error(e);
    res.status(e.status || 500).json({ error: e.status ? e.message : 'ฐานข้อมูลผิดพลาด: ' + e.message });
  });

const fail = (status, message) => Object.assign(new Error(message), { status });

const STATUSES = ['planned', 'studying', 'passed', 'failed'];

// ---------- ภาพรวม ----------
app.get('/api/stats', api(async (req, res) => {
  const [row] = await q(`
    SELECT (SELECT COUNT(*) FROM COURSE)          AS courses,
           (SELECT COUNT(*) FROM MAJOR)           AS majors,
           (SELECT COUNT(*) FROM PREREQUISITE_OF) AS prereqs,
           (SELECT COUNT(*) FROM REVIEW)          AS reviews`);
  res.json(row);
}));

// คณะ + สาขาในคณะ
app.get('/api/faculties', api(async (req, res) => {
  const rows = await q(`
    SELECT f.Faculty_ID, f.Faculty_Name, m.Major_ID, m.Major_Name,
           (SELECT COUNT(*) FROM CONTAINS c WHERE c.Major_ID = m.Major_ID) AS n_courses
    FROM FACULTY f
    JOIN MAJOR m ON m.Faculty_ID = f.Faculty_ID
    ORDER BY f.Faculty_ID, m.Major_Name`);
  const map = new Map();
  for (const r of rows) {
    if (!map.has(r.Faculty_ID)) map.set(r.Faculty_ID, { Faculty_ID: r.Faculty_ID, Faculty_Name: r.Faculty_Name, majors: [] });
    map.get(r.Faculty_ID).majors.push({ Major_ID: r.Major_ID, Major_Name: r.Major_Name, n_courses: r.n_courses });
  }
  res.json([...map.values()]);
}));

// ---------- สาขา ----------
app.get('/api/majors/:id', api(async (req, res) => {
  const [major] = await q(`
    SELECT m.Major_ID, m.Major_Name, f.Faculty_ID, f.Faculty_Name
    FROM MAJOR m JOIN FACULTY f ON f.Faculty_ID = m.Faculty_ID
    WHERE m.Major_ID = ?`, [req.params.id]);
  if (!major) throw fail(404, 'ไม่พบสาขานี้');

  const plan = await q(`
    SELECT c.Course_ID, co.Course_Name, co.Credits, c.Year, c.Semester,
           EXISTS (SELECT 1 FROM PREREQUISITE_OF p WHERE p.Course_ID = c.Course_ID) AS has_prereq
    FROM CONTAINS c
    JOIN COURSE co ON co.Course_ID = c.Course_ID
    WHERE c.Major_ID = ?
    ORDER BY c.Year IS NULL, c.Year, c.Semester, c.Course_ID`, [req.params.id]);

  const jobs = await q(`
    SELECT j.Job_Name, j.Job_Description
    FROM LEADS_TO l JOIN JOB j ON j.Job_Name = l.Job_Name
    WHERE l.Major_ID = ?
    ORDER BY j.Job_Name`, [req.params.id]);

  res.json({ ...major, plan, jobs });
}));

// ---------- รายวิชา ----------
app.get('/api/courses', api(async (req, res) => {
  const text = String(req.query.q || '').trim();
  const limit = Math.min(Number(req.query.limit) || 30, 100);
  if (!text) return res.json([]);
  const compact = text.replace(/\s+/g, '').toUpperCase();
  const rows = await q(`
    SELECT Course_ID, Course_Name, Credits,
           EXISTS (SELECT 1 FROM PREREQUISITE_OF p WHERE p.Course_ID = COURSE.Course_ID) AS has_prereq
    FROM COURSE
    WHERE REPLACE(Course_ID, ' ', '') LIKE ? OR Course_Name LIKE ?
    ORDER BY (REPLACE(Course_ID, ' ', '') LIKE ?) DESC, Course_ID
    LIMIT ?`, [`%${compact}%`, `%${text}%`, `${compact}%`, limit]);
  res.json(rows);
}));

app.get('/api/courses/:id', api(async (req, res) => {
  const id = req.params.id;
  const [course] = await q(`SELECT Course_ID, Course_Name, Credits, Description FROM COURSE WHERE Course_ID = ?`, [id]);
  if (!course) throw fail(404, 'ไม่พบรายวิชานี้');

  // วิชาที่ต้องผ่านก่อน (กลุ่มเดียวกัน = และ, ต่างกลุ่ม = หรือ)
  const prereqs = await q(`
    SELECT p.Prereq_Group, p.Prerequisite_Course_ID AS Course_ID, c.Course_Name
    FROM PREREQUISITE_OF p JOIN COURSE c ON c.Course_ID = p.Prerequisite_Course_ID
    WHERE p.Course_ID = ?
    ORDER BY p.Prereq_Group, p.Prerequisite_Course_ID`, [id]);

  // วิชาที่เรียนต่อได้หลังผ่านวิชานี้
  const unlocks = await q(`
    SELECT DISTINCT p.Course_ID, c.Course_Name
    FROM PREREQUISITE_OF p JOIN COURSE c ON c.Course_ID = p.Course_ID
    WHERE p.Prerequisite_Course_ID = ?
    ORDER BY p.Course_ID`, [id]);

  // สายวิชาบังคับก่อนทั้งหมด (ย้อนกลับไปหลายชั้น) ด้วย recursive CTE
  const chain = await q(`
    WITH RECURSIVE chain (cid, depth) AS (
      SELECT Prerequisite_Course_ID, 1 FROM PREREQUISITE_OF WHERE Course_ID = ?
      UNION
      SELECT p.Prerequisite_Course_ID, ch.depth + 1
      FROM PREREQUISITE_OF p JOIN chain ch ON p.Course_ID = ch.cid
      WHERE ch.depth < 8
    )
    SELECT p.Course_ID, p.Prerequisite_Course_ID, p.Prereq_Group, c.Course_Name AS Prereq_Name
    FROM PREREQUISITE_OF p
    JOIN COURSE c ON c.Course_ID = p.Prerequisite_Course_ID
    WHERE p.Course_ID = ? OR p.Course_ID IN (SELECT cid FROM chain)`, [id, id]);

  const majors = await q(`
    SELECT m.Major_ID, m.Major_Name, c.Year, c.Semester
    FROM CONTAINS c JOIN MAJOR m ON m.Major_ID = c.Major_ID
    WHERE c.Course_ID = ?
    ORDER BY m.Major_Name`, [id]);

  const ge = await q(`
    SELECT g.Category_ID, g.Category_Name
    FROM INVOLVES i JOIN GE_CATEGORY g ON g.Category_ID = i.Category_ID
    WHERE i.Course_ID = ?`, [id]);

  const [rating] = await q(`
    SELECT ROUND(AVG(Rating), 1) AS avg_rating, COUNT(Rating) AS n_ratings
    FROM REVIEW WHERE Course_ID = ? AND Parent_Review_ID IS NULL`, [id]);

  res.json({ ...course, prereqs, unlocks, chain, majors, ge, ...rating });
}));

// วิชาบังคับก่อนของหลายวิชาพร้อมกัน (ใช้ตอนวางแผนเทอม)
app.get('/api/prereqs', api(async (req, res) => {
  const ids = String(req.query.ids || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 300);
  if (!ids.length) return res.json([]);
  const rows = await q(`
    SELECT p.Course_ID, p.Prerequisite_Course_ID, p.Prereq_Group, c.Course_Name AS Prereq_Name
    FROM PREREQUISITE_OF p JOIN COURSE c ON c.Course_ID = p.Prerequisite_Course_ID
    WHERE p.Course_ID IN (?)
    ORDER BY p.Course_ID, p.Prereq_Group`, [ids]);
  res.json(rows);
}));

// ---------- GE ----------
app.get('/api/ge', api(async (req, res) => {
  const rows = await q(`
    SELECT g.Category_ID, g.Category_Name, g.Required_Courses, c.Course_ID, c.Course_Name, c.Credits
    FROM GE_CATEGORY g
    LEFT JOIN INVOLVES i ON i.Category_ID = g.Category_ID
    LEFT JOIN COURSE c   ON c.Course_ID   = i.Course_ID
    ORDER BY g.Category_ID LIKE 'GEO%', g.Category_ID, c.Course_ID`);
  const map = new Map();
  for (const r of rows) {
    if (!map.has(r.Category_ID)) map.set(r.Category_ID, { Category_ID: r.Category_ID, Category_Name: r.Category_Name, Required_Courses: r.Required_Courses, courses: [] });
    if (r.Course_ID) map.get(r.Category_ID).courses.push({ Course_ID: r.Course_ID, Course_Name: r.Course_Name, Credits: r.Credits });
  }
  res.json([...map.values()]);
}));

// ---------- นักศึกษา ----------
app.get('/api/students/:username', api(async (req, res) => {
  const [s] = await q(`SELECT Student_ID, Username, Student_Name FROM STUDENT WHERE Username = ?`, [req.params.username]);
  if (!s) throw fail(404, 'ยังไม่มีชื่อผู้ใช้นี้');
  res.json(s);
}));

app.post('/api/students', api(async (req, res) => {
  const { student_id, username, student_name } = req.body || {};
  if (!/^\d{5,15}$/.test(String(student_id || ''))) throw fail(400, 'รหัสนักศึกษาต้องเป็นตัวเลข 5–15 หลัก');
  if (!/^[A-Za-z0-9_.]{3,50}$/.test(String(username || ''))) throw fail(400, 'Username ใช้ a-z, 0-9, _ หรือ . ยาว 3–50 ตัว');
  if (!String(student_name || '').trim()) throw fail(400, 'กรุณากรอกชื่อ');
  try {
    await q(`INSERT INTO STUDENT (Student_ID, Username, Student_Name) VALUES (?, ?, ?)`,
      [student_id, username, student_name.trim()]);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw fail(409, 'รหัสนักศึกษาหรือ Username นี้มีคนใช้แล้ว');
    throw e;
  }
  res.status(201).json({ Student_ID: student_id, Username: username, Student_Name: student_name.trim() });
}));

// ---------- แผนการเรียนของนักศึกษา (REGISTERS) ----------
app.get('/api/students/:sid/registers', api(async (req, res) => {
  const rows = await q(`
    SELECT r.Course_ID, c.Course_Name, c.Credits, r.Academic_Year, r.Semester, r.Status
    FROM REGISTERS r JOIN COURSE c ON c.Course_ID = r.Course_ID
    WHERE r.Student_ID = ?
    ORDER BY r.Academic_Year, r.Semester, r.Course_ID`, [req.params.sid]);
  res.json(rows);
}));

// บันทึกทั้งแผน: ลบของเดิมแล้วใส่ใหม่ใน transaction เดียว
app.put('/api/students/:sid/registers', api(async (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : null;
  if (!items) throw fail(400, 'รูปแบบข้อมูลไม่ถูกต้อง');
  for (const it of items) {
    if (!it.course_id || !Number.isInteger(it.academic_year) || ![1, 2, 3].includes(it.semester) || !STATUSES.includes(it.status))
      throw fail(400, 'ข้อมูลวิชาในแผนไม่ถูกต้อง');
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[st]] = await conn.query(`SELECT Student_ID FROM STUDENT WHERE Student_ID = ?`, [req.params.sid]);
    if (!st) throw fail(404, 'ไม่พบนักศึกษา');
    await conn.query(`DELETE FROM REGISTERS WHERE Student_ID = ?`, [req.params.sid]);
    if (items.length) {
      await conn.query(
        `INSERT INTO REGISTERS (Student_ID, Course_ID, Academic_Year, Semester, Status) VALUES ?`,
        [items.map((it) => [req.params.sid, it.course_id, it.academic_year, it.semester, it.status])]);
    }
    await conn.commit();
    res.json({ saved: items.length });
  } catch (e) {
    await conn.rollback();
    if (e.code === 'ER_DUP_ENTRY') throw fail(400, 'มีวิชาซ้ำในเทอมเดียวกัน');
    throw e;
  } finally {
    conn.release();
  }
}));

// ---------- รีวิว ----------
app.get('/api/courses/:id/reviews', api(async (req, res) => {
  const rows = await q(`
    SELECT Review_ID, Rating, Comment, Username, Parent_Review_ID
    FROM REVIEW WHERE Course_ID = ?
    ORDER BY Review_ID`, [req.params.id]);
  res.json(rows);
}));

app.post('/api/reviews', api(async (req, res) => {
  const { username, course_id, comment } = req.body || {};
  const parent = req.body?.parent_review_id ? Number(req.body.parent_review_id) : null;
  const rating = parent ? null : Number(req.body?.rating);
  if (!String(comment || '').trim()) throw fail(400, 'กรุณาเขียนข้อความ');
  if (!parent && !(rating >= 1 && rating <= 5)) throw fail(400, 'ให้คะแนน 1–5 ดาว');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (parent) {
      const [[p]] = await conn.query(`SELECT Course_ID FROM REVIEW WHERE Review_ID = ?`, [parent]);
      if (!p || p.Course_ID !== course_id) throw fail(400, 'ไม่พบรีวิวที่จะตอบกลับ');
    }
    // Review_ID คือเลขหลัง # บนเว็บ -> เลขถัดไปของทั้งระบบ
    const [[{ next }]] = await conn.query(`SELECT COALESCE(MAX(Review_ID), 0) + 1 AS next FROM REVIEW FOR UPDATE`);
    await conn.query(
      `INSERT INTO REVIEW (Review_ID, Rating, Comment, Username, Course_ID, Parent_Review_ID) VALUES (?, ?, ?, ?, ?, ?)`,
      [next, rating, comment.trim(), username, course_id, parent]);
    await conn.commit();
    res.status(201).json({ Review_ID: next });
  } catch (e) {
    await conn.rollback();
    if (e.code === 'ER_NO_REFERENCED_ROW_2') throw fail(400, 'ต้องเข้าสู่ระบบก่อน หรือไม่พบรายวิชา');
    throw e;
  } finally {
    conn.release();
  }
}));

// SPA fallback
app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

const PORT = Number(process.env.PORT || 3000);
// รอฐานข้อมูลพร้อม (บน Codespaces MySQL ต้องใช้เวลาโหลดข้อมูลครั้งแรกสักพัก)
(async function start(tries = 60) {
  for (let i = 1; i <= tries; i++) {
    try {
      const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM COURSE');
      return app.listen(PORT, () => console.log(`✅ เปิดเว็บได้ที่ http://localhost:${PORT}  (มี ${n} รายวิชา)`));
    } catch (e) {
      if (i === 1 || i % 5 === 0) console.log(`⏳ รอฐานข้อมูล... (${e.code || e.message})`);
      if (e.code === 'ER_ACCESS_DENIED_ERROR' || i === tries) {
        console.error('❌ ต่อฐานข้อมูลไม่ได้:', e.message);
        console.error('   ตรวจ DB_USER / DB_PASSWORD ในไฟล์ .env และต้องรัน database/css222_pro_final2.sql ก่อน');
        process.exit(1);
      }
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
})();
