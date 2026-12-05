<?php
// RegiTrack API - shared configuration and helpers.
// Every endpoint includes this file first.

declare(strict_types=1);

// ---------------------------------------------------------------------------
// Settings. Override any of these in api/config.local.php (ignored by Git).
// ---------------------------------------------------------------------------
$DB_DSN  = 'mysql:host=127.0.0.1;dbname=regitrack;charset=utf8mb4';
$DB_USER = 'root';
$DB_PASS = '';

// Email. MAIL_MODE 'log' writes every email to storage/mail_outbox.log (for local
// development without internet). Set MAIL_MODE to 'smtp' and fill in the SMTP
// settings (e.g. a Gmail account with an App Password) to send real emails.
$MAIL_MODE      = 'log';
$SMTP_HOST      = 'smtp.gmail.com';
$SMTP_PORT      = 587;          // 587 = STARTTLS, 465 = SSL
$SMTP_USER      = '';
$SMTP_PASS      = '';
$MAIL_FROM      = 'no-reply@regitrack.test';
$MAIL_FROM_NAME = 'RegiTrack – PCU Registrar\'s Office';

// When MAIL_MODE is 'log', the sign-in code is also returned to the login page so the
// system can be demonstrated offline. It is never returned when MAIL_MODE is 'smtp'.
$SHOW_DEV_CODE = true;

$APP_URL = 'http://localhost/regitrack/';

if (is_file(__DIR__ . '/config.local.php')) {
    require __DIR__ . '/config.local.php';
}

const STORAGE_DIR       = __DIR__ . '/../storage';
const SESSION_IDLE_SECS = 15 * 60;   // sign out after 15 minutes without activity
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES      = 15;
const OTP_MINUTES       = 5;
const MAX_UPLOAD_BYTES  = 5 * 1024 * 1024;
const OFFICES           = ['Accounting', 'OSA', 'Library', 'Department'];
const OFFICE_NAMES      = ['Accounting' => 'Accounting Office', 'OSA' => 'Office of Student Affairs',
                           'Library' => 'Library', 'Department' => 'College Department'];
const PAY_METHODS       = ['GCash', 'Bank transfer', 'PCU Cashier'];
// Events a student can turn off for email (security emails cannot be turned off).
const EMAIL_EVENTS      = ['submitted', 'pending', 'payment', 'clearance', 'release_date', 'ready'];

date_default_timezone_set('Asia/Manila');

session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/',
    'httponly' => true,
    'samesite' => 'Strict',
    'secure'   => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
]);
session_name('REGITRACKSESSID');
session_start();

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: same-origin');

// ---------------------------------------------------------------------------
// Core helpers
// ---------------------------------------------------------------------------
function db(): PDO
{
    static $pdo = null;
    global $DB_DSN, $DB_USER, $DB_PASS;
    if ($pdo === null) {
        try {
            $pdo = new PDO($DB_DSN, $DB_USER, $DB_PASS, [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]);
            if (str_starts_with($DB_DSN, 'sqlite:')) {
                $pdo->exec('PRAGMA foreign_keys = ON');
            }
        } catch (PDOException $e) {
            error_log('RegiTrack DB connection failed: ' . $e->getMessage());
            respond(['error' => 'Cannot connect to the database. Is MySQL running and was database/regitrack.sql imported?'], 500);
        }
    }
    return $pdo;
}

function respond(array $data, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function now(): string { return date('Y-m-d H:i:s'); }
function today(): string { return date('Y-m-d'); }

function require_method(string $method): void
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) {
        respond(['error' => 'Method not allowed.'], 405);
    }
}

// Reads a JSON body. Requiring JSON also blocks plain cross-site form posts.
function json_body(): array
{
    $type = $_SERVER['CONTENT_TYPE'] ?? '';
    if (stripos($type, 'application/json') !== 0) {
        respond(['error' => 'Expected a JSON request body.'], 415);
    }
    $data = json_decode(file_get_contents('php://input') ?: '', true);
    if (!is_array($data)) {
        respond(['error' => 'Invalid JSON.'], 400);
    }
    return $data;
}

