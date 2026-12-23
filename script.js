const SHIPPING_FEE = 30;
const FREE_SHIPPING_MIN = 200;
const BASE_PROJECT_COST = 800;
const DEMO_ONLY_NAMES = ['น้ำสลัด (ชุดทดลองเดโม)'];

const SELLER_USER = 'Admin';
const SELLER_PASS = 'admin1234';
const SELLER_SESSION_KEY = 'organicSellerAuth';

const DEFAULT_PLOTS = [
    { name: 'กรีนโอ๊ค', startDate: '1 พ.ย. 2569', harvestDate: '15 ธ.ค. 2569', stock: '12 ต้น', status: 'พร้อมจำหน่าย' },
    { name: 'เคล', startDate: '5 พ.ย. 2569', harvestDate: '25 ธ.ค. 2569', stock: '10 แพ็ก', status: 'กำลังเจริญเติบโต' },
    { name: 'ผักกาดแก้ว', startDate: '8 พ.ย. 2569', harvestDate: '28 ธ.ค. 2569', stock: '15 หัว', status: 'กำลังเจริญเติบโต' },
    { name: 'โอ๊คลีฟ', startDate: '1 พ.ย. 2569', harvestDate: '14 ธ.ค. 2569', stock: '14 กล่อง', status: 'พร้อมจำหน่าย' }
];

const DEFAULT_ORDERS = [
    {
        orderId: 'ORG-001',
        customerName: 'สมชาย ใจดี (ตัวอย่าง)',
        customerPhone: '0812345678',
        customerAddress: 'นวมินทร์ กทม.',
        items: [{ name: 'ผักกรีนโอ๊ค', price: 65, qty: 2, note: '' }],
        subtotal: 130,
        shipping: 30,
        total: 160,
        status: 'รอยืนยัน',
        slipData: '',
        createdAt: '23 ธ.ค. 2569'
    },
    {
        orderId: 'ORG-002',
        customerName: 'สมหญิง รักสุขภาพ (ตัวอย่าง)',
        customerPhone: '0898765432',
        customerAddress: 'ลาดพร้าว กทม.',
        items: [
            { name: 'ผักเคล', price: 75, qty: 1, note: '' },
            { name: 'ผักโอ๊คลีฟ', price: 65, qty: 1, note: '' }
        ],
        subtotal: 140,
        shipping: 30,
        total: 170,
        status: 'กำลังเตรียมผัก',
        slipData: '',
        createdAt: '23 ธ.ค. 2569'
    },
    {
        orderId: 'ORG-003',
        customerName: 'วิทยา มานะ (ตัวอย่าง)',
        customerPhone: '0865554444',
        customerAddress: 'บึงกุ่ม กทม.',
        items: [{ name: 'ผักกาดแก้ว', price: 60, qty: 2, note: '' }],
        subtotal: 120,
        shipping: 30,
        total: 150,
        status: 'ส่งมอบแล้ว',
        slipData: '',
        createdAt: '22 ธ.ค. 2569'
    }
];

const ORDER_STEPS = [
    { key: 'รอยืนยัน', label: 'รอยืนยันสลิป', icon: '🧾' },
    { key: 'กำลังเตรียมผัก', label: 'กำลังเตรียมผัก', icon: '🥬' },
    { key: 'กำลังจัดส่ง', label: 'กำลังจัดส่ง', icon: '🚚' },
    { key: 'ส่งมอบแล้ว', label: 'ส่งมอบแล้ว', icon: '✅' }
];

let cart = JSON.parse(localStorage.getItem('organicCart')) || [];
let pendingOrder = null;
let pendingSlipDataUrl = '';
let isSlipVerified = false;
let isScanningSlip = false;
let isSubmittingOrder = false;
let toastTimer = null;

function isSellerAuthenticated() {
    if (sessionStorage.getItem(SELLER_SESSION_KEY) === 'true') return true;
    const saved = JSON.parse(localStorage.getItem(SELLER_SESSION_KEY) || 'null');
    if (!saved || !saved.loggedIn) return false;
    return Date.now() < (saved.expiresAt || 0);
}

function setSellerAuthenticated(rememberMe) {
    sessionStorage.setItem(SELLER_SESSION_KEY, 'true');
    if (rememberMe) {
        const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
        localStorage.setItem(SELLER_SESSION_KEY, JSON.stringify({ loggedIn: true, expiresAt }));
    } else {
        localStorage.removeItem(SELLER_SESSION_KEY);
    }
}

