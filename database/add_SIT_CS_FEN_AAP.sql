-- เพิ่มข้อมูล SIT_CS และ FEN_AAP (จาก css222_pro_final3.sql)
-- รันต่อจากฐานข้อมูลเดิมได้เลย ไม่ลบข้อมูลนักศึกษา/รีวิว/แผนที่มีอยู่
USE course_planner;
SET NAMES utf8mb4;
--  เพิ่มเติมข้อมูลรายวิชา แผนการเรียน (CONTAINS) และวิชาบังคับก่อน (PREREQUISITE_OF)
--  สำหรับสาขา SIT_CS และ FEN_AAP
-- =====================================================================

-- 1) เพิ่ม/อัปเดตรายวิชา (COURSE) ของหลักสูตร วท.บ. วิทยาการคอมพิวเตอร์ (SIT_CS)
INSERT INTO COURSE (Course_ID, Course_Name, Credits, Description) VALUES
('CSC 102', 'Introduction to Programming การเขียนโปรแกรมเบื้องต้น', 3, 'หลักการเขียนโปรแกรมเบื้องต้น ตัวแปร ชนิดข้อมูล โครงสร้างควบคุม ฟังก์ชัน และอาร์เรย์'),
('CSC 105', 'Web Application Development การพัฒนาโปรแกรมประยุกต์บนเว็บ', 3, 'โครงสร้างพื้นฐานของเว็บ HTML, CSS, JavaScript และการพัฒนาเว็บแอปพลิเคชันเบื้องต้น'),
('CSC 165', 'Discrete Mathematics คณิตศาสตร์เต็มหน่วย', 3, 'ตรรกศาสตร์ เซต ความสัมพันธ์ ฟังก์ชัน ทฤษฎีกราฟ และการนับเบื้องต้นสำหรับวิทยาการคอมพิวเตอร์'),
('CSC 203', 'Computer Architecture and Organization สถาปัตยกรรมและองค์ประกอบคอมพิวเตอร์', 3, 'โครงสร้างฮาร์ดแวร์คอมพิวเตอร์ หน่วยประมวลผลกลาง หน่วยความจำ และชุดคำสั่ง'),
('CSC 209', 'Data Structures and Algorithms โครงสร้างข้อมูลและอัลกอริทึม', 3, 'โครงสร้างข้อมูลพื้นฐาน ลิงก์ลิสต์ สแตก คิว ทรี กราฟ การเรียงลำดับ และการค้นหา'),
('CSC 210', 'Analysis and Design of Algorithms การวิเคราะห์และออกแบบอัลกอริทึม', 3, 'เทคนิคการออกแบบอัลกอริทึม การวิเคราะห์ความซับซ้อนเชิงเวลาและพื้นที่'),
('CSC 213', 'Object-Oriented Programming การเขียนโปรแกรมเชิงวัตถุ', 3, 'แนวคิดเชิงวัตถุ คลาส ออบเจกต์ การสืบทอด พหุสัณฐาน และการออกแบบเชิงวัตถุ'),
('CSC 217', 'Operating Systems ระบบปฏิบัติการ', 3, 'โครงสร้างและการทำงานของระบบปฏิบัติการ การจัดการโพรเซส หน่วยความจำ และระบบไฟล์'),
('CSC 218', 'Database Systems ระบบฐานข้อมูล', 3, 'การออกแบบฐานข้อมูลเชิงสัมพันธ์ ER-Diagram การนอร์มัลไลซ์ และภาษา SQL'),
('CSC 220', 'Computer Networks เครือข่ายคอมพิวเตอร์', 3, 'สถาปัตยกรรมเครือข่าย โพรโทคอล TCP/IP การกำหนดเส้นทาง และความปลอดภัยเครือข่ายเบื้องต้น'),
('CSC 231', 'Agile Software Engineering วิศวกรรมซอฟต์แวร์แบบอไจล์', 3, 'กระบวนการพัฒนาซอฟต์แวร์สมัยใหม่ การบริหารโครงการแบบอไจล์ และการทดสอบซอฟต์แวร์'),
('CSC 290', 'Integrated Project I โครงงานบูรณาการ 1', 1, 'โครงงานพัฒนาซอฟต์แวร์ขนาดเล็กเพื่อบูรณาการความรู้พื้นฐานทางวิทยาการคอมพิวเตอร์'),
('CSC 291', 'Integrated Project II โครงงานบูรณาการ 2', 1, 'โครงงานพัฒนาซอฟต์แวร์ต่อเนื่องเพื่อฝึกทักษะการทำงานร่วมกันและแก้ปัญหาจริง'),
('CSC 301', 'Capstone Project I โครงงานรวบยอด 1', 2, 'การวิเคราะห์ ออกแบบ และจัดทำข้อเสนอโครงงานทางวิทยาการคอมพิวเตอร์'),
('CSC 302', 'Capstone Project II โครงงานรวบยอด 2', 2, 'การพัฒนา ทดสอบ และนำเสนอผลงานโครงงานทางวิทยาการคอมพิวเตอร์ฉบับสมบูรณ์'),
('CSC 319', 'Object-Oriented Software Development การพัฒนาซอฟต์แวร์เชิงวัตถุ', 3, 'หลักการออกแบบซอฟต์แวร์เชิงวัตถุขั้นสูง Design Patterns และสถาปัตยกรรมซอฟต์แวร์'),
('CSC 340', 'Artificial Intelligence ปัญญาประดิษฐ์', 3, 'พื้นฐานปัญญาประดิษฐ์ การค้นหาคำตอบ การแทนความรู้ และการเรียนรู้ของเครื่องเบื้องต้น'),
('CSC 350', 'Information Security ความมั่นคงปลอดภัยสารสนเทศ', 3, 'หลักการความมั่นคงปลอดภัยไซเบอร์ การเข้ารหัสลับ และการป้องกันภัยคุกคามทางคอมพิวเตอร์'),
('CSC 398', 'Industrial Training การฝึกงานอุตสาหกรรม', 2, 'การฝึกปฏิบัติงานในสถานประกอบการทางด้านเทคโนโลยีสารสนเทศไม่น้อยกว่า 300 ชั่วโมง'),
('LNG 221', 'Academic English in International Contexts ภาษาอังกฤษเชิงวิชาการในบริบทนานาชาติ', 3, 'ทักษะการอ่านและการเขียนเชิงวิชาการภาษาอังกฤษในบริบทสากล'),
('LNG 222', 'Academic Listening and Speaking in International Contexts การฟังและการพูดเชิงวิชาการในบริบทนานาชาติ', 3, 'ทักษะการฟังและการพูดนำเสนอเชิงวิชาการเป็นภาษาอังกฤษ')
ON DUPLICATE KEY UPDATE
    Course_Name = VALUES(Course_Name),
    Credits = VALUES(Credits),
    Description = VALUES(Description);

