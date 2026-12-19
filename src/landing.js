const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const PACK_ID = 'aron-parfum-pack';
const currency = value => `${new Intl.NumberFormat('fr-MA', { maximumFractionDigits: 2 }).format(value)} DH`;
const roundMoney = value => Math.round(value * 100) / 100;
const state = { quantity: readQuantity(), selectedQuantity: 1, price: 199, loaded: false, settings: {}, product: null, submitting: false };
let toastTimer;
let requestKey;
let requestFingerprint;

function readQuantity() {
  try {
    const saved = JSON.parse(localStorage.getItem('aron-cart') || '[]');
    if (!Array.isArray(saved)) return 0;
    const quantity = saved.find(line => line?.id === PACK_ID)?.quantity;
    return Number.isInteger(quantity) && quantity > 0 ? Math.min(quantity, 20) : 0;
  } catch { return 0; }
}

function persistCart() {
  try { localStorage.setItem('aron-cart', JSON.stringify(state.quantity ? [{ id: PACK_ID, quantity: state.quantity }] : [])); }
  catch { /* The cart remains usable when browser storage is unavailable. */ }
}

function maxQuantity() {
  return state.product?.stock == null ? 20 : Math.max(0, Math.min(20, state.product.stock));
}

function shipping(subtotal) {
  const { freeShippingThreshold, shippingFee } = state.settings;
  if (typeof freeShippingThreshold === 'number' && Number.isFinite(freeShippingThreshold) && subtotal >= freeShippingThreshold) return 0;
  return typeof shippingFee === 'number' && Number.isFinite(shippingFee) && shippingFee >= 0 ? shippingFee : null;
}

function available() {
  return state.loaded && state.product && state.settings.acceptingOrders && maxQuantity() > 0;
}

function availabilityMessage() {
  if (!state.loaded) return 'La commande est momentanément indisponible. Veuillez réessayer dans un instant.';
  if (!state.settings.acceptingOrders) return 'Les commandes sont momentanément suspendues.';
  if (!state.product || !maxQuantity()) return 'Le coffret est momentanément indisponible.';
  if (state.quantity > maxQuantity()) return `Il reste ${maxQuantity()} coffret(s). Ajustez la quantité de votre panier.`;
  return '';
}

async function loadStore() {
  try {
    const response = await fetch('/api/store', { signal: AbortSignal.timeout(8000), cache: 'no-store' });
    if (!response.ok) throw new Error('Store unavailable');
    const data = await response.json();
    if (!Array.isArray(data.products) || !data.settings || typeof data.settings !== 'object') throw new Error('Invalid catalog');
    state.product = data.products.find(product => product.id === PACK_ID && Number.isFinite(product.price) && product.price >= 0) || null;
    state.settings = data.settings;
    state.loaded = true;
    if (state.product) state.price = state.product.price;
  } catch {
    state.loaded = false;
    state.product = null;
  }
  $('[data-price]').replaceChildren(document.createTextNode(`${new Intl.NumberFormat('fr-MA', { maximumFractionDigits: 2 }).format(state.price)} `), Object.assign(document.createElement('small'), { textContent: 'DH' }));
  updateSelectedQuantity();
  renderCart();
  const add = $('.add-to-cart');
  add.disabled = state.loaded && !available();
  if (state.loaded && !available()) add.textContent = 'Momentanément indisponible';
  else add.innerHTML = 'Ajouter au panier <span aria-hidden="true">↗</span>';
}

function openDialog(id) {
  closeMenu();
  hideToast();
  $$('dialog[open]').forEach(dialog => dialog.close());
  const dialog = $(`#${id}`);
  dialog.showModal();
  document.body.classList.add('modal-open');
  dialog.scrollTop = 0;
}

