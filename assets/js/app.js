// ─── STATE ────────────────────────────────────────────────────────────
let currentUser = null;
let cart = { items:[], count:0, subtotal:0, shipping:0, tax:0, total:0 };
let wishlistIds = new Set();
let shopState = { category:'', q:'', sort:'', min:'', max:'', offset:0, limit:20, total:0 };
let currentProduct = null;
let selectedQty = 1;
let selectedRating = 5;

// ─── API ──────────────────────────────────────────────────────────────
async function api(url, opts = {}) {
  try {
    const res  = await fetch(url, { headers:{'Content-Type':'application/json'}, ...opts });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  } catch(e) { toast(e.message,'err'); throw e; }
}

// ─── INIT ─────────────────────────────────────────────────────────────
async function init() {
  await checkSession();
  loadHomeData();

  // Handle URL params for reset token
  const p = new URLSearchParams(window.location.search);
  if (p.get('action')==='reset' && p.get('token')) {
    // For simplicity, redirect to forgot page with instructions
    showAuth('forgot');
  }
}

async function checkSession() {
  try {
    const d = await api('api/auth.php?action=me');
    setUser(d.user);
    loadCart();
    loadWishlistIds();
  } catch(e) { /* not logged in */ }
}

function setUser(user) {
  currentUser = user;
  document.getElementById('nav-avatar').textContent = user.avatar || '👤';
  document.getElementById('um-name').textContent = 'Hello, ' + user.name.split(' ')[0] + '!';
  document.getElementById('user-menu-guest').style.display = 'none';
  document.getElementById('user-menu-auth').style.display  = 'block';
  // Prefill checkout
  document.getElementById('co-name').value    = user.name    || '';
  document.getElementById('co-email').value   = user.email   || '';
  document.getElementById('co-phone').value   = user.phone   || '';
  document.getElementById('co-address').value = user.address || '';
  document.getElementById('co-city').value    = user.city    || '';
  document.getElementById('co-country').value = user.country || '';
  // Prefill account
  document.getElementById('acc-name').value    = user.name    || '';
  document.getElementById('acc-phone').value   = user.phone   || '';
  document.getElementById('acc-address').value = user.address || '';
  document.getElementById('acc-city').value    = user.city    || '';
  document.getElementById('acc-country').value = user.country || '';
}

// ─── AUTH ─────────────────────────────────────────────────────────────
function showAuth(panel) {
  document.querySelectorAll('#auth-modal > div').forEach(d=>d.style.display='none');
  document.getElementById('auth-' + panel).style.display = 'block';
  document.querySelectorAll('.err,.ok').forEach(el=>{el.style.display='none';el.textContent='';});
  document.getElementById('auth-overlay').classList.add('open');
  document.getElementById('auth-modal').style.display = 'block';
}
function closeAuth() {
  document.getElementById('auth-overlay').classList.remove('open');
  document.getElementById('auth-modal').style.display = 'none';
}

function setErr(id,msg){ const e=document.getElementById('err-'+id); if(e){e.textContent=msg;e.style.display='block';} }
function setOk(id,msg) { const e=document.getElementById('ok-'+id);  if(e){e.textContent=msg;e.style.display='block'; const er=document.getElementById('err-'+id); if(er)er.style.display='none';} }

async function doLogin() {
  const email=document.getElementById('l-email').value.trim();
  const pass=document.getElementById('l-pass').value;
  if(!email||!pass){setErr('login','Email and password required');return;}
  try {
    const d = await api('api/auth.php?action=login',{method:'POST',body:JSON.stringify({email,password:pass})});
    setUser(d.user); closeAuth(); loadCart(); loadWishlistIds();
    toast('Welcome back, '+d.user.name.split(' ')[0]+'! 👋','ok');
  } catch(e){setErr('login',e.message);}
}

async function doRegister() {
  const name=document.getElementById('r-name').value.trim();
  const email=document.getElementById('r-email').value.trim();
  const pass=document.getElementById('r-pass').value;
  const confirm=document.getElementById('r-confirm').value;
  if(!name||!email||!pass||!confirm){setErr('register','All fields required');return;}
  if(pass!==confirm){setErr('register','Passwords do not match');return;}
  if(pass.length<6){setErr('register','Min 6 characters');return;}
  try {
    const d = await api('api/auth.php?action=register',{method:'POST',body:JSON.stringify({name,email,password:pass,confirm})});
    setUser(d.user); closeAuth();
    toast('Account created! Welcome, '+d.user.name.split(' ')[0]+'! 🎉','ok');
  } catch(e){setErr('register',e.message);}
}

