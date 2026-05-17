<?php
require_once '../includes/db.php';
require_once '../includes/helpers.php';

header('Content-Type: application/json');
$method   = $_SERVER['REQUEST_METHOD'];
$input    = json_decode(file_get_contents('php://input'), true) ?? [];
$endpoint = $_GET['endpoint'] ?? '';
$db       = getDB();

// ─── CATEGORIES ───────────────────────────────────────────────────────
if ($endpoint === 'categories') {
    $s = $db->query("SELECT c.*, COUNT(p.id) as product_count FROM categories c LEFT JOIN products p ON p.category_id = c.id AND p.is_active=1 GROUP BY c.id ORDER BY c.name");
    jsonOk($s->fetchAll());
}

// ─── WISHLIST ─────────────────────────────────────────────────────────
if ($endpoint === 'wishlist') {
    $user = requireAuth(); $uid = $user['id'];

    if ($method === 'GET') {
        $s = $db->prepare("SELECT w.id, w.product_id, p.name, p.slug, p.price, p.compare_price, p.images, p.rating FROM wishlist w JOIN products p ON w.product_id=p.id WHERE w.user_id=? ORDER BY w.added_at DESC");
        $s->execute([$uid]);
        $items = $s->fetchAll();
        foreach ($items as &$i) { $imgs = json_decode($i['images']??'[]',true); $i['image']=$imgs[0]??''; unset($i['images']); }
        jsonOk($items);
    }

    if ($method === 'POST') {
        $pid = intval($input['product_id'] ?? 0);
        if (!$pid) jsonErr('Product ID required');
        $s = $db->prepare("SELECT id FROM wishlist WHERE user_id=? AND product_id=?"); $s->execute([$uid,$pid]); $exists = $s->fetch();
        if ($exists) { $db->prepare("DELETE FROM wishlist WHERE user_id=? AND product_id=?")->execute([$uid,$pid]); jsonOk(['action'=>'removed']); }
        else { $db->prepare("INSERT INTO wishlist (user_id,product_id) VALUES (?,?)")->execute([$uid,$pid]); jsonOk(['action'=>'added']); }
    }

    jsonErr('Method not allowed', 405);
}