// Multipart (file upload) requests must carry this header, which a cross-site
// HTML form cannot add. Together with the SameSite=Strict cookie this blocks CSRF.
function form_body(): array
{
    if (($_SERVER['HTTP_X_REGITRACK'] ?? '') !== '1') {
        respond(['error' => 'Missing request header.'], 400);
    }
    return $_POST;
}

function str_field(array $data, string $key, int $maxLength, bool $required = true): ?string
{
    $value = isset($data[$key]) && is_scalar($data[$key]) ? trim((string) $data[$key]) : '';
    if ($value === '') {
        if ($required) {
            respond(['error' => "Missing required field: $key."], 422);
        }
        return null;
    }
    if (mb_strlen($value) > $maxLength) {
        respond(['error' => "Field $key is too long (max $maxLength characters)."], 422);
    }
    return $value;
}

function date_field(array $data, string $key, bool $required = true): ?string
{
    $v = str_field($data, $key, 10, $required);
    if ($v === null) return null;
    $d = DateTime::createFromFormat('Y-m-d', $v);
    if (!$d || $d->format('Y-m-d') !== $v) {
        respond(['error' => "Field $key must be a valid date."], 422);
    }
    return $v;
}

function client_ip(): string { return substr($_SERVER['REMOTE_ADDR'] ?? '', 0, 45); }

function log_activity(?int $userId, string $action, ?string $target = null): void
{
    db()->prepare('INSERT INTO activity_log (user_id, action, target, ip_address, created_at) VALUES (?, ?, ?, ?, ?)')
        ->execute([$userId, mb_substr($action, 0, 100), $target === null ? null : mb_substr($target, 0, 100), client_ip(), now()]);
}

// ---------------------------------------------------------------------------
// Sessions and roles
// ---------------------------------------------------------------------------
// Loads the signed-in user from the database on every call, so a deactivated account
// or a changed role takes effect at once. Ends idle sessions (non-functional req.).
function current_user(): ?array
{
    if (empty($_SESSION['user_id'])) {
        return null;
    }
    if (time() - (int) ($_SESSION['last_seen'] ?? 0) > SESSION_IDLE_SECS) {
        $_SESSION = [];
        session_destroy();
        return null;
    }
    $_SESSION['last_seen'] = time();
    $stmt = db()->prepare(
        'SELECT user_id, full_name, username, email, role, office, account_status, can_approve, email_preferences
           FROM users WHERE user_id = ?'
    );
    $stmt->execute([$_SESSION['user_id']]);
    $user = $stmt->fetch();
    if (!$user || $user['account_status'] !== 'Active') {
        $_SESSION = [];
        session_destroy();
        return null;
    }
    $user['user_id'] = (int) $user['user_id'];
    return $user;
}

// Server-side role check (FR14). Pages may hide buttons, but only this decides access.
function require_role(array $roles): array
{
    $user = current_user();
    if ($user === null) {
        respond(['error' => 'Please sign in.'], 401);
    }
    if (!in_array($user['role'], $roles, true)) {
        respond(['error' => 'You do not have access to this action.'], 403);
    }
    return $user;
}

function public_user(array $user): array
{
    return [
        'username'   => $user['username'],
        'name'       => $user['full_name'],
        'email'      => $user['email'],
        'role'       => $user['role'],
        'office'     => $user['office'],
        'canApprove' => (bool) $user['can_approve'],
    ];
}

function student_profile(int $userId): array
{
    $stmt = db()->prepare('SELECT * FROM student_profiles WHERE user_id = ?');
    $stmt->execute([$userId]);
    $p = $stmt->fetch();
    if (!$p) {
        respond(['error' => 'No student profile is linked to this account.'], 409);
    }
    return $p;
}

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------
const REQUEST_SELECT = '
    SELECT r.*, u.user_id AS student_user_id, u.full_name, u.username, u.email,
           sp.student_number, sp.course, sp.years_attended, sp.program_level, sp.coordinator,
           dt.name AS document_name, dt.fee, dt.processing_days, dt.requires_clearance,
           p.amount_due, p.status AS payment_status,
           ap.full_name AS approver_name, ev.full_name AS evaluator_name,
           (SELECT COUNT(*) FROM attachments a WHERE a.request_id = r.request_id) AS attachment_count
      FROM requests r
      JOIN student_profiles sp ON sp.student_profile_id = r.student_profile_id
      JOIN users u             ON u.user_id = sp.user_id
      JOIN document_types dt   ON dt.document_type_id = r.document_type_id
      LEFT JOIN payments p     ON p.request_id = r.request_id
      LEFT JOIN users ap       ON ap.user_id = r.approved_by
      LEFT JOIN users ev       ON ev.user_id = r.assigned_staff_id';

