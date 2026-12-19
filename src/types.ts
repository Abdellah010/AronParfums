export type FrenchContent={name?:string;description?:string;badge?:string;highlights?:string[]};
export type StoreProduct={id:string;name:string;slug:string;description:string;price:number|null;categoryId:string|null;images:string[];highlights:string[];active:boolean;featured:boolean;stock:number|null;badge:string;collectionIds:string[];createdAt:string;updatedAt:string;translations?:{fr?:FrenchContent}};
export type Category={id:string;name:string;slug:string;description:string;active:boolean;sortOrder:number;translations?:{fr?:FrenchContent}};
export type Collection=Category&{featured:boolean;productIds:string[]};
export type StoreSettings={storeName:string;tagline:string;announcement:string;phone:string;whatsapp:string;email:string;shippingFee:number|null;freeShippingThreshold:number|null;deliveryText:string;acceptingOrders:boolean;translations?:{fr?:{tagline?:string;announcement?:string;deliveryText?:string}}};
export type StoreData={products:StoreProduct[];categories:Category[];collections:Collection[];settings:StoreSettings};
export type Customer={name:string;phone:string;city:string;address:string;note:string};
export type OrderStatus='new'|'confirmed'|'shipped'|'delivered'|'cancelled'|'returned';
export type OrderItem={id:string;name:string;unitPrice:number;quantity:number;total:number;image:string};
export type Order={id:string;reference:string;customer:Customer;items:OrderItem[];subtotal:number;shippingFee:number|null;total:number;status:OrderStatus;paymentMethod:string;notes:string;createdAt:string;updatedAt:string};
export type Receipt=Pick<Order,'reference'|'subtotal'|'shippingFee'|'total'|'status'>;
export type AdminData=StoreData&{orders:Order[]};
export type AdminSession={email:string;mustChangePassword:boolean;csrf:string};
export type CartLine={id:string;quantity:number};
export const statusNames:Record<OrderStatus,string>={new:'New',confirmed:'Confirmed',shipped:'Shipped',delivered:'Delivered',cancelled:'Cancelled',returned:'Returned'};
export const nextStatuses:Record<OrderStatus,OrderStatus[]>={new:['confirmed','cancelled'],confirmed:['shipped','cancelled'],shipped:['delivered','returned'],delivered:['returned'],cancelled:[],returned:[]};
export const currency=(amount:number)=>`${new Intl.NumberFormat('fr-MA',{maximumFractionDigits:2}).format(amount)} DH`;
export function shippingFor(subtotal:number,settings:StoreSettings):number|null{return settings.freeShippingThreshold!==null&&Math.round(subtotal*100)/100>=settings.freeShippingThreshold?0:settings.shippingFee;}
export function readSavedCart():CartLine[]{try{const data:unknown=JSON.parse(localStorage.getItem('aron-cart')||'[]');if(!Array.isArray(data))return[];const seen=new Set();return data.filter(line=>line&&typeof line.id==='string'&&line.id.length<100&&Number.isInteger(line.quantity)&&line.quantity>0&&!seen.has(line.id)&&seen.add(line.id)).map(line=>({id:line.id,quantity:Math.min(20,line.quantity)}));}catch{return[];}}
