export const initialSettings = {
  storeName: 'ARON', tagline: 'الأناقة فكل طريق', announcement: 'باك البارفانات: الحامض، المانڭو والفاني بـ199 درهم',
  phone: '', whatsapp: '', email: '', shippingFee: null, freeShippingThreshold: null,
  deliveryText: 'مصاريف وآجال التوصيل كيتأكدو معاك قبل تأكيد الطلب.', acceptingOrders: true,
};
export const initialCategories = [
  { id: 'fragrances', name: 'بارفانات السيارة', slug: 'fragrances', description: 'روايح كتبدّل جو الطوموبيل ديالك.' },
  { id: 'car-care', name: 'العناية بالسيارة', slug: 'car-care', description: 'العناية كتبان فالتفاصيل.' },
];
export const initialProducts = [
  { id: 'aron-parfum-pack', name: 'باك بارفانات ARON', slug: 'signature-pack', price: 199, categoryId: 'fragrances', active: true, stock: null, badge: '3 روايح · باك واحد', images: ['/images/label-1.png', '/images/label-2.png', '/images/label-3.png'],
    description: 'خلي كل مشوار عندو ريحتو الخاصة مع باك بارفانات ARON للسيارة. باك واحد كيجمع انتعاش الحامض، حلاوة المانڭو ودفء الفاني: ثلاث شخصيات عطرية مختلفة باش تبدّل الجو على حساب الذوق والمزاج ديالك. كل بارفان بسعة 200 مل، والمجموع 600 مل. اختيار عملي للي كيبغي طوموبيل بريحة زوينة ولمسة راقية، بثمن 199 درهم للباك كامل.',
    highlights: ['3 بارفانات: الحامض، المانڭو والفاني', '200 مل لكل بارفان · 600 مل فالمجموع', 'تصاميم ARON الأصلية'], featured: true },
  { id: 'aron-polish', name: 'بوليش إيكلا 4 فـ1', slug: 'polish-eclat', price: null, categoryId: 'car-care', active: false, stock: null, badge: 'العناية بالسيارة', images: ['/images/label-4.png'],
    description: 'بوليش إيكلا كيجمع اللمعان، الحماية، تقليل تراكم الغبرة ومفعول طويل المدة، حسب المعلومات اللي فالعلبة. منتوج مستقل على باك البارفانات. تبع تعليمات العلبة وجرّب فبلاصة صغيرة ومخفية قبل الاستعمال.',
    highlights: ['اللمعان والحماية', 'ضد تراكم الغبرة', '200 مل'], featured: false },
];