// ─── ORDERS ───────────────────────────────────────────────────────────
if ($endpoint === 'orders') {
    $user = requireAuth(); $uid = $user['id'];

    // GET my orders
    if ($method === 'GET' && empty($_GET['id'])) {
        $s = $db->prepare("SELECT id,order_number,status,total,payment_status,created_at FROM orders WHERE user_id=? ORDER BY created_at DESC");
        $s->execute([$uid]);
        jsonOk($s->fetchAll());
    }

    // GET single order
    if ($method === 'GET' && !empty($_GET['id'])) {
        $s = $db->prepare("SELECT * FROM orders WHERE id=? AND user_id=?"); $s->execute([intval($_GET['id']),$uid]); $o = $s->fetch();
        if (!$o) jsonErr('Order not found',404);
        $si = $db->prepare("SELECT oi.*, p.images FROM order_items oi LEFT JOIN products p ON oi.product_id=p.id WHERE oi.order_id=?"); $si->execute([$o['id']]);
        $o['items'] = $si->fetchAll();
        foreach ($o['items'] as &$i) { $imgs=json_decode($i['images']??'[]',true); $i['image']=$imgs[0]??''; unset($i['images']); }
        jsonOk($o);
    }

    // PLACE ORDER (checkout)
    if ($method === 'POST') {
        // Get cart
        $sc = $db->prepare("SELECT c.*,p.name,p.price,p.stock,p.images FROM cart c JOIN products p ON c.product_id=p.id WHERE c.user_id=?"); $sc->execute([$uid]); $cartItems = $sc->fetchAll();
        if (!$cartItems) jsonErr('Cart is empty');

        $subtotal = 0;
        foreach ($cartItems as $ci) $subtotal += $ci['price'] * $ci['quantity'];
        $shipping = $subtotal > 50 ? 0 : 9.99;
        $tax      = round($subtotal * 0.08, 2);
        $total    = round($subtotal + $shipping + $tax, 2);
        $orderNum = 'SHF-' . strtoupper(substr(uniqid(), -8));

        $db->prepare("INSERT INTO orders (order_number,user_id,status,subtotal,shipping,tax,total,payment_method,ship_name,ship_email,ship_phone,ship_address,ship_city,ship_country,notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
           ->execute([$orderNum,$uid,'pending',$subtotal,$shipping,$tax,$total,$input['payment_method']??'cod',$input['name']??$user['name'],$input['email']??$user['email'],$input['phone']??'',$input['address']??'',$input['city']??'',$input['country']??'',$input['notes']??'']);

        $oid = $db->lastInsertId();
        $si  = $db->prepare("INSERT INTO order_items (order_id,product_id,name,price,quantity) VALUES (?,?,?,?,?)");
        foreach ($cartItems as $ci) { $si->execute([$oid,$ci['product_id'],$ci['name'],$ci['price'],$ci['quantity']]); $db->prepare("UPDATE products SET stock=stock-? WHERE id=?")->execute([$ci['quantity'],$ci['product_id']]); }
        $db->prepare("DELETE FROM cart WHERE user_id=?")->execute([$uid]);

        jsonOk(['success'=>true,'order_number'=>$orderNum,'order_id'=>$oid,'total'=>$total], 201);
    }

    jsonErr('Method not allowed', 405);
}

// ─── REVIEWS ──────────────────────────────────────────────────────────
if ($endpoint === 'reviews') {
    if ($method === 'POST') {
        $user = requireAuth(); $uid = $user['id'];
        $pid  = intval($input['product_id'] ?? 0);
        $rat  = max(1, min(5, intval($input['rating'] ?? 5)));
        $com  = trim($input['comment'] ?? '');
        if (!$pid || !$com) jsonErr('Product and comment required');
        $db->prepare("INSERT INTO reviews (product_id,user_id,name,rating,comment) VALUES (?,?,?,?,?)")->execute([$pid,$uid,$user['name'],$rat,$com]);
        // Update product rating
        $db->prepare("UPDATE products p SET rating=(SELECT AVG(rating) FROM reviews WHERE product_id=p.id), review_count=(SELECT COUNT(*) FROM reviews WHERE product_id=p.id) WHERE p.id=?")->execute([$pid]);
        jsonOk(['success' => true]);
    }
    jsonErr('Method not allowed', 405);
}

// ─── ADMIN: ALL ORDERS ────────────────────────────────────────────────
if ($endpoint === 'admin-orders') {
    requireAdmin();
    if ($method === 'GET') {
        $s = $db->query("SELECT o.*,u.name as customer_name FROM orders o LEFT JOIN users u ON o.user_id=u.id ORDER BY o.created_at DESC LIMIT 100");
        jsonOk($s->fetchAll());
    }
    if ($method === 'PUT') {
        $oid = intval($_GET['id']??0);
        $db->prepare("UPDATE orders SET status=? WHERE id=?")->execute([$input['status']??'pending',$oid]);
        jsonOk(['success'=>true]);
    }
    jsonErr('Method not allowed', 405);
}

// ─── ADMIN: STATS ─────────────────────────────────────────────────────
if ($endpoint === 'admin-stats') {
    requireAdmin();
    $revenue  = $db->query("SELECT COALESCE(SUM(total),0) FROM orders WHERE status!='cancelled'")->fetchColumn();
    $orders   = $db->query("SELECT COUNT(*) FROM orders")->fetchColumn();
    $products = $db->query("SELECT COUNT(*) FROM products WHERE is_active=1")->fetchColumn();
    $users    = $db->query("SELECT COUNT(*) FROM users WHERE role='customer'")->fetchColumn();
    $recent   = $db->query("SELECT o.order_number,o.total,o.status,o.created_at,u.name as customer FROM orders o LEFT JOIN users u ON o.user_id=u.id ORDER BY o.created_at DESC LIMIT 5")->fetchAll();
    $topProds = $db->query("SELECT p.name,SUM(oi.quantity) as sold FROM order_items oi JOIN products p ON oi.product_id=p.id GROUP BY p.id ORDER BY sold DESC LIMIT 5")->fetchAll();
    jsonOk(compact('revenue','orders','products','users','recent','topProds'));
}

jsonErr('Endpoint not found', 404);