$$('dialog').forEach(dialog => {
  dialog.addEventListener('close', () => {
    if (!$('dialog[open]')) document.body.classList.remove('modal-open');
  });
  dialog.addEventListener('cancel', event => {
    if (state.submitting && dialog.id === 'checkout-dialog') event.preventDefault();
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog || (state.submitting && dialog.id === 'checkout-dialog')) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  $$('[data-close]', dialog).forEach(button => button.addEventListener('click', () => {
    if (!state.submitting || dialog.id !== 'checkout-dialog') dialog.close();
  }));
});

function updateSelectedQuantity() {
  const maximum = Math.max(1, maxQuantity());
  state.selectedQuantity = Math.min(state.selectedQuantity, maximum);
  $('#pack-quantity').value = String(state.selectedQuantity);
  $('[data-pack-minus]').disabled = state.selectedQuantity <= 1;
  $('[data-pack-plus]').disabled = state.selectedQuantity >= maximum;
}

$('[data-pack-minus]').addEventListener('click', () => { state.selectedQuantity = Math.max(1, state.selectedQuantity - 1); updateSelectedQuantity(); });
$('[data-pack-plus]').addEventListener('click', () => { state.selectedQuantity = Math.min(Math.max(1, maxQuantity()), state.selectedQuantity + 1); updateSelectedQuantity(); });

function renderCart() {
  const count = state.quantity;
  $$('.cart-count').forEach(badge => { badge.hidden = !count; badge.textContent = String(count); });
  $$('.cart-trigger').forEach(button => button.setAttribute('aria-label', `Ouvrir le panier, ${count} coffret${count > 1 ? 's' : ''}`));
  $('#cart-summary').hidden = !count;
  if (!count) {
    $('#cart-body').innerHTML = '<div class="empty-cart"><span aria-hidden="true">A</span>Votre panier attend sa signature.<br>Découvrez notre coffret de trois parfums.</div>';
    return;
  }
  $('#cart-body').innerHTML = `<article class="cart-line"><div class="cart-line-photo"><img src="/images/aron-natural.png" alt="Coffret de parfums ARON"></div><div class="cart-line-info"><small>LES TROIS PARFUMS · 3 × 200 ML</small><h3>Coffret Signature</h3><p>Citron · Mangue · Vanille</p><div class="cart-line-actions"><div class="quantity-control"><button data-cart-minus aria-label="Retirer un coffret">−</button><output aria-label="Quantité dans le panier">${count}</output><button data-cart-plus aria-label="Ajouter un coffret" ${count >= maxQuantity() ? 'disabled' : ''}>+</button></div><strong>${currency(state.price * count)}</strong></div><button class="remove-line" data-cart-remove>Retirer du panier</button></div></article>`;
  const subtotal = roundMoney(count * state.price);
  const fee = shipping(subtotal);
  $('#cart-subtotal').textContent = currency(subtotal);
  $('#cart-shipping').textContent = fee === null ? 'À confirmer avec vous' : fee === 0 ? 'Offerte' : currency(fee);
  $('#cart-total').textContent = currency(roundMoney(subtotal + (fee ?? 0)));
  $('#total-note').textContent = fee === null ? 'hors livraison' : '';
  $('#checkout-trigger').disabled = !available() || count > maxQuantity();
  $('#cart-availability').textContent = availabilityMessage();
}

$('#cart-body').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-cart-minus')) state.quantity = Math.max(0, state.quantity - 1);
  if (button.hasAttribute('data-cart-plus')) state.quantity = Math.min(maxQuantity(), state.quantity + 1);
  if (button.hasAttribute('data-cart-remove')) state.quantity = 0;
  const action = button.hasAttribute('data-cart-plus') ? '[data-cart-plus]' : '[data-cart-minus]';
  persistCart(); renderCart();
  const nextFocus = $(action, $('#cart-body'));
  (nextFocus && !nextFocus.disabled ? nextFocus : $('.continue-shopping')).focus();
});

function showToast(message) {
  clearTimeout(toastTimer);
  $('#toast p').textContent = message;
  $('#toast').hidden = false;
  toastTimer = window.setTimeout(hideToast, 5000);
}
function hideToast() { clearTimeout(toastTimer); $('#toast').hidden = true; }
$('#toast-close').addEventListener('click', hideToast);

$('.add-to-cart').addEventListener('click', () => {
  if (state.loaded && !available()) { showToast(availabilityMessage()); return; }
  if (state.quantity + state.selectedQuantity > maxQuantity()) { showToast(`Votre panier peut contenir jusqu’à ${maxQuantity()} coffret(s).`); return; }
  state.quantity += state.selectedQuantity;
  persistCart(); renderCart();
  showToast(state.selectedQuantity === 1 ? 'Le coffret a été ajouté à votre panier.' : `${state.selectedQuantity} coffrets ont été ajoutés à votre panier.`);
});

$$('.cart-trigger').forEach(button => button.addEventListener('click', () => {
  renderCart(); openDialog('cart-dialog'); void loadStore();
}));
$('.continue-shopping').addEventListener('click', () => $('#cart-dialog').close());

