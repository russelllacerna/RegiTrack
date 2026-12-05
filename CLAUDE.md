# RegiTrack — instructions for Claude Code

RegiTrack is a BSIT capstone project (Philippine Christian University, College of Informatics): a web-based academic document request and status-tracking system for the PCU Registrar's Office. Group: Wonder Pets (4 members). The approved scope is in Chapters 1–2; do not add features outside it without asking.

## Stack
- Front end: HTML, CSS, JavaScript (pages call the back end with the Fetch API)
- Back end: PHP 8 with PDO
- Database: MySQL / MariaDB (developed on MariaDB 10.11)
- Local dev: XAMPP (Apache 2.4, PHP, MariaDB, phpMyAdmin) on Windows
- Email: built-in SMTP sender in `api/config.php` (`smtp_send`); default `$MAIL_MODE = 'log'` writes emails to `storage/mail_outbox.log`. Real credentials go only in `api/config.local.php` (git-ignored).
- Database schema and demo data: `database/regitrack.sql` (re-importing resets all data). API endpoints: `api/*.php`; pages: `*.html` + `js/*.js`.

## Roles (4)
Student, Registrar Staff (some with approval permission, `can_approve`), Clearance Office (Accounting, OSA, Library, Department), Administrator.

## Security rules (always follow)
- Enforce every permission on the server, never only in the browser.
- Use PDO prepared statements for every query. No string-built SQL.
- Hash passwords with `password_hash` (bcrypt); verify with `password_verify`.
- Regenerate the session ID after login; session cookie HttpOnly and SameSite=Strict.
- A student may only read or change their own records (check ownership on every request).
- Uploaded IDs, authorization letters, and receipts: validate type and size, encrypt at rest in `storage/` (blocked by `storage/.htaccess`), serve only through `api/file.php`.
- Use fictional test data only. Never commit real student data, passwords, or SMTP credentials.

## Request statuses (Table 11)
Submitted → Verification → (Requirements Incomplete) → Awaiting Payment → Payment Verification → Clearance → Processing → Pending Approval → Ready for Release → Released; or Rejected.
Every status change is written to `status_history` with date, time, and the user responsible.

## Database tables (data dictionary, Chapter 2)
users, student_profiles, document_types, requests, attachments, status_history, notifications, payments, clearances, holidays, activity_log.
Reference numbers use the format RT-YYYY-NNNN.

## How to work in this repo
- Read the relevant files before changing anything; do not rewrite working code without a reason.
- Explain which files you will change and why before large changes.
- Keep changes small and testable; say how to test each change in XAMPP.
- Write explanations a beginner developer can follow.
