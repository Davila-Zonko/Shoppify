<?php
require_once '../includes/db.php';
require_once '../includes/helpers.php';

header('Content-Type: application/json');
$method = $_SERVER['REQUEST_METHOD'];
$input  = json_decode(file_get_contents('php://input'), true) ?? [];
$id     = intval($_GET['id'] ?? 0);
$slug   = $_GET['slug'] ?? '';
$db     = getDB();

// GET ALL / FILTERED
if ($method === 'GET' && !$id && !$slug) {
    $where = ["p.is_active = 1"];
    $vals  = [];

    if (!empty($_GET['category'])) { $where[] = "c.slug = ?"; $vals[] = $_GET['category']; }
    if (!empty($_GET['q']))        { $where[] = "(p.name LIKE ? OR p.description LIKE ?)"; $vals[] = "%{$_GET['q']}%"; $vals[] = "%{$_GET['q']}%"; }
    if (!empty($_GET['featured'])) { $where[] = "p.is_featured = 1"; }
    if (!empty($_GET['min']))      { $where[] = "p.price >= ?"; $vals[] = floatval($_GET['min']); }
    if (!empty($_GET['max']))      { $where[] = "p.price <= ?"; $vals[] = floatval($_GET['max']); }

    $orderMap = ['price_asc'=>'p.price ASC','price_desc'=>'p.price DESC','newest'=>'p.created_at DESC','rating'=>'p.rating DESC','name'=>'p.name ASC'];
    $order = $orderMap[$_GET['sort'] ?? ''] ?? 'p.is_featured DESC, p.created_at DESC';

    $limit  = intval($_GET['limit'] ?? 20);
    $offset = intval($_GET['offset'] ?? 0);

    $wSQL  = $where ? 'WHERE ' . implode(' AND ', $where) : '';
    $stmt  = $db->prepare("SELECT p.*, c.name as category_name, c.slug as category_slug FROM products p LEFT JOIN categories c ON p.category_id = c.id $wSQL ORDER BY $order LIMIT $limit OFFSET $offset");
    $stmt->execute($vals);
    $products = $stmt->fetchAll();

    foreach ($products as &$p) {
        $p['images'] = json_decode($p['images'] ?? '[]', true) ?: [];
        $p['discount'] = $p['compare_price'] && $p['compare_price'] > $p['price']
            ? round((1 - $p['price']/$p['compare_price']) * 100) : 0;
    }

    // Total count
    $cStmt = $db->prepare("SELECT COUNT(*) FROM products p LEFT JOIN categories c ON p.category_id = c.id $wSQL");
    $cStmt->execute($vals);
    $total = $cStmt->fetchColumn();

    jsonOk(['products' => $products, 'total' => $total]);
}

// GET BY ID OR SLUG
if ($method === 'GET' && ($id || $slug)) {
    $field = $id ? 'p.id' : 'p.slug';
    $val   = $id ?: $slug;
    $stmt  = $db->prepare("SELECT p.*, c.name as category_name, c.slug as category_slug FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE $field = ?");
    $stmt->execute([$val]);
    $p = $stmt->fetch();
    if (!$p) jsonErr('Product not found', 404);
    $p['images'] = json_decode($p['images'] ?? '[]', true) ?: [];
    $p['discount'] = $p['compare_price'] && $p['compare_price'] > $p['price']
        ? round((1 - $p['price']/$p['compare_price']) * 100) : 0;

    // Get reviews
    $rStmt = $db->prepare("SELECT r.*, u.avatar FROM reviews r LEFT JOIN users u ON r.user_id = u.id WHERE r.product_id = ? ORDER BY r.created_at DESC LIMIT 10");
    $rStmt->execute([$p['id']]);
    $p['reviews'] = $rStmt->fetchAll();

    // Related products
    $relStmt = $db->prepare("SELECT id, name, slug, price, compare_price, images, rating FROM products WHERE category_id = ? AND id != ? AND is_active = 1 LIMIT 4");
    $relStmt->execute([$p['category_id'], $p['id']]);
    $related = $relStmt->fetchAll();
    foreach ($related as &$r) { $r['images'] = json_decode($r['images'] ?? '[]', true) ?: []; }
    $p['related'] = $related;

    jsonOk($p);
}

// ADMIN: CREATE
if ($method === 'POST') {
    requireAdmin();
    $name  = trim($input['name'] ?? '');
    $price = floatval($input['price'] ?? 0);
    if (!$name || $price <= 0) jsonErr('Name and price required');
    $slug = slugify($name) . '-' . substr(uniqid(), -4);
    $stmt = $db->prepare("INSERT INTO products (name,slug,description,price,compare_price,stock,category_id,images,is_featured) VALUES (?,?,?,?,?,?,?,?,?)");
    $stmt->execute([$name,$slug,$input['description']??'',$price,$input['compare_price']??null,intval($input['stock']??0),$input['category_id']??null,json_encode($input['images']??[]),intval($input['is_featured']??0)]);
    $newId = $db->lastInsertId();
    $s = $db->prepare("SELECT * FROM products WHERE id=?"); $s->execute([$newId]); $prod = $s->fetch();
    $prod['images'] = json_decode($prod['images'], true);
    jsonOk($prod, 201);
}

// ADMIN: UPDATE
if ($method === 'PUT' && $id) {
    requireAdmin();
    $fields = []; $vals = [];
    foreach (['name','description','price','compare_price','stock','category_id','is_featured','is_active'] as $f) {
        if (array_key_exists($f, $input)) { $fields[] = "$f=?"; $vals[] = $input[$f]; }
    }
    if (isset($input['images'])) { $fields[] = "images=?"; $vals[] = json_encode($input['images']); }
    if (!$fields) jsonErr('Nothing to update');
    $vals[] = $id;
    $db->prepare("UPDATE products SET ".implode(',',$fields)." WHERE id=?")->execute($vals);
    jsonOk(['success' => true]);
}

// ADMIN: DELETE
if ($method === 'DELETE' && $id) {
    requireAdmin();
    $db->prepare("DELETE FROM products WHERE id=?")->execute([$id]);
    jsonOk(['success' => true]);
}

jsonErr('Invalid', 404);
