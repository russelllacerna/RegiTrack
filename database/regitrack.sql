-- RegiTrack database schema and demo data (MySQL / MariaDB, e.g. XAMPP)
-- Import in phpMyAdmin: Import tab -> choose this file -> Go. Re-importing resets everything.
-- Tables follow the revised Chapter 2 data dictionary (Tables 12-22).
-- Demo data is FICTIONAL. Never load real student records into a development database.

DROP DATABASE IF EXISTS regitrack;
CREATE DATABASE regitrack CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE regitrack;

-- Table 12: accounts of all system users
CREATE TABLE users (
  user_id           INT AUTO_INCREMENT PRIMARY KEY,
  full_name         VARCHAR(150) NOT NULL,
  username          VARCHAR(50)  NOT NULL UNIQUE,
  email             VARCHAR(150) NOT NULL UNIQUE,
  password_hash     VARCHAR(255) NOT NULL,
  role              VARCHAR(20)  NOT NULL,              -- student | registrar | office | admin
  office            VARCHAR(20)  NULL,                  -- Accounting | OSA | Library | Department (office users)
  account_status    VARCHAR(10)  NOT NULL DEFAULT 'Active',  -- Active | Inactive
  can_approve       TINYINT(1)   NOT NULL DEFAULT 0,
  failed_attempts   INT          NOT NULL DEFAULT 0,
  locked_until      DATETIME     NULL,
  otp_hash          VARCHAR(255) NULL,
  otp_expires_at    DATETIME     NULL,
  otp_attempts      INT          NOT NULL DEFAULT 0,
  email_preferences TEXT         NULL,                  -- JSON list of events with email turned off
  password_changed_at DATETIME   NULL,
  created_at        DATETIME     NOT NULL
) ENGINE=InnoDB;

-- Table 13: student-specific details required by the Registrar
CREATE TABLE student_profiles (
  student_profile_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id            INT NOT NULL UNIQUE,
  student_number     VARCHAR(20)  NOT NULL UNIQUE,
  course             VARCHAR(100) NOT NULL,
  years_attended     VARCHAR(20)  NOT NULL,
  program_level      VARCHAR(20)  NOT NULL DEFAULT 'Undergraduate',
  coordinator        VARCHAR(150) NULL,
  CONSTRAINT fk_profile_user FOREIGN KEY (user_id) REFERENCES users(user_id)
) ENGINE=InnoDB;