function request_out(array $r): array
{
    return [
        'id'            => $r['reference_number'],
        'student'       => $r['full_name'],
        'studentNumber' => $r['student_number'],
        'course'        => $r['course'],
        'yearAttended'  => $r['years_attended'],
        'programLevel'  => $r['program_level'],
        'coordinator'   => $r['coordinator'] ?? '',
        'document'      => $r['document_name'],
        'copies'        => (int) $r['copies'],
        'purpose'       => $r['purpose'],
        'studentNotes'  => $r['student_notes'] ?? '',
        'claimant'      => $r['claimant'],
        'status'        => $r['status'],
        'submitted'     => substr($r['submitted_at'], 0, 10),
        'releaseDate'   => $r['release_date'] ?? '',
        'releaseReason' => $r['release_date_reason'] ?? '',
        'notes'         => $r['remarks'] ?? '',
        'fee'           => (float) $r['fee'],
        'amountDue'     => $r['amount_due'] === null ? null : (float) $r['amount_due'],
        'paymentStatus' => $r['payment_status'] ?? '',
        'needsClearance'=> (bool) $r['requires_clearance'],
        'approvedBy'    => $r['approver_name'] ?? '',
        'evaluator'     => $r['evaluator_name'] ?? '',
        'evaluatorId'   => $r['assigned_staff_id'] === null ? null : (int) $r['assigned_staff_id'],
        'updated'       => $r['updated_at'],
        'releasedAt'    => $r['released_at'] ?? '',
        'files'         => (int) $r['attachment_count'],
    ];
}

function find_request(string $reference): array
{
    $stmt = db()->prepare(REQUEST_SELECT . ' WHERE r.reference_number = ?');
    $stmt->execute([$reference]);
    $r = $stmt->fetch();
    if (!$r) {
        respond(['error' => 'Request not found.'], 404);
    }
    return $r;
}

// Changes a request's status, writes the audit trail (FR11) and notifies the student (FR6).
function set_status(array $req, string $status, ?string $remarks, int $byUser, array $extra = [], ?string $notice = null, string $event = ''): void
{
    $sets = ['status = ?', 'updated_at = ?'];
    $vals = [$status, now()];
    foreach ($extra as $col => $val) {
        $sets[] = "$col = ?";
        $vals[] = $val;
    }
    $vals[] = $req['request_id'];
    db()->prepare('UPDATE requests SET ' . implode(', ', $sets) . ' WHERE request_id = ?')->execute($vals);
    db()->prepare('INSERT INTO status_history (request_id, status, remarks, changed_by, changed_at) VALUES (?, ?, ?, ?, ?)')
        ->execute([$req['request_id'], $status, $remarks, $byUser, now()]);
    if ($notice !== null) {
        notify((int) $req['student_user_id'], (int) $req['request_id'], $notice, $event);
    }
}

// Adds N working days to a date, skipping weekends and the holiday calendar (FR9).
function add_working_days(string $from, int $days): string
{
    $hol = db()->query('SELECT holiday_date FROM holidays')->fetchAll(PDO::FETCH_COLUMN);
    $hol = array_flip(array_map(fn($d) => substr((string) $d, 0, 10), $hol));
    $d = new DateTime($from);
    $added = 0;
    while ($added < $days) {
        $d->modify('+1 day');
        if ((int) $d->format('N') >= 6 || isset($hol[$d->format('Y-m-d')])) continue;
        $added++;
    }
    return $d->format('Y-m-d');
}