-- 2) เพิ่มรายวิชา (COURSE) ของหลักสูตร วศ.บ. วิศวกรรมการผลิตชิ้นส่วนยานยนต์และอากาศยาน (FEN_AAP)
INSERT IGNORE INTO COURSE (Course_ID, Course_Name, Credits, Description) VALUES
('PRE 11101', 'พื้นฐานการเขียนแบบวิศวกรรม (Fundamentals of Engineering Drawing)', 1, 'พื้นฐานการเขียนแบบภาพฉาย ภาพตัด และการกำหนดขนาดตามมาตรฐานสากล'),
('PRE 11102', 'การเขียนแบบวิศวกรรม 3 มิติด้วยคอมพิวเตอร์ (3D Computer-Aided Engineering Drawing)', 1, 'การใช้โปรแกรม CAD สร้างชิ้นส่วนและแบบประกอบ 3 มิติ'),
('PRE 11201', 'พื้นฐานวัสดุวิศวกรรม (Fundamentals of Engineering Materials)', 2, 'โครงสร้างอะตอม พันธะเคมี โครงสร้างผลึก และสมบัติเชิงกลของโลหะ พอลิเมอร์ และเซรามิก'),
('PRE 11202', 'การปรับปรุงสมบัติและเลือกใช้วัสดุ (Material Property Enhancement and Selection)', 1, 'กระบวนการอบชุบทางความร้อนและเกณฑ์การเลือกใช้วัสดุในงานวิศวกรรม'),
('PRE 13101', 'กรรมวิธีการผลิตชิ้นส่วนอุตสาหกรรม (Industrial Parts Manufacturing Processes)', 3, 'กระบวนการหล่อ การขึ้นรูปโลหะ การตัดเฉือน และการเชื่อมประกอบชิ้นส่วน'),
('PRE 23201', 'เทคโนโลยีเครื่องมือกลและการโปรแกรมซีเอ็นซี (Machine Tool Technology and CNC Programming)', 3, 'การทำงานของเครื่องจักรกล CNC และการเขียนรหัสคำสั่ง G-Code / M-Code'),
('PRE 34101', 'ระบบอัตโนมัติและหุ่นยนต์ในงานผลิต (Automation and Robotics in Manufacturing)', 3, 'การประยุกต์ใช้ PLC เซนเซอร์ และหุ่นยนต์อุตสาหกรรมในสายการผลิต'),
('PRE 35101', 'การควบคุมคุณภาพมาตรฐานยานยนต์และอากาศยาน (Quality Control for Automotive and Aerospace Standards)', 3, 'ระบบบริหารคุณภาพ IATF-16949 และ AS/EN/ISO-9100 เครื่องมือควบคุมคุณภาพเชิงสถิติ'),
('PRE 39100', 'การฝึกงานอุตสาหกรรม 1 (Industrial Training I)', 1, 'การฝึกปฏิบัติงานในโรงงานอุตสาหกรรมไม่น้อยกว่า 6 สัปดาห์'),
('PRE 39200', 'การฝึกงานอุตสาหกรรม 2 (Industrial Training II)', 1, 'การฝึกปฏิบัติงานเชิงลึกในโรงงานอุตสาหกรรมไม่น้อยกว่า 6 สัปดาห์'),
('PRE 49100', 'สหกิจศึกษา (Cooperative Education)', 6, 'การปฏิบัติงานเต็มเวลาในสถานประกอบการ 1 ภาคการศึกษาเต็ม'),
('PRE 49200', 'โครงงานวิศวกรรมการผลิตชิ้นส่วนยานยนต์และอากาศยาน (Automotive and Aerospace Parts Manufacturing Engineering Project)', 3, 'โครงงานวิจัยหรือพัฒนาเพื่อแก้ปัญหาจริงในอุตสาหกรรมการผลิตชิ้นส่วนยานยนต์และอากาศยาน');