async function doForgot() {
  const email=document.getElementById('f-email').value.trim();
  if(!email){setErr('forgot','Email required');return;}
  try {
    const d = await api('api/auth.php?action=forgot',{method:'POST',body:JSON.stringify({email})});
    setOk('forgot','✉️ '+d.message);
  } catch(e){setErr('forgot',e.message);}
}

async function doLogout() {
  await api('api/auth.php?action=logout',{method:'POST'});
  currentUser=null; cart={items:[],count:0,subtotal:0,shipping:0,tax:0,total:0}; wishlistIds.clear();
  document.getElementById('nav-avatar').textContent='👤';
  document.getElementById('user-menu-guest').style.display='block';
  document.getElementById('user-menu-auth').style.display='none';
  document.getElementById('cart-count').style.display='none';
  updateCartUI();
  closeUserMenu();
  showPage('home');
  toast('Logged out. See you soon!','info');
}

function toggleEye(inputId,btn){
  const inp=document.getElementById(inputId);
  inp.type=inp.type==='password'?'text':'password';
  btn.innerHTML=inp.type==='text'?'<i class="fas fa-eye-slash"></i>':'<i class="fas fa-eye"></i>';
}

// ─── USER MENU ────────────────────────────────────────────────────────
function toggleUserMenu(){document.getElementById('user-menu').classList.toggle('open');}
function closeUserMenu(){document.getElementById('user-menu').classList.remove('open');}
document.addEventListener('click',e=>{
  if(!e.target.closest('.user-btn')&&!e.target.closest('#user-menu')) closeUserMenu();
});

// ─── NAV ──────────────────────────────────────────────────────────────
function toggleNav(){document.getElementById('nav-links').classList.toggle('open');}

// ─── PAGES ────────────────────────────────────────────────────────────
function showPage(page, category='', opts={}) {
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.nl').forEach(n=>n.classList.remove('active'));
  const el = document.getElementById('page-'+page);
  if(el) el.classList.add('active');
  const nl = document.getElementById('nl-'+page);
  if(nl) nl.classList.add('active');
  window.scrollTo({top:0,behavior:'smooth'});
  closeUserMenu();

  if (page==='shop') {
    shopState = {category, q:opts.q||'', sort:opts.sort||'', min:'', max:'', offset:0, limit:20, total:0, featured:opts.featured||false};
    if(category) document.getElementById('sort-sel').value='';
    loadShop();
  } else if (page==='home') {
    loadHomeData();
  } else if (page==='account') {
    if(!currentUser){showAuth('login');return;}
  } else if (page==='orders') {
    if(!currentUser){showAuth('login');return;}
    loadOrders();
  } else if (page==='wishlist-page') {
    if(!currentUser){showAuth('login');return;}
    loadWishlistPage();
  } else if (page==='checkout') {
    if(!currentUser){showAuth('login');return;}
    if(!cart.items.length){showPage('shop');toast('Your cart is empty','info');return;}
    renderCheckoutSummary();
  }
}

// ─── HOME ─────────────────────────────────────────────────────────────
async function loadHomeData() {
  // Categories
  try {
    const cats = await api('api/store.php?endpoint=categories');
    document.getElementById('home-cats').innerHTML = cats.slice(0,6).map(c=>`
      <div class="cat-card" onclick="showPage('shop','${c.slug}')">
        <div class="cat-icon">${c.icon}</div>
        <div class="cat-name">${esc(c.name)}</div>
        <div class="cat-count">${c.product_count} items</div>
      </div>`).join('');
    // Sidebar categories
    document.getElementById('sidebar-cats').innerHTML =
      `<div class="cat-filter-item ${!shopState.category?'active':''}" onclick="setCategory('')"><span>🛍️</span><span>All Products</span></div>` +
      cats.map(c=>`<div class="cat-filter-item ${shopState.category===c.slug?'active':''}" onclick="setCategory('${c.slug}')">
        <span class="cf-icon">${c.icon}</span><span>${esc(c.name)}</span><span class="cf-count">${c.product_count}</span>
      </div>`).join('');
  } catch(e){}

  // Featured
  try {
    const d = await api('api/products.php?featured=1&limit=8');
    document.getElementById('home-featured').innerHTML = d.products.map(p=>prodCard(p)).join('');
  } catch(e){}

  // New arrivals
  try {
    const d = await api('api/products.php?sort=newest&limit=8');
    document.getElementById('home-new').innerHTML = d.products.map(p=>prodCard(p)).join('');
  } catch(e){}
}

