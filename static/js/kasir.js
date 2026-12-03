/* Antarmuka kasir. Seluruh produk dan transaksi berasal dari REST API Flask. */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const money = new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
  });
  const number = new Intl.NumberFormat('id-ID');
  const state = {
    products: [], history: [], cart: new Map(), view: 'kasir', filter: 'all',
    query: '', loaded: false, online: false, refreshing: false, checkingOut: false,
    savingProduct: false, editingCode: null, paymentExact: false,
    cartError: '', checkoutUncertain: false, receipt: null, confirmAction: null,
  };
  let refreshPromise = null;
  let dialogTrigger = null;

  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
  const rupiah = (value) => money.format(Number(value) || 0);
  const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  const productByCode = (code) => state.products.find((product) => product.kode === code);
  const quantity = (code) => state.cart.get(code) || 0;
  const cartQuantity = () => Array.from(state.cart.values()).reduce((sum, value) => sum + value, 0);
  const cartTotal = () => Array.from(state.cart.entries()).reduce((sum, [code, qty]) => {
    const product = productByCode(code);
    return sum + (product ? product.harga * qty : 0);
  }, 0);

  function artFor(product) {
    const name = product.nama.toLowerCase();
    if (/mie|mi instan|noodle|indomie/.test(name)) return 'noodles';
    if (/aqua|air mineral|water/.test(name)) return 'water';
    if (/roti|bread|bakery/.test(name)) return 'bread';
    if (/kopi|coffee/.test(name)) return 'coffee';
    return 'generic';
  }

  function productImage(product, className = 'product-art') {
    return `<img class="${className}" src="/static/img/product-${artFor(product)}.svg" alt="" width="160" height="140" loading="lazy">`;
  }

  function dateLabel(value) {
    const raw = String(value || '');
    const date = new Date(raw.replace(' ', 'T'));
    return Number.isNaN(date.getTime()) ? raw : new Intl.DateTimeFormat('id-ID', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    }).format(date);
  }

  function toast(message, type = 'success') {
    const item = document.createElement('div');
    item.className = `toast ${type}`;
    item.innerHTML = `${icon(type === 'error' ? 'alert' : type === 'success' ? 'check' : 'clock')}<span>${escape(message)}</span><button type="button" class="icon-button" aria-label="Tutup pemberitahuan">${icon('close')}</button>`;
    item.querySelector('button').addEventListener('click', () => item.remove());
    $('toast-container').appendChild(item);
    setTimeout(() => item.remove(), type === 'error' ? 8500 : 5000);
  }

  function banner(message = '') {
    $('error-banner').hidden = !message;
    $('error-banner-text').textContent = message;
  }

  async function api(path, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(path, {
        cache: 'no-store', ...options, signal: controller.signal,
        headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
      });
      let data;
      try { data = await response.json(); }
      catch (_) {
        const error = new Error('Respons aplikasi tidak dapat dibaca. Coba muat ulang data.');
        error.status = response.ok ? 0 : response.status;
        throw error;
      }
      if (!response.ok) {
        const error = new Error(data.error || data.pesan || `Permintaan gagal (${response.status}).`);
        error.status = response.status;
        throw error;
      }
      return data;
    } catch (error) {
      if (error.status !== undefined) throw error;
      const message = error.name === 'AbortError'
        ? 'Aplikasi terlalu lama merespons. Periksa koneksi dan coba muat ulang data.'
        : 'Tidak dapat terhubung ke aplikasi. Pastikan server kasir masih berjalan.';
      const failure = new Error(message);
      failure.status = 0;
      throw failure;
    } finally { clearTimeout(timeout); }
  }

  function renderStatus() {
    const status = $('sync-status');
    status.textContent = state.refreshing ? 'Memuat data…' : state.online ? 'Terhubung' : 'Koneksi terputus';
    status.classList.toggle('status-ok', state.online && !state.refreshing);
    status.classList.toggle('status-error', !state.online && !state.refreshing);
    $('refresh-button').disabled = state.refreshing || state.checkingOut;
    $('refresh-button').classList.toggle('is-loading', state.refreshing);
    $('add-product-button').disabled = !state.online || state.savingProduct || state.checkingOut;
  }

  function renderMetrics() {
    $('metric-revenue').textContent = state.loaded ? rupiah(state.history.reduce((sum, transaction) => sum + transaction.total, 0)) : '—';
    $('metric-transactions').textContent = state.loaded ? number.format(state.history.length) : '—';
    $('metric-products').textContent = state.loaded ? number.format(state.products.filter((product) => product.stok > 0).length) : '—';
  }

  function matchesProduct(product) {
    const query = state.query.toLocaleLowerCase('id-ID');
    return !query || product.nama.toLocaleLowerCase('id-ID').includes(query) || product.kode.toLocaleLowerCase('id-ID').includes(query);
  }

  function renderCatalog() {
    const grid = $('product-grid');
    if (!state.loaded) {
      grid.innerHTML = state.refreshing
        ? Array.from({ length: 4 }, () => '<div class="skeleton-card" aria-hidden="true"></div>').join('')
        : `<div class="empty-state">${icon('alert')}<h3>Data belum tersedia</h3><p>Klik Muat ulang untuk menghubungkan kembali aplikasi.</p></div>`;
      $('product-count').textContent = state.refreshing ? 'Memuat produk…' : 'Belum terhubung';
      return;
    }
    const products = state.products.filter((product) => matchesProduct(product)
      && (state.filter === 'all' || (state.filter === 'low' && product.stok > 0 && product.stok <= 5) || (state.filter === 'out' && product.stok === 0)));
    $('product-count').textContent = `${number.format(products.length)} produk`;
    document.querySelectorAll('[data-filter]').forEach((button) => {
      const selected = button.dataset.filter === state.filter;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    if (!products.length) {
      grid.innerHTML = `<div class="empty-state"><span class="empty-icon">${icon('search')}</span><h3>${state.products.length ? 'Produk tidak ditemukan' : 'Belum ada produk'}</h3><p>${state.products.length ? 'Coba kata kunci lain atau pilih filter Semua produk.' : 'Tambahkan produk dari menu Produk untuk mulai bertransaksi.'}</p>${!state.products.length ? '<button class="button button-primary" type="button" data-action="new-product">Tambah produk</button>' : ''}</div>`;
      return;
    }
    grid.innerHTML = products.map((product) => {
      const qty = quantity(product.kode);
      const available = product.stok > qty && state.online && !state.checkingOut && !state.checkoutUncertain;
      const stockClass = product.stok === 0 ? 'out' : product.stok <= 5 ? 'low' : '';
      return `<article class="product-card${qty ? ' is-selected' : ''}">
        <div class="product-art-wrap tone-${artFor(product)}">${productImage(product)}${qty ? `<span class="product-in-cart">${number.format(qty)} di keranjang</span>` : ''}</div>
        <div class="product-info"><span class="product-sku">${escape(product.kode)}</span><h3 class="product-name">${escape(product.nama)}</h3><p class="product-price">${rupiah(product.harga)}</p>
        <div class="product-bottom"><span class="stock-badge ${stockClass}">${product.stok === 0 ? 'Stok habis' : `Stok ${number.format(product.stok)}`}</span><button type="button" class="product-add" data-action="add" data-code="${escape(product.kode)}" aria-label="Tambah ${escape(product.nama)} ke keranjang" ${available ? '' : 'disabled'}>${icon('plus')}<span>Tambah</span></button></div></div>
      </article>`;
    }).join('');
  }

  function renderCart() {
    const count = cartQuantity();
    $('cart-count').textContent = `${number.format(count)} item`;
    $('cart-clear').disabled = (!count && !state.checkoutUncertain) || state.checkingOut;
    $('cart-items').innerHTML = count ? Array.from(state.cart.entries()).map(([code, qty]) => {
      const product = productByCode(code);
      if (!product) return '';
      const locked = state.checkingOut || state.checkoutUncertain;
      return `<div class="cart-line"><div class="cart-line-info"><div class="cart-line-title">${escape(product.nama)}</div><div class="cart-line-meta">${escape(code)} · ${rupiah(product.harga)}</div><div class="quantity-control"><button class="qty-button" type="button" data-action="decrease" data-code="${escape(code)}" aria-label="Kurangi ${escape(product.nama)}" ${locked ? 'disabled' : ''}>${icon('minus')}</button><span class="qty-value" aria-label="Jumlah ${escape(product.nama)}">${number.format(qty)}</span><button class="qty-button" type="button" data-action="add" data-code="${escape(code)}" aria-label="Tambah ${escape(product.nama)}" ${locked || qty >= product.stok || !state.online ? 'disabled' : ''}>${icon('plus')}</button></div></div><div class="cart-line-end"><strong class="cart-line-price">${rupiah(product.harga * qty)}</strong><button type="button" class="cart-remove icon-button" data-action="remove" data-code="${escape(code)}" aria-label="Hapus ${escape(product.nama)} dari keranjang" ${locked ? 'disabled' : ''}>${icon('trash')}</button></div></div>`;
    }).join('') : `<div class="empty-state cart-empty"><span class="empty-icon">${icon('cart')}</span><h3>Keranjang masih kosong</h3><p>Pilih produk untuk memulai transaksi.</p></div>`;
    if (state.paymentExact && count) $('payment-input').value = cartTotal();
    if (!count) { $('payment-input').value = ''; state.paymentExact = false; }
    renderPayment();
  }

  function renderPayment() {
    const total = cartTotal();
    const count = cartQuantity();
    const rawPayment = $('payment-input').value.trim();
    const payment = rawPayment === '' ? null : Number(rawPayment);
    const valid = payment !== null && Number.isSafeInteger(payment) && payment >= 0;
    const sufficient = valid && payment >= total;
    const locked = state.checkingOut || state.checkoutUncertain;
    $('cart-total').textContent = rupiah(total);
    $('payment-input').disabled = !count || locked;
    $('change-label').textContent = valid && payment < total ? 'Kekurangan' : 'Kembalian';
    $('change-value').textContent = rupiah(valid ? Math.abs(payment - total) : 0);
    $('change-value').classList.toggle('is-short', valid && payment < total);
    document.querySelectorAll('[data-payment]').forEach((button) => {
      button.disabled = !count || locked;
      const selected = state.paymentExact ? button.dataset.payment === 'exact' : valid && button.dataset.payment !== 'exact' && Number(button.dataset.payment) === payment;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    let message = state.cartError;
    if (!message && count && rawPayment && !valid) message = 'Masukkan nominal rupiah berupa bilangan bulat, minimal 0.';
    if (!message && count && valid && !sufficient) message = `Pembayaran masih kurang ${rupiah(total - payment)}.`;
    $('cart-error').hidden = !message;
    $('cart-error').textContent = message;
    if (state.checkoutUncertain) {
      const review = document.createElement('button');
      review.type = 'button'; review.className = 'text-button'; review.textContent = 'Periksa riwayat transaksi';
      review.addEventListener('click', () => { setView('riwayat'); refreshData(); });
      $('cart-error').append(document.createElement('br'), review);
    }
    $('checkout-button').disabled = !count || !sufficient || !state.online || locked || state.refreshing || !Number.isSafeInteger(total);
    $('checkout-button').innerHTML = `${icon(state.checkingOut ? 'clock' : 'check')}<span>${state.checkingOut ? 'Menyimpan transaksi…' : 'Bayar & simpan'}</span>`;
  }

  function renderInventory() {
    const products = state.products.filter(matchesProduct);
    $('inventory-count').textContent = `${number.format(products.length)} produk`;
    $('products-empty').hidden = products.length > 0 || !state.loaded;
    $('products-table-body').innerHTML = products.map((product) => `<tr><td><div class="table-product">${productImage(product, 'table-product-icon')}<div><strong class="table-product-name">${escape(product.nama)}</strong><span class="table-product-code">${escape(product.kode)}</span></div></div></td><td>${rupiah(product.harga)}</td><td>${number.format(product.stok)} unit</td><td><span class="stock-badge ${product.stok === 0 ? 'out' : product.stok <= 5 ? 'low' : ''}">${product.stok === 0 ? 'Habis' : product.stok <= 5 ? 'Menipis' : 'Tersedia'}</span></td><td><div class="table-actions"><button class="icon-button" type="button" data-action="edit-product" data-code="${escape(product.kode)}" aria-label="Ubah ${escape(product.nama)}" ${state.online ? '' : 'disabled'}>${icon('edit')}</button><button class="icon-button danger" type="button" data-action="delete-product" data-code="${escape(product.kode)}" aria-label="Hapus produk ${escape(product.nama)}" ${state.online ? '' : 'disabled'}>${icon('trash')}</button></div></td></tr>`).join('');
  }

  function renderHistory() {
    const query = state.query.toLocaleLowerCase('id-ID');
    const history = [...state.history].reverse().filter((transaction) => !query || [transaction.nomor_transaksi, transaction.kasir, transaction.tanggal, ...transaction.items.map((item) => item.nama)].join(' ').toLocaleLowerCase('id-ID').includes(query));
    $('history-count').textContent = `${number.format(history.length)} transaksi`;
    $('history-empty').hidden = history.length > 0 || !state.loaded;
    $('history-table-body').innerHTML = history.map((transaction) => `<tr><td><strong>${escape(transaction.nomor_transaksi)}</strong><span class="table-product-code">${escape(transaction.kasir)}</span></td><td>${escape(dateLabel(transaction.tanggal))}</td><td>${number.format(transaction.items.reduce((sum, item) => sum + item.jumlah, 0))} item</td><td><strong>${rupiah(transaction.total)}</strong></td><td><button type="button" class="button button-small button-secondary" data-action="receipt" data-id="${escape(transaction.nomor_transaksi)}">${icon('receipt')}<span>Lihat struk</span></button></td></tr>`).join('');
  }

  function renderAll() {
    renderStatus(); renderMetrics(); renderCatalog(); renderCart(); renderInventory(); renderHistory();
  }

  function reconcileCart(previousProducts = []) {
    let adjusted = false;
    for (const [code, qty] of state.cart) {
      const product = productByCode(code);
      const previous = previousProducts.find((item) => item.kode === code);
      if (!product || product.stok === 0) { state.cart.delete(code); adjusted = true; }
      else if (qty > product.stok) { state.cart.set(code, product.stok); adjusted = true; }
      if (product && previous && product.harga !== previous.harga) adjusted = true;
    }
    if (adjusted) toast('Keranjang disesuaikan dengan harga dan stok terbaru. Periksa kembali total belanja.', 'info');
  }

  function refreshData(announce = false) {
    if (refreshPromise) return refreshPromise;
    state.refreshing = true;
    renderAll();
    refreshPromise = (async () => {
      try {
        const [products, history] = await Promise.all([api('/api/produk'), api('/api/riwayat')]);
        if (!Array.isArray(products.data) || !Array.isArray(history.data)) throw new Error('Format data aplikasi tidak sesuai. Periksa kembali server kasir.');
        const previousProducts = state.products;
        state.products = products.data;
        state.history = history.data;
        state.loaded = true; state.online = true;
        reconcileCart(previousProducts);
        banner();
        if (announce) toast('Data produk dan transaksi sudah diperbarui.', 'info');
        return true;
      } catch (error) {
        state.online = false;
        banner(error.message);
        return false;
      } finally {
        state.refreshing = false;
        refreshPromise = null;
        renderAll();
      }
    })();
    return refreshPromise;
  }

  function setView(view, updateHash = true) {
    if (!['kasir', 'produk', 'riwayat'].includes(view)) view = 'kasir';
    state.view = view;
    state.query = '';
    $('global-search').value = '';
    const titles = {
      kasir: ['Kasir', 'Siap melayani transaksi berikutnya.', 'Cari nama atau kode produk…'],
      produk: ['Kelola produk', 'Atur produk, harga, dan stok dalam satu tempat.', 'Cari produk yang ingin dikelola…'],
      riwayat: ['Riwayat transaksi', 'Lihat kembali setiap penjualan yang tersimpan.', 'Cari nomor transaksi atau produk…'],
    };
    $('page-title').textContent = titles[view][0];
    $('page-subtitle').textContent = titles[view][1];
    $('global-search').placeholder = titles[view][2];
    $('global-search').setAttribute('aria-label', titles[view][2]);
    for (const name of ['kasir', 'produk', 'riwayat']) $(`view-${name}`).hidden = name !== view;
    document.querySelectorAll('[data-view]').forEach((button) => {
      const active = button.dataset.view === view;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    if (updateHash) window.history.replaceState(null, '', `#${view}`);
    renderCatalog(); renderInventory(); renderHistory();
  }

  function addToCart(code) {
    if (!state.online || state.checkingOut || state.checkoutUncertain) return;
    const product = productByCode(code);
    if (!product || product.stok <= quantity(code)) { toast('Jumlah di keranjang sudah mencapai stok yang tersedia.', 'info'); return; }
    state.cart.set(code, quantity(code) + 1);
    state.cartError = '';
    renderCatalog(); renderCart();
  }

  function changeCart(code, remove = false) {
    if (state.checkingOut || state.checkoutUncertain) return;
    if (remove || quantity(code) <= 1) state.cart.delete(code);
    else state.cart.set(code, quantity(code) - 1);
    state.cartError = '';
    renderCatalog(); renderCart();
  }

  function showDialog(id) {
    dialogTrigger = document.activeElement;
    if (!$(id).open) $(id).showModal();
  }

  function confirm(title, message, action, label = 'Hapus') {
    $('confirm-title').textContent = title;
    $('confirm-message').textContent = message;
    $('confirm-action').textContent = label;
    $('confirm-action').disabled = false;
    state.confirmAction = action;
    showDialog('confirm-dialog');
  }

  function clearCart() {
    if ((!state.cart.size && !state.checkoutUncertain) || state.checkingOut) return;
    confirm('Kosongkan keranjang?', state.checkoutUncertain
      ? 'Periksa riwayat terlebih dahulu untuk memastikan apakah transaksi terakhir sudah tercatat. Mengosongkan keranjang tidak membatalkan transaksi yang sudah tersimpan.'
      : 'Semua produk dalam keranjang ini akan dikeluarkan. Stok produk tidak berubah.', () => {
      state.cart.clear(); state.cartError = ''; state.checkoutUncertain = false; state.paymentExact = false;
      $('payment-input').value = '';
      renderCatalog(); renderCart();
    }, 'Kosongkan');
  }

  async function checkout() {
    if ($('checkout-button').disabled) return;
    const items = Array.from(state.cart, ([kode, jumlah]) => ({ kode, jumlah }));
    const pembayaran = Number($('payment-input').value);
    state.checkingOut = true; state.cartError = '';
    renderAll();
    try {
      const response = await api('/api/transaksi', { method: 'POST', body: JSON.stringify({ items, pembayaran }) });
      if (!response.data || !Array.isArray(response.data.items)) {
        const error = new Error('Status transaksi belum dapat dipastikan. Periksa riwayat sebelum mencoba kembali.');
        error.status = 0; throw error;
      }
      const transaction = response.data;
      state.cart.clear(); state.paymentExact = false; $('payment-input').value = '';
      if (!state.history.some((item) => item.nomor_transaksi === transaction.nomor_transaksi)) state.history.push(transaction);
      for (const item of transaction.items) {
        const product = productByCode(item.kode);
        if (product) product.stok = Math.max(0, product.stok - item.jumlah);
      }
      showReceipt(transaction);
      toast(`Transaksi ${transaction.nomor_transaksi} berhasil disimpan.`);
      await refreshData();
    } catch (error) {
      state.cartError = error.message;
      if (error.status === 0) {
        state.checkoutUncertain = true;
        state.cartError = 'Status transaksi belum dapat dipastikan. Periksa riwayat sebelum mengulangi pembayaran. Setelah diperiksa, kosongkan keranjang untuk mulai lagi.';
      }
      toast(state.cartError, 'error');
      await refreshData();
    } finally { state.checkingOut = false; renderAll(); }
  }

  function openProduct(product = null) {
    if (state.checkingOut || state.savingProduct) return;
    if (!state.online) { toast('Hubungkan kembali aplikasi sebelum mengubah produk.', 'error'); return; }
    state.editingCode = product ? product.kode : null;
    $('product-form').reset();
    $('product-dialog-title').textContent = product ? 'Ubah produk' : 'Tambah produk';
    $('product-code').value = product ? product.kode : '';
    $('product-code').readOnly = Boolean(product);
    $('product-code').required = true;
    $('product-name').value = product ? product.nama : '';
    $('product-price').value = product ? product.harga : '';
    $('product-stock').value = product ? product.stok : '';
    $('product-form-error').hidden = true;
    $('product-save').disabled = false;
    $('product-save').textContent = product ? 'Simpan perubahan' : 'Tambah produk';
    showDialog('product-dialog');
    setTimeout(() => $(product ? 'product-name' : 'product-code').focus(), 0);
  }

  async function saveProduct(event) {
    event.preventDefault();
    if (state.savingProduct) return;
    const kode = $('product-code').value.trim();
    const nama = $('product-name').value.trim();
    const priceValue = $('product-price').value.trim();
    const stockValue = $('product-stock').value.trim();
    const harga = Number(priceValue), stok = Number(stockValue);
    let validation = '';
    if (!kode || !nama) validation = 'Kode dan nama produk wajib diisi.';
    else if (!state.editingCode && !/^[A-Za-z0-9_-]+$/.test(kode)) validation = 'Kode produk hanya boleh berisi huruf, angka, tanda hubung, atau garis bawah.';
    else if (!priceValue || !stockValue || !Number.isSafeInteger(harga) || !Number.isSafeInteger(stok) || harga < 0 || stok < 0) validation = 'Harga dan stok harus berupa bilangan bulat, minimal 0.';
    if (validation) { $('product-form-error').textContent = validation; $('product-form-error').hidden = false; return; }
    state.savingProduct = true;
    $('product-save').disabled = true;
    $('product-save').textContent = 'Menyimpan…';
    $('product-form-error').hidden = true;
    try {
      const editing = state.editingCode !== null;
      const response = await api(editing ? `/api/produk/${encodeURIComponent(state.editingCode)}` : '/api/produk', {
        method: editing ? 'PUT' : 'POST', body: JSON.stringify(editing ? { nama, harga, stok } : { kode, nama, harga, stok }),
      });
      const previousProducts = state.products.map((product) => ({ ...product }));
      if (response.data) {
        const index = state.products.findIndex((product) => product.kode === response.data.kode);
        if (index < 0) state.products.push(response.data);
        else state.products[index] = response.data;
      }
      reconcileCart(previousProducts);
      $('product-dialog').close();
      toast(editing ? 'Perubahan produk berhasil disimpan.' : 'Produk baru berhasil ditambahkan.');
      renderAll();
      await refreshData();
    } catch (error) {
      $('product-form-error').textContent = error.status === 0
        ? 'Status penyimpanan belum dapat dipastikan. Tutup formulir dan muat ulang daftar produk sebelum mengirim lagi.' : error.message;
      $('product-form-error').hidden = false;
      if (error.status === 0) { state.online = false; banner(error.message); }
    } finally {
      state.savingProduct = false;
      $('product-save').disabled = !state.online;
      $('product-save').textContent = state.editingCode ? 'Simpan perubahan' : 'Tambah produk';
      renderStatus(); renderPayment();
    }
  }

  function deleteProduct(code) {
    if (state.checkingOut || state.savingProduct || !state.online) return;
    const product = productByCode(code);
    if (!product) return;
    confirm('Hapus produk?', `${product.nama} (${product.kode}) akan dihapus dari daftar produk. Riwayat transaksi yang sudah tersimpan tetap tersedia.`, async () => {
      await api(`/api/produk/${encodeURIComponent(code)}`, { method: 'DELETE' });
      state.products = state.products.filter((item) => item.kode !== code);
      state.cart.delete(code);
      renderAll();
      toast('Produk berhasil dihapus.');
      await refreshData();
    }, 'Hapus produk');
  }

  function receiptMarkup(transaction) {
    return `<div class="receipt-success">${icon('check')}<span>Transaksi tersimpan</span></div><div class="receipt-brand"><h2>Kasir.</h2><p>Sistem Informasi Kasir</p></div><dl class="receipt-meta"><div><dt>No. transaksi</dt><dd>${escape(transaction.nomor_transaksi)}</dd></div><div><dt>Waktu</dt><dd>${escape(dateLabel(transaction.tanggal))}</dd></div><div><dt>Kasir</dt><dd>${escape(transaction.kasir)}</dd></div></dl><div class="receipt-items">${transaction.items.map((item) => `<div class="receipt-item"><div><strong>${escape(item.nama)}</strong><span>${number.format(item.jumlah)} × ${rupiah(item.harga)}</span></div><strong>${rupiah(item.subtotal)}</strong></div>`).join('')}</div><dl class="receipt-totals"><div class="receipt-grand-total"><dt>Total belanja</dt><dd>${rupiah(transaction.total)}</dd></div><div><dt>Tunai</dt><dd>${rupiah(transaction.pembayaran)}</dd></div><div><dt>Kembalian</dt><dd>${rupiah(transaction.kembalian)}</dd></div></dl><p class="receipt-note">Terima kasih telah berbelanja.<br>Sampai bertemu kembali!</p>`;
  }

  function showReceipt(transaction) {
    state.receipt = transaction;
    $('receipt-content').innerHTML = receiptMarkup(transaction);
    $('print-receipt').innerHTML = receiptMarkup(transaction);
    showDialog('receipt-dialog');
  }

  document.addEventListener('click', (event) => {
    const target = event.target.closest('button');
    if (!target || target.disabled) return;
    if (target.dataset.view) setView(target.dataset.view);
    if (target.dataset.filter) { state.filter = target.dataset.filter; renderCatalog(); }
    if (target.dataset.closeDialog) {
      if (target.dataset.closeDialog === 'product-dialog' && state.savingProduct) return;
      if (target.dataset.closeDialog === 'confirm-dialog' && $('confirm-action').disabled) return;
      $(target.dataset.closeDialog).close();
    }
    if (target.dataset.payment) {
      state.paymentExact = target.dataset.payment === 'exact';
      $('payment-input').value = state.paymentExact ? cartTotal() : target.dataset.payment;
      state.cartError = ''; renderPayment();
    }
    const code = target.dataset.code;
    switch (target.dataset.action) {
      case 'add': addToCart(code); break;
      case 'decrease': changeCart(code); break;
      case 'remove': changeCart(code, true); break;
      case 'new-product': openProduct(); break;
      case 'edit-product': openProduct(productByCode(code)); break;
      case 'delete-product': deleteProduct(code); break;
      case 'receipt': {
        const transaction = state.history.find((item) => item.nomor_transaksi === target.dataset.id);
        if (transaction) showReceipt(transaction);
        break;
      }
      default: break;
    }
  });

  $('global-search').addEventListener('input', (event) => {
    state.query = event.target.value.trim(); renderCatalog(); renderInventory(); renderHistory();
  });
  $('payment-input').addEventListener('input', () => { state.paymentExact = false; state.cartError = ''; renderPayment(); });
  $('refresh-button').addEventListener('click', () => refreshData(true));
  $('retry-button').addEventListener('click', () => refreshData(true));
  $('cart-clear').addEventListener('click', clearCart);
  $('checkout-button').addEventListener('click', checkout);
  $('add-product-button').addEventListener('click', () => openProduct());
  $('product-form').addEventListener('submit', saveProduct);
  $('receipt-print').addEventListener('click', () => { if (state.receipt) window.print(); });
  $('confirm-action').addEventListener('click', async () => {
    if (!state.confirmAction) return;
    $('confirm-action').disabled = true;
    try { await state.confirmAction(); $('confirm-dialog').close(); }
    catch (error) { toast(error.message, 'error'); $('confirm-dialog').close(); if (error.status === 0) await refreshData(); }
    finally { $('confirm-action').disabled = false; state.confirmAction = null; }
  });
  document.querySelectorAll('dialog').forEach((dialog) => {
    dialog.addEventListener('close', () => { if (dialogTrigger && document.contains(dialogTrigger)) dialogTrigger.focus(); });
    dialog.addEventListener('cancel', (event) => {
      if ((dialog.id === 'product-dialog' && state.savingProduct) || (dialog.id === 'confirm-dialog' && $('confirm-action').disabled)) event.preventDefault();
    });
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.querySelector('dialog[open]')) {
      event.preventDefault(); $('global-search').focus();
    }
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && state.view === 'kasir' && !document.querySelector('dialog[open]')) {
      event.preventDefault(); checkout();
    }
  });
  window.addEventListener('hashchange', () => {
    const view = window.location.hash.slice(1);
    if (['kasir', 'produk', 'riwayat'].includes(view)) setView(view, false);
  });
  $('current-date').textContent = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  setView(window.location.hash.slice(1) || 'kasir', false);
  refreshData();
})();