const details = {
  citron: { name: 'Citron', kicker: 'FRAIS & VIF', image: 'lemon', color: '#172d1e', description: 'Une note de citron fraîche et lumineuse, pour donner à chaque trajet un nouvel élan.' },
  mangue: { name: 'Mangue', kicker: 'FRUITÉ & SOLAIRE', image: 'mango', color: '#392a1c', description: 'Une senteur fruitée et gourmande. La douceur de la mangue invite à une petite échappée, même au quotidien.' },
  vanille: { name: 'Vanille', kicker: 'DOUX & ENVELOPPANT', image: 'vanilla', color: '#292e22', description: 'Des notes douces et chaleureuses, pour une atmosphère apaisante et une signature tout en délicatesse.' },
  polish: { name: 'Polish Éclat', kicker: 'LE SOIN AUTOMOBILE', image: 'shield', color: '#173031', description: 'Un soin automobile pensé pour l’éclat et l’entretien. Consultez les indications de votre emballage pour les surfaces compatibles et les précautions d’emploi.' },
};
$$('[data-product]').forEach(button => button.addEventListener('click', () => {
  const product = details[button.dataset.product];
  $('#product-title').textContent = product.name;
  $('#detail-kicker').textContent = product.kicker;
  $('#detail-description').textContent = product.description;
  $('#detail-image').src = `/images/${product.image}.png`;
  $('#detail-image').alt = product.name === 'Polish Éclat' ? 'Bouclier doré du soin Polish Éclat' : `Notes parfumées ${product.name}`;
  $('.detail-art').style.backgroundColor = product.color;
  const isPolish = button.dataset.product === 'polish';
  $('#detail-inclusion').textContent = isPolish ? 'Produit distinct. Non inclus dans le coffret. Prix et disponibilité à venir.' : `Inclus dans le coffret Signature avec les deux autres parfums. ${currency(state.price)} le coffret de 3 × 200 ml.`;
  $('#detail-cta').hidden = isPolish;
  openDialog('product-dialog');
}));
$('#detail-cta').addEventListener('click', () => { $('#product-dialog').close(); $('#coffret').scrollIntoView({ behavior: 'smooth' }); $('.add-to-cart').focus({ preventScroll: true }); });

$$('.filter').forEach(button => button.addEventListener('click', () => {
  $$('.filter').forEach(filter => { filter.classList.toggle('active', filter === button); filter.setAttribute('aria-pressed', String(filter === button)); });
  $$('.product-card').forEach(card => { card.hidden = button.dataset.filter !== 'all' && card.dataset.category !== button.dataset.filter; });
}));

const menuButton = $('.menu-toggle');
function closeMenu() { $('#mobile-menu').hidden = true; menuButton.setAttribute('aria-expanded', 'false'); menuButton.setAttribute('aria-label', 'Ouvrir le menu'); }
menuButton.addEventListener('click', () => {
  const open = $('#mobile-menu').hidden;
  $('#mobile-menu').hidden = !open;
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
});
$$('#mobile-menu a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
document.addEventListener('click', event => { if (!event.target.closest('.site-header')) closeMenu(); });
window.matchMedia('(min-width: 801px)').addEventListener('change', event => { if (event.matches) closeMenu(); });

function shippingMessage() {
  const fee = shipping(state.price * state.quantity);
  return fee === null ? 'Les frais et délais de livraison seront confirmés avec vous avant la confirmation définitive. Aucun paiement en ligne n’est prélevé.' : `Livraison : ${fee === 0 ? 'offerte' : currency(fee)}. Aucun paiement en ligne n’est prélevé.`;
}

$('#checkout-trigger').addEventListener('click', async () => {
  const button = $('#checkout-trigger');
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  await loadStore();
  button.removeAttribute('aria-busy');
  if (!available() || !state.quantity || state.quantity > maxQuantity() || !$('#cart-dialog').open) return;
  updateCheckoutRecap();
  $('#checkout-error').hidden = true;
  openDialog('checkout-dialog');
});

function updateCheckoutRecap() {
  const total = roundMoney(state.price * state.quantity);
  const fee = shipping(total);
  $('#checkout-recap').replaceChildren(Object.assign(document.createElement('span'), { textContent: `${state.quantity} × Coffret Signature · 3 parfums` }), Object.assign(document.createElement('strong'), { textContent: `${currency(total + (fee ?? 0))}${fee === null ? ' hors livraison' : ''}` }));
  $('.checkout-shipping').textContent = shippingMessage();
}

$('#checkout-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (state.submitting) return;
  const form = event.currentTarget;
  const data = new FormData(form);
  const errorElement = $('#checkout-error');
  const showError = message => { errorElement.textContent = message; errorElement.hidden = false; errorElement.scrollIntoView({ block: 'nearest' }); };
  const customer = Object.fromEntries(['name', 'phone', 'city', 'address', 'note'].map(key => [key, String(data.get(key) || '').trim()]));
  customer.phone = customer.phone.replace(/[\s().-]/g, '');
  if (!/^(?:\+212|0)[5-7]\d{8}$/.test(customer.phone)) { showError('Saisissez un numéro marocain valide, par exemple 0612345678.'); $('[name="phone"]').focus(); return; }
  if (['name', 'city', 'address'].some(key => !customer[key])) { showError('Complétez vos coordonnées de livraison.'); return; }
  if (!data.get('consent')) { showError('Votre accord est nécessaire pour traiter cette commande.'); return; }
  if (!available() || !state.quantity || state.quantity > maxQuantity()) { showError(availabilityMessage() || 'Votre panier est vide.'); return; }
  const payload = { customer, items: [{ id: PACK_ID, quantity: state.quantity }], quotedSubtotal: roundMoney(state.price * state.quantity), quotedShipping: shipping(roundMoney(state.price * state.quantity)) };
  const fingerprint = JSON.stringify(payload);
  if (fingerprint !== requestFingerprint) { requestKey = crypto.randomUUID(); requestFingerprint = fingerprint; }
  state.submitting = true;
  const submit = $('button[type="submit"]', form);
  submit.disabled = true;
  form.setAttribute('aria-busy', 'true');
  submit.textContent = 'Envoi en cours…';
  errorElement.hidden = true;
  try {
    const response = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, idempotencyKey: requestKey }), signal: AbortSignal.timeout(15000) });
    const result = await response.json();
    if (!response.ok) {
      if (response.status === 409) { await loadStore(); updateCheckoutRecap(); }
      throw new Error(result.error || 'La commande n’a pas pu être enregistrée. Réessayez dans un instant.');
    }
    if (typeof result.reference !== 'string' || !Number.isFinite(result.total)) throw new Error('La confirmation n’a pas pu être vérifiée. Réessayez sans modifier vos informations.');
    state.quantity = 0; persistCart(); renderCart();
    $('#order-reference').textContent = result.reference;
    $('#receipt-total').textContent = `Montant : ${currency(result.total)}${result.shippingFee === null ? ' hors livraison' : ', livraison incluse'}.`;
    form.reset(); requestFingerprint = null; requestKey = null;
    state.submitting = false;
    openDialog('success-dialog');
    void loadStore();
  } catch (error) {
    showError(error.name === 'TimeoutError' || error.name === 'TypeError' ? 'La connexion a été interrompue. Réessayez avec les mêmes informations : votre demande ne sera pas dupliquée.' : error.message);
  } finally {
    state.submitting = false;
    submit.disabled = false;
    submit.innerHTML = 'Envoyer ma commande <span aria-hidden="true">↗</span>';
    form.removeAttribute('aria-busy');
  }
});

