# RegiTrack — Web-Based Academic Document Request and Management System

PCU Registrar's Office. PHP 8 + MySQL/MariaDB, runs on XAMPP.

## Run locally (XAMPP: Apache + PHP 8.1+ + MySQL)

1. Start **Apache** and **MySQL** in the XAMPP Control Panel.
2. Copy this folder to `C:\xampp\htdocs\regitrack`.
3. Open `http://localhost/phpmyadmin` → **Import** → choose `database/regitrack.sql` → **Go**. Re-importing resets all data.
4. In `C:\xampp\php\php.ini`, make sure these lines have no `;` in front: `extension=sodium`, `extension=fileinfo`, `extension=pdo_mysql`. Restart Apache.
5. Open `http://localhost/regitrack/`.

### Sign-in codes and email

Every sign-in needs a 6-digit code sent by email (two-step sign-in).
By default (`$MAIL_MODE = 'log'`) emails are **not sent**: they are written to `storage/mail_outbox.log`, and the code is also shown on the sign-in page in a yellow "Development mode" box so the system can be demonstrated offline.

To send real emails, create `api/config.local.php` (not tracked by Git):

```php
<?php
$MAIL_MODE = 'smtp';
$SMTP_HOST = 'smtp.gmail.com';
$SMTP_PORT = 587;
$SMTP_USER = 'yourgroup@gmail.com';
$SMTP_PASS = 'your 16-character Gmail App Password';
$MAIL_FROM = 'yourgroup@gmail.com';
// $DB_PASS = 'your MySQL password, if not empty';
```

(Gmail: turn on 2-Step Verification, then create an App Password under Google Account → Security.) In SMTP mode the code is never shown on screen.

## Demo accounts (fictional)

| Role | Username | Password |
| --- | --- | --- |
| Administrator | `admin` | `Admin@2026` |
| Registrar Staff (evaluator) | `registrar` | `Registrar@2026` |
| Registrar Staff with approval permission | `approver` | `Approver@2026` |
| Students | `student` (or student number `2023-00001`), `student2` (`2022-00114`) | `Student@2026` |
| Clearance offices | `accounting`, `osa`, `library`, `department` | `Office@2026` |

Change all passwords before any real use.

## The request workflow

Submitted → Verification (→ Requirements Incomplete) → Awaiting Payment → Payment Verification → Clearance (only if the document needs it) → Processing → Pending Approval → Ready for Release → Released. Any open request can be Rejected with a reason.

| Step | Who | What happens |
| --- | --- | --- |
| Submit | Student | Fills the form, uploads a valid ID (plus authorization letter and representative ID if someone else will claim), gets a reference number. |
| Evaluate | Registrar Staff | Sees the uploaded files and the **simulated PRISSMS** record (grades, balance); records a pending requirement, rejects, or verifies. |
| Fee | System | Fee = document fee × copies (set by the Administrator). |
| Pay | Student | Pays via GCash, bank, or Cashier; uploads the receipt with reference no. and date. |
| Verify payment | Registrar Staff | Accepts, or returns with remarks. Duplicate reference numbers are refused. |
| Clearance | Accounting, OSA, Library, Department | Each office sees only its own queue; clears or holds with a reason. Accounting also sees the balance. |
| Processing | System | Release date = processing days after today, skipping weekends and the holiday calendar. Staff can change it only with a reason. |
| Approve | Staff with approval permission | Marks Ready for Release and issues a one-time QR claim stub. In the Approval Queue several requests can be ticked and approved at once (**batch approve**); any that are no longer pending are skipped and reported. |
| Release | Registrar Staff | Scans the QR (USB scanner or camera), checks the ID, confirms the signed receiving copy. The QR is then voided. |

Every step writes the status history (who, when, remarks), sends an in-system notification, and emails the student unless they turned that event off in My Profile.

## Security measures