// ─── SHOP ─────────────────────────────────────────────────────────────
async function loadShop(append=false) {
  const g = document.getElementById('shop-grid');
  if (!append) g.innerHTML = '<div class="loader"><div class="spinner"></div></div>';

  let url = `api/products.php?limit=${shopState.limit}&offset=${shopState.offset}`;
  if (shopState.category) url += `&category=${shopState.category}`;
  if (shopState.q)        url += `&q=${encodeURIComponent(shopState.q)}`;
  if (shopState.sort)     url += `&sort=${shopState.sort}`;
  if (shopState.min)      url += `&min=${shopState.min}`;
  if (shopState.max)      url += `&max=${shopState.max}`;
  if (shopState.featured) url += `&featured=1`;

  // Update shop title
  let title = shopState.q ? `Results for "${shopState.q}"` :
              shopState.category ? shopState.category.replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase()) : 'All Products';
  document.getElementById('shop-title').textContent = title;

  // Update sidebar active category
  document.querySelectorAll('.cat-filter-item').forEach(el=>{
    const onclick = el.getAttribute('onclick')||'';
    const isAll = onclick.includes("setCategory('')") && !shopState.category;
    const cat = onclick.match(/setCategory\('([^']+)'\)/)?.[1];
    el.classList.toggle('active', isAll || cat===shopState.category);
  });

  try {
    const d = await api(url);
    shopState.total = d.total;
    const html = d.products.map(p=>prodCard(p)).join('');
    if (append) g.innerHTML += html; else g.innerHTML = html || '<div class="loader"><p>No products found</p></div>';
    document.getElementById('shop-count').textContent = `${d.total} product${d.total!==1?'s':''}`;
    const hasMore = shopState.offset + shopState.limit < d.total;
    document.getElementById('load-more-wrap').style.display = hasMore ? 'block' : 'none';
  } catch(e) { g.innerHTML = '<div class="loader"><p>Failed to load products</p></div>'; }
}

function setCategory(slug) {
  shopState.category = slug; shopState.offset = 0;
  if (!document.getElementById('page-shop').classList.contains('active')) showPage('shop', slug);
  else loadShop();
}
function setSort(val) { shopState.sort=val; shopState.offset=0; loadShop(); }
function applyPriceFilter() {
  shopState.min=document.getElementById('min-price').value||'';
  shopState.max=document.getElementById('max-price').value||'';
  shopState.offset=0; loadShop();
}
function loadMore() { shopState.offset+=shopState.limit; loadShop(true); }
function doSearch() {
  const q=document.getElementById('nav-search').value.trim();
  if(!q) return;
  shopState.q=q; shopState.category=''; shopState.offset=0;
  showPage('shop');
}

