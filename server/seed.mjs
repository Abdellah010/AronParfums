export const initialSettings = {
  storeName: 'ARON', tagline: 'الأناقة فكل طريق', announcement: 'باك ARON: ثلاث بارفانات + بوليش إيكلا 4 فـ1 · أربع قنينات بـ149 درهم',
  phone: '', whatsapp: '', email: '', shippingFee: null, freeShippingThreshold: null,
  deliveryText: 'مصاريف وآجال التوصيل كيتأكدو معاك قبل تأكيد الطلب.', acceptingOrders: true,
};
export const initialCategories = [
  { id: 'fragrances', name: 'بارفانات السيارة', slug: 'fragrances', description: 'روايح كتبدّل جو الطوموبيل ديالك.' },
  { id: 'car-care', name: 'العناية بالسيارة', slug: 'car-care', description: 'العناية كتبان فالتفاصيل.' },
];
export const initialProducts = [
  { id: 'aron-parfum-pack', name: 'باك ARON · 4 منتوجات', slug: 'signature-pack', price: 149, categoryId: 'fragrances', active: true, stock: null, badge: '4 قنينات · باك واحد', images: ['/images/label-1.png', '/images/label-2.png', '/images/label-3.png', '/images/label-4.png'],
    description: 'خلي كل مشوار عندو ريحتو الخاصة مع باك ARON للسيارة. أربع قنينات فباك واحد: بارفان الحامض للانتعاش، بارفان المانڭو بلمسته الفاكهية، بارفان الفاني بنعومته الدافئة، وبوليش إيكلا 4 فـ1 للعناية بمظهر السيارة حسب تعليمات العلبة. كل قنينة بسعة 200 مل، والمجموع 800 مل. باك كيجمع اختيار الروائح والعناية بالتفاصيل، بثمن 149 درهم للباك كامل. تبع دائماً احتياطات وتعليمات كل منتوج.',
    highlights: ['4 قنينات: الحامض، المانڭو، الفاني وبوليش إيكلا 4 فـ1', '200 مل لكل قنينة · 800 مل فالمجموع', 'الثمن للباك كامل: 149 درهم', 'قنينات ARON الأصلية برشّاش'], featured: true },
  { id: 'aron-polish', name: 'بوليش إيكلا 4 فـ1', slug: 'polish-eclat', price: null, categoryId: 'car-care', active: false, stock: null, badge: 'العناية بالسيارة', images: ['/images/label-4.png'],
    description: 'بوليش إيكلا 4 فـ1 داخل فباك ARON ديال أربع قنينات. كيجمع اللمعان، الحماية، تقليل تراكم الغبرة ومفعول طويل المدة، حسب المعلومات اللي فالعلبة. تبع تعليمات العلبة وجرّب فبلاصة صغيرة ومخفية قبل الاستعمال.',
    highlights: ['اللمعان والحماية', 'ضد تراكم الغبرة', '200 مل'], featured: false },
];