function logoutSeller() {
    sessionStorage.removeItem(SELLER_SESSION_KEY);
    localStorage.removeItem(SELLER_SESSION_KEY);
    window.location.href = 'login.html';
}

function requireSellerAuth() {
    if (!isSellerAuthenticated()) {
        window.location.replace('login.html');
        return false;
    }
    return true;
}

function saveCart() {
    localStorage.setItem('organicCart', JSON.stringify(cart));
}

function getOrders() {
    const saved = JSON.parse(localStorage.getItem('organicOrders'));
    if (!Array.isArray(saved) || saved.length === 0) {
        localStorage.setItem('organicOrders', JSON.stringify(DEFAULT_ORDERS));
        return [...DEFAULT_ORDERS];
    }
    return saved;
}

function saveOrders(orders) {
    localStorage.setItem('organicOrders', JSON.stringify(orders));
}

function updateCartBadge() {
    const badges = document.querySelectorAll('.cart-count');
    const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
    badges.forEach((b) => {
        b.textContent = totalItems;
    });
}

function showToast(message) {
    let toast = document.getElementById('toast-msg');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'toast-msg';
        toast.className = 'toast-msg';
        document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove('show');
    }, 2400);
}

function changeCardQty(productId, delta) {
    const qtyEl = document.getElementById(`qty-${productId}`);
    if (!qtyEl) return;
    const current = parseInt(qtyEl.textContent, 10) || 1;
    qtyEl.textContent = Math.max(1, current + delta);
}

function addToCartWithOptions(productId, name, price) {
    const qtyEl = document.getElementById(`qty-${productId}`);
    const noteEl = document.getElementById(`note-${productId}`);
    const qty = Math.max(1, parseInt(qtyEl?.textContent, 10) || 1);
    const note = (noteEl?.value || '').trim();

    const existing = cart.find((item) => item.name === name && (item.note || '') === note);
    if (existing) {
        existing.qty += qty;
    } else {
        cart.push({ name, price, qty, note });
    }

    saveCart();
    updateCartBadge();
    if (qtyEl) qtyEl.textContent = '1';
    if (noteEl) noteEl.value = '';
    showToast(`เพิ่ม "${name}" x${qty} ลงตะกร้าแล้ว`);
}

function changeCartQty(index, delta) {
    const item = cart[index];
    if (!item) return;
    const nextQty = item.qty + delta;
    if (nextQty <= 0) {
        cart.splice(index, 1);
    } else {
        item.qty = nextQty;
    }
    saveCart();
    updateCartBadge();
    renderCartPage();
}

function removeItem(index) {
    cart.splice(index, 1);
    saveCart();
    updateCartBadge();
    renderCartPage();
}