// ─── PRODUCT CARD ─────────────────────────────────────────────────────
function prodCard(p) {
  const img = p.images?.[0] || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400';
  const wished = wishlistIds.has(p.id);
  const discount = p.compare_price && p.compare_price > p.price ? Math.round((1-p.price/p.compare_price)*100) : 0;
  return `<div class="prod-card">
    <div class="prod-img-wrap" onclick="loadProduct('${p.slug}')">
      <img src="${esc(img)}" alt="${esc(p.name)}" loading="lazy"/>
      ${discount>0?`<div class="prod-badge">-${discount}%</div>`:''}
      ${p.is_featured?'<div class="prod-badge featured" style="top:auto;bottom:12px">⭐ Featured</div>':''}
      <button class="prod-wish-btn ${wished?'wished':''}" onclick="event.stopPropagation();toggleWishItem(${p.id},this)" title="${wished?'Remove from wishlist':'Add to wishlist'}">
        <i class="fa${wished?'s':'r'} fa-heart"></i>
      </button>
    </div>
    <div class="prod-body">
      <div class="prod-cat">${esc(p.category_name||'')}</div>
      <div class="prod-name" onclick="loadProduct('${p.slug}')">${esc(p.name)}</div>
      <div class="prod-rating">${stars(p.rating)}<span>(${p.review_count||0})</span></div>
      <div class="prod-price">
        <span class="price-now">$${parseFloat(p.price).toFixed(2)}</span>
        ${p.compare_price&&p.compare_price>p.price?`<span class="price-old">$${parseFloat(p.compare_price).toFixed(2)}</span><span class="price-off">-${discount}%</span>`:''}
      </div>
      <div class="prod-actions">
        <button class="add-cart-btn" onclick="quickAddToCart(${p.id},this)">
          <i class="fas fa-shopping-bag"></i> Add to Cart
        </button>
      </div>
    </div>
  </div>`;
}

// ─── PRODUCT DETAIL ───────────────────────────────────────────────────
async function loadProduct(slug) {
  showPage('product');
  document.getElementById('product-detail').innerHTML = '<div class="loader"><div class="spinner"></div><p>Loading product...</p></div>';
  try {
    const p = await api(`api/products.php?slug=${slug}`);
    currentProduct = p;
    selectedQty = 1;
    renderProductDetail(p);
  } catch(e) {}
}

function renderProductDetail(p) {
  const img = p.images?.[0] || '';
  const discount = p.compare_price && p.compare_price > p.price ? Math.round((1-p.price/p.compare_price)*100) : 0;
  const wished = wishlistIds.has(p.id);

  // Breadcrumb
  document.getElementById('product-breadcrumb').innerHTML = `
    <a onclick="showPage('home')">Home</a> / 
    <a onclick="showPage('shop','${p.category_slug||''}')">${esc(p.category_name||'Shop')}</a> / 
    <span>${esc(p.name)}</span>`;

  // Detail
  document.getElementById('product-detail').innerHTML = `
    <div class="prod-gallery">
      <div class="gallery-main"><img src="${esc(img)}" alt="${esc(p.name)}" id="main-img"/></div>
      ${p.images.length>1?`<div class="gallery-thumbs">${p.images.map((im,i)=>`<div class="gallery-thumb ${i===0?'active':''}" onclick="changeImg('${im}',this)"><img src="${esc(im)}" alt=""/></div>`).join('')}</div>`:''}
    </div>
    <div class="prod-info">
      <div class="prod-cat">${esc(p.category_name||'')}</div>
      <h1>${esc(p.name)}</h1>
      <div class="prod-rating">${stars(p.rating)}<span>(${p.review_count} reviews)</span></div>
      <div class="big-price">
        <span class="now">$${parseFloat(p.price).toFixed(2)}</span>
        ${p.compare_price&&p.compare_price>p.price?`<span class="old">$${parseFloat(p.compare_price).toFixed(2)}</span><span class="off">Save ${discount}%</span>`:''}
      </div>
      <div class="prod-stock ${p.stock>0?'in-stock':'out-stock'}">${p.stock>0?`<i class="fas fa-check-circle"></i> In Stock (${p.stock} left)`:'<i class="fas fa-times-circle"></i> Out of Stock'}</div>
      <p class="prod-desc">${esc(p.description||'')}</p>
      <div class="qty-wrap">
        <label style="font-size:13px;font-weight:600">Quantity:</label>
        <div class="qty-ctrl">
          <button onclick="changeQty(-1)">−</button>
          <span id="qty-display">1</span>
          <button onclick="changeQty(1)">+</button>
        </div>
      </div>
      <div class="detail-actions">
        <button class="btn btn-primary" onclick="addToCartDetail()" ${p.stock<1?'disabled':''}>
          <i class="fas fa-shopping-bag"></i> Add to Cart
        </button>
        <button class="btn btn-outline" onclick="toggleWishItem(${p.id},this)">
          <i class="fa${wished?'s':'r'} fa-heart"></i> ${wished?'Wishlisted':'Wishlist'}
        </button>
      </div>
      <div class="prod-features">
        <h4>Product Details</h4>
        <div class="feature-item"><i class="fas fa-truck"></i> Free shipping on orders over $50</div>
        <div class="feature-item"><i class="fas fa-undo"></i> 30-day free returns</div>
        <div class="feature-item"><i class="fas fa-shield-alt"></i> 2-year warranty</div>
        <div class="feature-item"><i class="fas fa-star"></i> ${p.rating} / 5 — ${p.review_count} verified reviews</div>
      </div>
    </div>`;

  // Reviews
  document.getElementById('product-detail').innerHTML += renderReviews(p);

  // Related
  document.getElementById('related-grid').innerHTML = (p.related||[]).map(r=>prodCard(r)).join('') || '';
}

