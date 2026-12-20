import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync, existsSync, unlinkSync, readFileSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { getSettings, hashPassword, verifyPassword, productFromRow, taxonomyFromRow, orderFromRow } from './database.mjs';
import {getAdminPath,isAdminPage,isOldAdminPage,adminPageHtml} from './admin-path.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
const round = value => Math.round(value * 100) / 100;
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (message, status = 400) => { throw new HttpError(status, message); };
function text(value, name, max = 200, required = false) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) fail(`Vérifiez le champ « ${name} ».`);
  return value.trim();
}
function amount(value, name, nullable = true) {
  if (value === null && nullable) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1000000) fail(`Montant invalide : ${name}.`);
  return round(value);
}
function ids(value) {
  if (!Array.isArray(value) || value.length > 100 || value.some(id => typeof id !== 'string' || id.length > 100)) fail('Sélection invalide.');
  return [...new Set(value)];
}
const bool = value => { if (typeof value !== 'boolean') fail('Valeur invalide.'); return value; };
function slug(value) { const result = text(value, 'URL', 100, true); if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(result)) fail('Utilisez des lettres minuscules, chiffres et tirets pour l’URL.'); return result; }
function sortOrder(value) { if (!Number.isInteger(value) || value < 0 || value > 10000) fail('Ordre invalide.'); return value; }
function contentTranslations(value,product=false){
  if(value===undefined)return undefined;
  if(!value||typeof value!=='object'||Array.isArray(value))fail('Traduction invalide.');
  if(value.fr===undefined)return{};
  const fr=value.fr;if(!fr||typeof fr!=='object'||Array.isArray(fr))fail('Traduction invalide.');
  const result={name:text(fr.name??'','nom français',150),description:text(fr.description??'','description française',product?6000:1000)};
  if(product){result.badge=text(fr.badge??'','badge français',80);if(fr.highlights!==undefined&&!Array.isArray(fr.highlights))fail('Avantages français invalides.');result.highlights=(fr.highlights||[]).filter(item=>typeof item!=='string'||item.trim()).map(item=>text(item,'avantage français',200,true)).slice(0,8);}
  return{fr:result};
}
function settingsTranslations(value,previous){
  if(value===undefined)return previous||{};
  if(!value||typeof value!=='object'||Array.isArray(value))fail('Traduction invalide.');
  if(value.fr===undefined)return{};
  const fr=value.fr;if(!fr||typeof fr!=='object'||Array.isArray(fr))fail('Traduction invalide.');
  return{fr:{tagline:text(fr.tagline??'','signature française',200),announcement:text(fr.announcement??'','annonce française',300),deliveryText:text(fr.deliveryText??'','livraison en français',1000)}};
}
const transitions = { new:['confirmed','cancelled'], confirmed:['shipped','cancelled'], shipped:['delivered','returned'], delivered:['returned'], cancelled:[], returned:[] };