function escapeHtml(text) {
    return String(text || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function isDemoOnlyCart(items = cart) {
    if (!Array.isArray(items) || items.length === 0) return false;
    return items.every((item) => DEMO_ONLY_NAMES.includes(item.name));
}

function calcShipping(subtotal, items = cart) {
    if (subtotal <= 0) return 0;
    if (isDemoOnlyCart(items)) return 0;
    return subtotal >= FREE_SHIPPING_MIN ? 0 : SHIPPING_FEE;
}

function renderCartPage() {
    const tbody = document.getElementById('cart-items');
    const subtotalEl = document.getElementById('cart-subtotal');
    const shippingEl = document.getElementById('cart-shipping');
    const totalEl = document.getElementById('cart-total');
    const hintEl = document.getElementById('free-ship-hint');
    if (!tbody || !totalEl) return;

    tbody.innerHTML = '';
    let subtotal = 0;

    if (cart.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">ยังไม่มีสินค้าในตะกร้า</td></tr>';
    } else {
        cart.forEach((item, index) => {
            const sub = item.price * item.qty;
            subtotal += sub;
            const noteHtml = item.note ? `<span class="cart-note">หมายเหตุ: ${escapeHtml(item.note)}</span>` : '';
            tbody.innerHTML += `
                <tr>
                    <td><strong>${escapeHtml(item.name)}</strong>${noteHtml}</td>
                    <td>${item.price} บาท</td>
                    <td>
                        <div class="qty-control" style="margin:0; justify-content:flex-start;">
                            <button type="button" class="qty-btn" onclick="changeCartQty(${index}, -1)">-</button>
                            <span class="qty-value">${item.qty}</span>
                            <button type="button" class="qty-btn" onclick="changeCartQty(${index}, 1)">+</button>
                        </div>
                    </td>
                    <td>${sub} บาท</td>
                    <td><button type="button" class="btn btn-outline btn-sm" onclick="removeItem(${index})">ลบ</button></td>
                </tr>
            `;
        });
    }

    const demoOnly = isDemoOnlyCart(cart);
    const shipping = calcShipping(subtotal, cart);
    const total = subtotal + shipping;

    if (subtotalEl) subtotalEl.textContent = subtotal.toLocaleString();
    if (shippingEl) shippingEl.textContent = subtotal === 0 ? '0 บาท' : (shipping === 0 ? 'ฟรี!' : `${shipping} บาท`);
    if (hintEl) {
        if (subtotal === 0) {
            hintEl.textContent = '';
        } else if (demoOnly) {
            hintEl.textContent = 'ชุดทดลองเดโม 1 บาท ยกเว้นค่าจัดส่ง (โอน 1 บาทเป๊ะ)';
        } else if (subtotal < FREE_SHIPPING_MIN) {
            hintEl.textContent = `เพิ่มอีก ${FREE_SHIPPING_MIN - subtotal} บาท เพื่อรับสิทธิ์ส่งฟรี`;
        } else {
            hintEl.textContent = 'ได้รับสิทธิ์ส่งฟรีแล้ว';
        }
    }
    totalEl.textContent = total.toLocaleString();
}

function setSlipUiState({ text, color, verified }) {
    isSlipVerified = Boolean(verified);
    const confirmBtn = document.getElementById('confirm-paid-btn');
    const noteEl = document.getElementById('slip-status-note');
    if (confirmBtn) confirmBtn.disabled = !isSlipVerified || isScanningSlip;
    if (noteEl) {
        noteEl.textContent = text;
        noteEl.style.color = color;
    }
}

function looksLikeThaiSlipText(rawText) {
    const clean = String(rawText || '').replace(/\s+/g, ' ').trim();
    const lower = clean.toLowerCase();

    const keywords = [
        'โอนเงิน', 'สำเร็จ', 'รหัสอ้างอิง', 'รายการสำเร็จ', 'เลขที่รายการ',
        'พร้อมเพย์', 'promptpay', 'บาท', 'thb', 'k+', 'kbank', 'scb',
        'bbl', 'ktb', 'ttb', 'bay', 'gsb', 'ธรรศ', 'transfer', 'slip', 'ref'
    ];
    const matchedKeywords = keywords.filter((kw) => clean.includes(kw) || lower.includes(kw));
    const hasAmountOrRef = /\d{1,3}(,\d{3})*(\.\d{2})?/.test(clean) || /\d{6,}/.test(clean.replace(/\s+/g, ''));

    return matchedKeywords.length >= 2 && hasAmountOrRef;
}

async function previewSlipImage(event) {
    const file = event.target.files?.[0];
    const preview = document.getElementById('slip-preview');
    pendingSlipDataUrl = '';

    if (!file || !preview) {
        if (preview) {
            preview.src = '';
            preview.style.display = 'none';
        }
        setSlipUiState({
            text: '* กรุณาแนบสลิปการโอนเงินก่อนกดแจ้งโอน',
            color: '#C62828',
            verified: false
        });
        return;
    }

    if (!file.type.startsWith('image/')) {
        setSlipUiState({
            text: 'รองรับเฉพาะไฟล์รูปภาพ (JPG/PNG) เท่านั้น',
            color: '#C62828',
            verified: false
        });
        return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
        pendingSlipDataUrl = e.target.result || '';
        preview.src = pendingSlipDataUrl;
        preview.style.display = 'block';

        isScanningSlip = true;
        setSlipUiState({
            text: 'กำลังตรวจสอบว่าเป็นสลิปโอนเงินหรือไม่...',
            color: '#EF6C00',
            verified: false
        });

        try {
            if (typeof Tesseract === 'undefined') {
                throw new Error('OCR unavailable');
            }
            const result = await Tesseract.recognize(file, 'tha+eng');
            const text = result?.data?.text || '';

            if (looksLikeThaiSlipText(text)) {
                setSlipUiState({
                    text: 'ตรวจพบข้อมูลสลิปโอนเงินแล้ว สามารถกดแจ้งโอนเงินได้',
                    color: '#2E7D32',
                    verified: true
                });
            } else {
                setSlipUiState({
                    text: 'ไม่พบข้อมูลสลิปโอนเงินในรูปนี้ กรุณาแนบสลิปที่ชัดเจน (ห้ามส่งรูปอื่น)',
                    color: '#C62828',
                    verified: false
                });
            }
        } catch (err) {
            setSlipUiState({
                text: 'ไม่สามารถสแกนรูปได้ กรุณาลองใหม่ด้วยไฟล์สลิปที่ชัดเจน',
                color: '#C62828',
                verified: false
            });
        } finally {
            isScanningSlip = false;
            const confirmBtn = document.getElementById('confirm-paid-btn');
            if (confirmBtn) confirmBtn.disabled = !isSlipVerified;
        }
    };
    reader.readAsDataURL(file);
}

function checkout() {
    if (isSubmittingOrder) return;
    if (!Array.isArray(cart) || cart.length === 0) {
        showToast('กรุณาเลือกสินค้าก่อนสั่งซื้อ');
        return;
    }

    const nameInput = document.getElementById('customer-name');
    const phoneInput = document.getElementById('customer-phone');
    const addressInput = document.getElementById('customer-address');

    const customerName = (nameInput?.value || '').trim();
    const customerPhone = (phoneInput?.value || '').replace(/\D/g, '');
    const customerAddress = (addressInput?.value || '').trim();

    if (!customerName || !customerAddress) {
        showToast('กรุณากรอก ชื่อ และที่อยู่จัดส่งให้ครบถ้วน');
        if (!customerName) nameInput?.focus();
        else addressInput?.focus();
        return;
    }

    if (customerPhone.length < 9 || customerPhone.length > 10) {
        showToast('กรุณากรอกเบอร์โทรศัพท์เป็นตัวเลข 9–10 หลัก');
        phoneInput?.focus();
        return;
    }

    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const shipping = calcShipping(subtotal, cart);
    const total = subtotal + shipping;
    const orderId = `ORG-${Date.now().toString().slice(-4)}`;

    pendingOrder = {
        orderId,
        customerName,
        customerPhone,
        customerAddress,
        items: [...cart],
        subtotal,
        shipping,
        total,
        status: 'รอยืนยัน',
        slipData: '',
        createdAt: new Date().toLocaleString('th-TH')
    };
    pendingSlipDataUrl = '';
    isSlipVerified = false;
    isScanningSlip = false;

    const slipInput = document.getElementById('slip-input');
    const slipPreview = document.getElementById('slip-preview');
    if (slipInput) slipInput.value = '';
    if (slipPreview) {
        slipPreview.src = '';
        slipPreview.style.display = 'none';
    }
    setSlipUiState({
        text: '* กรุณาแนบสลิปการโอนเงินก่อนกดแจ้งโอน',
        color: '#C62828',
        verified: false
    });

    const qrImg = document.getElementById('qr-code-img');
    const alertEl = document.getElementById('qr-amount-alert');
    const summaryEl = document.getElementById('qr-order-summary');
    const modal = document.getElementById('qr-payment-modal');

    if (qrImg) qrImg.src = 'images/promptpay-qr.jpg';
    if (alertEl) {
        alertEl.innerHTML = `⚠️ สำคัญ: กรุณาโอนเงินตามยอดชำระสุทธิที่หน้าเว็บแจ้งเท่านั้น (<strong>${total.toLocaleString()} บาท</strong>)`;
    }
    if (summaryEl) {
        const itemsText = cart
            .map((item) => `${escapeHtml(item.name)} x${item.qty}${item.note ? ` (${escapeHtml(item.note)})` : ''}`)
            .join(', ');

        summaryEl.innerHTML = `
            <div><strong>เลขที่บิล:</strong> ${orderId}</div>
            <div><strong>ผู้รับ:</strong> ${escapeHtml(customerName)} (${escapeHtml(customerPhone)})</div>
            <div><strong>ที่อยู่:</strong> ${escapeHtml(customerAddress)}</div>
            <div><strong>รายการ:</strong> ${itemsText}</div>
            <div><strong>ค่าส่ง:</strong> ${shipping === 0 ? 'ฟรี' : `${shipping} บาท`}</div>
            <div><strong>ยอดโอนสุทธิ:</strong> <span style="color:var(--primary-dark); font-weight:700;">${total.toLocaleString()} บาท</span></div>
        `;
    }

    if (modal) modal.classList.add('show');
}

function closeQrModal() {
    const modal = document.getElementById('qr-payment-modal');
    if (modal) modal.classList.remove('show');
}

function confirmPaymentDone() {
    if (!pendingOrder || isSubmittingOrder || isScanningSlip) return;
    if (!pendingSlipDataUrl || !isSlipVerified) {
        showToast('กรุณาแนบสลิปโอนเงินที่ตรวจสอบผ่านก่อนกดยืนยัน');
        return;
    }

    isSubmittingOrder = true;
    const btn = document.getElementById('confirm-paid-btn');
    if (btn) btn.disabled = true;

    const finalized = {
        ...pendingOrder,
        slipData: pendingSlipDataUrl,
        status: 'รอยืนยัน'
    };

    const orders = getOrders();
    orders.unshift(finalized);
    saveOrders(orders);

    const receipt = document.getElementById('order-receipt');
    if (receipt) {
        const itemsHtml = finalized.items
            .map((i) => `<li>${escapeHtml(i.name)} x${i.qty} (${(i.price * i.qty).toLocaleString()} ฿)${i.note ? ` — หมายเหตุ: ${escapeHtml(i.note)}` : ''}</li>`)
            .join('');

        receipt.innerHTML = `
            <h3>ยืนยันการสั่งซื้อสำเร็จ ✓</h3>
            <p style="font-size:13px; color:var(--text-gray);">บันทึกคำสั่งซื้อเรียบร้อยแล้ว</p>
            <div class="receipt-meta">
                <div><strong>เลขที่คำสั่งซื้อ:</strong> ${escapeHtml(finalized.orderId)}</div>
                <div><strong>วันที่:</strong> ${escapeHtml(finalized.createdAt)}</div>
                <div><strong>ชื่อผู้รับ:</strong> ${escapeHtml(finalized.customerName)} (${escapeHtml(finalized.customerPhone)})</div>
                <div><strong>ที่อยู่จัดส่ง:</strong> ${escapeHtml(finalized.customerAddress)}</div>
                <div><strong>รายการสินค้า:</strong><ul style="margin-left:18px;">${itemsHtml}</ul></div>
                <div><strong>ยอดชำระสุทธิ:</strong> <strong style="color:var(--primary-dark);">${finalized.total.toLocaleString()} บาท</strong> (ตรวจสลิปผ่านแล้ว)</div>
            </div>
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
                <a href="track.html?orderId=${encodeURIComponent(finalized.orderId)}" class="btn btn-primary btn-sm">ติดตามสถานะบิลนี้</a>
                <button type="button" class="btn btn-outline btn-sm" onclick="window.print()">พิมพ์/บันทึกบิล</button>
                <a href="shop.html" class="btn btn-outline btn-sm">กลับไปเลือกผักเพิ่ม</a>
            </div>
        `;
        receipt.style.display = 'block';
    }

    cart = [];
    saveCart();
    updateCartBadge();
    renderCartPage();

    ['customer-name', 'customer-phone', 'customer-address'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });

    pendingOrder = null;
    pendingSlipDataUrl = '';
    isSlipVerified = false;
    closeQrModal();
    showToast('บันทึกคำสั่งซื้อเรียบร้อยแล้ว');

    setTimeout(() => {
        isSubmittingOrder = false;
    }, 600);
}

function updateOrderStatus(orderId, newStatus) {
    const orders = getOrders();
    const target = orders.find((o) => o.orderId === orderId);
    if (!target) return;
    target.status = newStatus;
    saveOrders(orders);
    showToast(`อัปเดตสถานะ ${orderId} เป็น "${newStatus}"`);
    if (typeof renderDashboardAll === 'function') renderDashboardAll();
}

function viewOrderDetail(orderId) {
    const orders = getOrders();
    const order = orders.find((o) => o.orderId === orderId);
    if (!order) return;

    const modal = document.getElementById('order-detail-modal');
    const body = document.getElementById('order-detail-body');
    if (!modal || !body) return;

    const itemsText = (order.items || [])
        .map((i) => `${escapeHtml(i.name)} (${i.qty})${i.note ? ` [${escapeHtml(i.note)}]` : ''}`)
        .join(', ');

    const slipSection = order.slipData
        ? `<div style="margin-top:12px;"><strong>สลิปโอนเงินที่แนบมา:</strong><br><img src="${order.slipData}" alt="สลิปโอนเงิน" style="max-width:100%; max-height:240px; border-radius:8px; margin-top:6px; border:1px solid #DCE3E8;"></div>`
        : `<p style="margin-top:10px; color:var(--text-gray); font-size:13px;">(ไม่มีรูปสลิปแนบ)</p>`;

    body.innerHTML = `
        <div><strong>รหัสออเดอร์:</strong> ${escapeHtml(order.orderId)}</div>
        <div><strong>ลูกค้า:</strong> ${escapeHtml(order.customerName)} (${escapeHtml(order.customerPhone)})</div>
        <div><strong>ที่อยู่:</strong> ${escapeHtml(order.customerAddress)}</div>
        <div><strong>รายการ:</strong> ${itemsText}</div>
        <div><strong>ยอดรวม:</strong> ${Number(order.total || 0).toLocaleString()} บาท</div>
        <div><strong>สถานะปัจจุบัน:</strong> ${escapeHtml(order.status)}</div>
        ${slipSection}
    `;
    modal.classList.add('show');
}

function closeOrderDetailModal() {
    const modal = document.getElementById('order-detail-modal');
    if (modal) modal.classList.remove('show');
}

function resetDemoOrders() {
    if (!confirm('รีเซ็ตข้อมูลคำสั่งซื้อกลับเป็นค่าตัวอย่าง (ORG-001 ถึง ORG-003) ใช่ไหม?')) return;
    localStorage.setItem('organicOrders', JSON.stringify(DEFAULT_ORDERS));
    showToast('รีเซ็ตข้อมูลเดโมเรียบร้อยแล้ว');
    if (typeof renderDashboardAll === 'function') renderDashboardAll();
}

function searchOrderTracking(event) {
    event.preventDefault();
    const query = (document.getElementById('track-query')?.value || '').trim();
    if (!query) return;
    renderTrackingResult(query);
}

function renderTrackingResult(query) {
    const container = document.getElementById('track-result');
    if (!container) return;

    const cleanQuery = query.toLowerCase();
    const cleanPhone = query.replace(/\D/g, '');
    const orders = getOrders();

    const matched = orders.find((o) =>
        (o.orderId || '').toLowerCase() === cleanQuery ||
        (cleanPhone.length >= 9 && (o.customerPhone || '').replace(/\D/g, '') === cleanPhone)
    );

    if (!matched) {
        container.innerHTML = `
            <div class="track-card" style="text-align:center;">
                <p style="color:#C62828; font-weight:600;">ไม่พบคำสั่งซื้อ "${escapeHtml(query)}"</p>
                <p style="font-size:13px; color:var(--text-gray); margin-top:6px;">ตรวจสอบเลขที่บิล เช่น ORG-001 หรือเบอร์โทรศัพท์ที่ใช้สั่งซื้ออีกครั้ง</p>
            </div>
        `;
        return;
    }

    const currentIndex = Math.max(0, ORDER_STEPS.findIndex((s) => s.key === matched.status));
    const stepsHtml = ORDER_STEPS.map((step, idx) => {
        const cls = idx < currentIndex ? 'active' : (idx === currentIndex ? 'active current' : '');
        return `
            <div class="track-step ${cls}">
                <span class="step-icon">${step.icon}</span>
                <span>${step.label}</span>
            </div>
        `;
    }).join('');

    const itemsText = (matched.items || [])
        .map((i) => `${escapeHtml(i.name)} x${i.qty}`)
        .join(', ');

    container.innerHTML = `
        <div class="track-card">
            <h3 style="color:var(--primary-dark);">เลขที่บิล: ${escapeHtml(matched.orderId)}</h3>
            <p style="font-size:13px; color:var(--text-gray);">วันที่สั่งซื้อ: ${escapeHtml(matched.createdAt || '-')}</p>

            <div class="track-stepper">${stepsHtml}</div>

            <div class="receipt-meta">
                <div><strong>สถานะปัจจุบัน:</strong> <span style="color:var(--primary-dark); font-weight:700;">${escapeHtml(matched.status)}</span></div>
                <div><strong>ผู้รับ:</strong> ${escapeHtml(matched.customerName)} (${escapeHtml(matched.customerPhone)})</div>
                <div><strong>รายการ:</strong> ${itemsText}</div>
                <div><strong>ยอดรวม:</strong> ${Number(matched.total || 0).toLocaleString()} บาท</div>
            </div>
        </div>
    `;
}

function copyOrderStatusText(orderId) {
    const order = getOrders().find((o) => o.orderId === orderId);
    if (!order) return;
    const text = `ออเดอร์ ${order.orderId} (${order.customerName}) สถานะปัจจุบัน: ${order.status} | ยอดรวม ${Number(order.total || 0).toLocaleString()} บาท`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text)
            .then(() => showToast(`คัดลอกสถานะ ${order.orderId} แล้ว`))
            .catch(() => showToast(text));
    } else {
        showToast(text);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    updateCartBadge();
    renderCartPage();
});