function changeImg(src, el) {
  document.getElementById('main-img').src = src;
  document.querySelectorAll('.gallery-thumb').forEach(t=>t.classList.remove('active'));
  el.classList.add('active');
}
function changeQty(delta) {
  if(!currentProduct) return;
  selectedQty = Math.max(1, Math.min(currentProduct.stock, selectedQty+delta));
  document.getElementById('qty-display').textContent = selectedQty;
}

function renderReviews(p) {
  const canReview = currentUser ? '' : 'onclick="showAuth(\'login\')"';
  return `<div class="reviews-section">
    <h2 style="font-family:var(--font-head);font-size:26px;font-weight:900;margin-bottom:24px">Customer Reviews</h2>
    ${currentUser?`<div class="review-form">
      <h4 style="margin-bottom:12px">Write a Review</h4>
      <div class="stars-input" id="stars-input">
        ${[1,2,3,4,5].map(n=>`<span onclick="setRating(${n})" class="${n<=selectedRating?'active':''}">★</span>`).join('')}
      </div>
      <div class="form-group"><textarea id="rev-comment" rows="3" placeholder="Share your thoughts..."></textarea></div>
      <button class="btn btn-primary btn-sm" onclick="submitReview(${p.id})"><i class="fas fa-star"></i> Submit Review</button>
    </div>`:`<div class="review-form" style="text-align:center;padding:30px">
      <button class="btn btn-outline" onclick="showAuth('login')">Sign in to write a review</button>
    </div>`}
    ${p.reviews.map(r=>`<div class="review-item">
      <div class="review-head">
        <div class="rev-av">${r.avatar||'👤'}</div>
        <div>
          <div class="rev-name">${esc(r.name||'Anonymous')}</div>
          <div>${stars(r.rating)}</div>
        </div>
        <div class="rev-date" style="margin-left:auto">${new Date(r.created_at).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}</div>
      </div>
      <p class="rev-comment">${esc(r.comment)}</p>
    </div>`).join('') || '<p style="color:#999;text-align:center;padding:20px">No reviews yet. Be the first!</p>'}
  </div>`;
}

function setRating(n) {
  selectedRating = n;
  document.querySelectorAll('#stars-input span').forEach((s,i)=>s.classList.toggle('active',i<n));
}

async function submitReview(pid) {
  const comment = document.getElementById('rev-comment').value.trim();
  if (!comment) { toast('Please write a comment','err'); return; }
  try {
    await api('api/store.php?endpoint=reviews',{method:'POST',body:JSON.stringify({product_id:pid,rating:selectedRating,comment})});
    toast('Review submitted! Thank you 🌟','ok');
    loadProduct(currentProduct.slug);
  } catch(e){}
}

// ─── CART ─────────────────────────────────────────────────────────────
async function loadCart() {
  if (!currentUser) return;
  try { const d = await api('api/cart.php'); setCart(d); } catch(e){}
}

function setCart(d) {
  cart = d;
  const count = d.count || 0;
  const el = document.getElementById('cart-count');
  el.textContent = count;
  el.style.display = count > 0 ? 'flex' : 'none';
  updateCartUI();
}

