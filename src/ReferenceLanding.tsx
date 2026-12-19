import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ShoppingBag, Search, Check, Package, Droplets, ShieldCheck, Leaf, Sparkles, Headphones, ChevronLeft, ChevronRight } from 'lucide-react';
import { fragrances, pack, money, type Fragrance } from './catalog';
import type { StoreData } from './types';

type Props = {
  store: StoreData | null; catalog: ReactNode; submitting: boolean; orderError: string;
  count: number; onCart: () => void; onSearch: () => void; onPack: () => void;
  onFragrance: (fragrance: Fragrance) => void; onInfo: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>, quantity: number) => void;
};

const slideColors = ['#bf8f58', '#d3bb4e', '#c88a4a', '#d4c3a1'];
const copy = {
  ar: {
    nav:['الرئيسية','المنتوجات','التفاصيل','على ARON','تواصل معانا'],
    signature:'CAR FRAGRANCES · ESSENCE OF ELEGANCE', kicker:'ثلاث روايح، ولمسة وحدة راقية',
    title:'باك ARON', subtitle:'ريحة زوينة فكل مشوار',
    description:'انتعاش الحامض، حلاوة المانڭو ونعومة الفاني. ثلاث شخصيات عطرية مختلفة فباك واحد، باش تختار الجو اللي كيناسب ذوقك وتخلي كل مشوار عندو طابع خاص.',
    names:['الباك كامل','الحامض','المانڭو','الفاني'], order:'طلب الباك دابا',
    galleryKicker:'كل هاد الروايح داخلين فالباك', galleryTitle:'اكتاشف الريحة اللي كتشبه ليك', galleryNote:'200 مل لكل بارفان',
    packTitle:'الباك كامل بـ199 درهم', packNote:'الحامض + المانڭو + الفاني',
    details:[['ثلاث روايح مختلفة','الانتعاش، الحلاوة والنعومة، مجموعين فباك واحد.'],['200 مل لكل بارفان','600 مل فالمجموع، بتصاميم ARON الأصلية.'],['رشّاش عملي','قنينة برشّاش، باش يكون الاستعمال سهل حسب تعليمات العلبة.']],
    storyKicker:'التوازن بين', storyTitle:'الانتعاش والأناقة', storyText:'فالطريق للخدمة، فخرجة مع الناس اللي كتعز ولا فسفرية جديدة، ريحة زوينة كتزيد للتجربة إحساس آخر. مع ARON، التفاصيل الصغيرة كتولي جزء من المشوار ديالك.', storySignature:'التفاصيل كتفرق ♡',
    promises:[['حنا معاك','المعلومات اللي كتحتاج على الباك'],['تصاميم ARON الأصلية','بارفانات السيارة بسعة 200 مل'],['باك واضح','3 بارفانات مجموعين بـ199 درهم'],['التوصيل','المصاريف والآجال كيتأكدو من بعد']],
    orderKicker:'كمّل الطلب ديالك', orderTitle:'باقي غير', orderAccent:'خطوة صغيرة.', orderText:'اختار عدد الباكات وعمّر معلوماتك. الطلب كيوصل مباشرة للمتجر، ونتاصلو بيك باش نأكدو التفاصيل ومصاريف التوصيل قبل الإرسال.',
    protected:'معلوماتك خاصة بالطلب', demo:'الدفع عند الاستلام', selection:'الاختيار ديالك', included:'شنو داخل فالباك؟', customerTitle:'معلومات التوصيل', customerHint:'عمّر المعلومات باش نأكدو الطلب والتوصيل',
    name:'الاسم الكامل', namePlaceholder:'مثلاً: سارة العلوي', phone:'رقم الهاتف', city:'المدينة', cityPlaceholder:'مثلاً: الدار البيضاء', address:'العنوان', addressPlaceholder:'الحي، الزنقة، رقم الدار', quantity:'عدد الباكات', total:'مجموع المنتجات', confirm:'رسل الطلب للتأكيد', note:'ثمن الباك 199 درهم. مصاريف التوصيل ما داخلاش فالمجموع.',
    faqKicker:'قبل ما تختار', faqTitle:'أسئلة كتجينا بزاف.',
    faqs:[['شنو داخل فباك 199 درهم؟','الباك كيجمع الحامض والمانڭو والفاني، كل واحد بسعة 200 مل. البارفانات الثلاثة كيتباعو مجموعين فباك واحد بـ199 درهم.'],['واش البوليش داخل فالباك؟','لا. بوليش إيكلا 4 فـ1 منتوج مستقل، وما داخلش فعرض البارفانات ديال 199 درهم.'],['كيفاش نستعمل البارفانات؟','تبع التعليمات والاحتياطات اللي فالعلبة. تجنّب الرش على الشاشات وأزرار التحكم والأسطح الحساسة، وخلي المنتوج بعيد على الأطفال.'],['كيفاش كيدوز التوصيل؟','مصاريف التوصيل والمدن والآجال غادي يتحددو قبل الإطلاق التجاري. نتاصلو بيك باش نأكدو تفاصيل الطلب قبل الإرسال، والدفع كيكون عند الاستلام.']],
    tagline:'انتعاش كتحس بيه. أناقة كتبان فالتفاصيل.', rights:'جميع الحقوق محفوظة', demoFooter:'الدفع عند الاستلام · التوصيل كيتأكد قبل الإرسال',
  },
  fr: {
    nav:['Accueil','Produits','Détails','À propos','Contact'],
    signature:'CAR FRAGRANCES · ESSENCE OF ELEGANCE', kicker:'Trois senteurs, une signature élégante',
    title:'Le pack parfums ARON', subtitle:'Chaque trajet mérite sa signature',
    description:'La fraîcheur du citron, la gourmandise de la mangue et la douceur de la vanille. Trois personnalités olfactives réunies dans un pack pour créer l’ambiance qui vous ressemble.',
    names:['Le pack complet','Citron','Mangue','Vanille'], order:'Commander le pack',
    galleryKicker:'Ces trois parfums sont inclus dans le pack', galleryTitle:'Découvrez votre signature', galleryNote:'200 ml par parfum',
    packTitle:'Le pack complet à 199 DH', packNote:'Citron + Mangue + Vanille',
    details:[['Trois senteurs différentes','Fraîcheur, gourmandise et douceur dans un seul pack.'],['200 ml par parfum','600 ml au total, avec les visuels originaux ARON.'],['Un spray pratique','Un flacon avec pulvérisateur, à utiliser selon les instructions de l’emballage.']],
    storyKicker:'L’équilibre entre', storyTitle:'fraîcheur et élégance', storyText:'Sur le chemin du travail, lors d’une sortie ou d’un nouveau voyage, une belle senteur transforme l’ambiance. Avec ARON, les petits détails font partie de votre quotidien.', storySignature:'Le sens du détail ♡',
    promises:[['À vos côtés','Les informations pour bien choisir'],['Visuels ARON originaux','Parfums voiture en format 200 ml'],['Un pack complet','Trois parfums réunis pour 199 DH'],['Livraison','Conditions et délais à confirmer']],
    orderKicker:'Finalisez votre commande', orderTitle:'Plus qu’une', orderAccent:'petite étape.', orderText:'Choisissez le nombre de packs et renseignez vos coordonnées. Votre demande est transmise à la boutique. Nous vous contacterons pour confirmer la livraison avant expédition.',
    protected:'Coordonnées réservées à la commande', demo:'Paiement à la livraison', selection:'Votre sélection', included:'Le contenu du pack', customerTitle:'Informations de livraison', customerHint:'Renseignez vos coordonnées de livraison',
    name:'Nom complet', namePlaceholder:'Ex. Sara Alaoui', phone:'Téléphone', city:'Ville', cityPlaceholder:'Ex. Casablanca', address:'Adresse', addressPlaceholder:'Quartier, rue et numéro', quantity:'Nombre de packs', total:'Total des produits', confirm:'Envoyer la commande', note:'199 DH par pack. Les frais de livraison ne sont pas inclus.',
    faqKicker:'Avant de choisir', faqTitle:'Questions fréquentes.',
    faqs:[['Que contient le pack à 199 DH ?','Le pack comprend Citron, Mangue et Vanille, chacun de 200 ml. Les trois parfums sont vendus ensemble à 199 DH.'],['Le polish est-il inclus ?','Non. Le Polish Éclat 4 en 1 est un produit distinct et ne fait pas partie du pack à 199 DH.'],['Comment utiliser les parfums ?','Suivez les instructions et précautions de l’emballage. Évitez les écrans, les commandes et les surfaces sensibles. Conservez hors de portée des enfants.'],['Comment fonctionne la livraison ?','Les tarifs, zones et délais seront précisés avant l’ouverture commerciale. Nous vous contacterons pour confirmer la commande avant expédition. Le paiement se fait à la livraison.']],
    tagline:'La fraîcheur se ressent. L’élégance se voit dans les détails.', rights:'Tous droits réservés', demoFooter:'Paiement à la livraison · Expédition après confirmation',
  },
};

