<?php

declare(strict_types=1);


$__cfg = __DIR__ . '/config.php';

if (!is_file($__cfg)) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'The server is not set up yet: config.php is missing.']);
    exit;
}

require $__cfg;

const APP_TZ = 'Asia/Manila';

const CODE_TTL_MIN   = 10;
const CODE_MAX_TRIES = 5;
const CODE_RESEND_S  = 60;

const REACTIONS = ["\u{1F44D}", "\u{2764}\u{FE0F}", "\u{1F602}", "\u{1F62E}", "\u{1F389}", "\u{1F44E}"];

const ATT_STATUSES = ['present', 'late', 'absent', 'excused'];

const UPLOAD_DIR  = __DIR__ . '/uploads';
const MAX_FILE_MB = 10;
const MAX_FILES   = 5;
const MAX_SUBMISSION_FILES = 10;
const FILE_TYPES  = [
    'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv', 'rtf',
    'odt', 'ods', 'odp', 'zip', 'rar', '7z',
    'png', 'jpg', 'jpeg', 'gif', 'webp', 'mp3', 'wav', 'm4a', 'mp4',
];
const INLINE_TYPES = [
    'pdf' => 'application/pdf', 'png' => 'image/png', 'jpg' => 'image/jpeg',
    'jpeg' => 'image/jpeg', 'gif' => 'image/gif', 'webp' => 'image/webp',
];

const THEME_IDS = ['light', 'dark', 'dream', 'aurora', 'jeep', 'star'];

const PREF_KEYS = [
    'email'     => 'email_enabled',
    'c_posts'   => 'c_posts',
    'c_mention' => 'c_mention',
    'c_private' => 'c_private',
    't_posts'   => 't_posts',
    't_grades'  => 't_grades',
    't_invites' => 't_invites',
    't_due'     => 't_due',
];


date_default_timezone_set(APP_TZ);

session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/',
    'httponly' => true,
    'secure'   => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
                  || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https'),
    'samesite' => 'Lax',
]);
session_start();

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: same-origin');

set_exception_handler(function ($e) {
    error_log('[silid-aralan] ' . $e);
    http_response_code(500);
    echo json_encode(['error' => 'Server error.' . (DEBUG ? ' ' . $e->getMessage() : '')]);
});


