import type {Fragrance} from './catalog';
import type {StoreData} from './types';
import type {ShopLanguage} from './ShopElements';
export function savedShopLanguage():ShopLanguage{try{return localStorage.getItem('aron-language')==='fr'?'fr':'ar';}catch{return'ar';}}
export function localizedStore(store:StoreData|null,language:ShopLanguage):StoreData|null{
  if(!store||language==='ar')return store;
  const translate=<T extends {name:string;description:string;translations?:{fr?:{name?:string;description?:string}}}>(item:T):T=>({...item,name:item.translations?.fr?.name||item.name,description:item.translations?.fr?.description||item.description});
  const fr=store.settings.translations?.fr;
  return{...store,products:store.products.map(product=>({...translate(product),badge:product.translations?.fr?.badge||product.badge,highlights:product.translations?.fr?.highlights?.length?product.translations.fr.highlights:product.highlights})),categories:store.categories.map(translate),collections:store.collections.map(translate),settings:{...store.settings,tagline:fr?.tagline||store.settings.tagline,announcement:fr?.announcement||store.settings.announcement,deliveryText:fr?.deliveryText||store.settings.deliveryText}};
}
export function localizedFragrance(fragrance:Fragrance,language:ShopLanguage):Fragrance{
  if(language==='ar')return fragrance;
  const text:Record<string,[string,string,string]>={citron:['Citron','Fraîcheur et vitalité','Une senteur fraîche et citronnée pour une ambiance légère et vivifiante dans votre voiture.'],mangue:['Mangue','Fruité et gourmand','Une senteur fruitée et chaleureuse avec une touche exotique pour donner du caractère à chaque trajet.'],vanille:['Vanille','Douceur et confort','Des notes douces et chaleureuses pour une ambiance confortable et élégante dans votre voiture.'],polish:['Polish Éclat 4 en 1','Le flacon bleu est inclus dans le pack','Le quatrième produit du pack ARON, en format 200 ml. Utilisez-le selon les instructions et précautions de l’emballage, en commençant par un essai sur une petite zone peu visible.']};
  const translation=text[fragrance.id];return translation?{...fragrance,name:translation[0],note:translation[1],description:translation[2]}:fragrance;
}
export function customerError(error:unknown,language:ShopLanguage):string{
  const value=error as Error&{status?:number};
  if(language==='ar')return /[\u0600-\u06ff]/.test(value.message||'')?value.message:value.status===409?'تبدّل الثمن أو التوفر ديال شي منتوج. راجع السلة وعاود المحاولة.':'تعذر تسجيل الطلب. راجع المعلومات وعاود المحاولة.';
  if(value.status===409)return'Le prix ou la disponibilité a changé. Vérifiez votre panier et réessayez.';
  return !/[\u0600-\u06ff]/.test(value.message||'')&&value.message?value.message:'Impossible d’enregistrer la commande. Vérifiez vos informations et réessayez.';
}
