import type{StoreProduct}from'./types';
export default function ProductImage({product}:{product:Pick<StoreProduct,'id'|'name'|'images'>}){
  const original=product.images.length>0&&product.images.every(image=>/^\/images\/label-[1-4]\.png$/.test(image));
  const pack=original&&product.id==='aron-parfum-pack';
  const four=pack&&product.images.includes('/images/label-4.png');
  const polish=original&&product.id==='aron-polish';
  return <div className={`commerce-photo ${pack?'commerce-pack':''} ${four?'commerce-pack-four':''} ${polish?'commerce-polish':''}`}><img src={pack||polish?'/images/aron-products.png':product.images[0]} alt={product.name} loading="lazy"/></div>;
}