// Moves a cleared and paid request into Processing and computes its release date.
function start_processing(array $req, int $byUser, string $why): void
{
    $date = add_working_days(today(), (int) $req['processing_days']);
    set_status($req, 'Processing', $why . ' Estimated release date computed: ' . $date . '.', $byUser,
        ['release_date' => $date, 'release_date_reason' => null],
        "Your {$req['document_name']} ({$req['reference_number']}) is now being processed. Estimated release date: " . date('M j, Y', strtotime($date)) . '.',
        'release_date');
}

// ---------------------------------------------------------------------------
// Notifications and email (FR6)
// ---------------------------------------------------------------------------
function notify(int $userId, ?int $requestId, string $message, string $event = ''): void
{
    $stmt = db()->prepare('SELECT email, full_name, email_preferences FROM users WHERE user_id = ?');
    $stmt->execute([$userId]);
    $u = $stmt->fetch();
    $off = $u && $u['email_preferences'] ? (json_decode($u['email_preferences'], true) ?: []) : [];
    $sent = false;
    if ($u && $u['email'] && ($event === '' || !in_array($event, $off, true))) {
        $sent = send_mail($u['email'], $u['full_name'], 'RegiTrack update', email_html($u['full_name'], $message));
    }
    db()->prepare('INSERT INTO notifications (user_id, request_id, message, event, email_sent, is_read, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)')
        ->execute([$userId, $requestId, mb_substr($message, 0, 255), $event === '' ? 'status' : $event, $sent ? 1 : 0, now()]);
}

function email_html(string $name, string $message): string
{
    global $APP_URL;
    $n = htmlspecialchars($name); $m = htmlspecialchars($message); $u = htmlspecialchars($APP_URL);
    return "<div style=\"font-family:Arial,sans-serif;max-width:560px\"><div style=\"background:#142859;color:#fff;padding:16px 24px;font-weight:bold\">RegiTrack · PCU Registrar's Office</div>"
         . "<div style=\"padding:24px;border:1px solid #e4eaf3\"><p>Hi $n,</p><p>$m</p><p><a href=\"$u\">Sign in to RegiTrack</a> to see the full details.</p>"
         . "<p style=\"color:#5e6b85;font-size:12px\">This email never asks for your password or ID. You can turn off non-security emails in Settings.</p></div></div>";
}

function send_mail(string $to, string $toName, string $subject, string $html): bool
{
    global $MAIL_MODE;
    try {
        if ($MAIL_MODE === 'smtp') {
            return smtp_send($to, $toName, $subject, $html);
        }
        ensure_storage();
        $text = trim(html_entity_decode(strip_tags(str_replace(['</p>', '<br>'], "\n", $html))));
        file_put_contents(STORAGE_DIR . '/mail_outbox.log',
            '[' . now() . "] To: $toName <$to>\nSubject: $subject\n$text\n" . str_repeat('-', 60) . "\n", FILE_APPEND | LOCK_EX);
        return true;
    } catch (Throwable $e) {
        error_log('RegiTrack mail failed: ' . $e->getMessage());
        return false;
    }
}