-- 3) เพิ่มเงื่อนไขรายวิชาบังคับก่อน (PREREQUISITE_OF)
INSERT IGNORE INTO PREREQUISITE_OF (Course_ID, Prerequisite_Course_ID, Prereq_Group) VALUES
-- สายวิทยาการคอมพิวเตอร์ (SIT_CS)
('CSC 213', 'CSC 102', 1),
('CSC 209', 'CSC 213', 1),
('CSC 210', 'CSC 209', 1),
('CSC 210', 'CSC 165', 1),
('CSC 217', 'CSC 203', 1),
('CSC 218', 'CSC 209', 1),
('CSC 231', 'CSC 213', 1),
('CSC 319', 'CSC 231', 1),
('CSC 340', 'CSC 210', 1),
('CSC 302', 'CSC 301', 1),
-- สายวิศวกรรมการผลิตชิ้นส่วนยานยนต์และอากาศยาน (FEN_AAP)
('PRE 11102', 'PRE 11101', 1),
('PRE 11202', 'PRE 11201', 1),
('PRE 23201', 'PRE 13101', 1),
('PRE 39200', 'PRE 39100', 1),
('PRE 49200', 'PRE 39200', 1);

-- 4) เพิ่มแผนการเรียนรายปีและเทอม (CONTAINS)
INSERT IGNORE INTO CONTAINS (Major_ID, Course_ID, Year, Semester) VALUES
-- แผนการเรียน SIT_CS (วิทยาการคอมพิวเตอร์ หลักสูตรภาษาอังกฤษ)
('SIT_CS', 'CSC 102', 1, 1),
('SIT_CS', 'CSC 105', 1, 1),
('SIT_CS', 'CSC 165', 1, 1),
('SIT_CS', 'LNG 221', 1, 1),
('SIT_CS', 'CSC 213', 1, 2),
('SIT_CS', 'CSC 203', 1, 2),
('SIT_CS', 'LNG 222', 1, 2),
('SIT_CS', 'CSC 209', 2, 1),
('SIT_CS', 'CSC 218', 2, 1),
('SIT_CS', 'CSC 290', 2, 1),
('SIT_CS', 'CSC 210', 2, 2),
('SIT_CS', 'CSC 217', 2, 2),
('SIT_CS', 'CSC 220', 2, 2),
('SIT_CS', 'CSC 231', 2, 2),
('SIT_CS', 'CSC 291', 2, 2),
('SIT_CS', 'CSC 319', 3, 1),
('SIT_CS', 'CSC 340', 3, 1),
('SIT_CS', 'CSC 350', 3, 2),
('SIT_CS', 'CSC 301', 3, 2),
('SIT_CS', 'CSC 398', 3, 3),
('SIT_CS', 'CSC 302', 4, 1),

-- แผนการเรียน FEN_AAP (วิศวกรรมการผลิตชิ้นส่วนยานยนต์และอากาศยาน)
('FEN_AAP', 'PRE 11101', 1, 1),
('FEN_AAP', 'PRE 11201', 1, 1),
('FEN_AAP', 'PRE 11102', 1, 2),
('FEN_AAP', 'PRE 11202', 1, 2),
('FEN_AAP', 'PRE 13101', 2, 1),
('FEN_AAP', 'PRE 23201', 2, 2),
('FEN_AAP', 'PRE 39100', 2, 3),
('FEN_AAP', 'PRE 34101', 3, 1),
('FEN_AAP', 'PRE 35101', 3, 2),
('FEN_AAP', 'PRE 39200', 3, 3),
('FEN_AAP', 'PRE 49100', 4, 1),
('FEN_AAP', 'PRE 49200', 4, 2);

-- ตรวจผล
SELECT 'COURSE' t, COUNT(*) n FROM COURSE UNION ALL SELECT 'PREREQUISITE_OF', COUNT(*) FROM PREREQUISITE_OF
UNION ALL SELECT 'CONTAINS', COUNT(*) FROM CONTAINS UNION ALL SELECT 'MAJOR', COUNT(*) FROM MAJOR
UNION ALL SELECT 'JOB', COUNT(*) FROM JOB UNION ALL SELECT 'LEADS_TO', COUNT(*) FROM LEADS_TO
UNION ALL SELECT 'GE_CATEGORY', COUNT(*) FROM GE_CATEGORY UNION ALL SELECT 'INVOLVES', COUNT(*) FROM INVOLVES;
