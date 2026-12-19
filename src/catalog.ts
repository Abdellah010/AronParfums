export type Fragrance = {
  id: string; name: string; latinName: string; label: number; accent: string;
  subtitle: string; note: string; description: string;
};

export const fragrances: Fragrance[] = [
  {
    id: 'citron', name: 'الحامض', latinName: 'Citron Lemon', label: 1, accent: '#bfb15a',
    subtitle: 'انتعاش خفيف ولمسة حيوية.', note: 'انتعاش كيرافقك فالطريق',
    description: 'بنوتات الحامض المنعشة، هاد البارفان كيعطي لداخل الطوموبيل جو خفيف ومفعم بالحيوية. اختيار زوين للي كيبغي الروايح الفريش، ولمسة كتخلي بداية كل مشوار أكثر انتعاشاً.',
  },
  {
    id: 'mangue', name: 'المانڭو', latinName: 'Mangue Mango', label: 2, accent: '#cb945f',
    subtitle: 'ريحة فاكهية، حلوة ومميزة.', note: 'لمسة استوائية كتبدّل الجو',
    description: 'ريحة المانڭو الفاكهية كتجمع بين الحلاوة والطابع الاستوائي، وكتعطي للطوموبيل ديالك شخصية مميزة. مناسبة للي كيبغي جو دافئ ومبهج، بعيد على الروايح المعتادة.',
  },
  {
    id: 'vanille', name: 'الفاني', latinName: 'Vanille Vanilla', label: 3, accent: '#b6a284',
    subtitle: 'نعومة، دفء وإحساس بالراحة.', note: 'ريحة ناعمة بطابع راقي',
    description: 'بنفحات الفاني الناعمة والدافئة، هاد البارفان كيخلق جو مريح داخل السيارة. ريحة متوازنة وأنيقة للي كيفضّل لمسة هادئة كتزيد لكل مشوار إحساس بالراحة.',
  },
];

export const bundleItems:Fragrance[]=[...fragrances,{
  id:'polish',name:'بوليش إيكلا 4 فـ1',latinName:'Polish Éclat',label:4,accent:'#4eafd0',
  subtitle:'عناية بمظهر السيارة حسب تعليمات العلبة.',note:'القنينة الزرقاء داخلة فالباك',
  description:'بوليش إيكلا 4 فـ1 هو المنتوج الرابع فباك ARON. القنينة الزرقاء بسعة 200 مل، للعناية بمظهر السيارة حسب تعليمات واحتياطات العلبة. جرّب أولاً فبلاصة صغيرة ومخفية، وخلي المنتوج بعيد على الأطفال.',
}];

export type Product = {
  id: string; name: string; price: number; description: string; benefits: string[];
};

export const pack: Product = {
  id: 'aron-parfum-pack', name: 'باك ARON · 4 منتوجات', price: 149,
  description: 'باك ARON للسيارة كيجمع أربع قنينات: بارفان الحامض، بارفان المانڭو، بارفان الفاني وبوليش إيكلا 4 فـ1. كل قنينة بسعة 200 مل، والمجموع 800 مل. ثلاث شخصيات عطرية ومنتوج للعناية بالتفاصيل، بثمن 149 درهم للباك كامل.',
  benefits: ['4 منتوجات فباك واحد', 'الحامض + المانڭو + الفاني + بوليش إيكلا 4 فـ1', '200 مل لكل قنينة، المجموع 800 مل', 'ثمن الباك كامل: 149 درهم'],
};
export const products: Product[] = [pack];
export const money = (amount: number) => `${amount.toLocaleString('en-US')} درهم`;
export type CartLine = { id: string; quantity: number };
export function readCart(): CartLine[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem('aron-cart') || '[]');
    if (!Array.isArray(data)) return [];
    return products.flatMap(product => {
      const line = data.find(value => value && value.id === product.id);
      return line && Number.isInteger(line.quantity) && line.quantity > 0
        ? [{ id: product.id, quantity: Math.min(line.quantity, 20) }] : [];
    });
  } catch { return []; }
}
export function matchesPack(query: string): boolean {
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f\u064B-\u065F]/g, '').replace(/[أإآ]/g, 'ا').toLowerCase().trim();
  return normalize(`${pack.name} ${pack.description} parfum parfums perfume ${fragrances.map(f => `${f.name} ${f.latinName}`).join(' ')}`).includes(normalize(query));
}