-- Table 14: documents the Registrar's Office issues (fees and days are SAMPLE values)
CREATE TABLE document_types (
  document_type_id      INT AUTO_INCREMENT PRIMARY KEY,
  name                  VARCHAR(100) NOT NULL UNIQUE,
  description           TEXT NULL,
  fee                   DECIMAL(8,2) NOT NULL DEFAULT 0,
  processing_days       INT NOT NULL DEFAULT 5,
  payment_deadline_days INT NOT NULL DEFAULT 5,
  requires_clearance    TINYINT(1) NOT NULL DEFAULT 0,
  is_active             TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

-- Table 15: document requests filed by students
CREATE TABLE requests (
  request_id          INT AUTO_INCREMENT PRIMARY KEY,
  reference_number    VARCHAR(20)  NOT NULL UNIQUE,
  student_profile_id  INT NOT NULL,
  document_type_id    INT NOT NULL,
  copies              INT NOT NULL DEFAULT 1,
  purpose             VARCHAR(255) NOT NULL,
  student_notes       TEXT NULL,
  claimant            VARCHAR(20)  NOT NULL DEFAULT 'Self',   -- Self | Representative
  status              VARCHAR(30)  NOT NULL,
  release_date        DATE NULL,
  release_date_reason TEXT NULL,
  remarks             TEXT NULL,
  assigned_staff_id   INT NULL,
  approved_by         INT NULL,
  claim_code          VARCHAR(64)  NULL UNIQUE,
  released_at         DATETIME NULL,
  submitted_at        DATETIME NOT NULL,
  updated_at          DATETIME NOT NULL,
  CONSTRAINT fk_request_profile  FOREIGN KEY (student_profile_id) REFERENCES student_profiles(student_profile_id),
  CONSTRAINT fk_request_doctype  FOREIGN KEY (document_type_id)   REFERENCES document_types(document_type_id),
  CONSTRAINT fk_request_staff    FOREIGN KEY (assigned_staff_id)  REFERENCES users(user_id),
  CONSTRAINT fk_request_approver FOREIGN KEY (approved_by)        REFERENCES users(user_id)
) ENGINE=InnoDB;

-- Table 16: uploaded supporting requirements (files are encrypted on disk)
CREATE TABLE attachments (
  attachment_id   INT AUTO_INCREMENT PRIMARY KEY,
  request_id      INT NOT NULL,
  attachment_type VARCHAR(30)  NOT NULL,   -- Valid ID | Authorization Letter | Representative ID
  file_name       VARCHAR(255) NOT NULL,
  file_path       VARCHAR(255) NOT NULL,
  mime_type       VARCHAR(50)  NOT NULL,
  uploaded_at     DATETIME NOT NULL,
  CONSTRAINT fk_attachment_request FOREIGN KEY (request_id) REFERENCES requests(request_id)
) ENGINE=InnoDB;

-- Table 17: audit trail of status changes (FR11)
CREATE TABLE status_history (
  history_id INT AUTO_INCREMENT PRIMARY KEY,
  request_id INT NOT NULL,
  status     VARCHAR(30) NOT NULL,
  remarks    TEXT NULL,
  changed_by INT NOT NULL,
  changed_at DATETIME NOT NULL,
  CONSTRAINT fk_history_request FOREIGN KEY (request_id) REFERENCES requests(request_id),
  CONSTRAINT fk_history_user    FOREIGN KEY (changed_by) REFERENCES users(user_id)
) ENGINE=InnoDB;

-- Table 18: in-system and email notifications (FR6)
CREATE TABLE notifications (
  notification_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id         INT NOT NULL,
  request_id      INT NULL,
  message         VARCHAR(255) NOT NULL,
  event           VARCHAR(20)  NULL,       -- submitted | pending | payment | clearance | release_date | ready | released | status
  email_sent      TINYINT(1) NOT NULL DEFAULT 0,
  is_read         TINYINT(1) NOT NULL DEFAULT 0,
  created_at      DATETIME NOT NULL,
  CONSTRAINT fk_notif_user    FOREIGN KEY (user_id)    REFERENCES users(user_id),
  CONSTRAINT fk_notif_request FOREIGN KEY (request_id) REFERENCES requests(request_id)
) ENGINE=InnoDB;

-- Table 19: fee assessments and uploaded receipts (FR15-FR17)
CREATE TABLE payments (
  payment_id   INT AUTO_INCREMENT PRIMARY KEY,
  request_id   INT NOT NULL UNIQUE,
  amount_due   DECIMAL(8,2) NOT NULL,
  amount_paid  DECIMAL(8,2) NULL,
  method       VARCHAR(20)  NULL,          -- GCash | Bank transfer | PCU Cashier
  reference_no VARCHAR(50)  NULL UNIQUE,
  date_paid    DATE NULL,
  receipt_path VARCHAR(255) NULL,
  receipt_mime VARCHAR(50)  NULL,
  status       VARCHAR(20)  NOT NULL,      -- Awaiting payment | For verification | Paid | Returned
  remarks      TEXT NULL,
  verified_by  INT NULL,
  verified_at  DATETIME NULL,
  CONSTRAINT fk_payment_request FOREIGN KEY (request_id)  REFERENCES requests(request_id),
  CONSTRAINT fk_payment_staff   FOREIGN KEY (verified_by) REFERENCES users(user_id)
) ENGINE=InnoDB;

-- Table 20: office clearance items per request (FR18)
CREATE TABLE clearances (
  clearance_id INT AUTO_INCREMENT PRIMARY KEY,
  request_id   INT NOT NULL,
  office       VARCHAR(20) NOT NULL,       -- Accounting | OSA | Library | Department
  status       VARCHAR(10) NOT NULL DEFAULT 'Pending',  -- Pending | Cleared | On hold
  reason       TEXT NULL,
  decided_by   INT NULL,
  decided_at   DATETIME NULL,
  CONSTRAINT uq_clearance UNIQUE (request_id, office),
  CONSTRAINT fk_clearance_request FOREIGN KEY (request_id) REFERENCES requests(request_id),
  CONSTRAINT fk_clearance_user    FOREIGN KEY (decided_by) REFERENCES users(user_id)
) ENGINE=InnoDB;

-- Table 21: non-working days skipped when computing release dates (FR9, FR20)
CREATE TABLE holidays (
  holiday_id   INT AUTO_INCREMENT PRIMARY KEY,
  holiday_date DATE NOT NULL UNIQUE,
  description  VARCHAR(100) NOT NULL
) ENGINE=InnoDB;

-- Table 22: record of user actions (FR22)
CREATE TABLE activity_log (
  log_id     INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NULL,
  action     VARCHAR(100) NOT NULL,
  target     VARCHAR(100) NULL,
  ip_address VARCHAR(45)  NULL,
  created_at DATETIME NOT NULL,
  CONSTRAINT fk_log_user FOREIGN KEY (user_id) REFERENCES users(user_id)
) ENGINE=InnoDB;

-- SIMULATED PRISSMS records (FR21). The real PRISSMS is not accessible to the researchers;
-- this table stands in for it during development and evaluation. All data are fictional.
CREATE TABLE prissms_records (
  student_number  VARCHAR(20) PRIMARY KEY,
  grades_complete TINYINT(1) NOT NULL,
  balance         DECIMAL(10,2) NOT NULL,
  graduated       VARCHAR(30) NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- Demo data (fictional). Passwords:
--   admin / Admin@2026, registrar / Registrar@2026, approver / Approver@2026,
--   student / Student@2026, student2 / Student@2026,
--   accounting, osa, library, department / Office@2026
-- Every sign-in also needs the 6-digit code sent to the account's email
-- (or written to storage/mail_outbox.log when SMTP is not configured).
-- ---------------------------------------------------------------
INSERT INTO users (user_id, full_name, username, email, password_hash, role, office, account_status, can_approve, created_at) VALUES
(1, 'System Administrator', 'admin',      'admin@regitrack.test',      '$2y$10$L6gIJTI4JOM2/wlM7D.nIuZPDS9q2ltqCQWtRFxMnPJqacfXAGjAO', 'admin',     NULL,         'Active', 0, '2026-11-21 08:00:00'),
(2, 'Maria Santos',         'registrar',  'registrar@regitrack.test',  '$2y$10$FAPU0V674CC3C5XeoNP5huo1EbiIddCJrpryKBQXi4KW/pm.vV8gq', 'registrar', NULL,         'Active', 0, '2026-11-21 08:00:00'),
(3, 'Dr. Elena Reyes',      'approver',   'approver@regitrack.test',   '$2y$10$hCNAegLO4Ncs.T8DXz2OxuKxDdPp2sVBfbV92JNyrWGrKTb35Pq22', 'registrar', NULL,         'Active', 1, '2026-11-21 08:00:00'),
(4, 'Juan Dela Cruz',       'student',    'student@regitrack.test',    '$2y$10$R48wvNFmxpcrsXX1bB9iOuZAt8TBn9PRXerHY8bWRDdVug2xJA1Su', 'student',   NULL,         'Active', 0, '2026-11-21 08:00:00'),
(5, 'Alex Santos',          'student2',   'student2@regitrack.test',   '$2y$10$R48wvNFmxpcrsXX1bB9iOuZAt8TBn9PRXerHY8bWRDdVug2xJA1Su', 'student',   NULL,         'Active', 0, '2026-11-21 08:00:00'),
(6, 'Accounting Office',    'accounting', 'accounting@regitrack.test', '$2y$10$zEQHl.qq2cIM6cyPf588peKTxsuuqlVms0ynCxvpDk1dx8JgB19jq', 'office',    'Accounting', 'Active', 0, '2026-11-21 08:00:00'),
(7, 'Office of Student Affairs', 'osa',   'osa@regitrack.test',        '$2y$10$zEQHl.qq2cIM6cyPf588peKTxsuuqlVms0ynCxvpDk1dx8JgB19jq', 'office',    'OSA',        'Active', 0, '2026-11-21 08:00:00'),
(8, 'University Library',   'library',    'library@regitrack.test',    '$2y$10$zEQHl.qq2cIM6cyPf588peKTxsuuqlVms0ynCxvpDk1dx8JgB19jq', 'office',    'Library',    'Active', 0, '2026-11-21 08:00:00'),
(9, 'College Department',   'department', 'department@regitrack.test', '$2y$10$zEQHl.qq2cIM6cyPf588peKTxsuuqlVms0ynCxvpDk1dx8JgB19jq', 'office',    'Department', 'Active', 0, '2026-11-21 08:00:00');

INSERT INTO student_profiles (student_profile_id, user_id, student_number, course, years_attended, program_level, coordinator) VALUES
(1, 4, '2023-00001', 'BS Information Technology', '2023-2027', 'Undergraduate', NULL),
(2, 5, '2022-00114', 'BS Business Administration', '2022-2026', 'Undergraduate', NULL);

-- SAMPLE fees and processing days: replace with the Registrar's official values.
INSERT INTO document_types (document_type_id, name, description, fee, processing_days, payment_deadline_days, requires_clearance, is_active) VALUES
(1, 'Transcript of Records (TOR)', 'Official record of courses and grades', 150.00, 7, 5, 1, 1),
(2, 'Certified True Copy – TOR', NULL, 100.00, 3, 5, 0, 1),
(3, 'Certified True Copy – Diploma', NULL, 100.00, 3, 5, 0, 1),
(4, 'Certified True Copy – COR', NULL, 50.00, 2, 5, 0, 1),
(5, 'Certification of Enrollment', NULL, 100.00, 3, 5, 1, 1),
(6, 'Certification of Graduation', NULL, 100.00, 5, 5, 1, 1),
(7, 'Certification of Units Earned', NULL, 100.00, 3, 5, 1, 1);

INSERT INTO holidays (holiday_date, description) VALUES
('2026-11-30', 'Bonifacio Day'), ('2026-12-08', 'Feast of the Immaculate Conception'),
('2026-12-24', 'Christmas Eve'), ('2026-12-25', 'Christmas Day'), ('2026-12-30', 'Rizal Day'),
('2026-12-31', 'Last day of the year'), ('2027-01-01', 'New Year''s Day');

INSERT INTO prissms_records (student_number, grades_complete, balance, graduated) VALUES
('2023-00001', 1, 0.00, NULL),
('2022-00114', 1, 1250.00, NULL);

INSERT INTO requests (request_id, reference_number, student_profile_id, document_type_id, copies, purpose, student_notes, status, release_date, remarks, assigned_staff_id, submitted_at, updated_at) VALUES
(1, 'RT-2026-0001', 1, 5, 1, 'School requirement', NULL, 'Submitted',    NULL, NULL, NULL, '2026-11-18 09:15:00', '2026-11-18 09:15:00'),
(2, 'RT-2026-0002', 2, 1, 1, 'Employment',         NULL, 'Verification', NULL, NULL, 2,    '2026-11-17 10:30:00', '2026-11-18 14:00:00');

INSERT INTO status_history (request_id, status, remarks, changed_by, changed_at) VALUES
(1, 'Submitted',    'Request submitted', 4, '2026-11-18 09:15:00'),
(2, 'Submitted',    'Request submitted', 5, '2026-11-17 10:30:00'),
(2, 'Verification', 'Evaluation started', 2, '2026-11-18 14:00:00');
