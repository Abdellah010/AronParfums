import type{StoreProduct}from'./types';
export default function ProductImage({product}:{product:Pick<StoreProduct,'id'|'name'|'images'>}){
  const original=product.images.length>0&&product.images.every(image=>/^\/images\/label-[1-4]\.png$/.test(image));
  const pack=original&&product.id==='aron-parfum-pack';
  return <div className={`commerce-photo ${pack?'commerce-pack':''}`}><img src={pack?'/images/aron-products.png':product.images[0]} alt={product.name} loading="lazy"/></div>;
}