export function createApp({ db, dataDirectory, serveFrontend = false }) {
  const app = express();
  const adminPath=getAdminPath(dataDirectory);
  const uploadsDirectory = resolve(dataDirectory, 'uploads');
  mkdirSync(uploadsDirectory, { recursive: true });
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  app.use(helmet({ strictTransportSecurity: process.env.NODE_ENV === 'production' ? undefined : false, contentSecurityPolicy: { directives: { defaultSrc:["'self'"], scriptSrc:["'self'"], styleSrc:["'self'","'unsafe-inline'",'https://fonts.googleapis.com'], fontSrc:["'self'",'https://fonts.gstatic.com'], imgSrc:["'self'",'data:'], connectSrc:["'self'"], objectSrc:["'none'"], frameAncestors:["'none'"], upgradeInsecureRequests:process.env.NODE_ENV === 'production' ? [] : null } } }));
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control','no-store');
    if (!['GET','HEAD','OPTIONS'].includes(req.method)) {
      const allowed = new Set((process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:3001,http://127.0.0.1:3001,http://127.0.0.1:4175').split(',').map(s=>s.trim()));
      const origin = req.get('origin');
      if (origin && !allowed.has(origin) && origin !== `${req.protocol}://${req.get('host')}`) return res.status(403).json({ error:'Origine non autorisée.' });
      if (req.get('sec-fetch-site') === 'cross-site') return res.status(403).json({ error:'Requête non autorisée.' });
      if (!req.is('application/json')) return res.status(415).json({ error:'Le format JSON est requis.' });
    }
    next();
  });
  app.use(express.json({ limit:'8mb' }));
  app.use((req,_res,next)=>{req.body ??= {};next();});
  app.use('/uploads', express.static(uploadsDirectory, { dotfiles:'deny', immutable:true, maxAge:'1y' }));
  const limited = (limit, windowMs) => rateLimit({ limit, windowMs, standardHeaders:'draft-8', legacyHeaders:false, message:{ error:'بزاف ديال المحاولات. عاود جرّب من بعد.' } });
  const loginLimit = limited(10, 15*60*1000);
  const orderLimit = limited(25, 60*60*1000);

  function auth(req, res, next) {
    const raw = (req.headers.cookie || '').split(';').map(s=>s.trim()).find(s=>s.startsWith('aron_session='))?.slice(13);
    const session = raw && db.prepare('SELECT sessions.*, admins.email, admins.must_change FROM sessions JOIN admins ON admins.id=sessions.admin_id WHERE token_hash=? AND expires_at>?').get(digest(raw), Date.now());
    if (!session) return res.status(401).json({ error:'Connectez-vous pour continuer.' });
    if (!['GET','HEAD'].includes(req.method) && req.get('x-csrf-token') !== session.csrf) return res.status(403).json({ error:'Session de sécurité invalide. Reconnectez-vous.' });
    req.adminSession = session; next();
  }
  function sessionCookie(res, token, maxAge = 8*60*60*1000) {
    res.cookie('aron_session', token, { httpOnly:true, sameSite:'strict', secure:process.env.COOKIE_SECURE === '1', path:'/', maxAge });
  }
  const me = session => ({ email:session.email, mustChangePassword:Boolean(session.must_change), csrf:session.csrf });
  app.get('/api/health', (_req,res)=>res.json({ ok:true }));
  app.get('/api/store', (_req,res)=> {
    const categories = db.prepare('SELECT * FROM categories WHERE active=1 ORDER BY sort_order,name').all().map(row=>taxonomyFromRow(db,row));
    const visibleCategories = new Set(categories.map(c=>c.id));
    const products = db.prepare('SELECT * FROM products WHERE active=1 AND price IS NOT NULL ORDER BY featured DESC,created_at,id').all().filter(p=>!p.category_id || visibleCategories.has(p.category_id)).map(row=>productFromRow(db,row));
    const visibleProducts = new Set(products.map(p=>p.id));
    const collections = db.prepare('SELECT * FROM collections WHERE active=1 ORDER BY sort_order,name').all().map(row=>taxonomyFromRow(db,row,true)).map(c=>({...c,productIds:c.productIds.filter(id=>visibleProducts.has(id))}));
    const visibleCollections = new Set(collections.map(c=>c.id));
    res.json({ products:products.map(p=>({...p,collectionIds:p.collectionIds.filter(id=>visibleCollections.has(id))})), categories, collections, settings:getSettings(db) });
  });
  app.post('/api/orders', orderLimit, (req,res,next)=> {
    try {
      const { customer, items, idempotencyKey, quotedSubtotal, quotedShipping } = req.body;
      if (typeof idempotencyKey !== 'string' || !/^[\da-f-]{36}$/i.test(idempotencyKey)) fail('عاود فتح صفحة الطلب.');
      const fingerprint = digest(JSON.stringify({customer,items,quotedSubtotal,quotedShipping}));
      const existing = db.prepare('SELECT * FROM orders WHERE idempotency_key=?').get(idempotencyKey);
      const receipt = row => ({ reference:row.reference, subtotal:row.subtotal, shippingFee:row.shipping_fee, total:row.total, status:row.status });
      if (existing) {
        if (existing.fingerprint !== fingerprint) fail('تبدلات معلومات الطلب. عاود المحاولة.',409);
        return res.json(receipt(existing));
      }
      const settings = getSettings(db);
      if (!settings.acceptingOrders) fail('الطلبات موقوفة مؤقتاً. عاود جرّب من بعد.',409);
      if (req.body.website) fail('الطلب ما تقبلش.');
      if (!customer || typeof customer !== 'object') fail('دخل معلومات التوصيل.');
      const clean = { name:text(customer.name,'الاسم',120,true), phone:text(customer.phone,'الهاتف',30,true).replace(/[\s().-]/g,''), city:text(customer.city ?? '','المدينة',100), address:text(customer.address,'العنوان',300,true), note:text(customer.note || '','ملاحظة',500) };
      if (!/^(?:\+212|0)[5-7]\d{8}$/.test(clean.phone)) fail('دخل رقم مغربي صحيح، بحال 0612345678.');
      if (!Array.isArray(items) || !items.length || items.length > 30) fail('السلة خاوية أو فيها خطأ.');
      const seen = new Set();
      let subtotal = 0;
      const snapshots = items.map(item=> {
        if (!item || typeof item.id !== 'string' || seen.has(item.id) || !Number.isInteger(item.quantity) || item.quantity<1 || item.quantity>20) fail('الكمية ما صحيحةش.');
        seen.add(item.id);
        const p = db.prepare('SELECT p.*, c.active as category_active FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.id=?').get(item.id);
        if (!p || !p.active || p.price === null || (p.category_id && !p.category_active)) fail('شي منتوج ما بقاش متوفر. حدّث السلة.',409);
        if (p.stock !== null && item.quantity>p.stock) fail(`الكمية المطلوبة ديال ${p.name} ما متوفراش.`,409);
        const line = round(p.price * item.quantity); subtotal = round(subtotal+line);
        return { id:p.id, name:p.name, unitPrice:p.price, quantity:item.quantity, total:line, image:JSON.parse(p.images)[0], stockReserved:p.stock!==null };
      });
      const shipping = settings.freeShippingThreshold !== null && subtotal >= settings.freeShippingThreshold ? 0 : settings.shippingFee;
      if (quotedSubtotal !== subtotal || quotedShipping !== shipping) fail('الثمن ولا مصاريف التوصيل تبدلو. حدّث الصفحة قبل تأكيد الطلب.',409);
      const total = round(subtotal+(shipping ?? 0)); const now = new Date().toISOString(); const id=randomUUID();
      const reference = `AR-${randomBytes(6).toString('hex').toUpperCase()}`;
      db.exec('BEGIN IMMEDIATE');
      try {
        for (const item of snapshots) {
          const p=db.prepare('SELECT stock FROM products WHERE id=?').get(item.id);
          if(p.stock!==null) { if(p.stock<item.quantity) fail('الكمية تبدلات. حدّث السلة.',409); db.prepare('UPDATE products SET stock=stock-?,updated_at=? WHERE id=?').run(item.quantity,now,item.id); }
        }
        db.prepare('INSERT INTO orders(id,reference,customer,items,subtotal,shipping_fee,total,idempotency_key,fingerprint,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(id,reference,JSON.stringify(clean),JSON.stringify(snapshots),subtotal,shipping,total,idempotencyKey,fingerprint,now,now);
        db.exec('COMMIT');
      } catch(error) { db.exec('ROLLBACK'); throw error; }
      res.status(201).json({reference,subtotal,shippingFee:shipping,total,status:'new'});
    } catch(error) { next(error); }
  });

  app.post('/api/auth/login', loginLimit, async(req,res,next)=> {
    try {
      const email=text(req.body.email,'email',150,true).toLowerCase(); const password=text(req.body.password,'mot de passe',200,true);
      const user=db.prepare('SELECT * FROM admins WHERE email=?').get(email);
      const valid=await verifyPassword(password,user?.password_hash || `${'0'.repeat(32)}:${'0'.repeat(128)}`);
      if(!user || !valid) fail('Adresse e-mail ou mot de passe incorrect.',401);
      db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(Date.now());
      const token=randomBytes(32).toString('hex'); const csrf=randomBytes(24).toString('hex');
      db.prepare('INSERT INTO sessions(token_hash,admin_id,csrf,expires_at) VALUES(?,?,?,?)').run(digest(token),user.id,csrf,Date.now()+8*60*60*1000);
      sessionCookie(res,token); res.json({email:user.email,mustChangePassword:Boolean(user.must_change),csrf});
    } catch(error) { next(error); }
  });
  app.get('/api/auth/me',auth,(req,res)=>res.json(me(req.adminSession)));
  app.post('/api/auth/logout',auth,(req,res)=>{db.prepare('DELETE FROM sessions WHERE token_hash=?').run(req.adminSession.token_hash);sessionCookie(res,'',0);res.json({ok:true});});
  app.post('/api/auth/password',auth,loginLimit,async(req,res,next)=> {
    try {
      const password=text(req.body.newPassword,'nouveau mot de passe',200,true); const current=text(req.body.currentPassword,'mot de passe actuel',200,true);
      if(password.length<12) fail('Choisissez un mot de passe d’au moins 12 caractères.');
      const user=db.prepare('SELECT * FROM admins WHERE id=?').get(req.adminSession.admin_id);
      if(!await verifyPassword(current,user.password_hash)) fail('Mot de passe actuel incorrect.');
      db.prepare('UPDATE admins SET password_hash=?,must_change=0 WHERE id=?').run(await hashPassword(password),user.id);
      db.prepare('DELETE FROM sessions WHERE admin_id=? AND token_hash<>?').run(user.id,req.adminSession.token_hash);
      const initialCredentials=resolve(dataDirectory,'initial-admin.txt');
      if(existsSync(initialCredentials))unlinkSync(initialCredentials);
      res.json({...me(req.adminSession),mustChangePassword:false});
    } catch(error) { next(error); }
  });
  app.use('/api/admin',auth,(req,res,next)=> { if(req.adminSession.must_change) return res.status(403).json({error:'Changez votre mot de passe initial pour continuer.'}); next(); });
  app.get('/api/admin/data',(_req,res)=>res.json({ products:db.prepare('SELECT * FROM products ORDER BY created_at,id').all().map(row=>productFromRow(db,row)), categories:db.prepare('SELECT * FROM categories ORDER BY sort_order,name').all().map(row=>taxonomyFromRow(db,row)), collections:db.prepare('SELECT * FROM collections ORDER BY sort_order,name').all().map(row=>taxonomyFromRow(db,row,true)), orders:db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all().map(orderFromRow), settings:getSettings(db) }));

  function validImages(images) {
    const values=ids(images);
    if(!values.length || values.length>6) fail('Ajoutez entre une et six images.');
    for(const image of values) if(!/^\/images\/(label-[1-4]\.png|aron-products\.png|aron-natural\.png)$/.test(image) && !(/^\/uploads\/[a-f0-9-]{36}\.(png|jpg|webp)$/.test(image) && existsSync(resolve(uploadsDirectory,image.slice(9))))) fail('Image non valide.');
    return values;
  }
  function productInput(body) {
    const p={name:text(body.name,'nom',150,true),slug:slug(body.slug),description:text(body.description,'description',6000,true),price:amount(body.price,'prix'),categoryId:body.categoryId || null,images:validImages(body.images),highlights:Array.isArray(body.highlights) ? body.highlights.map(h=>text(h,'avantage',200,true)).slice(0,8) : [],active:bool(body.active),featured:bool(body.featured),stock:body.stock,badge:text(body.badge || '','badge',80),collectionIds:ids(body.collectionIds || []),translations:contentTranslations(body.translations,true)};
    if(p.active && p.price===null) fail('Renseignez un prix avant de publier le produit.');
    if(p.stock!==null && (!Number.isInteger(p.stock) || p.stock<0 || p.stock>1000000)) fail('Stock invalide.');
    if(p.categoryId && !db.prepare('SELECT id FROM categories WHERE id=?').get(p.categoryId)) fail('Catégorie introuvable.');
    for(const id of p.collectionIds) if(!db.prepare('SELECT id FROM collections WHERE id=?').get(id)) fail('Collection introuvable.');
    return p;
  }
  function saveProduct(req,res,next) {
    try {
      const p=productInput(req.body); const id=req.params.id || randomUUID(); const now=new Date().toISOString();
      const previous=req.params.id?db.prepare('SELECT translations FROM products WHERE id=?').get(id):null;
      if(req.params.id && !previous) fail('Produit introuvable.',404);
      p.translations??=JSON.parse(previous?.translations||'{}');
      db.exec('BEGIN IMMEDIATE');
      try {
        if(req.params.id) db.prepare('UPDATE products SET name=?,slug=?,description=?,price=?,category_id=?,images=?,highlights=?,active=?,featured=?,stock=?,badge=?,translations=?,updated_at=? WHERE id=?').run(p.name,p.slug,p.description,p.price,p.categoryId,JSON.stringify(p.images),JSON.stringify(p.highlights),Number(p.active),Number(p.featured),p.stock,p.badge,JSON.stringify(p.translations),now,id);
        else db.prepare('INSERT INTO products(id,name,slug,description,price,category_id,images,highlights,active,featured,stock,badge,translations,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id,p.name,p.slug,p.description,p.price,p.categoryId,JSON.stringify(p.images),JSON.stringify(p.highlights),Number(p.active),Number(p.featured),p.stock,p.badge,JSON.stringify(p.translations),now,now);
        db.prepare('DELETE FROM collection_products WHERE product_id=?').run(id);
        for(const collectionId of p.collectionIds) db.prepare('INSERT INTO collection_products(collection_id,product_id) VALUES(?,?)').run(collectionId,id);
        db.exec('COMMIT');
      }catch(error){db.exec('ROLLBACK');throw error;}
      res.status(req.params.id?200:201).json(productFromRow(db,db.prepare('SELECT * FROM products WHERE id=?').get(id)));
    }catch(error){next(error);}
  }
  app.post('/api/admin/products',saveProduct);app.put('/api/admin/products/:id',saveProduct);
  app.delete('/api/admin/products/:id',(req,res)=>{db.prepare('DELETE FROM products WHERE id=?').run(req.params.id);res.json({ok:true});});
  for(const collection of [false,true]) {
    const table=collection?'collections':'categories';
    const save=(req,res,next)=> {
      try {
        const body=req.body;const id=req.params.id || randomUUID();const name=text(body.name,'nom',150,true);const url=slug(body.slug);const description=text(body.description || '','description',1000);const active=bool(body.active);const order=sortOrder(body.sortOrder??0);
        const previous=req.params.id?db.prepare(`SELECT translations FROM ${table} WHERE id=?`).get(id):null;
        if(req.params.id && !previous) fail('Élément introuvable.',404);
        const translations=contentTranslations(body.translations)??JSON.parse(previous?.translations||'{}');
        const selected=collection?ids(body.productIds || []):[];
        for(const productId of selected) if(!db.prepare('SELECT id FROM products WHERE id=?').get(productId)) fail('Produit introuvable.');
        const featured=collection?Number(bool(body.featured)):0;
        db.exec('BEGIN IMMEDIATE');
        try {
          if(req.params.id) db.prepare(`UPDATE ${table} SET name=?,slug=?,description=?,translations=?,active=?,sort_order=?${collection?',featured=?':''} WHERE id=?`).run(...[name,url,description,JSON.stringify(translations),Number(active),order,...(collection?[featured]:[]),id]);
          else db.prepare(`INSERT INTO ${table}(id,name,slug,description,translations,active,sort_order${collection?',featured':''}) VALUES(?,?,?,?,?,?,?${collection?',?':''})`).run(...[id,name,url,description,JSON.stringify(translations),Number(active),order,...(collection?[featured]:[])]);
          if(collection){db.prepare('DELETE FROM collection_products WHERE collection_id=?').run(id);for(const productId of selected) db.prepare('INSERT INTO collection_products(collection_id,product_id) VALUES(?,?)').run(id,productId);}
          db.exec('COMMIT');
        }catch(error){db.exec('ROLLBACK');throw error;}
        res.status(req.params.id?200:201).json(taxonomyFromRow(db,db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(id),collection));
      }catch(error){next(error);}
    };
    app.post(`/api/admin/${table}`,save);app.put(`/api/admin/${table}/:id`,save);
    app.delete(`/api/admin/${table}/:id`,(req,res,next)=>{try{if(!collection && db.prepare('SELECT id FROM products WHERE category_id=? LIMIT 1').get(req.params.id)) fail('Réaffectez les produits avant de supprimer cette catégorie.',409);db.prepare(`DELETE FROM ${table} WHERE id=?`).run(req.params.id);res.json({ok:true});}catch(error){next(error);}});
  }
  app.put('/api/admin/settings',(req,res,next)=> {
    try {
      const body=req.body;const settings={storeName:text(body.storeName,'boutique',100,true),tagline:text(body.tagline,'signature',200),announcement:text(body.announcement,'annonce',300),phone:text(body.phone,'téléphone',40),whatsapp:text(body.whatsapp,'WhatsApp',30),email:text(body.email,'email',150),shippingFee:amount(body.shippingFee,'livraison'),freeShippingThreshold:amount(body.freeShippingThreshold,'seuil de livraison offerte'),deliveryText:text(body.deliveryText,'information livraison',1000),acceptingOrders:bool(body.acceptingOrders)};
      settings.translations=settingsTranslations(body.translations,getSettings(db).translations);
      if(settings.whatsapp && !/^\+?\d{8,15}$/.test(settings.whatsapp)) fail('Numéro WhatsApp invalide.');
      if(settings.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.email)) fail('Adresse e-mail invalide.');
      db.prepare('UPDATE settings SET value=? WHERE id=1').run(JSON.stringify(settings));res.json(settings);
    }catch(error){next(error);}
  });
  app.patch('/api/admin/orders/:id',(req,res,next)=> {
    try {
      const row=db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);if(!row) fail('Commande introuvable.',404);
      if(req.body.expectedUpdatedAt!==row.updated_at) fail('Cette commande a été modifiée. Actualisez la page.',409);
      const status=req.body.status;if(!Object.hasOwn(transitions,status) || (status!==row.status && !transitions[row.status].includes(status))) fail('Ce changement de statut n’est pas possible.');
      const fee=amount(req.body.shippingFee,'livraison');const notes=text(req.body.notes || '','note interne',3000);
      if(['confirmed','shipped','delivered'].includes(status) && fee===null) fail('Confirmez les frais de livraison avec le client avant de confirmer la commande.');
      if(['shipped','delivered','returned','cancelled'].includes(row.status) && fee!==row.shipping_fee) fail('Les frais d’une commande expédiée ou terminée ne peuvent plus être modifiés.');
      db.exec('BEGIN IMMEDIATE');
      try {
        let released=row.stock_released;
        if(['cancelled','returned'].includes(status) && !released){for(const item of JSON.parse(row.items)) if(item.stockReserved)db.prepare('UPDATE products SET stock=stock+? WHERE id=? AND stock IS NOT NULL').run(item.quantity,item.id);released=1;}
        db.prepare('UPDATE orders SET status=?,shipping_fee=?,total=?,notes=?,stock_released=?,updated_at=? WHERE id=?').run(status,fee,round(row.subtotal+(fee??0)),notes,released,new Date().toISOString(),row.id);
        db.exec('COMMIT');
      }catch(error){db.exec('ROLLBACK');throw error;}
      res.json(orderFromRow(db.prepare('SELECT * FROM orders WHERE id=?').get(row.id)));
    }catch(error){next(error);}
  });
  app.get('/api/admin/orders.csv',(_req,res)=> {
    const csv=value=>`"${String(value??'').replace(/^[=+\-@\t\r]/,"'$&").replaceAll('"','""')}"`;
    const rows=[['Référence','Date','Statut','Client','Téléphone','Ville','Adresse','Produits','Sous-total','Livraison','Total']];
    for(const row of db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all()){const order=orderFromRow(row);rows.push([order.reference,order.createdAt,order.status,order.customer.name,order.customer.phone,order.customer.city,order.customer.address,order.items.map(i=>`${i.name} × ${i.quantity}`).join(' | '),order.subtotal,order.shippingFee,order.total]);}
    res.set({'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="aron-commandes.csv"'}).send('\uFEFF'+rows.map(row=>row.map(csv).join(',')).join('\r\n'));
  });
  app.post('/api/admin/uploads',(req,res,next)=> {
    try {
      const {data,mime}=req.body;if(typeof data!=='string' || data.length>7*1024*1024 || !/^[A-Za-z0-9+/=]+$/.test(data)) fail('Image invalide ou trop volumineuse (5 Mo maximum).');
      const bytes=Buffer.from(data,'base64');if(bytes.length>5*1024*1024) fail('L’image doit faire moins de 5 Mo.');
      const formats={'image/png':{ext:'.png',valid:bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))},'image/jpeg':{ext:'.jpg',valid:bytes[0]===255&&bytes[1]===216&&bytes[2]===255},'image/webp':{ext:'.webp',valid:bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP'}};
      const format=formats[mime];if(!format?.valid) fail('Choisissez une image PNG, JPG ou WebP valide.');
      const filename=randomUUID()+format.ext;writeFileSync(resolve(uploadsDirectory,filename),bytes,{flag:'wx'});res.status(201).json({url:'/uploads/'+filename});
    }catch(error){next(error);}
  });
  app.use('/api',(_req,res)=>res.status(404).json({error:'Route introuvable.'}));
  if(serveFrontend){
    const dist=resolve('dist');
    app.use((req,res,next)=>{
      if(isOldAdminPage(req.path))return res.sendStatus(404);
      if(isAdminPage(req.path,adminPath)){
        if(!['GET','HEAD'].includes(req.method))return res.sendStatus(404);
        res.set({'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer'});
        return res.type('html').send(adminPageHtml(readFileSync(resolve(dist,'index.html'),'utf8'),adminPath));
      }
      next();
    });
    app.get('/kolchi.html',(_req,res)=>res.redirect('/'));
    app.use(express.static(dist,{dotfiles:'deny'}));
    app.get('/{*path}',(req,res)=>{if(extname(req.path))return res.sendStatus(404);res.sendFile(resolve(dist,'index.html'));});
  }
  app.use((error,_req,res,_next)=> {
    if(error.code?.startsWith('SQLITE_CONSTRAINT') || (Number(error.errcode)&255)===19) return res.status(409).json({error:'Cette URL existe déjà ou cet élément est encore utilisé.'});
    if(error.type==='entity.too.large') return res.status(413).json({error:'Fichier trop volumineux.'});
    if(error instanceof SyntaxError) return res.status(400).json({error:'Données JSON invalides.'});
    if(!(error instanceof HttpError)) console.error('Server error:',error.message);
    res.status(error.status || 500).json({error:error.status ? error.message : 'وقع مشكل فالخادم. عاود جرّب.'});
  });
  return app;
}