function out(array $data = [])
{
    echo json_encode(['ok' => true] + $data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function fail(string $message, int $code = 400)
{
    http_response_code($code);
    echo json_encode(['error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

function db(): PDO
{
    static $pdo = null;

    if ($pdo !== null) {
        return $pdo;
    }

    try {
        $pdo = new PDO(
            'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
            DB_USER,
            DB_PASS,
            [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]
        );
    } catch (PDOException $e) {
        error_log('[silid-aralan] ' . $e);
        fail('Cannot connect to the database. Check the settings at the top of classroom_api.php and that MySQL is running.', 500);
    }

    $offset = (new DateTime('now', new DateTimeZone(APP_TZ)))->format('P');
    $pdo->exec("SET time_zone = '" . $offset . "'");

    return $pdo;
}

function q(string $sql, array $args = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($args);
    return $st;
}

function s(array $in, string $key, int $max = 255, bool $required = true): string
{
    $v = $in[$key] ?? '';
    $v = is_string($v) ? trim($v) : '';

    if ($required && $v === '') {
        fail('Please fill in the ' . $key . '.');
    }
    if (mb_strlen($v) > $max) {
        fail('The ' . $key . ' is too long (maximum ' . $max . ' characters).');
    }

    return $v;
}

function cleanPostHtml(string $html): string
{
    if (!preg_match('/<\/?[a-z][\s\S]*>/i', $html)) {
        return $html;
    }

    $allowed = ['b', 'strong', 'i', 'em', 'u', 'ul', 'ol', 'li', 'br', 'p', 'div', 'a'];

    $doc = new DOMDocument();
    libxml_use_internal_errors(true);
    $doc->loadHTML('<?xml encoding="utf-8" ?><body>' . $html . '</body>', LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD);
    libxml_clear_errors();

    $body = $doc->getElementsByTagName('body')->item(0);

    if (!$body) {
        return strip_tags($html);
    }

    $walk = function (DOMNode $node) use (&$walk, $allowed): void {
        foreach (iterator_to_array($node->childNodes) as $child) {
            if ($child->nodeType === XML_TEXT_NODE) {
                continue;
            }

            if ($child->nodeType !== XML_ELEMENT_NODE) {
                $node->removeChild($child);
                continue;
            }

            $walk($child);
            $tag = strtolower($child->nodeName);

            if (!in_array($tag, $allowed, true)) {
                while ($child->firstChild) {
                    $node->insertBefore($child->firstChild, $child);
                }
                $node->removeChild($child);
                continue;
            }

            $href = $tag === 'a' ? (string)$child->getAttribute('href') : '';

            foreach (iterator_to_array($child->attributes) as $attr) {
                $child->removeAttribute($attr->name);
            }

            if ($tag === 'a') {
                if (preg_match('#^(https?://|mailto:)#i', $href)) {
                    $child->setAttribute('href', $href);
                    $child->setAttribute('target', '_blank');
                    $child->setAttribute('rel', 'noopener noreferrer');
                } else {
                    while ($child->firstChild) {
                        $node->insertBefore($child->firstChild, $child);
                    }
                    $node->removeChild($child);
                }
            }
        }
    };

    $walk($body);

    $out = '';
    foreach ($body->childNodes as $child) {
        $out .= $doc->saveHTML($child);
    }

    return trim($out);
}

function n(array $in, string $key): int
{
    $v = $in[$key] ?? null;

    if (is_int($v)) {
        return $v;
    }
    if (is_string($v) && ctype_digit($v)) {
        return (int)$v;
    }

    fail('Missing or invalid ' . $key . '.');
}

function iso(?string $dt): ?string
{
    return $dt === null ? null : date('c', strtotime($dt));
}

function toDb(?string $iso): ?string
{
    if ($iso === null || $iso === '') {
        return null;
    }

    try {
        $d = new DateTime($iso);
    } catch (Exception $e) {
        fail('That date is not valid.');
    }

    $d->setTimezone(new DateTimeZone(APP_TZ));
    return $d->format('Y-m-d H:i:s');
}

function initialsOf(string $name): string
{
    $parts = preg_split('/\s+/u', trim($name), -1, PREG_SPLIT_NO_EMPTY) ?: [];
    $out = '';

    foreach (array_slice($parts, 0, 2) as $p) {
        $out .= mb_strtoupper(mb_substr($p, 0, 1));
    }

    return $out !== '' ? $out : 'ME';
}


function clientIp(): string
{
    return substr((string)($_SERVER['REMOTE_ADDR'] ?? 'unknown'), 0, 45);
}

function rateLimit(string $key, int $max, int $windowSec): void
{
    static $ready = false;

    if (!$ready) {
        db()->exec(
            'CREATE TABLE IF NOT EXISTS rate_limits (
               k VARCHAR(120) NOT NULL,
               hits INT UNSIGNED NOT NULL DEFAULT 0,
               window_start DATETIME NOT NULL,
               PRIMARY KEY (k)
             ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
        );
        $ready = true;

        if (random_int(1, 50) === 1) {
            q('DELETE FROM rate_limits WHERE window_start < DATE_SUB(NOW(), INTERVAL 1 DAY)');
            q('DELETE FROM email_codes WHERE expires_at < DATE_SUB(NOW(), INTERVAL 1 DAY)');
        }
    }

    $key = substr($key, 0, 120);
    $w   = max(1, $windowSec);

    q(
        "INSERT INTO rate_limits (k, hits, window_start) VALUES (?, 1, NOW())
         ON DUPLICATE KEY UPDATE
           hits = IF(window_start < DATE_SUB(NOW(), INTERVAL $w SECOND), 1, hits + 1),
           window_start = IF(window_start < DATE_SUB(NOW(), INTERVAL $w SECOND), NOW(), window_start)",
        [$key]
    );

    $hits = (int)q('SELECT hits FROM rate_limits WHERE k = ?', [$key])->fetchColumn();

    if ($hits > $max) {
        fail('Too many attempts. Please wait a few minutes and try again.', 429);
    }
}



function mailError(?string $set = null): string
{
    static $msg = '';

    if ($set !== null) {
        $msg = $set;
    }

    return $msg;
}

function smtpRead($fp): array
{
    $text = '';

    while (($line = fgets($fp, 515)) !== false) {
        $text .= $line;

        if (strlen($line) < 4 || $line[3] === ' ') {
            break;
        }
    }

    return [(int)substr($text, 0, 3), $text];
}

function smtpCmd($fp, string $cmd, array $ok): bool
{
    if ($cmd !== '') {
        fwrite($fp, $cmd . "\r\n");
    }

    [$code, $text] = smtpRead($fp);

    if (!in_array($code, $ok, true)) {
        error_log('[silid-aralan] SMTP said: ' . trim($text));
        mailError(trim($text));
        return false;
    }

    return true;
}

function smtpSend(string $to, string $subject, string $body): bool
{
    $implicitSsl = SMTP_PORT === 465;
    $fp = @stream_socket_client(
        ($implicitSsl ? 'ssl://' : 'tcp://') . SMTP_HOST . ':' . SMTP_PORT,
        $errno,
        $errstr,
        15
    );

    if (!$fp) {
        error_log('[silid-aralan] SMTP connect failed: ' . $errstr);
        mailError('Could not connect: ' . $errstr);
        return false;
    }

    stream_set_timeout($fp, 15);

    $host = 'localhost';
    $ok = smtpCmd($fp, '', [220]) && smtpCmd($fp, 'EHLO ' . $host, [250]);

    if ($ok && !$implicitSsl) {
        $ok = smtpCmd($fp, 'STARTTLS', [220])
            && @stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)
            && smtpCmd($fp, 'EHLO ' . $host, [250]);
    }

    $ok = $ok
        && smtpCmd($fp, 'AUTH LOGIN', [334])
        && smtpCmd($fp, base64_encode(SMTP_USER), [334])
        && smtpCmd($fp, base64_encode(str_replace(' ', '', SMTP_PASS)), [235])
        && smtpCmd($fp, 'MAIL FROM:<' . MAIL_FROM . '>', [250])
        && smtpCmd($fp, 'RCPT TO:<' . $to . '>', [250, 251])
        && smtpCmd($fp, 'DATA', [354]);

    if ($ok) {
        $headers = [
            'Date: ' . date('r'),
            'From: =?UTF-8?B?' . base64_encode(MAIL_FROM_NAME) . '?= <' . MAIL_FROM . '>',
            'To: <' . $to . '>',
            'Subject: =?UTF-8?B?' . base64_encode($subject) . '?=',
            'Message-ID: <' . bin2hex(random_bytes(8)) . '@silid-aralan>',
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: 8bit',
        ];

        $safeBody = preg_replace('/^\./m', '..', str_replace(["\r\n", "\r"], "\n", $body));
        $safeBody = str_replace("\n", "\r\n", $safeBody);

        fwrite($fp, implode("\r\n", $headers) . "\r\n\r\n" . $safeBody . "\r\n.\r\n");
        $ok = smtpCmd($fp, '', [250]);
    }

    @fwrite($fp, "QUIT\r\n");
    fclose($fp);

    return $ok;
}

function sendMail(string $to, string $subject, string $body): bool
{
    if (MAIL_MODE === 'smtp') {
        if (SMTP_PASS === '') {
            mailError('SMTP_PASS is empty. Fill in the mail settings at the top of classroom_api.php.');
            error_log('[silid-aralan] ' . mailError());
            return false;
        }

        return smtpSend($to, $subject, $body);
    }

    $entry = '[' . date('Y-m-d H:i:s') . "] To: $to\nSubject: $subject\n$body\n" . str_repeat('-', 40) . "\n";

    return @file_put_contents(__DIR__ . '/mail_log.txt', $entry, FILE_APPEND | LOCK_EX) !== false;
}

function nameFromEmail(string $email): string
{
    return mb_substr(explode('@', $email)[0], 0, 120);
}


function uid(): int
{
    if (empty($_SESSION['uid'])) {
        fail('Please sign in.', 401);
    }
    return (int)$_SESSION['uid'];
}

function userPayload(int $id): array
{
    $u = q('SELECT id, full_name, email, initials, avatar_url FROM users WHERE id = ?', [$id])->fetch();

    if (!$u) {
        unset($_SESSION['uid']);
        fail('Please sign in.', 401);
    }

    $theme = null;
    try {
        ensureThemeColumn();
        $t = q('SELECT theme FROM user_preferences WHERE user_id = ?', [$id])->fetchColumn();
        $theme = ($t !== false && in_array($t, THEME_IDS, true)) ? $t : null;
    } catch (Throwable $e) {
        $theme = null;
    }

    return [
        'id'       => (int)$u['id'],
        'name'     => $u['full_name'],
        'email'    => $u['email'],
        'initials' => $u['initials'] ?: initialsOf($u['full_name']),
        'avatar'   => $u['avatar_url'] ?: null,
        'theme'    => $theme,
    ];
}

function ensureClassworkComments(): void
{
    static $done = false;
    if ($done) return;
    q("CREATE TABLE IF NOT EXISTS coursework_comments (
         id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
         coursework_id INT UNSIGNED NOT NULL,
         author_id     INT UNSIGNED NOT NULL,
         body          TEXT NOT NULL,
         created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
         PRIMARY KEY (id),
         KEY idx_cwc_cw (coursework_id, created_at),
         CONSTRAINT fk_cwc_cw     FOREIGN KEY (coursework_id) REFERENCES coursework(id) ON DELETE CASCADE,
         CONSTRAINT fk_cwc_author FOREIGN KEY (author_id)     REFERENCES users(id)
       ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");
    $done = true;
}

function cwForMember(int $cwId, int $me): array
{
    $cw = q("SELECT id, class_id FROM coursework WHERE id = ? AND status = 'published' AND type <> 'material'", [$cwId])->fetch();
    if (!$cw) fail('Classwork not found.', 404);
    return [$cw, needMember((int)$cw['class_id'], $me)];
}

function cwCommentRow(array $r, int $me): array
{
    return [
        'id'       => (int)$r['id'],
        'who'      => $r['full_name'],
        'initials' => $r['initials'] ?: initialsOf($r['full_name']),
        'avatar'   => $r['avatar_url'] ?? null,
        'mine'     => (int)$r['author_id'] === $me,
        'time'     => iso($r['created_at']),
        'text'     => $r['body'],
    ];
}

function privateThreadSubmission(array $src, int $me): int
{
    $cwId = n($src, 'coursework_id');
    [$cw, $role] = cwForMember($cwId, $me);

    if ($role === 'teacher') {
        $sid = n($src, 'student_id');
        if (roleIn((int)$cw['class_id'], $sid) !== 'student') fail('That student is not in this class.', 404);
    } else {
        $sid = $me;
    }

    q('INSERT IGNORE INTO submissions (coursework_id, student_id) VALUES (?, ?)', [$cwId, $sid]);
    return (int)q('SELECT id FROM submissions WHERE coursework_id = ? AND student_id = ?', [$cwId, $sid])->fetchColumn();
}

function roleIn(int $classId, int $me): ?string
{
    $r = q(
        "SELECT role FROM class_members WHERE class_id = ? AND user_id = ? AND status = 'active'",
        [$classId, $me]
    )->fetchColumn();

    return $r === false ? null : (string)$r;
}

function needMember(int $classId, int $me): string
{
    $r = roleIn($classId, $me);

    if ($r === null) {
        fail('You are not in this class.', 403);
    }
    return $r;
}

function needTeacher(int $classId, int $me): void
{
    if (needMember($classId, $me) !== 'teacher') {
        fail('Only the teacher can do that.', 403);
    }
}

function nextOrder(int $me): int
{
    return (int)q('SELECT COALESCE(MAX(sort_order), 0) + 1 FROM class_members WHERE user_id = ?', [$me])->fetchColumn();
}


function ensureThemeColumn(): void
{
    static $done = false;

    if ($done) {
        return;
    }

    $col = db()->query("SHOW COLUMNS FROM user_preferences LIKE 'theme'")->fetch();

    if (!$col) {
        db()->exec('ALTER TABLE user_preferences ADD COLUMN theme VARCHAR(20) NULL DEFAULT NULL');
    } elseif (!preg_match('/^varchar\((\d+)\)/i', (string)$col['Type'], $m) || (int)$m[1] < 20) {
        db()->exec('ALTER TABLE user_preferences MODIFY theme VARCHAR(20) NULL DEFAULT NULL');
    }

    $done = true;
}

function loadPrefs(int $me): array
{
    $row = q('SELECT * FROM user_preferences WHERE user_id = ?', [$me])->fetch();

    if (!$row) {
        q('INSERT IGNORE INTO user_preferences (user_id) VALUES (?)', [$me]);
        $row = q('SELECT * FROM user_preferences WHERE user_id = ?', [$me])->fetch();
    }

    $prefs = [];
    foreach (PREF_KEYS as $appKey => $column) {
        $prefs[$appKey] = (bool)$row[$column];
    }

    $cls = [];
    $st = q('SELECT class_id, enabled FROM class_notification_prefs WHERE user_id = ?', [$me]);
    foreach ($st->fetchAll() as $r) {
        $cls[(int)$r['class_id']] = (bool)$r['enabled'];
    }

    $prefs['cls'] = (object)$cls;
    return $prefs;
}

function ensureMutedColumn(): void
{
    static $done = false;

    if ($done) {
        return;
    }

    $has = db()->query("SHOW COLUMNS FROM class_members LIKE 'is_muted'")->fetch();

    if (!$has) {
        db()->exec('ALTER TABLE class_members ADD COLUMN is_muted BOOLEAN NOT NULL DEFAULT 0');
    }

    $done = true;
}

function needNotMuted(int $classId, int $me): void
{
    ensureMutedColumn();

    $m = q(
        "SELECT is_muted FROM class_members WHERE class_id = ? AND user_id = ? AND role = 'student' AND status = 'active'",
        [$classId, $me]
    )->fetchColumn();

    if ($m !== false && (int)$m === 1) {
        fail('Your teacher has muted you in this class. You can\'t post or comment.', 403);
    }
}

function ensureMemberArchiveColumn(): void
{
    static $done = false;

    if ($done) {
        return;
    }

    $has = db()->query("SHOW COLUMNS FROM class_members LIKE 'is_archived'")->fetch();

    if (!$has) {
        db()->exec('ALTER TABLE class_members ADD COLUMN is_archived BOOLEAN NOT NULL DEFAULT 0 AFTER is_hidden');
    }

    $done = true;
}

function ensureReviewedColumn(): void
{
    static $done = false;

    if ($done) {
        return;
    }

    $has = db()->query("SHOW COLUMNS FROM coursework LIKE 'reviewed'")->fetch();

    if (!$has) {
        db()->exec('ALTER TABLE coursework ADD COLUMN reviewed TINYINT(1) NOT NULL DEFAULT 0 AFTER status');
    }

    $done = true;
}

function ensureAcceptingColumn(): void
{
    static $done = false;
    if ($done) return;
    $has = db()->query("SHOW COLUMNS FROM coursework LIKE 'accepting'")->fetch();
    if (!$has) {
        db()->exec('ALTER TABLE coursework ADD COLUMN accepting TINYINT(1) NOT NULL DEFAULT 1');
    }
    $done = true;
}

function loadClasses(int $me, ?int $onlyId = null): array
{
    ensureMemberArchiveColumn();
    ensureMutedColumn();
    ensureReviewedColumn();
    ensureAcceptingColumn();

    $sql = "SELECT c.id, c.name, c.section, c.levels, c.subject, c.room, c.class_day, c.class_time, c.join_code, c.color, c.is_archived, c.stream_permission,
                   m.role, m.is_pinned, m.is_hidden, m.is_archived AS m_archived, o.full_name AS owner_name
              FROM class_members m
              JOIN classes c ON c.id = m.class_id
              JOIN users   o ON o.id = c.owner_id
             WHERE m.user_id = ? AND m.status = 'active'";
    $args = [$me];

    if ($onlyId !== null) {
        $sql .= ' AND c.id = ?';
        $args[] = $onlyId;
    }

    $sql .= ' ORDER BY m.sort_order, c.id';

    $rows = q($sql, $args)->fetchAll();

    if (!$rows) {
        return [];
    }

    $ids  = array_map(function ($r) { return (int)$r['id']; }, $rows);
    $in   = implode(',', array_fill(0, count($ids), '?'));
    $role = [];

    foreach ($rows as $r) {
        $role[(int)$r['id']] = $r['role'];
    }

    $members = q(
        "SELECT m.class_id, m.user_id, m.role, m.is_muted, u.full_name, u.email, u.avatar_url
           FROM class_members m
           JOIN users u ON u.id = m.user_id
          WHERE m.class_id IN ($in) AND m.status = 'active'
          ORDER BY u.full_name, u.id",
        $ids
    )->fetchAll();

    $byClass = [];
    $nameCount = [];

    foreach ($members as $m) {
        $cid = (int)$m['class_id'];
        $byClass[$cid][] = $m;
        $nameCount[$cid][$m['full_name']] = ($nameCount[$cid][$m['full_name']] ?? 0) + 1;
    }

    $label = [];
    $avatars = [];
    $people = [];
    $studentIds = [];
    $emails = [];
    $muted  = [];

    foreach ($byClass as $cid => $list) {
        $people[$cid] = ['teachers' => [], 'students' => []];
        $studentIds[$cid] = [];

        foreach ($list as $m) {
            $u = (int)$m['user_id'];

            if ($u === $me) {
                $name = 'You';
            } elseif ($nameCount[$cid][$m['full_name']] > 1) {
                $name = $m['full_name'] . ' (' . strstr($m['email'], '@', true) . ')';
            } else {
                $name = $m['full_name'];
            }

            $label[$cid][$u] = $name;

            if ($u !== $me && !empty($m['avatar_url'])) {
                $avatars[$cid][$name] = $m['avatar_url'];
            }

            if ($m['role'] === 'teacher') {
                $people[$cid]['teachers'][] = $name;
            } elseif ($u !== $me) {
                $people[$cid]['students'][] = $name;
                $studentIds[$cid][$name] = $u;

                if (($role[$cid] ?? '') === 'teacher') {
                    $emails[$cid][$name] = (string)$m['email'];
                    if ((int)$m['is_muted'] === 1) {
                        $muted[$cid][$name] = true;
                    }
                }
            }
        }
    }

    $studentTotals = [];
    foreach ($members as $m) {
        if ($m['role'] === 'student') {
            $sc = (int)$m['class_id'];
            $studentTotals[$sc] = ($studentTotals[$sc] ?? 0) + 1;
        }
    }

    $who = function (int $cid, int $user, string $fallback) use ($label, $me) {
        if ($user === $me) {
            return 'You';
        }
        return $label[$cid][$user] ?? $fallback;
    };

    $postRows = q(
        "SELECT p.id, p.class_id, p.author_id, p.body, p.created_at, u.full_name
           FROM posts p
           JOIN users u ON u.id = p.author_id
          WHERE p.class_id IN ($in)
          ORDER BY p.created_at DESC, p.id DESC",
        $ids
    )->fetchAll();

    $postClass = [];
    foreach ($postRows as $p) {
        $postClass[(int)$p['id']] = (int)$p['class_id'];
    }

    $comments   = [];
    $commentPos = [];

    $st = q(
        "SELECT c.id, c.post_id, c.author_id, c.body, c.created_at, c.edited_at, u.full_name
           FROM comments c
           JOIN posts p ON p.id = c.post_id
           JOIN users u ON u.id = c.author_id
          WHERE p.class_id IN ($in)
          ORDER BY c.created_at, c.id",
        $ids
    );

    foreach ($st->fetchAll() as $c) {
        $pid = (int)$c['post_id'];
        $cid = $postClass[$pid] ?? null;

        if ($cid === null) {
            continue;
        }

        $comments[$pid][] = [
            'id'        => (int)$c['id'],
            'who'       => $who($cid, (int)$c['author_id'], $c['full_name']),
            'time'      => iso($c['created_at']),
            'text'      => $c['body'],
            'edited'    => $c['edited_at'] !== null,
            'reactions' => [],
        ];

        $commentPos[(int)$c['id']] = [$pid, count($comments[$pid]) - 1];
    }

    $st = q(
        "SELECT r.comment_id, r.user_id, r.emoji, u.full_name
           FROM comment_reactions r
           JOIN comments c ON c.id = r.comment_id
           JOIN posts p ON p.id = c.post_id
           JOIN users u ON u.id = r.user_id
          WHERE p.class_id IN ($in)
          ORDER BY r.created_at, r.user_id",
        $ids
    );

    foreach ($st->fetchAll() as $r) {
        $key = (int)$r['comment_id'];

        if (!isset($commentPos[$key])) {
            continue;
        }

        [$pid, $pos] = $commentPos[$key];
        $comments[$pid][$pos]['reactions'][$r['emoji']][] =
            $who($postClass[$pid], (int)$r['user_id'], $r['full_name']);
    }

    $postReactions = [];

    $st = q(
        "SELECT r.post_id, r.user_id, r.emoji, u.full_name
           FROM post_reactions r
           JOIN posts p ON p.id = r.post_id
           JOIN users u ON u.id = r.user_id
          WHERE p.class_id IN ($in)
          ORDER BY r.created_at, r.user_id",
        $ids
    );

    foreach ($st->fetchAll() as $r) {
        $pid = (int)$r['post_id'];

        if (!isset($postClass[$pid])) {
            continue;
        }

        $postReactions[$pid][$r['emoji']][] =
            $who($postClass[$pid], (int)$r['user_id'], $r['full_name']);
    }

    $files = [];

    $st = q(
        "SELECT a.id, a.post_id, a.title, a.url, a.kind
           FROM attachments a
           JOIN posts p ON p.id = a.post_id
          WHERE p.class_id IN ($in)
          ORDER BY a.id",
        $ids
    );

    foreach ($st->fetchAll() as $a) {
        $files[(int)$a['post_id']][] = fileInfo($a);
    }

    $posts = [];

    foreach ($postRows as $p) {
        $pid = (int)$p['id'];
        $cid = (int)$p['class_id'];

        $list = [];
        foreach ($comments[$pid] ?? [] as $cm) {
            $cm['reactions'] = (object)$cm['reactions'];
            $list[] = $cm;
        }

        $posts[$cid][] = [
            'id'       => $pid,
            'who'      => $who($cid, (int)$p['author_id'], $p['full_name']),
            'time'     => iso($p['created_at']),
            'text'     => $p['body'],
            'files'    => $files[$pid] ?? [],
            'reactions' => (object)($postReactions[$pid] ?? []),
            'comments' => $list,
        ];
    }

    $work = [];
    $st = q(
        "SELECT cw.id, cw.class_id, cw.title, cw.due_at, cw.created_at, cw.instructions, cw.max_points, cw.type, cw.topic_id, cw.reviewed, cw.accepting,
                s.status AS sub_status, s.turned_in_at, s.grade AS sub_grade, s.returned_at, (tc.user_id IS NOT NULL) AS checked
           FROM coursework cw
           LEFT JOIN submissions s ON s.coursework_id = cw.id AND s.student_id = ?
           LEFT JOIN todo_checks tc ON tc.coursework_id = cw.id AND tc.user_id = ?
          WHERE cw.class_id IN ($in) AND cw.status = 'published' AND cw.type <> 'material'
          ORDER BY cw.id",
        array_merge([$me, $me], $ids)
    );

    $workRows = $st->fetchAll();

    $courseworkFiles = [];
    $classworkIds = [];
    foreach ($workRows as $row) $classworkIds[] = (int)$row['id'];
    $materialIds = q(
        "SELECT id FROM coursework WHERE class_id IN ($in) AND status = 'published' AND type = 'material'",
        $ids
    )->fetchAll(PDO::FETCH_COLUMN);
    foreach ($materialIds as $mid) $classworkIds[] = (int)$mid;
    if ($classworkIds) {
        $inFiles = implode(',', array_fill(0, count($classworkIds), '?'));
        $fileRows = q(
            "SELECT id, coursework_id, title, url, kind FROM attachments
              WHERE coursework_id IN ($inFiles) ORDER BY id",
            $classworkIds
        )->fetchAll();
        foreach ($fileRows as $fileRow) {
            $courseworkFiles[(int)$fileRow['coursework_id']][] = fileInfo($fileRow);
        }
    }

    $studentSubmissionFiles = [];
    if ($workRows) {
        $studentWorkIds = array_map(function ($row) { return (int)$row['id']; }, $workRows);
        $inStudentWork = implode(',', array_fill(0, count($studentWorkIds), '?'));
        $sf = q(
            "SELECT s.coursework_id, a.id, a.title, a.url, a.kind
               FROM submissions s
               JOIN attachments a ON a.submission_id = s.id
              WHERE s.student_id = ? AND s.coursework_id IN ($inStudentWork)
              ORDER BY a.id",
            array_merge([$me], $studentWorkIds)
        );
        foreach ($sf->fetchAll() as $fileRow) {
            $studentSubmissionFiles[(int)$fileRow['coursework_id']][] = fileInfo($fileRow);
        }
    }

    $counts = [];
    $teacherWork = [];
    foreach ($workRows as $w) {
        if (($role[(int)$w['class_id']] ?? null) === 'teacher') {
            $teacherWork[] = (int)$w['id'];
        }
    }
    if ($teacherWork) {
        $inW = implode(',', array_fill(0, count($teacherWork), '?'));
        $cs = q(
            "SELECT s.coursework_id,
                    CASE WHEN s.status = 'returned' THEN 'returned'
                         WHEN s.status = 'reclaimed' THEN 'assigned'
                         ELSE s.status END AS st,
                    COUNT(*) AS n
               FROM submissions s
               JOIN coursework cw ON cw.id = s.coursework_id
               JOIN class_members m ON m.class_id = cw.class_id
                                   AND m.user_id = s.student_id
                                   AND m.role = 'student' AND m.status = 'active'
              WHERE s.coursework_id IN ($inW)
              GROUP BY s.coursework_id, st",
            $teacherWork
        );
        foreach ($cs->fetchAll() as $c) {
            $counts[(int)$c['coursework_id']][$c['st']] = (int)$c['n'];
        }
    }

    foreach ($workRows as $w) {
        $cid = (int)$w['class_id'];

        $done = $role[$cid] === 'teacher'
            ? (bool)$w['checked']
            : in_array($w['sub_status'], ['turned_in', 'returned'], true);

        $work[$cid][] = [
            'id'    => (int)$w['id'],
            'title' => $w['title'],
            'due'   => iso($w['due_at']),
            'done'  => $done,
            'posted' => iso($w['created_at']),
            'instructions' => (string)($w['instructions'] ?? ''),
            'points' => $w['max_points'] === null ? null : (float)$w['max_points'],
            'type'   => $w['type'],
            'topic'  => $w['topic_id'] === null ? null : (int)$w['topic_id'],
            'submissionStatus' => $role[$cid] === 'teacher' ? null : ($w['sub_status'] ?? 'assigned'),
            'accepting' => (bool)$w['accepting'],
            'turnedInAt' => $role[$cid] === 'teacher' ? null : iso($w['turned_in_at'] ?? null),
            'grade' => ($role[$cid] !== 'teacher' && ($w['sub_status'] ?? null) === 'returned' && $w['sub_grade'] !== null)
                ? (float)$w['sub_grade'] : null,
            'returnedAt' => ($role[$cid] !== 'teacher' && ($w['sub_status'] ?? null) === 'returned')
                ? iso($w['returned_at'] ?? null) : null,
            'submissionFiles' => $role[$cid] === 'teacher' ? [] : ($studentSubmissionFiles[(int)$w['id']] ?? []),
            'files' => $courseworkFiles[(int)$w['id']] ?? [],
        ];

        if ($role[$cid] === 'teacher') {
            $k = $counts[(int)$w['id']] ?? [];
            $last = count($work[$cid]) - 1;
            $work[$cid][$last]['toReview'] = $k['turned_in'] ?? 0;
            $work[$cid][$last]['assigned'] = max(0,
                ($studentTotals[$cid] ?? 0) - ($k['turned_in'] ?? 0) - (($k['graded'] ?? 0) + ($k['returned'] ?? 0)));
            $work[$cid][$last]['graded']   = ($k['graded'] ?? 0) + ($k['returned'] ?? 0);
            $work[$cid][$last]['reviewed'] = (bool)$w['reviewed'];
        }
    }

    $materials = [];
    $st = q(
        "SELECT id, class_id, title, instructions, topic_id, created_at
           FROM coursework
          WHERE class_id IN ($in) AND status = 'published' AND type = 'material'
          ORDER BY id",
        $ids
    );
    foreach ($st->fetchAll() as $m) {
        $materials[(int)$m['class_id']][] = [
            'id'           => (int)$m['id'],
            'title'        => $m['title'],
            'instructions' => (string)($m['instructions'] ?? ''),
            'topic'        => $m['topic_id'] === null ? null : (int)$m['topic_id'],
            'posted'       => iso($m['created_at']),
            'type'         => 'material',
            'files'        => $courseworkFiles[(int)$m['id']] ?? [],
        ];
    }

    $topics = [];
    $st = q(
        "SELECT id, class_id, name FROM topics WHERE class_id IN ($in) ORDER BY position, id",
        $ids
    );
    foreach ($st->fetchAll() as $t) {
        $topics[(int)$t['class_id']][] = ['id' => (int)$t['id'], 'name' => $t['name']];
    }

    $attendance = [];
    $sessionRef = [];

    $st = q(
        "SELECT id, class_id, session_date, topic
           FROM attendance_sessions
          WHERE class_id IN ($in)
          ORDER BY session_date, id",
        $ids
    );

    foreach ($st->fetchAll() as $s) {
        $cid = (int)$s['class_id'];
        $attendance[$cid][] = [
            'id'      => (int)$s['id'],
            'date'    => $s['session_date'],
            'topic'   => $s['topic'] ?? '',
            'records' => [],
        ];
        $sessionRef[(int)$s['id']] = [$cid, count($attendance[$cid]) - 1];
    }

    $st = q(
        "SELECT r.session_id, r.student_id, r.status
           FROM attendance_records r
           JOIN attendance_sessions s ON s.id = r.session_id
          WHERE s.class_id IN ($in)",
        $ids
    );

    foreach ($st->fetchAll() as $r) {
        $sid = (int)$r['session_id'];

        if (!isset($sessionRef[$sid])) {
            continue;
        }

        [$cid, $idx] = $sessionRef[$sid];
        $student = (int)$r['student_id'];

        if ($role[$cid] === 'teacher') {
            if (isset($studentIds[$cid]) && in_array($student, $studentIds[$cid], true)) {
                $attendance[$cid][$idx]['records'][$label[$cid][$student]] = $r['status'];
            }
        } elseif ($student === $me) {
            $attendance[$cid][$idx]['records']['You'] = $r['status'];
        }
    }

    foreach ($attendance as &$sessions) {
        foreach ($sessions as &$sx) {
            $sx['records'] = (object)$sx['records'];
        }
        unset($sx);
    }
    unset($sessions);

    $result = [];

    foreach ($rows as $r) {
        $cid = (int)$r['id'];
        $isTeacher = $r['role'] === 'teacher';
        $perm = $r['stream_permission'];

        $result[] = [
            'id'         => $cid,
            'name'       => $r['name'],
            'section'    => $r['section'],
            'levels'     => (string)($r['levels'] ?? ''),
            'subject'    => (string)($r['subject'] ?? ''),
            'room'       => (string)($r['room'] ?? ''),
            'day'        => (string)($r['class_day'] ?? ''),
            'time'       => (string)($r['class_time'] ?? ''),
            'teacher'    => $isTeacher ? 'You' : $r['owner_name'],
            'code'       => $r['join_code'],
            'color'      => (int)$r['color'],
            'archived'   => (bool)$r['is_archived'] || (bool)$r['m_archived'],
            'classArchived' => (bool)$r['is_archived'],
            'ownArchive' => (bool)$r['m_archived'],
            'pinned'     => (bool)$r['is_pinned'],
            'hidden'     => (bool)$r['is_hidden'],
            'canPost'    => true,
            'posts'      => $posts[$cid] ?? [],
            'work'       => $work[$cid] ?? [],
            'materials'  => $materials[$cid] ?? [],
            'topics'     => $topics[$cid] ?? [],
            'people'     => $people[$cid] ?? ['teachers' => [], 'students' => []],
            'avatars'    => (object)($avatars[$cid] ?? []),
            'ids'        => (object)($studentIds[$cid] ?? []),
            'emails'     => (object)($emails[$cid] ?? []),
            'muted'      => (object)($muted[$cid] ?? []),
            'attendance' => $attendance[$cid] ?? [],
        ];
    }

    return $result;
}

function oneClass(int $me, int $classId): array
{
    $list = loadClasses($me, $classId);

    if (!$list) {
        fail('Class not found.', 404);
    }
    return $list[0];
}



function fileExt(string $name): string
{
    return strtolower((string)pathinfo($name, PATHINFO_EXTENSION));
}

function readUploads(): array
{
    if (empty($_FILES['files'])) {
        return [];
    }

    $f     = $_FILES['files'];
    $names = (array)$f['name'];
    $list  = [];

    foreach ($names as $i => $rawName) {
        $err = (int)((array)$f['error'])[$i];

        if ($err === UPLOAD_ERR_NO_FILE) {
            continue;
        }

        $name = (string)preg_replace('~^.*[\\\\/]~u', '', (string)$rawName);
        $name = trim((string)preg_replace('/[\x00-\x1F\x7F]/u', '', $name));
        $name = mb_substr($name, 0, 200);
        $tmp  = ((array)$f['tmp_name'])[$i];
        $size = (int)((array)$f['size'])[$i];

        if ($err === UPLOAD_ERR_INI_SIZE || $err === UPLOAD_ERR_FORM_SIZE || $size > MAX_FILE_MB * 1048576) {
            fail('"' . $name . '" is too big. The limit is ' . MAX_FILE_MB . ' MB per file.', 413);
        }

        if ($err !== UPLOAD_ERR_OK || !is_uploaded_file($tmp)) {
            fail('"' . $name . '" could not be uploaded. Please try again.');
        }

        if ($name === '' || !in_array(fileExt($name), FILE_TYPES, true)) {
            fail('"' . $name . '" is not an allowed file type.');
        }

        $list[] = ['name' => $name, 'tmp' => $tmp, 'ext' => fileExt($name)];
    }

    if (count($list) > MAX_FILES) {
        fail('You can attach up to ' . MAX_FILES . ' files to one announcement.');
    }

    return $list;
}

function saveUploads(int $postId, int $me, array $files): void
{
    if (!$files) {
        return;
    }

    if (!is_dir(UPLOAD_DIR) && !@mkdir(UPLOAD_DIR, 0775, true) && !is_dir(UPLOAD_DIR)) {
        throw new RuntimeException('The uploads folder could not be created.');
    }

    $ht = UPLOAD_DIR . '/.htaccess';

    if (!is_file($ht)) {
        @file_put_contents($ht, "Options -Indexes\n<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n");
    }

    $saved = [];

    try {
        foreach ($files as $f) {
            $stored = bin2hex(random_bytes(16)) . '.' . $f['ext'];

            if (!move_uploaded_file($f['tmp'], UPLOAD_DIR . '/' . $stored)) {
                throw new RuntimeException('"' . $f['name'] . '" could not be saved on the server.');
            }

            $saved[] = $stored;

            q(
                "INSERT INTO attachments (post_id, kind, title, url, uploaded_by) VALUES (?, 'file', ?, ?, ?)",
                [$postId, $f['name'], $stored, $me]
            );
        }
    } catch (Throwable $e) {
        removeFiles($saved);
        throw $e;
    }
}

function saveCourseworkUploads(int $courseworkId, int $me, array $files): void
{
    if (!$files) {
        return;
    }
    if (!is_dir(UPLOAD_DIR) && !@mkdir(UPLOAD_DIR, 0775, true) && !is_dir(UPLOAD_DIR)) {
        throw new RuntimeException('The uploads folder could not be created.');
    }
    $ht = UPLOAD_DIR . '/.htaccess';
    if (!is_file($ht)) {
        @file_put_contents($ht, "Options -Indexes\n<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n");
    }
    $saved = [];
    try {
        foreach ($files as $f) {
            $stored = bin2hex(random_bytes(16)) . '.' . $f['ext'];
            if (!move_uploaded_file($f['tmp'], UPLOAD_DIR . '/' . $stored)) {
                throw new RuntimeException('"' . $f['name'] . '" could not be saved on the server.');
            }
            $saved[] = $stored;
            q(
                "INSERT INTO attachments (coursework_id, kind, title, url, uploaded_by) VALUES (?, 'file', ?, ?, ?)",
                [$courseworkId, $f['name'], $stored, $me]
            );
        }
    } catch (Throwable $e) {
        removeFiles($saved);
        throw $e;
    }
}

function readWorkLinks(array $in): array
{
    $raw = $in['links'] ?? '';
    if (is_string($raw) && $raw !== '') {
        $raw = json_decode($raw, true);
    }
    if (!is_array($raw)) {
        return [];
    }
    $out  = [];
    $seen = [];
    foreach (array_slice($raw, 0, 10) as $l) {
        if (!is_array($l)) continue;
        $url = trim((string)($l['url'] ?? ''));
        $parts = filter_var($url, FILTER_VALIDATE_URL) ? parse_url($url) : false;
        if (!$parts || !in_array(strtolower($parts['scheme'] ?? ''), ['http', 'https'], true) || empty($parts['host'])) {
            fail('One of the attached links is not valid.');
        }
        if (mb_strlen($url) > 500) {
            fail('One of the attached links is too long.');
        }
        $host = preg_replace('/^www\./i', '', strtolower($parts['host']));
        $kind = (string)($l['kind'] ?? 'link');
        if ($kind === 'youtube' && !preg_match('/(^|\.)(youtube\.com|youtu\.be)$/', $host)) {
            $kind = 'link';
        }
        if ($kind === 'drive' && !preg_match('/(^|\.)(drive\.google\.com|docs\.google\.com)$/', $host)) {
            $kind = 'link';
        }
        if (!in_array($kind, ['link', 'youtube', 'drive'], true)) $kind = 'link';
        if (isset($seen[$url])) continue;
        $seen[$url] = true;
        $title = trim((string)($l['title'] ?? ''));
        if ($title === '') $title = $host;
        $out[] = ['kind' => $kind, 'url' => $url, 'title' => mb_substr($title, 0, 200)];
    }
    return $out;
}

function savePostLinks(int $postId, int $me, array $links): void
{
    foreach ($links as $l) {
        q(
            "INSERT INTO attachments (post_id, kind, title, url, uploaded_by) VALUES (?, ?, ?, ?, ?)",
            [$postId, $l['kind'], $l['title'], $l['url'], $me]
        );
    }
}

function saveCourseworkLinks(int $courseworkId, int $me, array $links): void
{
    foreach ($links as $l) {
        q(
            "INSERT INTO attachments (coursework_id, kind, title, url, uploaded_by) VALUES (?, ?, ?, ?, ?)",
            [$courseworkId, $l['kind'], $l['title'], $l['url'], $me]
        );
    }
}

function courseworkFiles(int $courseworkId): array
{
    $rows = q(
        "SELECT id, title, url, kind FROM attachments WHERE coursework_id = ? ORDER BY id",
        [$courseworkId]
    )->fetchAll();
    return array_map('fileInfo', $rows);
}


function removeFiles(array $stored): void
{
    foreach ($stored as $name) {
        $path = UPLOAD_DIR . '/' . basename((string)$name);

        if (is_file($path)) {
            @unlink($path);
        }
    }
}

function fileInfo(array $a): array
{
    if (isset($a['kind']) && $a['kind'] !== 'file') {
        return [
            'id'   => (int)$a['id'],
            'name' => $a['title'],
            'size' => null,
            'kind' => 'link',
            'linkType' => in_array($a['kind'], ['drive', 'youtube'], true) ? $a['kind'] : 'link',
            'url'  => $a['url'],
        ];
    }

    $ext  = fileExt((string)$a['url']);
    $size = @filesize(UPLOAD_DIR . '/' . basename((string)$a['url']));

    return [
        'id'   => (int)$a['id'],
        'name' => $a['title'],
        'size' => $size === false ? null : (int)$size,
        'kind' => $ext === 'pdf' ? 'pdf' : (isset(INLINE_TYPES[$ext]) ? 'image' : 'file'),
    ];
}

function postFiles(int $postId): array
{
    $rows = q(
        "SELECT id, title, url, kind FROM attachments WHERE post_id = ? ORDER BY id",
        [$postId]
    )->fetchAll();

    return array_map('fileInfo', $rows);
}

function submissionFiles(int $courseworkId, int $studentId): array
{
    $rows = q(
        "SELECT a.id, a.title, a.url, a.kind
           FROM attachments a
           JOIN submissions s ON s.id = a.submission_id
          WHERE s.coursework_id = ? AND s.student_id = ?
          ORDER BY a.id",
        [$courseworkId, $studentId]
    )->fetchAll();
    return array_map('fileInfo', $rows);
}

function saveSubmissionUploads(int $submissionId, int $me, array $files): void
{
    if (!$files) return;
    if (!is_dir(UPLOAD_DIR) && !@mkdir(UPLOAD_DIR, 0775, true) && !is_dir(UPLOAD_DIR)) {
        throw new RuntimeException('The uploads folder could not be created.');
    }
    $ht = UPLOAD_DIR . '/.htaccess';
    if (!is_file($ht)) {
        @file_put_contents($ht, "Options -Indexes\n<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n");
    }
    $saved = [];
    try {
        foreach ($files as $f) {
            $stored = bin2hex(random_bytes(16)) . '.' . $f['ext'];
            if (!move_uploaded_file($f['tmp'], UPLOAD_DIR . '/' . $stored)) {
                throw new RuntimeException('"' . $f['name'] . '" could not be saved on the server.');
            }
            $saved[] = $stored;
            q("INSERT INTO attachments (submission_id, kind, title, url, uploaded_by) VALUES (?, 'file', ?, ?, ?)",
                [$submissionId, $f['name'], $stored, $me]);
        }
    } catch (Throwable $e) {
        removeFiles($saved);
        throw $e;
    }
}


$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = (string)($_GET['action'] ?? '');
$in     = [];

if ($method === 'POST') {
    if (($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'silid') {
        fail('Bad request.', 400);
    }

    if (stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'multipart/form-data') === 0) {
        if (!$_POST && !$_FILES && (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
            fail('The files are too big to upload at once. The server accepts up to ' . ini_get('post_max_size') . ' per post.', 413);
        }

        $in = $_POST;
    } else {
        $raw = file_get_contents('php://input');
        $in  = $raw === '' || $raw === false ? [] : json_decode($raw, true);

        if (!is_array($in)) {
            fail('The request was not valid JSON.');
        }
    }
}

$getActions = ['me', 'bootstrap', 'class', 'file', 'work_students', 'cw_comments', 'private_comments', 'class_grades'];

if (in_array($action, $getActions, true) ? $method !== 'GET' : $method !== 'POST') {
    fail('Method not allowed.', 405);
}


switch ($action) {


    case 'register': {
        fail('Please sign up with your email and a verification code.', 410);
    }

    case 'send_code': {
        $email   = strtolower(s($in, 'email', 190));
        $purpose = ($in['purpose'] ?? '') === 'signin' ? 'signin' : 'signup';

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            fail('Enter a valid email address.');
        }

        rateLimit('sc-ip:' . clientIp(), 15, 3600);
        rateLimit('sc-email:' . $email, 6, 3600);

        $exists = (bool)q('SELECT 1 FROM users WHERE email = ?', [$email])->fetchColumn();

        if ($purpose === 'signup' && $exists) {
            fail('That email is already registered. Try signing in.', 409);
        }
        if ($purpose === 'signin' && !$exists) {
            out(['sent' => true, 'minutes' => CODE_TTL_MIN, 'resend' => CODE_RESEND_S]);
        }

        $recent = q(
            'SELECT 1 FROM email_codes WHERE email = ? AND purpose = ? AND created_at > DATE_SUB(NOW(), INTERVAL ' . CODE_RESEND_S . ' SECOND)',
            [$email, $purpose]
        )->fetchColumn();

        if ($recent) {
            fail('Please wait a minute before asking for another code.', 429);
        }

        $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        q('DELETE FROM email_codes WHERE email = ? AND purpose = ?', [$email, $purpose]);
        q(
            'INSERT INTO email_codes (email, purpose, code_hash, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ' . CODE_TTL_MIN . ' MINUTE))',
            [$email, $purpose, password_hash($code, PASSWORD_DEFAULT)]
        );

        $sent = sendMail(
            $email,
            'Your Silid-Aralan verification code',
            "Your verification code is: $code\n\n"
            . 'It expires in ' . CODE_TTL_MIN . " minutes.\n"
            . "If you did not ask for this, you can ignore this email.\n"
        );

        if (!$sent) {
            q('DELETE FROM email_codes WHERE email = ? AND purpose = ?', [$email, $purpose]);
            fail('We could not send the email. Please try again in a moment.' . (DEBUG && mailError() !== '' ? ' (' . mailError() . ')' : ''), 500);
        }

        out(['sent' => true, 'minutes' => CODE_TTL_MIN, 'resend' => CODE_RESEND_S]);
    }

    case 'verify_code': {
        $email   = strtolower(s($in, 'email', 190));
        $purpose = ($in['purpose'] ?? '') === 'signin' ? 'signin' : 'signup';
        $given   = preg_replace('/\D/', '', is_string($in['code'] ?? null) ? $in['code'] : '');

        if (strlen($given) !== 6) {
            fail('Enter the 6-digit code from the email.');
        }

        rateLimit('vc-ip:' . clientIp(), 40, 900);
        rateLimit('vc-email:' . $purpose . ':' . $email, 12, 900);

        $row = q(
            'SELECT id, code_hash, attempts FROM email_codes WHERE email = ? AND purpose = ? AND expires_at > NOW() ORDER BY id DESC LIMIT 1',
            [$email, $purpose]
        )->fetch();

        if (!$row) {
            fail('That code expired. Ask for a new one.', 410);
        }
        if ((int)$row['attempts'] >= CODE_MAX_TRIES) {
            q('DELETE FROM email_codes WHERE id = ?', [$row['id']]);
            fail('Too many wrong tries. Ask for a new code.', 429);
        }
        if (!password_verify($given, $row['code_hash'])) {
            q('UPDATE email_codes SET attempts = attempts + 1 WHERE id = ?', [$row['id']]);
            fail('That code is not right. Check it and try again.', 401);
        }

        q('DELETE FROM email_codes WHERE email = ?', [$email]);

        $userId = q('SELECT id FROM users WHERE email = ?', [$email])->fetchColumn();

        if ($purpose === 'signup') {
            if ($userId) {
                fail('That email is already registered. Try signing in.', 409);
            }

            $name = s($in, 'name', 120, false);

            if ($name === '') {
                $name = nameFromEmail($email);
            }

            try {
                q(
                    'INSERT INTO users (full_name, email, password_hash, initials) VALUES (?, ?, NULL, ?)',
                    [$name, $email, initialsOf($name)]
                );
            } catch (PDOException $e) {
                fail('That email is already registered. Try signing in.', 409);
            }

            $userId = db()->lastInsertId();
        } elseif (!$userId) {
            fail('No account uses that email. Try signing up.', 404);
        }

        session_regenerate_id(true);
        $_SESSION['uid'] = (int)$userId;
        q('UPDATE users SET last_login_at = NOW() WHERE id = ?', [$userId]);

        out(['user' => userPayload((int)$userId)]);
    }

    case 'login': {
        fail('Please sign in with your email and a verification code.', 410);
    }

    case 'logout': {
        $_SESSION = [];
        session_destroy();
        out();
    }

    case 'me': {
        out([
            'user' => empty($_SESSION['uid']) ? null : userPayload((int)$_SESSION['uid']),
        ]);
    }



    case 'bootstrap': {
        $me = uid();

        out([
            'user'    => userPayload($me),
            'prefs'   => loadPrefs($me),
            'classes' => loadClasses($me),
        ]);
    }

    case 'class': {
        $me = uid();
        out(['class' => oneClass($me, (int)($_GET['class_id'] ?? 0))]);
    }



    case 'create_class': {
        $me      = uid();
        $name    = s($in, 'name', 150);
        $section = s($in, 'section', 100, false);
        $levels  = s($in, 'levels', 100, false);
        $subject = s($in, 'subject', 100, false);
        $room    = s($in, 'room', 50, false);
        $day     = s($in, 'day', 60, false);
        $time    = s($in, 'time', 60, false);
        $pdo     = db();

        $pdo->beginTransaction();

        try {
            $count = (int)q('SELECT COUNT(*) FROM class_members WHERE user_id = ?', [$me])->fetchColumn();

            $code = '';
            for ($i = 0; $i < 10; $i++) {
                $code = strtoupper(substr(bin2hex(random_bytes(4)), 0, 6));
                if (!q('SELECT 1 FROM classes WHERE join_code = ?', [$code])->fetchColumn()) {
                    break;
                }
            }

            q(
                'INSERT INTO classes (owner_id, name, section, levels, subject, room, class_day, class_time, join_code, color)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $me,
                    $name,
                    $section !== '' ? $section : 'No section',
                    $levels !== '' ? $levels : null,
                    $subject !== '' ? $subject : null,
                    $room !== '' ? $room : null,
                    $day !== '' ? $day : null,
                    $time !== '' ? $time : null,
                    $code,
                    $count % 6,
                ]
            );
            $cid = (int)$pdo->lastInsertId();

            q(
                "INSERT INTO class_members (class_id, user_id, role, sort_order) VALUES (?, ?, 'teacher', ?)",
                [$cid, $me, nextOrder($me)]
            );

            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        out(['class' => oneClass($me, $cid)]);
    }

    case 'join': {
        $me   = uid();
        rateLimit('join:' . $me, 20, 600);
        $code = strtoupper(s($in, 'code', 10));

        $c = q('SELECT id, is_archived, join_enabled FROM classes WHERE join_code = ?', [$code])->fetch();

        if (!$c || $c['is_archived'] || !$c['join_enabled']) {
            fail('No class found with that code. Check it with your teacher and try again.', 404);
        }

        $cid = (int)$c['id'];
        $m   = q('SELECT status FROM class_members WHERE class_id = ? AND user_id = ?', [$cid, $me])->fetch();

        if ($m && $m['status'] === 'active') {
            fail('You are already in this class.', 409);
        }
        if ($m && $m['status'] === 'blocked') {
            fail('You cannot join this class. Please ask your teacher.', 403);
        }

        if ($m) {
            q(
                "UPDATE class_members SET status = 'active', sort_order = ? WHERE class_id = ? AND user_id = ?",
                [nextOrder($me), $cid, $me]
            );
        } else {
            q(
                "INSERT INTO class_members (class_id, user_id, role, sort_order) VALUES (?, ?, 'student', ?)",
                [$cid, $me, nextOrder($me)]
            );
        }

        out(['class' => oneClass($me, $cid)]);
    }

    case 'set_pin': {
        $me  = uid();
        $cid = n($in, 'class_id');
        needMember($cid, $me);

        q(
            'UPDATE class_members SET is_pinned = ? WHERE class_id = ? AND user_id = ?',
            [empty($in['pinned']) ? 0 : 1, $cid, $me]
        );
        out();
    }

    case 'set_hidden': {
        $me  = uid();
        $cid = n($in, 'class_id');
        needMember($cid, $me);

        q(
            'UPDATE class_members SET is_hidden = ? WHERE class_id = ? AND user_id = ?',
            [empty($in['hidden']) ? 0 : 1, $cid, $me]
        );
        out();
    }

    case 'archive': {
        $me   = uid();
        $cid  = n($in, 'class_id');
        $role = needMember($cid, $me);
        $flag = empty($in['archived']) ? 0 : 1;

        if ($role === 'teacher') {
            q('UPDATE classes SET is_archived = ? WHERE id = ?', [$flag, $cid]);
        } else {
            ensureMemberArchiveColumn();
            q('UPDATE class_members SET is_archived = ? WHERE class_id = ? AND user_id = ?', [$flag, $cid, $me]);
        }

        out();
    }

    case 'unenroll': {
        $me  = uid();
        $cid = n($in, 'class_id');
        needMember($cid, $me);

        $owner = (int)q('SELECT owner_id FROM classes WHERE id = ?', [$cid])->fetchColumn();

        if ($owner === $me) {
            fail('You created this class, so delete it instead of unenrolling.');
        }

        q(
            "UPDATE class_members SET status = 'removed', is_pinned = 0 WHERE class_id = ? AND user_id = ?",
            [$cid, $me]
        );
        out();
    }

    case 'delete_class': {
        $me  = uid();
        $cid = n($in, 'class_id');

        $stored = q(
            "SELECT a.url FROM attachments a
               LEFT JOIN posts p        ON p.id  = a.post_id
               LEFT JOIN coursework cw  ON cw.id = a.coursework_id
               LEFT JOIN submissions s  ON s.id  = a.submission_id
               LEFT JOIN coursework scw ON scw.id = s.coursework_id
              WHERE a.kind = 'file'
                AND COALESCE(p.class_id, cw.class_id, scw.class_id) = ?
                AND EXISTS (SELECT 1 FROM classes c WHERE c.id = ? AND c.owner_id = ?)",
            [$cid, $cid, $me]
        )->fetchAll(PDO::FETCH_COLUMN);

        $deleted = q('DELETE FROM classes WHERE id = ? AND owner_id = ?', [$cid, $me])->rowCount();

        if (!$deleted) {
            fail('Only the person who created a class can delete it.', 403);
        }

        removeFiles($stored);
        out();
    }

    case 'reorder': {
        $me    = uid();
        $order = $in['order'] ?? null;

        if (!is_array($order)) {
            fail('Missing order.');
        }

        $pdo = db();
        $pdo->beginTransaction();

        try {
            foreach (array_values($order) as $i => $cid) {
                q(
                    "UPDATE class_members SET sort_order = ? WHERE class_id = ? AND user_id = ? AND status = 'active'",
                    [$i + 1, (int)$cid, $me]
                );
            }
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        out();
    }

    case 'report': {
        $me  = uid();
        $cid = n($in, 'class_id');
        needMember($cid, $me);

        q(
            'INSERT INTO reports (class_id, reporter_id, reason, details) VALUES (?, ?, ?, ?)',
            [$cid, $me, s($in, 'reason', 100), s($in, 'details', 2000, false) ?: null]
        );
        out();
    }



    case 'edit_class': {
        $me = uid(); $cid = n($in, 'class_id'); needTeacher($cid, $me);
        $vals = [s($in, 'name', 150), s($in, 'section', 100, false) ?: 'No section'];
        foreach (['subject' => 100, 'room' => 50, 'day' => 60, 'time' => 60] as $k => $max) {
            $vals[] = s($in, $k, $max, false) ?: null;
        }
        $vals[] = $cid;
        q('UPDATE classes SET name = ?, section = ?, subject = ?, room = ?, class_day = ?, class_time = ? WHERE id = ?', $vals);
        out();
    }

    case 'reset_code': {
        $me = uid(); $cid = n($in, 'class_id'); needTeacher($cid, $me);
        do {
            $code = strtoupper(substr(bin2hex(random_bytes(4)), 0, 6));
        } while (q('SELECT 1 FROM classes WHERE join_code = ?', [$code])->fetchColumn());
        q('UPDATE classes SET join_code = ? WHERE id = ?', [$code, $cid]);
        out(['code' => $code]);
    }

    case 'edit_post': {
        $me = uid(); $id = n($in, 'post_id');
        $text = cleanPostHtml(s($in, 'text', 5000));
        $p = q('SELECT class_id, author_id FROM posts WHERE id = ?', [$id])->fetch();
        if (!$p || (int)$p['author_id'] !== $me) fail('You can only edit your own post.', 403);
        needMember((int)$p['class_id'], $me);
        needNotMuted((int)$p['class_id'], $me);
        if (trim(strip_tags($text)) === '') fail('Please write something.');
        q('UPDATE posts SET body = ?, edited_at = NOW() WHERE id = ?', [$text, $id]);
        out();
    }

    case 'edit_work': {
        $me = uid(); $id = n($in, 'id');
        $w = q('SELECT class_id, type FROM coursework WHERE id = ?', [$id])->fetch();
        if (!$w) fail('Classwork not found.', 404);
        needTeacher((int)$w['class_id'], $me);
        $material = $w['type'] === 'material';
        $pts = (!$material && is_numeric($in['points'] ?? null)) ? max(0, min(1000, (float)$in['points'])) : null;
        $top = q('SELECT MAX(grade) FROM submissions WHERE coursework_id = ?', [$id])->fetchColumn();
        if (!$material && $top !== null && $top !== false && ($pts === null || (float)$top > $pts)) {
            fail('A student already has a grade of ' . (float)$top . '. Points cannot be lower than that.');
        }
        $due = $material ? null : toDb(is_string($in['due'] ?? null) ? $in['due'] : null);
        q('UPDATE coursework SET title = ?, instructions = ?, max_points = ?, due_at = ? WHERE id = ?',
          [s($in, 'title', 200), s($in, 'instructions', 5000, false), $pts, $due, $id]);
        out();
    }

    case 'create_post': {
        $me   = uid();
        $cid  = n($in, 'class_id');
        $text = cleanPostHtml(s($in, 'text', 5000, false));
        $role = needMember($cid, $me);
        needNotMuted($cid, $me);
        $upl  = readUploads();
        $links = readWorkLinks($in);

        if (count($upl) + count($links) > 5) {
            fail('You can attach up to 5 items.');
        }
        if (trim(strip_tags($text)) === '' && !$upl && !$links) {
            fail('Please write something or attach a file or link.');
        }


        q('INSERT INTO posts (class_id, author_id, body) VALUES (?, ?, ?)', [$cid, $me, $text]);
        $id = (int)db()->lastInsertId();

        try {
            saveUploads($id, $me, $upl);
            savePostLinks($id, $me, $links);
        } catch (Throwable $e) {
            q('DELETE FROM posts WHERE id = ?', [$id]);
            error_log('[silid-aralan] ' . $e);
            fail('The file could not be saved. ' . (DEBUG ? $e->getMessage() : 'Please try again.'), 500);
        }

        $time = q('SELECT created_at FROM posts WHERE id = ?', [$id])->fetchColumn();

        out(['post' => [
            'id'       => $id,
            'who'      => 'You',
            'time'     => iso($time),
            'text'     => $text,
            'files'    => postFiles($id),
            'reactions' => (object)[],
            'comments' => [],
        ]]);
    }

    case 'delete_post': {
        $me = uid();
        $id = n($in, 'post_id');

        $p = q('SELECT class_id, author_id FROM posts WHERE id = ?', [$id])->fetch();

        if (!$p) {
            fail('Post not found.', 404);
        }

        $role = needMember((int)$p['class_id'], $me);

        if ((int)$p['author_id'] !== $me && $role !== 'teacher') {
            fail('You can only delete your own posts.', 403);
        }

        $stored = q("SELECT url FROM attachments WHERE post_id = ? AND kind = 'file'", [$id])->fetchAll(PDO::FETCH_COLUMN);

        q('DELETE FROM posts WHERE id = ?', [$id]);
        removeFiles($stored);
        out();
    }

    case 'create_comment': {
        $me   = uid();
        $pid  = n($in, 'post_id');
        $text = s($in, 'text', 2000);

        $p = q(
            'SELECT p.class_id, c.stream_permission
               FROM posts p JOIN classes c ON c.id = p.class_id
              WHERE p.id = ?',
            [$pid]
        )->fetch();

        if (!$p) {
            fail('Post not found.', 404);
        }

        $role = needMember((int)$p['class_id'], $me);
        needNotMuted((int)$p['class_id'], $me);

        if ($role === 'student' && $p['stream_permission'] === 'only_teachers') {
            fail('Only teachers can comment in this class.', 403);
        }

        q('INSERT INTO comments (post_id, author_id, body) VALUES (?, ?, ?)', [$pid, $me, $text]);
        $id   = (int)db()->lastInsertId();
        $time = q('SELECT created_at FROM comments WHERE id = ?', [$id])->fetchColumn();

        out(['comment' => [
            'id'        => $id,
            'who'       => 'You',
            'time'      => iso($time),
            'text'      => $text,
            'edited'    => false,
            'reactions' => (object)[],
        ]]);
    }

    case 'edit_comment': {
        $me   = uid();
        $id   = n($in, 'comment_id');
        $text = s($in, 'text', 2000);

        $cm = q(
            'SELECT c.author_id, p.class_id FROM comments c JOIN posts p ON p.id = c.post_id WHERE c.id = ?',
            [$id]
        )->fetch();

        if (!$cm) {
            fail('Comment not found.', 404);
        }
        if ((int)$cm['author_id'] !== $me) {
            fail('You can only edit your own comments.', 403);
        }

        needMember((int)$cm['class_id'], $me);
        needNotMuted((int)$cm['class_id'], $me);

        q('UPDATE comments SET body = ?, edited_at = NOW() WHERE id = ?', [$text, $id]);
        out();
    }

    case 'delete_comment': {
        $me = uid();
        $id = n($in, 'comment_id');

        $c = q(
            'SELECT c.author_id, p.class_id
               FROM comments c JOIN posts p ON p.id = c.post_id
              WHERE c.id = ?',
            [$id]
        )->fetch();

        if (!$c) {
            fail('Comment not found.', 404);
        }

        $role = needMember((int)$c['class_id'], $me);

        if ((int)$c['author_id'] !== $me && $role !== 'teacher') {
            fail('You can only delete your own comments.', 403);
        }

        q('DELETE FROM comments WHERE id = ?', [$id]);
        out();
    }

    case 'toggle_post_reaction': {
        $me    = uid();
        $id    = n($in, 'post_id');
        $emoji = is_string($in['emoji'] ?? null) ? $in['emoji'] : '';

        if (!in_array($emoji, REACTIONS, true)) {
            fail('That reaction is not allowed.');
        }

        $classId = q('SELECT class_id FROM posts WHERE id = ?', [$id])->fetchColumn();

        if ($classId === false) {
            fail('Post not found.', 404);
        }

        needMember((int)$classId, $me);
        needNotMuted((int)$classId, $me);

        $has = q(
            'SELECT 1 FROM post_reactions WHERE post_id = ? AND user_id = ? AND emoji = ?',
            [$id, $me, $emoji]
        )->fetchColumn();

        if ($has) {
            q('DELETE FROM post_reactions WHERE post_id = ? AND user_id = ? AND emoji = ?', [$id, $me, $emoji]);
        } else {
            q('INSERT INTO post_reactions (post_id, user_id, emoji) VALUES (?, ?, ?)', [$id, $me, $emoji]);
        }

        out();
    }

    case 'toggle_reaction': {
        $me    = uid();
        $id    = n($in, 'comment_id');
        $emoji = is_string($in['emoji'] ?? null) ? $in['emoji'] : '';

        if (!in_array($emoji, REACTIONS, true)) {
            fail('That reaction is not allowed.');
        }

        $c = q(
            'SELECT p.class_id FROM comments c JOIN posts p ON p.id = c.post_id WHERE c.id = ?',
            [$id]
        )->fetch();

        if (!$c) {
            fail('Comment not found.', 404);
        }

        needMember((int)$c['class_id'], $me);
        needNotMuted((int)$c['class_id'], $me);

        $has = q(
            'SELECT 1 FROM comment_reactions WHERE comment_id = ? AND user_id = ? AND emoji = ?',
            [$id, $me, $emoji]
        )->fetchColumn();

        if ($has) {
            q('DELETE FROM comment_reactions WHERE comment_id = ? AND user_id = ? AND emoji = ?', [$id, $me, $emoji]);
        } else {
            q('INSERT INTO comment_reactions (comment_id, user_id, emoji) VALUES (?, ?, ?)', [$id, $me, $emoji]);
        }

        out();
    }



    case 'create_work': {
        $me    = uid();
        $cid   = n($in, 'class_id');
        $title = s($in, 'title', 200);
        $instr = s($in, 'instructions', 5000, false);
        $type  = is_string($in['type'] ?? null) ? $in['type'] : 'assignment';
        if (!in_array($type, ['assignment', 'quiz', 'question', 'material'], true)) {
            fail('Unknown classwork type.');
        }
        $isMaterial = $type === 'material';
        $due   = $isMaterial ? null : toDb(is_string($in['due'] ?? null) ? $in['due'] : null);
        $pts   = (!$isMaterial && isset($in['points']) && is_numeric($in['points']))
            ? max(0, min(1000, (float)$in['points']))
            : null;
        needTeacher($cid, $me);
        $upl   = readUploads();
        $links = readWorkLinks($in);
        if (count($upl) + count($links) > 5) {
            fail('You can attach up to 5 items.');
        }

        $topic = null;
        if (isset($in['topic_id']) && $in['topic_id'] !== null && $in['topic_id'] !== '') {
            $topic = (int)$in['topic_id'];
            $ok = q('SELECT 1 FROM topics WHERE id = ? AND class_id = ?', [$topic, $cid])->fetchColumn();
            if (!$ok) {
                fail('That topic is not in this class.');
            }
        }

        q(
            "INSERT INTO coursework (class_id, topic_id, creator_id, type, title, instructions, max_points, due_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            [$cid, $topic, $me, $type, $title, $instr === '' ? null : $instr, $pts, $due]
        );
        $id = (int)db()->lastInsertId();
        try {
            saveCourseworkUploads($id, $me, $upl);
            saveCourseworkLinks($id, $me, $links);
        } catch (Throwable $e) {
            q('DELETE FROM coursework WHERE id = ?', [$id]);
            error_log('[silid-aralan] ' . $e);
            fail('The attachment could not be saved. ' . (DEBUG ? $e->getMessage() : 'Please try again.'), 500);
        }

        $students = (int)q(
            "SELECT COUNT(*) FROM class_members WHERE class_id = ? AND role = 'student' AND status = 'active'",
            [$cid]
        )->fetchColumn();

        $item = [
            'id'           => $id,
            'title'        => $title,
            'due'          => iso($due),
            'done'         => false,
            'posted'       => date('c'),
            'instructions' => $instr,
            'points'       => $pts,
            'type'         => $type,
            'topic'        => $topic,
            'toReview'     => 0,
            'assigned'     => $isMaterial ? 0 : $students,
            'graded'       => 0,
            'reviewed'     => false,
            'accepting'    => true,
            'files'        => courseworkFiles($id),
        ];

        out(['work' => $item, 'material' => $isMaterial]);
    }

    case 'create_topic': {
        $me   = uid();
        $cid  = n($in, 'class_id');
        $name = s($in, 'name', 120);
        needTeacher($cid, $me);

        $pos = (int)q('SELECT COALESCE(MAX(position), 0) + 1 FROM topics WHERE class_id = ?', [$cid])->fetchColumn();
        q('INSERT INTO topics (class_id, name, position) VALUES (?, ?, ?)', [$cid, $name, $pos]);

        out(['topic' => ['id' => (int)db()->lastInsertId(), 'name' => $name]]);
    }

    case 'delete_topic': {
        $me  = uid();
        $id  = n($in, 'id');
        $cid = (int)q('SELECT class_id FROM topics WHERE id = ?', [$id])->fetchColumn();

        if ($cid === 0) {
            fail('That topic no longer exists.', 404);
        }

        needTeacher($cid, $me);
        q('DELETE FROM topics WHERE id = ?', [$id]);
        out(['ok' => true]);
    }

    case 'delete_work': {
        $me = uid();
        $id = n($in, 'id');
        $cid = (int)q('SELECT class_id FROM coursework WHERE id = ?', [$id])->fetchColumn();

        if ($cid === 0) {
            fail('That classwork no longer exists.', 404);
        }

        needTeacher($cid, $me);

        $stored = q(
            "SELECT a.url FROM attachments a
               LEFT JOIN submissions s ON s.id = a.submission_id
              WHERE a.kind = 'file' AND (a.coursework_id = ? OR s.coursework_id = ?)",
            [$id, $id]
        )->fetchAll(PDO::FETCH_COLUMN);

        q('DELETE FROM coursework WHERE id = ?', [$id]);
        removeFiles($stored);
        out(['ok' => true]);
    }

    case 'set_reviewed': {
        $me = uid();
        $id = n($in, 'id');
        $cid = (int)q('SELECT class_id FROM coursework WHERE id = ?', [$id])->fetchColumn();

        if ($cid === 0) {
            fail('That classwork no longer exists.', 404);
        }

        needTeacher($cid, $me);
        ensureReviewedColumn();
        q('UPDATE coursework SET reviewed = ? WHERE id = ?', [empty($in['reviewed']) ? 0 : 1, $id]);
        out(['ok' => true]);
    }

    case 'set_accepting': {
        $me  = uid();
        $id  = n($in, 'id');
        $cid = (int)q("SELECT class_id FROM coursework WHERE id = ? AND type <> 'material'", [$id])->fetchColumn();
        if ($cid === 0) fail('That classwork no longer exists.', 404);
        needTeacher($cid, $me);
        ensureAcceptingColumn();
        q('UPDATE coursework SET accepting = ? WHERE id = ?', [empty($in['accepting']) ? 0 : 1, $id]);
        out(['ok' => true]);
    }

    case 'class_grades': {
        $me  = uid();
        $cid = n($_GET, 'class_id');
        needTeacher($cid, $me);

        $work = q(
            "SELECT id, title, due_at, max_points FROM coursework
              WHERE class_id = ? AND status = 'published' AND type <> 'material'
              ORDER BY created_at, id",
            [$cid]
        )->fetchAll();

        $students = q(
            "SELECT u.id, u.full_name, u.initials, u.avatar_url
               FROM class_members m JOIN users u ON u.id = m.user_id
              WHERE m.class_id = ? AND m.role = 'student' AND m.status = 'active'
              ORDER BY u.full_name",
            [$cid]
        )->fetchAll();

        $grades = [];
        $rows = q(
            "SELECT s.coursework_id, s.student_id, s.grade
               FROM submissions s JOIN coursework cw ON cw.id = s.coursework_id
              WHERE cw.class_id = ? AND s.grade IS NOT NULL",
            [$cid]
        )->fetchAll();
        foreach ($rows as $r) {
            $grades[(int)$r['student_id']][(int)$r['coursework_id']] = (float)$r['grade'];
        }

        out([
            'work' => array_map(function ($w) {
                return [
                    'id'     => (int)$w['id'],
                    'title'  => $w['title'],
                    'due'    => iso($w['due_at']),
                    'points' => $w['max_points'] === null ? null : (float)$w['max_points'],
                ];
            }, $work),
            'students' => array_map(function ($u) {
                return [
                    'id'       => (int)$u['id'],
                    'name'     => $u['full_name'],
                    'initials' => $u['initials'] ?: initialsOf($u['full_name']),
                ];
            }, $students),
            'grades' => (object)$grades,
        ]);
    }

    case 'add_submission_link': {
        $me  = uid();
        $id  = n($in, 'coursework_id');
        $url = s($in, 'url', 500);
        $cw  = q("SELECT class_id FROM coursework WHERE id = ? AND status = 'published' AND type <> 'material'", [$id])->fetch();
        if (!$cw) fail('Assignment not found.', 404);
        if (needMember((int)$cw['class_id'], $me) !== 'student') fail('Only students can submit work.', 403);

        $parts = filter_var($url, FILTER_VALIDATE_URL) ? parse_url($url) : false;
        if (!$parts || !in_array(strtolower($parts['scheme'] ?? ''), ['http', 'https'], true) || empty($parts['host'])) {
            fail('Enter a valid link that starts with http:// or https://');
        }

        ensureAcceptingColumn();
        if (!(int)q('SELECT accepting FROM coursework WHERE id = ?', [$id])->fetchColumn()) {
            fail('This assignment is not accepting submissions.', 403);
        }

        q('INSERT IGNORE INTO submissions (coursework_id, student_id) VALUES (?, ?)', [$id, $me]);
        $sub = q('SELECT id, status FROM submissions WHERE coursework_id = ? AND student_id = ?', [$id, $me])->fetch();
        if ($sub['status'] === 'turned_in') fail('Unsubmit your work first if you want to change what is attached.');
        $have = (int)q('SELECT COUNT(*) FROM attachments WHERE submission_id = ?', [(int)$sub['id']])->fetchColumn();
        if ($have >= MAX_SUBMISSION_FILES) fail('You can attach up to ' . MAX_SUBMISSION_FILES . ' files or links to one assignment.');

        $kind  = (($in['kind'] ?? '') === 'drive') ? 'drive' : 'link';
        $title = trim((string)($in['title'] ?? ''));
        if ($title === '') $title = preg_replace('/^www\./i', '', (string)$parts['host']);
        $title = mb_substr($title, 0, 200);

        q("INSERT INTO attachments (submission_id, kind, title, url, uploaded_by) VALUES (?, ?, ?, ?, ?)",
            [(int)$sub['id'], $kind, $title, $url, $me]);

        out(['files' => submissionFiles($id, $me)]);
    }

    case 'remove_submission_file': {
        $me  = uid();
        $id  = n($in, 'coursework_id');
        $aid = n($in, 'id');

        $row = q(
            "SELECT a.id, a.kind, a.url, s.status
               FROM attachments a JOIN submissions s ON s.id = a.submission_id
              WHERE a.id = ? AND s.coursework_id = ? AND s.student_id = ?",
            [$aid, $id, $me]
        )->fetch();
        if (!$row) fail('Attachment not found.', 404);
        if ($row['status'] === 'turned_in') fail('Unsubmit your work first if you want to change what is attached.');

        q('DELETE FROM attachments WHERE id = ?', [$aid]);
        if ($row['kind'] === 'file') {
            @unlink(UPLOAD_DIR . '/' . basename((string)$row['url']));
        }
        out(['files' => submissionFiles($id, $me)]);
    }

    case 'upload_submission': {
        $me = uid();
        $id = n($_POST, 'coursework_id');
        $cw = q("SELECT class_id FROM coursework WHERE id = ? AND status = 'published' AND type <> 'material'", [$id])->fetch();
        if (!$cw) fail('Assignment not found.', 404);
        $role = needMember((int)$cw['class_id'], $me);
        if ($role !== 'student') fail('Only students can submit work.', 403);
        ensureAcceptingColumn();
        if (!(int)q('SELECT accepting FROM coursework WHERE id = ?', [$id])->fetchColumn()) {
            fail('This assignment is not accepting submissions.', 403);
        }
        $files = readUploads();
        if (!$files) fail('Choose at least one file to upload.');
        q('INSERT IGNORE INTO submissions (coursework_id, student_id) VALUES (?, ?)', [$id, $me]);
        $subRow = q('SELECT id, status FROM submissions WHERE coursework_id = ? AND student_id = ?', [$id, $me])->fetch();
        $submissionId = (int)$subRow['id'];
        if ($subRow['status'] === 'turned_in') {
            fail('Unsubmit your work first if you want to change what is attached.');
        }
        $have = (int)q('SELECT COUNT(*) FROM attachments WHERE submission_id = ?', [$submissionId])->fetchColumn();
        if ($have + count($files) > MAX_SUBMISSION_FILES) {
            fail('You can attach up to ' . MAX_SUBMISSION_FILES . ' files or links to one assignment.');
        }
        try {
            saveSubmissionUploads($submissionId, $me, $files);
        } catch (Throwable $e) {
            error_log('[silid-aralan] ' . $e);
            fail('Your files could not be saved. ' . (DEBUG ? $e->getMessage() : 'Please try again.'), 500);
        }
        out(['files' => submissionFiles($id, $me)]);
    }

    case 'set_done': {
        $me   = uid();
        $id   = n($in, 'coursework_id');
        $done = !empty($in['done']);

        $cw = q(
            "SELECT class_id FROM coursework WHERE id = ? AND status = 'published' AND type <> 'material'",
            [$id]
        )->fetch();

        if (!$cw) {
            fail('Classwork not found.', 404);
        }

        $role = needMember((int)$cw['class_id'], $me);

        if ($role === 'teacher') {
            if ($done) {
                q('INSERT IGNORE INTO todo_checks (user_id, coursework_id) VALUES (?, ?)', [$me, $id]);
            } else {
                q('DELETE FROM todo_checks WHERE user_id = ? AND coursework_id = ?', [$me, $id]);
            }
            out(['done' => $done]);
        }

        ensureAcceptingColumn();
        if ($done && !(int)q('SELECT accepting FROM coursework WHERE id = ?', [$id])->fetchColumn()) {
            fail('This assignment is not accepting submissions.', 403);
        }

        q('INSERT IGNORE INTO submissions (coursework_id, student_id) VALUES (?, ?)', [$id, $me]);

        $status = q('SELECT status FROM submissions WHERE coursework_id = ? AND student_id = ?', [$id, $me])->fetchColumn();

        if ($done && in_array($status, ['assigned', 'reclaimed'], true)) {
            q(
                "UPDATE submissions SET status = 'turned_in', turned_in_at = NOW() WHERE coursework_id = ? AND student_id = ?",
                [$id, $me]
            );
        } elseif ($done && $status === 'returned') {
            q(
                "UPDATE submissions SET status = 'turned_in', turned_in_at = NOW(), returned_at = NULL WHERE coursework_id = ? AND student_id = ?",
                [$id, $me]
            );
        } elseif (!$done && $status === 'turned_in') {
            q(
                "UPDATE submissions SET status = 'assigned', turned_in_at = NULL WHERE coursework_id = ? AND student_id = ?",
                [$id, $me]
            );
        }

        $submission = q('SELECT status, turned_in_at FROM submissions WHERE coursework_id = ? AND student_id = ?', [$id, $me])->fetch();
        $status = $submission['status'] ?? 'assigned';

        out([
            'done' => in_array($status, ['turned_in', 'returned'], true),
            'turnedInAt' => iso($submission['turned_in_at'] ?? null),
        ]);
    }



    case 'cw_comments': {
        $me = uid();
        [$cw] = cwForMember(n($_GET, 'coursework_id'), $me);
        ensureClassworkComments();
        $rows = q(
            "SELECT c.id, c.author_id, c.body, c.created_at, u.full_name, u.initials, u.avatar_url
               FROM coursework_comments c JOIN users u ON u.id = c.author_id
              WHERE c.coursework_id = ? ORDER BY c.created_at, c.id",
            [(int)$cw['id']]
        )->fetchAll();
        out(['comments' => array_map(function ($r) use ($me) { return cwCommentRow($r, $me); }, $rows)]);
    }

    case 'cw_comment_add': {
        $me   = uid();
        $text = s($in, 'text', 2000);
        [$cw, $role] = cwForMember(n($in, 'coursework_id'), $me);
        needNotMuted((int)$cw['class_id'], $me);
        $perm = q('SELECT stream_permission FROM classes WHERE id = ?', [(int)$cw['class_id']])->fetchColumn();
        if ($role === 'student' && $perm === 'only_teachers') {
            fail('Only teachers can comment in this class.', 403);
        }
        ensureClassworkComments();
        q('INSERT INTO coursework_comments (coursework_id, author_id, body) VALUES (?, ?, ?)', [(int)$cw['id'], $me, $text]);
        $id  = (int)db()->lastInsertId();
        $row = q(
            "SELECT c.id, c.author_id, c.body, c.created_at, u.full_name, u.initials, u.avatar_url
               FROM coursework_comments c JOIN users u ON u.id = c.author_id WHERE c.id = ?",
            [$id]
        )->fetch();
        out(['comment' => cwCommentRow($row, $me)]);
    }

    case 'private_comments': {
        $me    = uid();
        $subId = privateThreadSubmission($_GET, $me);
        $rows  = q(
            "SELECT p.id, p.author_id, p.body, p.created_at, u.full_name, u.initials, u.avatar_url
               FROM private_comments p JOIN users u ON u.id = p.author_id
              WHERE p.submission_id = ? ORDER BY p.created_at, p.id",
            [$subId]
        )->fetchAll();
        out(['comments' => array_map(function ($r) use ($me) { return cwCommentRow($r, $me); }, $rows)]);
    }

    case 'private_comment_add': {
        $me    = uid();
        $text  = s($in, 'text', 2000);
        $subId = privateThreadSubmission($in, $me);
        q('INSERT INTO private_comments (submission_id, author_id, body) VALUES (?, ?, ?)', [$subId, $me, $text]);
        $id  = (int)db()->lastInsertId();
        $row = q(
            "SELECT p.id, p.author_id, p.body, p.created_at, u.full_name, u.initials, u.avatar_url
               FROM private_comments p JOIN users u ON u.id = p.author_id WHERE p.id = ?",
            [$id]
        )->fetch();
        out(['comment' => cwCommentRow($row, $me)]);
    }


    case 'add_student': {
        $me    = uid();
        $cid   = n($in, 'class_id');
        $query = s($in, 'query', 190);
        needTeacher($cid, $me);

        if (filter_var($query, FILTER_VALIDATE_EMAIL)) {
            $found = q('SELECT id, full_name FROM users WHERE email = ?', [strtolower($query)])->fetchAll();
        } else {
            $found = q('SELECT id, full_name FROM users WHERE full_name = ? LIMIT 2', [$query])->fetchAll();
        }

        if (count($found) > 1) {
            fail('More than one person has that name. Use their email address instead.');
        }
        if (!$found) {
            fail('No account found for "' . $query . '". Ask them to create a Silid-Aralan account first.', 404);
        }

        $sid = (int)$found[0]['id'];

        if (roleIn($cid, $sid) !== null) {
            fail($found[0]['full_name'] . ' is already in this class.', 409);
        }

        $m = q('SELECT 1 FROM class_members WHERE class_id = ? AND user_id = ?', [$cid, $sid])->fetchColumn();

        if ($m) {
            q(
                "UPDATE class_members SET status = 'active', role = 'student', sort_order = ? WHERE class_id = ? AND user_id = ?",
                [nextOrder($sid), $cid, $sid]
            );
        } else {
            q(
                "INSERT INTO class_members (class_id, user_id, role, sort_order) VALUES (?, ?, 'student', ?)",
                [$cid, $sid, nextOrder($sid)]
            );
        }

        out(['class' => oneClass($me, $cid)]);
    }

    case 'remove_student': {
        $me  = uid();
        $cid = n($in, 'class_id');
        $sid = n($in, 'user_id');
        needTeacher($cid, $me);

        $col     = db()->query("SHOW COLUMNS FROM class_members LIKE 'status'")->fetch();
        $newStat = ($col && stripos((string)$col['Type'], "'blocked'") !== false) ? 'blocked' : 'removed';

        q(
            "UPDATE class_members SET status = ?, is_pinned = 0 WHERE class_id = ? AND user_id = ? AND role = 'student'",
            [$newStat, $cid, $sid]
        );

        out(['class' => oneClass($me, $cid)]);
    }


    case 'mute_student': {
        $me    = uid();
        $cid   = n($in, 'class_id');
        $sid   = n($in, 'user_id');
        $muted = !empty($in['muted']) ? 1 : 0;
        needTeacher($cid, $me);
        ensureMutedColumn();

        q(
            "UPDATE class_members SET is_muted = ? WHERE class_id = ? AND user_id = ? AND role = 'student'",
            [$muted, $cid, $sid]
        );

        out(['class' => oneClass($me, $cid)]);
    }



    case 'work_students': {
        $me = uid();
        $id = n($_GET, 'coursework_id');

        $cw = q(
            "SELECT id, class_id, title, max_points FROM coursework
              WHERE id = ? AND status = 'published' AND type <> 'material'",
            [$id]
        )->fetch();

        if (!$cw) {
            fail('Classwork not found.', 404);
        }
        needTeacher((int)$cw['class_id'], $me);

        $rows = q(
            "SELECT u.id, u.full_name, u.initials, s.status, s.grade, s.turned_in_at
               FROM class_members m
               JOIN users u ON u.id = m.user_id
               LEFT JOIN submissions s ON s.coursework_id = ? AND s.student_id = u.id
              WHERE m.class_id = ? AND m.role = 'student' AND m.status = 'active'
              ORDER BY u.full_name",
            [$id, (int)$cw['class_id']]
        )->fetchAll();

        $students = [];
        foreach ($rows as $r) {
            $status = $r['status'] ?? 'assigned';
            if ($status === 'reclaimed') {
                $status = 'assigned';
            }
            $studentFiles = [];
            if (!empty($r['status'])) {
                $fileRows = q(
                    "SELECT a.id, a.title, a.url, a.kind FROM attachments a
                       JOIN submissions s ON s.id = a.submission_id
                      WHERE s.coursework_id = ? AND s.student_id = ?
                      ORDER BY a.id",
                    [$id, (int)$r['id']]
                )->fetchAll();
                $studentFiles = array_map('fileInfo', $fileRows);
            }
            $students[] = [
                'id'       => (int)$r['id'],
                'name'     => $r['full_name'],
                'initials' => $r['initials'],
                'status'   => $status,
                'grade'    => $r['grade'] === null ? null : (float)$r['grade'],
                'turnedIn' => iso($r['turned_in_at']),
                'files'    => $studentFiles,
            ];
        }

        out([
            'work' => [
                'id'     => (int)$cw['id'],
                'points' => $cw['max_points'] === null ? null : (float)$cw['max_points'],
            ],
            'students' => $students,
        ]);
    }

    case 'set_grade': {
        $me  = uid();
        $id  = n($in, 'coursework_id');
        $sid = n($in, 'student_id');

        $cw = q(
            "SELECT class_id, max_points FROM coursework
              WHERE id = ? AND status = 'published' AND type <> 'material'",
            [$id]
        )->fetch();

        if (!$cw) {
            fail('Classwork not found.', 404);
        }
        needTeacher((int)$cw['class_id'], $me);

        if (roleIn((int)$cw['class_id'], $sid) !== 'student') {
            fail('That student is not in this class.', 404);
        }

        $raw = $in['grade'] ?? null;

        if ($raw === null || $raw === '') {
            $grade = null;
        } elseif (is_numeric($raw)) {
            $grade = round((float)$raw, 2);
            if ($grade < 0) {
                fail('The grade cannot be negative.');
            }
            if ($cw['max_points'] !== null && $grade > (float)$cw['max_points']) {
                fail('The grade cannot be more than ' . (float)$cw['max_points'] . ' points.');
            }
        } else {
            fail('The grade must be a number.');
        }

        q('INSERT IGNORE INTO submissions (coursework_id, student_id) VALUES (?, ?)', [$id, $sid]);
        q('UPDATE submissions SET grade = ? WHERE coursework_id = ? AND student_id = ?', [$grade, $id, $sid]);

        $st = (string)q(
            'SELECT status FROM submissions WHERE coursework_id = ? AND student_id = ?',
            [$id, $sid]
        )->fetchColumn();

        if ($st === 'reclaimed') {
            $st = 'assigned';
        }
        out(['grade' => $grade, 'status' => $st]);
    }

    case 'set_points': {
        $me = uid();
        $id = n($in, 'coursework_id');

        $cw = q(
            "SELECT class_id FROM coursework
              WHERE id = ? AND status = 'published' AND type <> 'material'",
            [$id]
        )->fetch();

        if (!$cw) {
            fail('Classwork not found.', 404);
        }
        needTeacher((int)$cw['class_id'], $me);

        $raw = $in['points'] ?? null;

        if ($raw === null || $raw === '') {
            $pts = null;
        } elseif (is_numeric($raw)) {
            $pts = round((float)$raw, 2);
            if ($pts < 0 || $pts > 1000) {
                fail('Points must be between 0 and 1000.');
            }
        } else {
            fail('Points must be a number.');
        }

        if ($pts !== null) {
            $over = (int)q(
                'SELECT COUNT(*) FROM submissions WHERE coursework_id = ? AND grade > ?',
                [$id, $pts]
            )->fetchColumn();

            if ($over > 0) {
                fail('Some students already have grades above ' . $pts . ' points. Change those grades first.');
            }
        }

        q('UPDATE coursework SET max_points = ? WHERE id = ?', [$pts, $id]);

        out(['points' => $pts]);
    }

    case 'return_work': {
        $me = uid();
        $id = n($in, 'coursework_id');

        $cw = q(
            "SELECT class_id FROM coursework
              WHERE id = ? AND status = 'published' AND type <> 'material'",
            [$id]
        )->fetch();

        if (!$cw) {
            fail('Classwork not found.', 404);
        }
        needTeacher((int)$cw['class_id'], $me);

        $ids = array_values(array_unique(array_filter(array_map('intval', (array)($in['student_ids'] ?? [])))));

        if (!$ids) {
            fail('Select at least one student.');
        }

        $ok = [];
        foreach ($ids as $sid) {
            if (roleIn((int)$cw['class_id'], $sid) === 'student') {
                q('INSERT IGNORE INTO submissions (coursework_id, student_id) VALUES (?, ?)', [$id, $sid]);
                $ok[] = $sid;
            }
        }

        if (!$ok) {
            fail('Select at least one student.');
        }

        $marks = implode(',', array_fill(0, count($ok), '?'));
        $st = q(
            "UPDATE submissions SET status = 'returned', returned_at = NOW()
              WHERE coursework_id = ? AND status <> 'returned' AND student_id IN ($marks)",
            array_merge([$id], $ok)
        );

        out(['returned' => $st->rowCount()]);
    }



    case 'att_start': {
        $me    = uid();
        $cid   = n($in, 'class_id');
        $date  = s($in, 'date', 10, false);
        $topic = s($in, 'topic', 200, false);
        needTeacher($cid, $me);

        if ($date === '') {
            $date = date('Y-m-d');
        }

        $parts = explode('-', $date);

        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || !checkdate((int)$parts[1], (int)$parts[2], (int)$parts[0])) {
            fail('That date is not valid.');
        }

        $sess = q('SELECT id, topic FROM attendance_sessions WHERE class_id = ? AND session_date = ?', [$cid, $date])->fetch();

        if ($sess) {
            $sid = (int)$sess['id'];

            if ($topic !== '' && ($sess['topic'] === null || $sess['topic'] === '')) {
                q('UPDATE attendance_sessions SET topic = ? WHERE id = ?', [$topic, $sid]);
            }
        } else {
            q(
                'INSERT INTO attendance_sessions (class_id, session_date, topic, created_by) VALUES (?, ?, ?, ?)',
                [$cid, $date, $topic !== '' ? $topic : null, $me]
            );
            $sid = (int)db()->lastInsertId();

            q(
                "INSERT INTO attendance_records (session_id, student_id, status)
                 SELECT ?, user_id, 'present' FROM class_members
                  WHERE class_id = ? AND role = 'student' AND status = 'active'",
                [$sid, $cid]
            );
        }

        out(['session_id' => $sid, 'class' => oneClass($me, $cid)]);
    }

    case 'att_set': {
        $me      = uid();
        $sid     = n($in, 'session_id');
        $student = n($in, 'student_id');
        $status  = is_string($in['status'] ?? null) ? $in['status'] : '';

        if (!in_array($status, ATT_STATUSES, true)) {
            fail('That attendance status is not valid.');
        }

        $cid = q('SELECT class_id FROM attendance_sessions WHERE id = ?', [$sid])->fetchColumn();

        if ($cid === false) {
            fail('Attendance session not found.', 404);
        }

        needTeacher((int)$cid, $me);

        $isStudent = q(
            "SELECT 1 FROM class_members WHERE class_id = ? AND user_id = ? AND role = 'student' AND status = 'active'",
            [(int)$cid, $student]
        )->fetchColumn();

        if (!$isStudent) {
            fail('That person is not a student in this class.');
        }

        q(
            'INSERT INTO attendance_records (session_id, student_id, status) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE status = VALUES(status)',
            [$sid, $student, $status]
        );
        out();
    }

    case 'att_all': {
        $me     = uid();
        $sid    = n($in, 'session_id');
        $status = is_string($in['status'] ?? null) ? $in['status'] : '';

        if (!in_array($status, ATT_STATUSES, true)) {
            fail('That attendance status is not valid.');
        }

        $cid = q('SELECT class_id FROM attendance_sessions WHERE id = ?', [$sid])->fetchColumn();

        if ($cid === false) {
            fail('Attendance session not found.', 404);
        }

        needTeacher((int)$cid, $me);

        q(
            "INSERT INTO attendance_records (session_id, student_id, status)
             SELECT ?, user_id, ? FROM class_members
              WHERE class_id = ? AND role = 'student' AND status = 'active'
             ON DUPLICATE KEY UPDATE status = VALUES(status)",
            [$sid, $status, (int)$cid]
        );
        out();
    }

    case 'att_delete': {
        $me  = uid();
        $sid = n($in, 'session_id');

        $cid = q('SELECT class_id FROM attendance_sessions WHERE id = ?', [$sid])->fetchColumn();

        if ($cid === false) {
            fail('Attendance session not found.', 404);
        }

        needTeacher((int)$cid, $me);

        q('DELETE FROM attendance_sessions WHERE id = ?', [$sid]);
        out();
    }



    case 'save_prefs': {
        $me    = uid();
        $prefs = $in['prefs'] ?? null;

        if (!is_array($prefs)) {
            fail('Missing prefs.');
        }

        $cols = [];
        $vals = [];

        foreach (PREF_KEYS as $appKey => $column) {
            if (array_key_exists($appKey, $prefs)) {
                $cols[] = $column;
                $vals[] = empty($prefs[$appKey]) ? 0 : 1;
            }
        }

        if ($cols) {
            $names  = implode(', ', $cols);
            $marks  = implode(', ', array_fill(0, count($cols), '?'));
            $update = implode(', ', array_map(function ($c) { return "$c = VALUES($c)"; }, $cols));

            q(
                "INSERT INTO user_preferences (user_id, $names) VALUES (?, $marks)
                 ON DUPLICATE KEY UPDATE $update",
                array_merge([$me], $vals)
            );
        }

        if (isset($prefs['cls']) && is_array($prefs['cls'])) {
            foreach ($prefs['cls'] as $classId => $enabled) {
                if (!ctype_digit((string)$classId) || roleIn((int)$classId, $me) === null) {
                    continue;
                }

                q(
                    'INSERT INTO class_notification_prefs (user_id, class_id, enabled) VALUES (?, ?, ?)
                     ON DUPLICATE KEY UPDATE enabled = VALUES(enabled)',
                    [$me, (int)$classId, empty($enabled) ? 0 : 1]
                );
            }
        }

        out();
    }


    case 'save_theme': {
        $me    = uid();
        $theme = $in['theme'] ?? '';

        if (!is_string($theme) || !in_array($theme, THEME_IDS, true)) {
            fail('Unknown theme.');
        }

        ensureThemeColumn();

        q(
            'INSERT INTO user_preferences (user_id, theme) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE theme = VALUES(theme)',
            [$me, $theme]
        );

        out(['theme' => $theme]);
    }


    case 'file': {
        $me = uid();
        $id = n($_GET, 'id');

        $a = q(
            "SELECT a.title, a.url, a.submission_id, s.student_id AS sub_student,
                    COALESCE(p.class_id, direct_cw.class_id, submission_cw.class_id) AS class_id
               FROM attachments a
               LEFT JOIN posts p ON p.id = a.post_id
               LEFT JOIN coursework direct_cw ON direct_cw.id = a.coursework_id
               LEFT JOIN submissions s ON s.id = a.submission_id
               LEFT JOIN coursework submission_cw ON submission_cw.id = s.coursework_id
              WHERE a.id = ? AND a.kind = 'file'",
            [$id]
        )->fetch();

        if (!$a) {
            fail('File not found.', 404);
        }

        $fileRole = needMember((int)$a['class_id'], $me);

        if ($a['submission_id'] !== null && $fileRole !== 'teacher' && (int)$a['sub_student'] !== $me) {
            fail('File not found.', 404);
        }

        $path = UPLOAD_DIR . '/' . basename((string)$a['url']);

        if (!is_file($path)) {
            fail('This file is no longer on the server.', 404);
        }

        $inline = empty($_GET['dl']) ? (INLINE_TYPES[fileExt((string)$a['url'])] ?? null) : null;
        $ascii  = trim((string)preg_replace('/[^A-Za-z0-9._-]+/', '_', (string)$a['title']), '_') ?: 'file';

        session_write_close();

        header('Content-Type: ' . ($inline ?? 'application/octet-stream'));
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: private, max-age=3600');
        header('Content-Disposition: ' . ($inline ? 'inline' : 'attachment')
            . '; filename="' . $ascii . '"; filename*=UTF-8\'\'' . rawurlencode((string)$a['title']));
        header('Content-Length: ' . filesize($path));

        readfile($path);
        exit;
    }

    default:
        fail('Unknown action.', 404);
}