function updateCartUI() {
  const body   = document.getElementById('cart-body');
  const footer = document.getElementById('cart-footer');
  const totals = document.getElementById('cart-totals');

  if (!cart.items || !cart.items.length) {
    body.innerHTML = `<div class="cart-empty"><i class="fas fa-shopping-bag"></i><p>Your cart is empty</p><button class="btn btn-primary" onclick="toggleCart();showPage('shop')">Start Shopping</button></div>`;
    footer.style.display = 'none';
    return;
  }

  body.innerHTML = cart.items.map(i=>`
    <div class="cart-item">
      <div class="ci-img"><img src="${esc(i.image||'')}" alt="${esc(i.name)}"/></div>
      <div class="ci-info">
        <div class="ci-name">${esc(i.name)}</div>
        <div class="ci-price">$${parseFloat(i.price).toFixed(2)}</div>
        <div class="ci-controls">
          <div class="ci-qty">
            <button onclick="updateCartQty(${i.product_id},${i.quantity-1})">−</button>
            <span>${i.quantity}</span>
            <button onclick="updateCartQty(${i.product_id},${i.quantity+1})">+</button>
          </div>
          <button class="ci-remove" onclick="removeFromCart(${i.product_id})"><i class="fas fa-trash"></i> Remove</button>
          <span style="margin-left:auto;font-weight:700;font-size:14px">$${parseFloat(i.subtotal).toFixed(2)}</span>
        </div>
      </div>
    </div>`).join('');

  totals.innerHTML = `
    <div class="total-row"><span>Subtotal</span><span>$${cart.subtotal.toFixed(2)}</span></div>
    <div class="total-row"><span>Shipping ${cart.shipping===0?'<small style="color:#2ecc71">(Free!)</small>':''}</span><span>${cart.shipping===0?'Free':'$'+cart.shipping.toFixed(2)}</span></div>
    <div class="total-row"><span>Tax (8%)</span><span>$${cart.tax.toFixed(2)}</span></div>
    <div class="total-row grand"><span>Total</span><span>$${cart.total.toFixed(2)}</span></div>`;
  footer.style.display = 'flex';
}

function toggleCart() {
  const drawer = document.getElementById('cart-drawer');
  const overlay = document.getElementById('cart-overlay');
  drawer.classList.toggle('open');
  overlay.classList.toggle('open');
}

async function quickAddToCart(pid, btn) {
  if (!currentUser) { showAuth('login'); return; }
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Adding...';
  try {
    const d = await api('api/cart.php?action=add',{method:'POST',body:JSON.stringify({product_id:pid,quantity:1})});
    setCart(d.cart); btn.innerHTML='<i class="fas fa-check"></i> Added!'; btn.classList.add('added');
    toast('Added to cart 🛍️','ok');
    setTimeout(()=>{btn.innerHTML='<i class="fas fa-shopping-bag"></i> Add to Cart';btn.classList.remove('added');},2000);
  } catch(e){btn.innerHTML='<i class="fas fa-shopping-bag"></i> Add to Cart';}
}

async function addToCartDetail() {
  if (!currentUser) { showAuth('login'); return; }
  if (!currentProduct) return;
  try {
    const d = await api('api/cart.php?action=add',{method:'POST',body:JSON.stringify({product_id:currentProduct.id,quantity:selectedQty})});
    setCart(d.cart);
    toast(`Added ${selectedQty} item(s) to cart 🛍️`,'ok');
    toggleCart();
  } catch(e){}
}

async function updateCartQty(pid, qty) {
  try {
    const d = await api('api/cart.php?action=update',{method:'POST',body:JSON.stringify({product_id:pid,quantity:qty})});
    setCart(d.cart);
  } catch(e){}
}

async function removeFromCart(pid) {
  try {
    const d = await api('api/cart.php?action=remove',{method:'POST',body:JSON.stringify({product_id:pid})});
    setCart(d.cart); toast('Item removed from cart','info');
  } catch(e){}
}

// ─── WISHLIST ─────────────────────────────────────────────────────────
async function loadWishlistIds() {
  if (!currentUser) return;
  try {
    const items = await api('api/store.php?endpoint=wishlist');
    wishlistIds = new Set(items.map(i=>i.product_id));
    updateWishButtons();
  } catch(e){}
}