- Passwords hashed with bcrypt; two-step sign-in with an emailed 6-digit code (expires in 5 minutes, max 5 tries).
- Sign-in locked for 15 minutes after 5 wrong passwords (email alert sent).
- Sessions end after 15 minutes without activity; session ID renewed at sign-in; cookie is HttpOnly and SameSite=Strict.
- Every API call checks the role on the server; students can only read their own requests and files.
- Uploads: JPG/PNG/PDF only (checked by real file content), max 5 MB, **encrypted with libsodium** in `storage/` (blocked from the browser). Only the owner and Registrar Staff can open them, and staff views are logged.
- Prepared statements everywhere (no SQL injection); output escaped in the pages (no XSS).
- Activity log of sign-ins, failed attempts, approvals, file views, and setting changes.

## Screens

The interface follows the group's Figma design (UI design.pdf): navy sidebar per role, top bar with breadcrumb, notification bell and user, status badges with fixed colors, and a bottom tab bar on phones. Each role's page uses links such as `#/requests` or `#/request/RT-2026-0001`, so the browser Back button works.

| Role | Screens |
| --- | --- |
| Everyone | Sign in (username **or** student number, remember me, 6-digit code step), Notifications, **My Profile** (account details, change email, change password, email preferences for students) |
| Student | Create account (separate page), Dashboard, New Request, Request submitted, My Requests (tabs, search, filters, pages), Request Details (pending requirement upload, payment upload, clearance, QR claim stub, status timeline) |
| Registrar Staff | Dashboard (assigned to me, requests by status, recent activity), Requests (All open / Assigned to me / Unassigned / Completed), Request Evaluation, Payment Verification, Approval Queue (**batch approve**), Release Desk, Reports |
| Clearance Office | Clearance Queue (clear / hold with reason), Decided |
| Administrator | Overview, Staff Accounts (add/edit drawer, approval switch, activate/deactivate/unlock), Document Types, Holiday Calendar, Activity Log (filters) |

## Project structure

| Path | Purpose |
| --- | --- |
| `index.html`, `js/login.js`, `register.html`, `css/auth.css` | Sign-in, sign-in code, student registration |
| `student-dashboard.html`, `registrar-dashboard.html`, `office-dashboard.html`, `admin-dashboard.html` | One page per role |
| `css/app.css` | Design system from the Figma file (colors, type, components) |
| `js/app.js` | Shared layout (sidebar, top bar, routing), icons, API calls, Notifications and My Profile |
| `js/student.js`, `js/registrar.js`, `js/office.js`, `js/admin.js` | Screens for each role |
| `js/qrcode.js` | QR code generator (Kazuhiko Arase, MIT license) |
| `api/config.php` | Settings, database, sessions, roles, email, encryption, workflow helpers |
| `api/login.php`, `verify_otp.php`, `resend_otp.php`, `register.php`, `logout.php`, `me.php` | Accounts and sign-in |
| `api/requests.php`, `request_detail.php`, `request_upload.php`, `file.php` | Requests and files |
| `api/request_action.php`, `release_lookup.php` | Evaluation, approval, release date, release |
| `api/payment_submit.php`, `payments.php` | Payments |
| `api/clearance.php` | Online clearance |
| `api/notifications.php`, `settings.php` | Notifications, email address, email preferences, password |
| `api/recent.php`, `approve_batch.php` | Registrar dashboard activity, batch approval |
| `api/users.php`, `document_types.php`, `holidays.php`, `activity.php`, `reports.php` | Administration and reports |
| `database/regitrack.sql` | Schema (Chapter 2, Tables 12–22) and fictional demo data |

## Known limitations (state these honestly in the defense)

- **PRISSMS is simulated** (`prissms_records` table); real integration needs the university's approval.
- **No payment gateway**: payments are verified receipts. Fees and processing days are sample values.
- **Camera scanning** uses the browser's BarcodeDetector (works in Chrome on Android and macOS, not on all Windows browsers). A USB QR scanner or typing the code always works.
- **Forgot password** is handled by the Registrar's Office for now.
- Must be deployed over **HTTPS** for real use; XAMPP on localhost is for development only.
