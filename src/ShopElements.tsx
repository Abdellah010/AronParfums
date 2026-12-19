import type {CSSProperties} from 'react';
import {Plus, ShoppingBag} from 'lucide-react';
import type {StoreProduct} from './types';
import ProductImage from './ProductImage';

export type ShopLanguage = 'ar' | 'fr';
export const shopPrice = (value:number, language:ShopLanguage='ar') => `${new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(value)} ${language==='ar'?'درهم':'DH'}`;
const tints=['#f1ede3','#eef0e9','#f3e9de','#efebe6','#f1e7e5','#e9eeec'];
export function productTint(id:string){return tints[[...id].reduce((total,char)=>total+char.charCodeAt(0),0)%tints.length];}
export function BottleImage({label,alt='',className=''}:{label:number;alt?:string;className?:string}){
  return <div className={`ar-bottle-image ar-bottle-${label} ${className}`}><img src="/images/aron-products.png" alt={alt} loading="lazy"/></div>;
}
export function ProductCard({product,language='ar',category,allowed,onProduct,onAdd,onBuy}:{product:StoreProduct;language?:ShopLanguage;category?:string;allowed:boolean;onProduct:(product:StoreProduct)=>void;onAdd:(product:StoreProduct)=>void;onBuy:(product:StoreProduct)=>void}){
  const available=allowed&&product.stock!==0&&product.price!==null;
  return <article className="ar-product-card" style={{'--product-tint':productTint(product.id)} as CSSProperties} data-product-id={product.id}>
    <button className="ar-product-photo" onClick={()=>onProduct(product)} aria-label={`${language==='ar'?'شوف':'Voir'} ${product.name}`}><ProductImage product={product}/>{product.badge&&<span className="ar-product-badge">{product.badge}</span>}</button>
    <div className="ar-product-copy"><button className="ar-product-title" onClick={()=>onProduct(product)}>{product.name}</button><div className="ar-product-meta"><span>{product.stock===0?(language==='ar'?'سالا مؤقتاً':'Épuisé'):category||'ARON'}</span><strong>{shopPrice(product.price??0,language)}</strong></div></div>
    <div className="ar-product-actions"><button className="ar-button ar-button-dark" onClick={()=>onAdd(product)} disabled={!available}><Plus size={18}/>{language==='ar'?'زيد للسلة':'Ajouter au panier'}</button><button className="ar-button ar-button-outline" onClick={()=>onBuy(product)} disabled={!available}><ShoppingBag size={17}/>{language==='ar'?'طلب دابا':'Acheter maintenant'}</button></div>
  </article>;
}