export function BottleVisual({ label, className = '', alt = '' }: { label: number; className?: string; alt?: string }) {
  return <div className={`product-visual aron-bottle-visual bottle-position-${label} ${className}`}><img src="/images/aron-products.png" alt={alt} /></div>;
}
function PackPhoto({ className = '' }: { className?: string }) {
  return <div className={`product-visual aron-pack-photo ${className}`}><img src="/images/aron-products.png" alt="باك ARON: الحامض، المانڭو والفاني" /></div>;
}

export default function ReferenceLanding(props: Props) {
  const [language, setLanguage] = useState<'ar' | 'fr'>('ar');
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selected, setSelected] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const packProduct=props.store?.products.find(product=>product.id===pack.id);
  const packPrice=packProduct?.price ?? 199;
  const rewrite=(value:unknown):unknown=>typeof value==='string'?value.replaceAll('199',String(packPrice)):Array.isArray(value)?value.map(rewrite):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([key,item])=>[key,rewrite(item)])):value;
  const t=rewrite(copy[language]) as typeof copy['ar'];
  const canOrder=!!props.store?.settings.acceptingOrders&&!!packProduct&&packProduct.stock!==0;
  const maximum=Math.max(1,Math.min(20,packProduct?.stock??20));
  const delivery=props.store?.settings.deliveryText||'';
  const storeName=props.store?.settings.storeName||'ARON';
  const storeTagline=props.store?.settings.tagline||t.tagline;
  const subtotal=packPrice*quantity;
  const shipping=props.store?.settings.freeShippingThreshold!==null&&props.store?.settings.freeShippingThreshold!==undefined&&subtotal>=props.store.settings.freeShippingThreshold?0:props.store?.settings.shippingFee??null;
  useEffect(()=>setQuantity(current=>Math.min(current,maximum)),[maximum]);
  useEffect(()=>{ document.documentElement.dir=language==='ar'?'rtl':'ltr';document.documentElement.lang=language==='ar'?'ary':'fr'; },[language]);
  useEffect(()=> {
    if(paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer=window.setInterval(()=>setSlide(current=>(current+1)%4),4500);
    return()=>window.clearInterval(timer);
  },[paused]);
  const order=()=>document.getElementById('order')?.scrollIntoView({behavior:'smooth',block:'start'});
  const pick=(index:number)=>{setSelected(index);setSlide(index+1);setPaused(true);};
  const rotate=(delta:number)=>{setSlide(current=>(current+delta+4)%4);setPaused(true);};
  const links=['#top','#shop','#details','#story','#faq'];
  return <div id="top" className={`site-shell lang-${language}`}>
    <a className="skip-link" href="#order">{language==='ar'?'دوز مباشرة للطلب':'Aller à la commande'}</a>
    {props.store?.settings.announcement&&<div className="commerce-announcement">{props.store.settings.announcement}</div>}
    <header className="site-header">
      <a className="brand" href="#top" aria-label={`${storeName} — الصفحة الرئيسية`}><span>{storeName}</span><small>ESSENCE OF ELEGANCE</small></a>
      <nav className={menuOpen?'open':''} aria-label="القائمة الرئيسية">{t.nav.map((name,index)=><a className={index===0?'active':''} href={links[index]} key={links[index]} onClick={()=>setMenuOpen(false)}>{name}</a>)}</nav>
      <div className="header-tools"><button className="language-toggle" onClick={()=>setLanguage(language==='ar'?'fr':'ar')} aria-label={language==='ar'?'Passer en français':'التبديل إلى العربية'}>{language==='ar'?'FR':'ع'}</button><button onClick={props.onSearch} aria-label="قلّب على منتوج"><Search /></button><button onClick={props.onCart} aria-label={`حلّ السلة، ${props.count} باك`}><ShoppingBag /><i>{props.count}</i></button></div>
      <button className="menu-button" type="button" aria-label={menuOpen?'سدّ القائمة':'حلّ القائمة'} aria-expanded={menuOpen} onClick={()=>setMenuOpen(!menuOpen)}><span/><span/><span/></button>
    </header>
    <main>
      <section className="color-showcase hero-slideshow" aria-label={t.title} onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)}>
        <div className="slideshow-stage">
          {slide===0?<PackPhoto className="stage-pack"/>:<BottleVisual label={slide} className="stage-bottle" alt={`${t.title} — ${t.names[slide]}`}/>}
          <div className="slideshow-brand" aria-hidden="true"><span>A</span><b>ARON</b></div>
          <button className="slide-arrow slide-previous" type="button" onClick={()=>rotate(-1)} aria-label="الصورة السابقة"><ChevronLeft/></button><button className="slide-arrow slide-next" type="button" onClick={()=>rotate(1)} aria-label="الصورة التالية"><ChevronRight/></button>
          <span className="slide-counter">{String(slide+1).padStart(2,'0')} / 04</span>
          <span className="stage-caption">{language==='ar'?`3 بارفانات × 200 مل · الباك كامل بـ${packPrice} درهم`:`3 parfums × 200 ml · Le pack à ${packPrice} DH`}</span>
        </div>
        <div className="slideshow-copy"><p className="hero-signature">ARON <small>{t.signature}</small></p><p className="kicker">{t.kicker}</p><h1>{t.title}<br/><em>{t.subtitle}</em></h1><p>{t.description}</p><div className="current-slide-color"><i style={{background:slideColors[slide]}}/><span>{t.names[slide]}</span><b>{language==='ar'?money(packPrice):`${packPrice} DH`}</b></div><button className="showcase-order-button" onClick={order} disabled={!canOrder}>{canOrder?t.order:(language==='ar'?'غير متوفر حالياً':'Indisponible')}<ShoppingBag/></button><div className="slide-dots" aria-label="اختار صورة المنتوج">{t.names.map((name,index)=><button className={slide===index?'active':''} onClick={()=>{setSlide(index);setPaused(true);}} aria-label={name} aria-pressed={slide===index} key={name}><span style={{background:slideColors[index]}}/></button>)}</div></div>
        <div className="slide-thumbnails">{t.names.map((name,index)=><button className={slide===index?'active':''} onClick={()=>{setSlide(index);setPaused(true);}} aria-label={`شوف ${name}`} key={index}>{index===0?<PackPhoto/>:<BottleVisual label={index}/>}<span>{name}</span></button>)}</div>
      </section>

      {props.catalog}
      <section className="collection" id="collection"><div className="collection-picker"><p>{t.galleryKicker}</p><h2>{t.galleryTitle}</h2><i/><div className="picker-swatches">{fragrances.map((fragrance,index)=><button key={fragrance.id} className={selected===index?'active':''} onClick={()=>pick(index)} aria-label={t.names[index+1]} aria-pressed={selected===index}><span style={{background:slideColors[index+1]}}/><small>{t.names[index+1]}</small></button>)}</div><h3>{t.galleryNote}</h3><div className="aron-pack-choice"><Package size={19}/><span><b>{t.packTitle}</b><small>{t.packNote}</small></span></div><button className="picker-pack-link" onClick={props.onPack}>{language==='ar'?'شوف تفاصيل الباك':'Détails du pack'}<ArrowLeft size={14}/></button></div><div className="color-gallery">{fragrances.map((fragrance,index)=><button key={fragrance.id} className={`color-card ${selected===index?'selected':''}`} onClick={()=>{pick(index);props.onFragrance(fragrance);}} aria-label={`تعرّف على ${fragrance.name}`}><BottleVisual label={fragrance.label} alt={`ARON ${fragrance.name}، 200 مل`}/><span><b>{t.names[index+1]}</b><small>0{index+1}</small></span></button>)}</div></section>

      <section className="detail-grid" id="details">{t.details.map(([title,description],index)=><article key={title}><div className={`detail-photo aron-detail-${index}`}><BottleVisual label={index+1}/></div><h3>{title}</h3><p>{description}</p></article>)}</section>

      <section className="lifestyle-story" id="story"><div className="aron-story-picture"><BottleVisual label={1}/></div><div><p>{t.storyKicker}</p><h2>{t.storyTitle}</h2><span>{t.storyText}</span><b>{t.storySignature}</b></div><div className="aron-story-picture"><BottleVisual label={3}/></div></section>

      <section className="promise-bar" aria-label="مميزات الباك">{t.promises.map(([title,description],index)=>{const Icon=[Headphones,Check,ShieldCheck,Package][index];return <article key={title}><Icon/><div><b>{title}</b><span>{description}</span></div></article>;})}</section>

      <section className="aron-fragrance-notes" id="notes"><div className="section-heading compact"><div><p className="kicker">{language==='ar'?'كل ريحة، عندها شخصيتها':'À chaque senteur sa personnalité'}</p><h2>{language==='ar'?'اكتاشف مكونات الباك.':'Les trois signatures du pack.'}</h2></div><span className="notes-pack-price">3 × 200 {language==='ar'?'مل':'ml'} <b>{language==='ar'?money(packPrice):`${packPrice} DH`}</b></span></div><div className="notes-grid">{fragrances.map((fragrance,index)=>{const Icon=[Leaf,Sparkles,Droplets][index];return <article key={fragrance.id}><Icon/><span>0{index+1}</span><h3>{t.names[index+1]}</h3><p>{language==='ar'?fragrance.description:['Des notes fraîches et citronnées pour une ambiance légère et vivifiante dans votre voiture.','Une senteur fruitée et gourmande, avec une touche exotique qui donne du caractère à chaque trajet.','Des notes douces et chaleureuses qui créent une ambiance confortable et élégante.'][index]}</p><small>{language==='ar'?'داخل فباك البارفانات':'Inclus dans le pack de parfums'}</small></article>;})}</div></section>

      <section className="order-section" id="order"><div className="order-intro"><p className="kicker">{t.orderKicker}</p><h2>{t.orderTitle}<br/><em>{t.orderAccent}</em></h2><p>{t.orderText}</p><div className="order-assurance"><span><ShieldCheck/><b>{t.protected}</b></span><span><Check/><b>{t.demo}</b></span></div></div><form className="order-card" onSubmit={event=>props.onSubmit(event,quantity)}><div className="order-summary"><PackPhoto/><div><small>{t.selection}</small><h3>{language==='ar'?pack.name:'Pack parfums ARON'}</h3><p>{t.packNote} · 3 × 200 {language==='ar'?'مل':'ml'}</p></div><strong>{language==='ar'?money(packPrice*quantity):`${packPrice*quantity} DH`}</strong></div><div className="aron-included-products"><span>{t.included}</span>{t.names.slice(1).map((name,index)=><b key={name}><i style={{background:slideColors[index+1]}}/>{name}<Check size={12}/></b>)}</div><div className="customer-fields"><div className="form-section-title"><span>01</span><div><h3>{t.customerTitle}</h3><p>{t.customerHint}</p></div></div><div className="form-grid"><label><span>{t.name}</span><input name="name" autoComplete="name" placeholder={t.namePlaceholder} maxLength={120} required/></label><label><span>{t.phone}</span><input name="phone" autoComplete="tel" placeholder="06 00 00 00 00" type="tel" inputMode="tel" maxLength={25} dir="ltr" required/></label><label><span>{t.city}</span><input name="city" autoComplete="address-level2" placeholder={t.cityPlaceholder} maxLength={100} required/></label><label><span>{t.address}</span><input name="address" autoComplete="street-address" placeholder={t.addressPlaceholder} maxLength={300} required/></label></div></div><div className="quantity-row"><span>{t.quantity}</span><div><button type="button" onClick={()=>setQuantity(Math.max(1,quantity-1))} disabled={quantity===1} aria-label="نقص عدد الباكات">−</button><b>{quantity}</b><button type="button" onClick={()=>setQuantity(Math.min(maximum,quantity+1))} disabled={quantity>=maximum} aria-label="زيد عدد الباكات">+</button></div><strong>{t.total}: {language==='ar'?money(packPrice*quantity):`${packPrice*quantity} DH`}</strong></div><div className="commerce-delivery-quote"><span>{language==='ar'?'التوصيل':'Livraison'}</span><b>{shipping===null?(language==='ar'?'كيتأكد معاك قبل الإرسال':'À confirmer avant expédition'):shipping===0?(language==='ar'?'مجاني':'Offerte'):`${shipping} DH`}</b></div><p className="commerce-order-contact">{language==='ar'?'بتأكيد الطلب، كتوافق نتاصلو بيك باش نأكدو المعلومات والتوصيل.':'En confirmant, vous acceptez que nous vous contactions pour valider la commande.'}</p>{props.orderError&&<p className="commerce-form-error" role="alert">{props.orderError}</p>}<button className="submit-order" type="submit" disabled={!canOrder||props.submitting}>{props.submitting?(language==='ar'?'كنسجّلو الطلب…':'Enregistrement…'):t.confirm}<ArrowRight/></button><p className="form-note">{delivery||t.note}</p></form></section>

      <section className="faq" id="faq"><div><p className="kicker">{t.faqKicker}</p><h2>{t.faqTitle}</h2><button className="aron-contact-link" onClick={props.onInfo}>{language==='ar'?'تواصل معانا':'Nous contacter'}<ArrowLeft size={14}/></button></div><div>{t.faqs.map(([question,answer],index)=><details key={question}><summary>{question}<span>+</span></summary><p>{index===3&&delivery?delivery:answer}</p></details>)}</div></section>
    </main>
    <footer><a className="brand" href="#top"><span>{storeName}</span><small>ESSENCE OF ELEGANCE</small></a><p>{storeTagline}</p><span>© {new Date().getFullYear()} {storeName} · {t.rights}</span><small className="aron-demo-footer">{t.demoFooter}</small></footer>
    <button className="mobile-order" onClick={order} disabled={!canOrder}><span>{t.order}</span><b>{language==='ar'?money(packPrice):`${packPrice} DH`}</b></button>
  </div>;
}
