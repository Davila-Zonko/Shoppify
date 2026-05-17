<?php
require_once '../includes/db.php';
require_once '../includes/helpers.php';

header('Content-Type: application/json');
$method = $_SERVER['REQUEST_METHOD'];
$input  = json_decode(file_get_contents('php://input'), true) ?? [];
$action = $_GET['action'] ?? '';

// LOGIN
if ($action === 'login' && $method === 'POST') {
    $email = trim($input['email'] ?? '');
    $pass  = $input['password'] ?? '';
    if (!$email || !$pass) jsonErr('Email and password required');
    $db = getDB();
    $s  = $db->prepare("SELECT * FROM users WHERE email = ?");
    $s->execute([$email]);
    $u = $s->fetch();
    if (!$u || !password_verify($pass, $u['password'])) jsonErr('Invalid email or password', 401);
    unset($u['password']);
    $_SESSION['user'] = $u;
    jsonOk(['success' => true, 'user' => $u]);
}

// REGISTER
if ($action === 'register' && $method === 'POST') {
    $name    = trim($input['name'] ?? '');
    $email   = trim($input['email'] ?? '');
    $pass    = $input['password'] ?? '';
    $confirm = $input['confirm'] ?? '';
    if (!$name || !$email || !$pass) jsonErr('All fields required');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) jsonErr('Invalid email');
    if (strlen($pass) < 6) jsonErr('Password must be at least 6 characters');
    if ($pass !== $confirm) jsonErr('Passwords do not match');
    $db = getDB();
    $s  = $db->prepare("SELECT id FROM users WHERE email = ?");
    $s->execute([$email]);
    if ($s->fetch()) jsonErr('Email already registered');
    $avatars = ['🛍️','👤','🧑‍💼','👩‍💼','🧑‍💻','👨‍💻'];
    $db->prepare("INSERT INTO users (name, email, password, avatar) VALUES (?,?,?,?)")
       ->execute([$name, $email, password_hash($pass, PASSWORD_DEFAULT), $avatars[array_rand($avatars)]]);
    $id = $db->lastInsertId();
    $s = $db->prepare("SELECT * FROM users WHERE id = ?"); $s->execute([$id]); $u = $s->fetch();
    unset($u['password']);
    $_SESSION['user'] = $u;
    jsonOk(['success' => true, 'user' => $u], 201);
}

// LOGOUT
if ($action === 'logout' && $method === 'POST') {
    session_destroy();
    jsonOk(['success' => true]);
}

// ME
if ($action === 'me') {
    $u = getUser();
    if (!$u) jsonErr('Not authenticated', 401);
    jsonOk(['user' => $u]);
}

// UPDATE PROFILE
if ($action === 'update-profile' && $method === 'POST') {
    $u = requireAuth();
    $db = getDB();
    $db->prepare("UPDATE users SET name=?, phone=?, address=?, city=?, country=? WHERE id=?")
       ->execute([trim($input['name']??$u['name']), $input['phone']??'', $input['address']??'', $input['city']??'', $input['country']??'', $u['id']]);
    $s = $db->prepare("SELECT * FROM users WHERE id = ?"); $s->execute([$u['id']]); $updated = $s->fetch();
    unset($updated['password']);
    $_SESSION['user'] = $updated;
    jsonOk(['success' => true, 'user' => $updated]);
}

// FORGOT PASSWORD
if ($action === 'forgot' && $method === 'POST') {
    $email = trim($input['email'] ?? '');
    if (!$email) jsonErr('Email required');
    $db = getDB(); $s = $db->prepare("SELECT id,name FROM users WHERE email=?"); $s->execute([$email]); $u = $s->fetch();
    if ($u) {
        $db->prepare("DELETE FROM password_resets WHERE email=?")->execute([$email]);
        $token = bin2hex(random_bytes(32));
        $db->prepare("INSERT INTO password_resets (email,token,expires_at) VALUES (?,?,?)")->execute([$email,$token,date('Y-m-d H:i:s',strtotime('+1 hour'))]);
        // In production, send email here
    }
    jsonOk(['success' => true, 'message' => 'If that email exists, a reset link has been sent.']);
}

// RESET PASSWORD
if ($action === 'reset' && $method === 'POST') {
    $token = trim($input['token']??''); $pass = $input['password']??''; $confirm = $input['confirm']??'';
    if (!$token||!$pass||!$confirm) jsonErr('All fields required');
    if ($pass !== $confirm) jsonErr('Passwords do not match');
    if (strlen($pass) < 6) jsonErr('Min 6 characters');
    $db = getDB(); $s = $db->prepare("SELECT * FROM password_resets WHERE token=? AND expires_at>NOW()"); $s->execute([$token]); $r = $s->fetch();
    if (!$r) jsonErr('Invalid or expired link');
    $db->prepare("UPDATE users SET password=? WHERE email=?")->execute([password_hash($pass,PASSWORD_DEFAULT),$r['email']]);
    $db->prepare("DELETE FROM password_resets WHERE token=?")->execute([$token]);
    jsonOk(['success' => true, 'message' => 'Password updated! You can now log in.']);
}

jsonErr('Invalid action', 404);