function paragraph(text) { return Object.assign(document.createElement('p'), { textContent: text }); }
$$('[data-info]').forEach(button => button.addEventListener('click', () => {
  const type = button.dataset.info;
  const body = $('#info-body');
  if (type === 'privacy') {
    $('#info-title').textContent = 'Confidentialité';
    body.replaceChildren(paragraph('Seul le contenu de votre panier est conservé dans ce navigateur. Votre nom, téléphone et adresse sont transmis au serveur uniquement lorsque vous envoyez votre commande, pour son traitement et son suivi.'), paragraph('Aucune donnée de paiement bancaire n’est demandée. Vous pouvez effacer le panier dans les paramètres de votre navigateur. Les polices sont chargées depuis Google Fonts.'));
  } else if (type === 'delivery') {
    $('#info-title').textContent = 'Votre livraison';
    const fee = shipping(state.price * Math.max(state.quantity, 1));
    body.replaceChildren(paragraph(fee === null ? 'Les frais, zones et délais de livraison seront confirmés avec vous avant la confirmation définitive de votre commande.' : `Les frais actuellement calculés pour votre sélection sont de ${currency(fee)}. Les délais seront précisés lors du suivi de votre commande.`), paragraph('Aucun paiement en ligne n’est prélevé sur ce site.'));
  } else {
    $('#info-title').textContent = 'Restons en contact';
    const email = state.settings.email;
    const phone = state.settings.phone;
    body.replaceChildren(paragraph('Une question sur votre coffret ? Consultez nos questions fréquentes ou retrouvez les coordonnées du service client ci-dessous.'));
    let hasContact = false;
    if (typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      const link = Object.assign(document.createElement('a'), { href: `mailto:${email}`, textContent: email });
      const wrapper = document.createElement('p'); wrapper.append(link); body.append(wrapper); hasContact = true;
    }
    if (typeof phone === 'string' && /^\+?[\d\s()-]{6,30}$/.test(phone)) {
      const link = Object.assign(document.createElement('a'), { href: `tel:${phone.replace(/[^\d+]/g, '')}`, textContent: phone });
      const wrapper = document.createElement('p'); wrapper.append(link); body.append(wrapper); hasContact = true;
    }
    if (!hasContact) body.append(paragraph('Les coordonnées officielles seront communiquées prochainement.'));
  }
  openDialog('info-dialog');
}));

window.addEventListener('storage', event => { if (event.key === 'aron-cart' || event.key === null) { state.quantity = readQuantity(); renderCart(); } });
$('#year').textContent = String(new Date().getFullYear());
renderCart(); updateSelectedQuantity();
void loadStore();