// Minimal SMTP client (STARTTLS or SSL, AUTH LOGIN), enough for Gmail with an App Password.
function smtp_send(string $to, string $toName, string $subject, string $html): bool
{
    global $SMTP_HOST, $SMTP_PORT, $SMTP_USER, $SMTP_PASS, $MAIL_FROM, $MAIL_FROM_NAME;
    $ssl = (int) $SMTP_PORT === 465;
    $fp = stream_socket_client(($ssl ? 'ssl://' : 'tcp://') . $SMTP_HOST . ':' . $SMTP_PORT, $errno, $errstr, 15);
    if (!$fp) throw new RuntimeException("SMTP connect failed: $errstr");
    stream_set_timeout($fp, 15);
    $read = function () use ($fp): string {
        $out = '';
        while (($line = fgets($fp, 515)) !== false) { $out .= $line; if (isset($line[3]) && $line[3] === ' ') break; }
        return $out;
    };
    $cmd = function (string $c, array $ok) use ($fp, $read): string {
        fwrite($fp, $c . "\r\n"); $r = $read();
        if (!in_array((int) substr($r, 0, 3), $ok, true)) throw new RuntimeException('SMTP error: ' . trim($r));
        return $r;
    };
    $read();
    $cmd('EHLO regitrack', [250]);
    if (!$ssl) {
        $cmd('STARTTLS', [220]);
        stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT);
        $cmd('EHLO regitrack', [250]);
    }
    $cmd('AUTH LOGIN', [334]); $cmd(base64_encode($SMTP_USER), [334]); $cmd(base64_encode($SMTP_PASS), [235]);
    $cmd('MAIL FROM:<' . $MAIL_FROM . '>', [250]);
    $cmd('RCPT TO:<' . $to . '>', [250, 251]);
    $cmd('DATA', [354]);
    $enc = fn($s) => '=?UTF-8?B?' . base64_encode($s) . '?=';
    $msg = 'From: ' . $enc($MAIL_FROM_NAME) . " <$MAIL_FROM>\r\nTo: " . $enc($toName) . " <$to>\r\nSubject: " . $enc($subject)
         . "\r\nMIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\nDate: " . date('r')
         . "\r\n\r\n" . chunk_split(base64_encode($html));
    $cmd($msg . "\r\n.", [250]);
    $cmd('QUIT', [221]);
    fclose($fp);
    return true;
}

// ---------------------------------------------------------------------------
// Encrypted file storage (IDs, authorization letters, receipts)
// ---------------------------------------------------------------------------
// Creates the storage folder if needed and always makes sure it holds an .htaccess
// that blocks the browser, so secret.key, mail_outbox.log and the encrypted files
// can never be downloaded directly (for example after a fresh clone from GitHub).
function ensure_storage(): void
{
    if (!is_dir(STORAGE_DIR)) mkdir(STORAGE_DIR, 0700, true);
    $ht = STORAGE_DIR . '/.htaccess';
    if (!is_file($ht)) file_put_contents($ht, "Require all denied\n", LOCK_EX);
}

function storage_key(): string
{
    ensure_storage();
    $f = STORAGE_DIR . '/secret.key';
    if (!is_file($f)) {
        file_put_contents($f, base64_encode(sodium_crypto_secretbox_keygen()), LOCK_EX);
        chmod($f, 0600);
    }
    return base64_decode(trim(file_get_contents($f)));
}

// Validates an uploaded file by real content type and size, then stores it encrypted.
// Returns [storedName, mimeType, originalName].
function store_upload(string $field, bool $required = true): ?array
{
    $f = $_FILES[$field] ?? null;
    if (!$f || ($f['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
        if ($required) respond(['error' => 'Please attach the required file.'], 422);
        return null;
    }
    if ($f['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) {
        respond(['error' => 'The file could not be uploaded.'], 422);
    }
    if ($f['size'] > MAX_UPLOAD_BYTES) {
        respond(['error' => 'Files must be 5 MB or smaller.'], 422);
    }
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
    if (!in_array($mime, ['image/jpeg', 'image/png', 'application/pdf'], true)) {
        respond(['error' => 'Only JPG, PNG, or PDF files are accepted.'], 422);
    }
    $dir = STORAGE_DIR . '/files';
    if (!is_dir($dir)) mkdir($dir, 0700, true);
    $name = bin2hex(random_bytes(16)) . '.bin';
    $nonce = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
    file_put_contents("$dir/$name", $nonce . sodium_crypto_secretbox(file_get_contents($f['tmp_name']), $nonce, storage_key()), LOCK_EX);
    return [$name, $mime, mb_substr(basename((string) $f['name']), 0, 200)];
}

function read_stored(string $name): string
{
    if (!preg_match('/^[a-f0-9]{32}\.bin$/', $name)) respond(['error' => 'File not found.'], 404);
    $raw = @file_get_contents(STORAGE_DIR . '/files/' . $name);
    if ($raw === false) respond(['error' => 'File not found.'], 404);
    $plain = sodium_crypto_secretbox_open(substr($raw, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES),
        substr($raw, 0, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES), storage_key());
    if ($plain === false) respond(['error' => 'File could not be decrypted.'], 500);
    return $plain;
}
