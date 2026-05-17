<?php
require_once '../includes/db.php';
require_once '../includes/helpers.php';

header('Content-Type: application/json');
$method = $_SERVER['REQUEST_METHOD'];
$input  = json_decode(file_get_contents('php://input'), true) ?? [];
$action = $_GET['action'] ?? '';
$user   = requireAuth();
$db     = getDB();
$uid    = $user['id'];

function getCart($db, $uid) {
    $s = $db->prepare("
        SELECT c.id, c.quantity, c.product_id,
               p.name, p.slug, p.price, p.compare_price, p.stock, p.images
        FROM cart c JOIN products p ON c.product_id = p.id
        WHERE c.user_id = ? ORDER BY c.added_at DESC");
    $s->execute([$uid]);
    $items = $s->fetchAll();
    foreach ($items as &$i) {
        $imgs = json_decode($i['images'] ?? '[]', true);
        $i['image']    = $imgs[0] ?? '';
        $i['subtotal'] = round($i['price'] * $i['quantity'], 2);
        unset($i['images']);
    }
    $subtotal = array_sum(array_column($items, 'subtotal'));
    $shipping  = $subtotal > 50 ? 0 : 9.99;
    $tax       = round($subtotal * 0.08, 2);
    $total     = round($subtotal + $shipping + $tax, 2);
    return ['items' => $items, 'count' => count($items), 'subtotal' => $subtotal, 'shipping' => $shipping, 'tax' => $tax, 'total' => $total];
}

// GET CART
if ($method === 'GET') jsonOk(getCart($db, $uid));

// ADD TO CART
if ($method === 'POST' && $action === 'add') {
    $pid = intval($input['product_id'] ?? 0);
    $qty = max(1, intval($input['quantity'] ?? 1));
    if (!$pid) jsonErr('Product ID required');

    // Check stock
    $s = $db->prepare("SELECT stock FROM products WHERE id=? AND is_active=1"); $s->execute([$pid]); $prod = $s->fetch();
    if (!$prod) jsonErr('Product not found');
    if ($prod['stock'] < 1) jsonErr('Out of stock');

    // Upsert
    $db->prepare("INSERT INTO cart (user_id,product_id,quantity) VALUES (?,?,?) ON DUPLICATE KEY UPDATE quantity = LEAST(quantity + ?, ?)")
       ->execute([$uid,$pid,$qty,$qty,$prod['stock']]);

    jsonOk(['success' => true, 'cart' => getCart($db, $uid)]);
}

// UPDATE QUANTITY
if ($method === 'POST' && $action === 'update') {
    $pid = intval($input['product_id'] ?? 0);
    $qty = intval($input['quantity'] ?? 1);
    if ($qty < 1) {
        $db->prepare("DELETE FROM cart WHERE user_id=? AND product_id=?")->execute([$uid,$pid]);
    } else {
        $db->prepare("UPDATE cart SET quantity=? WHERE user_id=? AND product_id=?")->execute([$qty,$uid,$pid]);
    }
    jsonOk(['success' => true, 'cart' => getCart($db, $uid)]);
}

// REMOVE ITEM
if ($method === 'POST' && $action === 'remove') {
    $pid = intval($input['product_id'] ?? 0);
    $db->prepare("DELETE FROM cart WHERE user_id=? AND product_id=?")->execute([$uid,$pid]);
    jsonOk(['success' => true, 'cart' => getCart($db, $uid)]);
}

// CLEAR CART
if ($method === 'POST' && $action === 'clear') {
    $db->prepare("DELETE FROM cart WHERE user_id=?")->execute([$uid]);
    jsonOk(['success' => true, 'cart' => getCart($db, $uid)]);
}

jsonErr('Invalid action', 400);