function updateWishButtons() {
  document.querySelectorAll('.prod-wish-btn').forEach(btn=>{
    const onclick = btn.getAttribute('onclick')||'';
    const idMatch = onclick.match(/toggleWishItem\((\d+)/);
    if (idMatch) {
      const pid = parseInt(idMatch[1]);
      const w = wishlistIds.has(pid);
      btn.classList.toggle('wished', w);
      btn.innerHTML = `<i class="fa${w?'s':'r'} fa-heart"></i>`;
    }
  });
}

async function toggleWishItem(pid, btn) {
  if (!currentUser) { showAuth('login'); return; }
  try {
    const d = await api('api/store.php?endpoint=wishlist',{method:'POST',body:JSON.stringify({product_id:pid})});
    if (d.action==='added') { wishlistIds.add(pid); toast('Added to wishlist ❤️','ok'); }
    else { wishlistIds.delete(pid); toast('Removed from wishlist','info'); }
    updateWishButtons();
    if (btn) {
      const w = wishlistIds.has(pid);
      btn.innerHTML=`<i class="fa${w?'s':'r'} fa-heart"></i> ${w?'Wishlisted':'Wishlist'}`;
    }
  } catch(e){}
}

function toggleWishlist() {
  if (!currentUser) { showAuth('login'); return; }
  showPage('wishlist-page');
}

async function loadWishlistPage() {
  const g = document.getElementById('wish-grid');
  g.innerHTML = '<div class="loader"><div class="spinner"></div></div>';
  try {
    const items = await api('api/store.php?endpoint=wishlist');
    if (!items.length) { g.innerHTML = '<div class="loader"><p>Your wishlist is empty</p></div>'; return; }
    wishlistIds = new Set(items.map(i=>i.product_id));
    g.innerHTML = items.map(i=>`<div class="prod-card">
      <div class="prod-img-wrap" onclick="loadProduct('${i.slug}')">
        <img src="${esc(i.image||'')}" alt="${esc(i.name)}" loading="lazy"/>
        <button class="prod-wish-btn wished" onclick="event.stopPropagation();removeFromWishPage(${i.product_id},this)"><i class="fas fa-heart"></i></button>
      </div>
      <div class="prod-body">
        <div class="prod-name" onclick="loadProduct('${i.slug}')">${esc(i.name)}</div>
        <div class="prod-rating">${stars(i.rating)}</div>
        <div class="prod-price"><span class="price-now">$${parseFloat(i.price).toFixed(2)}</span>${i.compare_price&&i.compare_price>i.price?`<span class="price-old">$${parseFloat(i.compare_price).toFixed(2)}</span>`:''}</div>
        <button class="add-cart-btn" onclick="quickAddToCart(${i.product_id},this)"><i class="fas fa-shopping-bag"></i> Add to Cart</button>
      </div>
    </div>`).join('');
  } catch(e){}
}

async function removeFromWishPage(pid) {
  await toggleWishItem(pid, null);
  loadWishlistPage();
}

// ─── CHECKOUT ─────────────────────────────────────────────────────────
function goCheckout() {
  toggleCart();
  showPage('checkout');
}

function renderCheckoutSummary() {
  const el = document.getElementById('checkout-summary');
  el.innerHTML = `<h3>Order Summary</h3>
    ${cart.items.map(i=>`<div class="co-item">
      <div class="co-img"><img src="${esc(i.image)}" alt="${esc(i.name)}"/></div>
      <div style="flex:1;min-width:0">
        <div class="co-name">${esc(i.name)}</div>
        <div class="co-qty">Qty: ${i.quantity}</div>
      </div>
      <div class="co-price">$${i.subtotal.toFixed(2)}</div>
    </div>`).join('')}
    <div style="margin-top:16px">
      <div class="total-row"><span>Subtotal</span><span>$${cart.subtotal.toFixed(2)}</span></div>
      <div class="total-row"><span>Shipping</span><span>${cart.shipping===0?'Free':'$'+cart.shipping.toFixed(2)}</span></div>
      <div class="total-row"><span>Tax</span><span>$${cart.tax.toFixed(2)}</span></div>
      <div class="total-row grand"><span>Total</span><span>$${cart.total.toFixed(2)}</span></div>
    </div>`;
}

function selPay(radio) {
  document.querySelectorAll('.pay-opt').forEach(el=>el.classList.remove('active'));
  radio.closest('.pay-opt').classList.add('active');
  document.getElementById('card-fields').style.display = radio.value==='card' ? 'block' : 'none';
}

async function placeOrder() {
  if (!currentUser) { showAuth('login'); return; }
  const data = {
    name:    document.getElementById('co-name').value.trim(),
    email:   document.getElementById('co-email').value.trim(),
    phone:   document.getElementById('co-phone').value.trim(),
    address: document.getElementById('co-address').value.trim(),
    city:    document.getElementById('co-city').value.trim(),
    country: document.getElementById('co-country').value.trim(),
    notes:   document.getElementById('co-notes').value.trim(),
    payment_method: document.querySelector('input[name="payment"]:checked')?.value || 'cod',
  };
  if (!data.name||!data.email||!data.address||!data.city||!data.country) {
    toast('Please fill in all shipping fields','err'); return;
  }
  try {
    const d = await api('api/store.php?endpoint=orders',{method:'POST',body:JSON.stringify(data)});
    cart = {items:[],count:0,subtotal:0,shipping:0,tax:0,total:0};
    updateCartUI();
    document.getElementById('cart-count').style.display = 'none';
    document.getElementById('order-success-msg').textContent =
      `Order #${d.order_number} placed! Total: $${parseFloat(d.total).toFixed(2)}. Thank you for shopping with us!`;
    showPage('order-success');
    toast('🎉 Order placed successfully!','ok');
  } catch(e){}
}

// ─── ORDERS ───────────────────────────────────────────────────────────
async function loadOrders() {
  const el = document.getElementById('orders-list');
  el.innerHTML = '<div class="loader"><div class="spinner"></div></div>';
  try {
    const orders = await api('api/store.php?endpoint=orders');
    if (!orders.length) { el.innerHTML='<div style="text-align:center;padding:60px;color:#999"><i class="fas fa-box" style="font-size:48px;display:block;margin-bottom:16px;opacity:0.3"></i><p>No orders yet</p><button class="btn btn-primary" onclick="showPage(\'shop\')">Start Shopping</button></div>'; return; }
    el.innerHTML = orders.map(o=>`<div class="order-card">
      <div class="order-card-header">
        <div>
          <div class="order-num">${o.order_number}</div>
          <div class="order-date">${new Date(o.created_at).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})}</div>
        </div>
        <span class="status-badge s-${o.status}">${o.status}</span>
        <div class="order-total">$${parseFloat(o.total).toFixed(2)}</div>
      </div>
      <div style="font-size:13px;color:#999">Payment: <strong>${o.payment_status}</strong></div>
    </div>`).join('');
  } catch(e){}
}

// ─── ACCOUNT ──────────────────────────────────────────────────────────
async function saveProfile() {
  const data = {
    name:    document.getElementById('acc-name').value.trim(),
    phone:   document.getElementById('acc-phone').value.trim(),
    address: document.getElementById('acc-address').value.trim(),
    city:    document.getElementById('acc-city').value.trim(),
    country: document.getElementById('acc-country').value.trim(),
  };
  try {
    const d = await api('api/auth.php?action=update-profile',{method:'POST',body:JSON.stringify(data)});
    setUser(d.user); toast('Profile updated! ✅','ok');
  } catch(e){}
}

// ─── HELPERS ──────────────────────────────────────────────────────────
function stars(rating) {
  const r = Math.round(parseFloat(rating||0)*2)/2;
  let s = '';
  for(let i=1;i<=5;i++) {
    if(i<=r) s+='★'; else if(i-0.5<=r) s+='½'; else s+='☆';
  }
  return `<span class="stars">${s}</span>`;
}

function esc(s) { return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function toast(msg, type='info') {
  const box = document.getElementById('toast-box');
  const icons = {ok:'check-circle',err:'times-circle',info:'info-circle'};
  const t = document.createElement('div');
  t.className = `toast t-${type}`;
  t.innerHTML = `<i class="fas fa-${icons[type]||'info-circle'}"></i><span>${msg}</span>`;
  box.appendChild(t);
  setTimeout(()=>{t.style.cssText='opacity:0;transform:translateX(20px);transition:all 0.3s';setTimeout(()=>t.remove(),300);}, 3500);
}

// Close auth on overlay click
document.getElementById('auth-overlay').addEventListener('click', closeAuth);

// Keyboard shortcuts
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeAuth(); if(document.getElementById('cart-drawer').classList.contains('open')) toggleCart(); }
});

// ─── START ────────────────────────────────────────────────────────────
init();
