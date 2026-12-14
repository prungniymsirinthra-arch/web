// นำเข้าไฟล์ .sql เข้าฐานข้อมูลตามค่าใน .env / ตัวแปรแวดล้อม (ใช้กับ TiDB Cloud ได้)
// วิธีใช้: node import-db.js database/backup_latest.sql
require('dotenv').config();
const fs = require('fs');
const mysql = require('mysql2/promise');

(async () => {
  const file = process.argv[2];
  if (!file) throw new Error('ระบุไฟล์ด้วย เช่น node import-db.js database/backup_latest.sql');
  const db = process.env.DB_NAME || 'course_planner';
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    charset: 'utf8mb4',
    multipleStatements: true,
    allowPublicKeyRetrieval: true,
    ssl: process.env.DB_SSL === 'true' ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
  });
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${db}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.query(`USE \`${db}\``);
  const sql = fs.readFileSync(file, 'utf8')
    .replace(/^CREATE DATABASE[^;]*;/gim, '')
    .replace(/^USE [^;]*;/gim, '');
  console.log(`⏳ กำลังนำเข้า ${file} -> ${db} ...`);
  const t = Date.now();
  await conn.query('SET FOREIGN_KEY_CHECKS = 0;\n' + sql + '\nSET FOREIGN_KEY_CHECKS = 1;');
  const [[r]] = await conn.query(`SELECT (SELECT COUNT(*) FROM COURSE) AS courses,
    (SELECT COUNT(*) FROM CONTAINS) AS plans, (SELECT COUNT(*) FROM STUDENT) AS students, (SELECT COUNT(*) FROM REVIEW) AS reviews`);
  console.log(`✅ นำเข้าเสร็จใน ${((Date.now() - t) / 1000).toFixed(1)} วินาที`, r);
  await conn.end();
})().catch((e) => { console.error('❌', e.message); process.exit(1); });
