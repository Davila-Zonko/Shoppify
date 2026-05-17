<?php
session_start();

function requireAuth() {
    if (!isset($_SESSION['user'])) {
        http_response_code(401);
        die(json_encode(['error' => 'Please log in to continue']));
    }
    return $_SESSION['user'];
}

function requireAdmin() {
    $u = requireAuth();
    if ($u['role'] !== 'admin') {
        http_response_code(403);
        die(json_encode(['error' => 'Admin access required']));
    }
    return $u;
}

function getUser() { return $_SESSION['user'] ?? null; }

function jsonOk($data, $code = 200) {
    http_response_code($code);
    header('Content-Type: application/json');
    echo json_encode($data);
    exit;
}

function jsonErr($msg, $code = 400) {
    jsonOk(['error' => $msg], $code);
}

function slugify($str) {
    $str = strtolower(trim($str));
    $str = preg_replace('/[^a-z0-9-]/', '-', $str);
    return preg_replace('/-+/', '-', $str);
}

function fmtPrice($n) { return '$' . number_format($n, 2); }
