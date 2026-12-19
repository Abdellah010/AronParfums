import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowUpLeft, Check, CheckCircle2, ChevronDown, Minus, Plus, Search, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import ShopLanding from './ShopLanding';
import ProductImage from './ProductImage';
import { Dialog } from './Shared';
import { api, ApiError } from './api';
import { type Fragrance } from './catalog';
import { readSavedCart, shippingFor, type CartLine, type StoreData, type StoreProduct, type Customer, type Receipt } from './types';
import { shopPrice, type ShopLanguage } from './ShopElements';
import { localizedStore, localizedFragrance, savedShopLanguage, customerError } from './shop-localization';
import { storefrontCopy } from './storefront-copy';
import './styles.css';
import './arabic.css';
import './commerce.css';
import './shop-design.css';
import './pack-slideshow.css';
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f]/g, '').toLowerCase();
type Panel = 'cart' | 'search' | 'checkout' | 'success' | 'info' | null;
export default function Storefront() {
  const [language, setLanguage] = useState<ShopLanguage>(savedShopLanguage);
  const [rawStore, setStore] = useState<StoreData | null>(null);
  const [loadError, setLoadError] = useState('');
  const store = useMemo(() => localizedStore(rawStore, language), [rawStore, language]);
  const c = storefrontCopy[language];
  const money = (value: number) => shopPrice(value, language);
  const [cart, setCart] = useState<CartLine[]>(readSavedCart);
  const [panel, setPanel] = useState<Panel>(null);
  const [product, setProduct] = useState<StoreProduct | null>(null);
  const [fragrance, setFragrance] = useState<Fragrance | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [info, setInfo] = useState('contact');
  const requestRef = useRef({
    fingerprint: '',
    key: ''
  });
  const submittingRef = useRef(false);
  const changeLanguage = (next: ShopLanguage) => {
    setLanguage(next);
    setToast('');
    setOrderError('');
  };
  useEffect(() => {
    try {
      localStorage.setItem('aron-language', language);
    } catch {}
  }, [language]);
  const refresh = useCallback(async () => {
    try {
      const data = await api<StoreData>('/api/store');
      setStore(data);
      setLoadError('');
      setCart(previous => previous.flatMap(line => {
        const p = data.products.find(item => item.id === line.id);
        if (!p || p.stock === 0) return [];
        return [{
          id: line.id,
          quantity: Math.min(line.quantity, p.stock ?? 20, 20)
        }];
      }));
    } catch (error) {
      setLoadError((error as Error).message);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const focus = () => void refresh();
    window.addEventListener('focus', focus);
    window.addEventListener('storage', focus);
    return () => {
      window.removeEventListener('focus', focus);
      window.removeEventListener('storage', focus);
    };
  }, [refresh]);
  useEffect(() => {
    try {
      localStorage.setItem('aron-cart', JSON.stringify(cart));
    } catch {}
  }, [cart]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4200);
    return () => clearTimeout(timer);
  }, [toast]);
  const close = useCallback(() => {
    setPanel(null);
    setProduct(null);
    setFragrance(null);
    setOrderError('');
  }, []);
  const lines = cart.flatMap(line => {
    const p = store?.products.find(item => item.id === line.id);
    return p ? [{
      ...line,
      product: p
    }] : [];
  });
  const count = cart.reduce((total, line) => total + line.quantity, 0);
  const subtotal = lines.reduce((total, line) => total + (line.product.price ?? 0) * line.quantity, 0);
  const shipping = store ? shippingFor(subtotal, store.settings) : null;
  const pack = store?.products.find(item => item.id === 'aron-parfum-pack');
  const allowed = !!store?.settings.acceptingOrders;
  const showProduct = (p: StoreProduct) => {
    setPanel(null);
    setProduct(p);
    setFragrance(null);
    setQuantity(1);
  };
  const showFragrance = (f: Fragrance) => {
    if (!pack) {
      setToast(c.unavailablePack);
      return;
    }
    showProduct(pack);
    setFragrance(localizedFragrance(f, language));
  };
  const add = (p: StoreProduct, amount = 1) => {
    if (!allowed || p.stock === 0 || p.price === null) {
      setToast(c.unavailable);
      return;
    }
    const current = cart.find(line => line.id === p.id)?.quantity || 0;
    const max = Math.min(p.stock ?? 20, 20);
    if (current + amount > max) {
      setToast(c.maximum(max));
      return;
    }
    setCart(previous => previous.some(line => line.id === p.id) ? previous.map(line => line.id === p.id ? {
      ...line,
      quantity: line.quantity + amount
    } : line) : [...previous, {
      id: p.id,
      quantity: amount
    }]);
    setToast(c.added);
  };
  const change = (id: string, delta: number) => setCart(previous => previous.map(line => line.id === id ? {
    ...line,
    quantity: Math.min(20, store?.products.find(p => p.id === id)?.stock ?? 20, line.quantity + delta)
  } : line).filter(line => line.quantity > 0));
  const showInfo = (value: string) => {
    setInfo(value);
    setPanel('info');
  };
  const submit = async (customer: Customer, items: CartLine[], clearCart: boolean) => {
    if (submittingRef.current) return false;
    if (!store) {
      setOrderError(c.loadFailed);
      return false;
    }
    const phone = customer.phone.replace(/[\s().-]/g, '');
    if (!/^(?:\+212|0)[5-7]\d{8}$/.test(phone)) {
      setOrderError(c.invalidPhone);
      return false;
    }
    const total = items.reduce((sum, line) => sum + (store.products.find(p => p.id === line.id)?.price ?? 0) * line.quantity, 0);
    const quotedShipping = shippingFor(total, store.settings);
    const body = {
      customer: {
        ...customer,
        phone
      },
      items,
      quotedSubtotal: Math.round(total * 100) / 100,
      quotedShipping
    };
    const fingerprint = JSON.stringify(body);
    if (requestRef.current.fingerprint !== fingerprint) requestRef.current = {
      fingerprint,
      key: crypto.randomUUID()
    };
    submittingRef.current = true;
    setSubmitting(true);
    setOrderError('');
    try {
      const result = await api<Receipt>('/api/orders', {
        method: 'POST',
        body: {
          ...body,
          idempotencyKey: requestRef.current.key
        }
      });
      setReceipt(result);
      if (clearCart) setCart([]);
      setProduct(null);
      setFragrance(null);
      setPanel('success');
      requestRef.current = {
        fingerprint: '',
        key: ''
      };
      void refresh();
      return true;
    } catch (error) {
      setOrderError(customerError(error, language));
      if (error instanceof ApiError && error.status === 409) void refresh();
      return false;
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };
  const buy = (p: StoreProduct) => {
    if (!allowed || p.stock === 0 || p.price === null) return;
    setCart(previous => previous.some(line => line.id === p.id) ? previous : [...previous, {
      id: p.id,
      quantity: 1
    }]);
    setProduct(null);
    setFragrance(null);
    setOrderError('');
    setPanel('checkout');
  };
  const checkout = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    await submit({
      name: String(data.get('name') || ''),
      phone: String(data.get('phone') || ''),
      city: String(data.get('city') || ''),
      address: String(data.get('address') || ''),
      note: String(data.get('note') || '')
    }, cart, true);
  };
  const results = store?.products.filter(p => normalize(`${p.name} ${p.description} ${p.id === 'aron-parfum-pack' ? 'citron mangue mango lemon vanille vanilla polish eclat' : ''}`).includes(normalize(query))) || [];
  return <>
    {loadError && <div className="commerce-error-banner" role="alert"><span>{c.offline}</span><button onClick={() => void refresh()}>{c.retry}</button></div>}
    <ShopLanding store={store} language={language} onLanguageChange={changeLanguage} count={count} onCart={() => setPanel('cart')} onSearch={() => {
      setQuery('');
      setPanel('search');
    }} onProduct={showProduct} onAdd={p => add(p)} onBuy={buy} onFragrance={showFragrance} onInfo={showInfo} />
    {toast && <div className="toast" role="status"><CheckCircle2 size={18} /><span>{toast}</span><button onClick={() => {
        setToast('');
        close();
        setPanel('cart');
      }}>{c.viewCart} <ArrowLeft size={14} /></button><button className="icon-button" aria-label={c.closeNotice} onClick={() => setToast('')}><X size={16} /></button></div>}
    {product && <Dialog title={fragrance?.name || product.name} onClose={close} closeLabel={c.closeDialog}><div className="product-detail"><div className="detail-art commerce-detail-art"><ProductImage product={product} /></div><div className="detail-copy"><span className="eyebrow dark-eyebrow">{fragrance?.note || product.badge || 'ARON'}</span><h2>{fragrance?.name || product.name}</h2><div className="detail-price">{money(product.price ?? 0)}{fragrance && <span>{c.wholePack}</span>}</div><p>{fragrance?.description || product.description}</p>{fragrance && <p className="included-detail">{c.included}</p>}<ul>{product.highlights.map(item => <li key={item}><Check size={15} />{item}</li>)}</ul><div className="detail-buy"><div className="quantity"><button aria-label={c.less} disabled={quantity === 1} onClick={() => setQuantity(quantity - 1)}><Minus size={14} /></button><span>{quantity}</span><button aria-label={c.more} disabled={quantity >= Math.min(20, product.stock ?? 20)} onClick={() => setQuantity(quantity + 1)}><Plus size={14} /></button></div><button className="button button-dark" disabled={!allowed || product.stock === 0} onClick={() => add(product, quantity)}>{product.stock === 0 ? c.soldOut : c.add} · {money((product.price ?? 0) * quantity)}<ShoppingBag size={17} /></button></div><small className="detail-disclaimer">{store?.settings.deliveryText}</small><details className="usage"><summary>{c.usage} <ChevronDown size={16} /></summary><p>{c.usageHelp}</p></details></div></div></Dialog>}
    {panel === 'search' && <Dialog title={c.searchTitle} onClose={close} closeLabel={c.closeDialog}><div className="search-panel"><span className="eyebrow dark-eyebrow">{c.store}</span><h2>{c.searchHeading}</h2><label className="search-input"><Search size={20} /><input autoFocus aria-label={c.searchLabel} placeholder={c.searchPlaceholder} value={query} onChange={e => setQuery(e.target.value)} /></label><div className="search-results">{results.map(p => <button key={p.id} onClick={() => showProduct(p)}><ProductImage product={p} /><span><strong>{p.name}</strong><small>{p.badge}</small></span><b>{money(p.price ?? 0)}</b><ArrowUpLeft size={18} /></button>)}</div>{!results.length && <p className="empty-search">{c.noResults}</p>}</div></Dialog>}
    {panel === 'cart' && <Dialog title={c.cartLabel} drawer onClose={close} closeLabel={c.closeDialog}><div className="cart-heading"><span className="eyebrow dark-eyebrow">{c.selection}</span><h2>{c.cartTitle} <em>{c.cartAccent}</em></h2><span>{c.cartCount(count)}</span></div>{!lines.length ? <div className="empty-cart"><ShoppingBag size={42} strokeWidth={1} /><h3>{c.emptyTitle}</h3><p>{c.emptyText}</p><button className="button button-dark" onClick={() => {
          close();
          document.getElementById('shop')?.scrollIntoView({
            behavior: 'smooth'
          });
        }}>{c.backStore} <ArrowUpLeft size={17} /></button></div> : <><div className="cart-lines">{lines.map(line => <article className="cart-line" key={line.id}><div className="cart-thumb"><ProductImage product={line.product} /></div><div className="cart-line-info"><h3>{line.product.name}</h3><small>{money(line.product.price ?? 0)} {c.perUnit}</small><div className="quantity"><button aria-label={c.lessLine(line.product.name)} onClick={() => change(line.id, -1)}><Minus size={13} /></button><span>{line.quantity}</span><button aria-label={c.moreLine(line.product.name)} disabled={line.quantity >= Math.min(20, line.product.stock ?? 20)} onClick={() => change(line.id, 1)}><Plus size={13} /></button></div></div><div className="cart-line-end"><strong>{money((line.product.price ?? 0) * line.quantity)}</strong><button onClick={() => setCart(previous => previous.filter(item => item.id !== line.id))}>{c.remove}</button></div></article>)}</div><div className="cart-summary"><div><span>{c.subtotal}</span><span>{money(subtotal)}</span></div><div><span>{c.delivery}</span><span>{shipping === null ? c.confirmDelivery : shipping === 0 ? c.free : money(shipping)}</span></div><div className="total"><span>{shipping === null ? c.excludingDelivery : c.total}</span><strong>{money(subtotal + (shipping ?? 0))}</strong></div><button className="button button-dark full-width" disabled={!allowed} onClick={() => {
            setOrderError('');
            setPanel('checkout');
          }}>{c.checkout} <ArrowLeft size={17} /></button><p className="demo-notice"><ShieldCheck size={14} /> {c.cod}</p></div></>}</Dialog>}
    {panel === 'checkout' && <Dialog title={c.checkoutTitle} onClose={close} closeLabel={c.closeDialog}><div className="checkout"><button className="back-link" onClick={() => setPanel('cart')}>{c.backCart}</button><h2>{c.checkoutHeading}</h2><div className="checkout-notice"><ShieldCheck size={20} /><p>{c.checkoutNotice}</p></div><form onSubmit={checkout}><label>{c.name}<input name="name" autoComplete="name" maxLength={120} required /></label><label>{c.phone}<input name="phone" type="tel" dir="ltr" autoComplete="tel" placeholder="0612345678" maxLength={25} required /></label><label>{c.city}<input name="city" autoComplete="address-level2" maxLength={100} required /></label><label>{c.address}<input name="address" autoComplete="street-address" maxLength={300} required /></label><label>{c.note}<input name="note" maxLength={500} /></label><div className="checkout-order">{lines.map(line => <div key={line.id}><span>{line.product.name} × {line.quantity}</span><b>{money((line.product.price ?? 0) * line.quantity)}</b></div>)}<div><span>{c.delivery}</span><span>{shipping === null ? c.confirmBeforeShipping : money(shipping)}</span></div><div className="total"><b>{shipping === null ? c.productsTotal : c.total}</b><b>{money(subtotal + (shipping ?? 0))}</b></div></div><label className="checkbox-label"><input type="checkbox" required />{c.consent}</label>{orderError && <p className="form-error" role="alert">{orderError}</p>}<button className="button button-dark full-width" disabled={submitting || !allowed || !lines.length}>{submitting ? c.sending : c.send}<ArrowLeft size={17} /></button></form></div></Dialog>}
    {panel === 'success' && receipt && <Dialog title={c.successTitle} onClose={close} closeLabel={c.closeDialog}><div className="success"><CheckCircle2 size={52} strokeWidth={1.2} /><span className="eyebrow dark-eyebrow">{c.thanks}</span><h2>{c.successHeading}</h2><p>{c.reference + ": "} <bdi dir="ltr"><strong>{receipt.reference}</strong></bdi></p><p className="success-note">{c.successMessage} {receipt.shippingFee === null ? c.shippingExcluded : ''}</p><p>{c.total + ": "} {money(receipt.total)}</p><button className="button button-dark" onClick={close}>{c.backStore} <ArrowUpLeft size={17} /></button></div></Dialog>}
    {panel === 'info' && <Dialog title={info === 'privacy' ? c.privacy : info === 'delivery' ? c.deliveryPayment : c.contact} onClose={close} closeLabel={c.closeDialog}><div className="info-panel"><span className="eyebrow dark-eyebrow">{c.store}</span><h2>{info === 'privacy' ? c.privacy : info === 'delivery' ? c.deliveryPayment : c.contact}</h2>{info === 'privacy' ? <><p>{c.privacyOne}</p><p>{c.privacyTwo}</p></> : info === 'delivery' ? <><p>{store?.settings.deliveryText}</p><p>{c.deliveryTerms} {c.shippingFee}: {store?.settings.shippingFee === null ? c.deliveryPending : money(store?.settings.shippingFee ?? 0)}.</p></> : <><p>{c.contactIntro}</p>{store?.settings.phone && <p><a href={`tel:${store.settings.phone}`}>{store.settings.phone}</a></p>}{store?.settings.email && <p><a href={`mailto:${store.settings.email}`}>{store.settings.email}</a></p>}{store?.settings.whatsapp && <p><a href={`https://wa.me/${store.settings.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">{c.whatsapp}</a></p>}{!store?.settings.phone && !store?.settings.email && !store?.settings.whatsapp && <p>{c.noContacts}</p>}</>}</div></Dialog>}
  </>;
}
