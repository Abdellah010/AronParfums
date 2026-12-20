import{test,before,after}from'node:test';
import assert from'node:assert/strict';
import{mkdtemp,rm,readFile,access}from'node:fs/promises';
import{tmpdir}from'node:os';import{join,resolve}from'node:path';import{randomBytes,randomUUID}from'node:crypto';
import{openDatabase}from'../server/database.mjs';import{createApp}from'../server/app.mjs';
let directory,db,server,url,cookie,csrf;
const email='test-admin@example.test',password=randomBytes(18).toString('hex');
before(async()=>{
  directory=await mkdtemp(join(tmpdir(),'aron-api-test-'));
  const oldEmail=process.env.ARON_ADMIN_EMAIL,oldPassword=process.env.ARON_ADMIN_PASSWORD;
  process.env.ARON_ADMIN_EMAIL=email;process.env.ARON_ADMIN_PASSWORD=password;
  ({db}=await openDatabase(directory));
  if(oldEmail===undefined)delete process.env.ARON_ADMIN_EMAIL;else process.env.ARON_ADMIN_EMAIL=oldEmail;
  if(oldPassword===undefined)delete process.env.ARON_ADMIN_PASSWORD;else process.env.ARON_ADMIN_PASSWORD=oldPassword;
  const app=createApp({db,dataDirectory:directory});server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));url=`http://127.0.0.1:${server.address().port}`;
  const response=await fetch(url+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});assert.equal(response.status,200);cookie=response.headers.getSetCookie()[0].split(';')[0];csrf=(await response.json()).csrf;
});
after(async()=>{if(server){await new Promise(resolve=>server.close(resolve));}db?.close();if(directory){assert.ok(resolve(directory).startsWith(resolve(tmpdir())+requireSeparator()));await rm(directory,{recursive:true,force:true,maxRetries:5,retryDelay:100});}});
function requireSeparator(){return process.platform==='win32'?'\\':'/';}
async function request(path,{method='GET',body,admin=true,headers={}}={}){const response=await fetch(url+path,{method,headers:{...(admin?{Cookie:cookie,'X-CSRF-Token':csrf}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{}),...headers},...(body!==undefined?{body:JSON.stringify(body)}:{})});const data=response.headers.get('content-type')?.includes('application/json')?await response.json():await response.text();return{response,data};}
const customer={name:'Test customer',phone:'0612345678',city:'Casablanca',address:'Fictional test address',note:''};
function orderBody(id='aron-parfum-pack',quantity=1,price=149){return{customer,items:[{id,quantity}],quotedSubtotal:price*quantity,quotedShipping:null,idempotencyKey:randomUUID()};}

test('private admin APIs require a session and CSRF; foreign origins are rejected',async()=>{
  assert.equal((await request('/api/admin/data',{admin:false})).response.status,401);
  assert.equal((await request('/api/admin/settings',{method:'PUT',body:{},headers:{'X-CSRF-Token':'incorrect'}})).response.status,403);
  assert.equal((await request('/api/orders',{method:'POST',body:orderBody(),admin:false,headers:{Origin:'https://untrusted.example'}})).response.status,403);
  const login=await request('/api/auth/login',{method:'POST',body:{email,password:'wrong password'},admin:false});assert.equal(login.response.status,401);
  const row=db.prepare('SELECT password_hash FROM admins WHERE email=?').get(email);assert.equal(row.password_hash.includes(password),false);assert.ok(row.password_hash.includes(':'));
});

test('public catalogue excludes drafts and hides customer data',async()=>{
  const{data}=await request('/api/store',{admin:false});assert.equal(data.products.length,1);assert.equal(data.products[0].price,149);assert.equal(data.products[0].id,'aron-parfum-pack');assert.equal(data.products.some(p=>p.id==='aron-polish'),false);assert.equal('orders'in data,false);assert.equal('admins'in data,false);
});

test('French catalogue content persists and older admin payloads preserve translations',async()=>{
 const store=(await request('/api/store',{admin:false})).data;
 assert.equal(store.products[0].translations.fr.name,'Pack ARON · 4 produits');
 for(const [resource,body] of [
  ['categories',{name:'فئة تجريبية',slug:'bilingual-category',description:'AR category',active:true,sortOrder:9}],
  ['collections',{name:'تشكيلة تجريبية',slug:'bilingual-collection',description:'AR collection',active:true,featured:false,sortOrder:9,productIds:[]}],
  ['products',{name:'منتوج تجريبي',slug:'bilingual-product',description:'AR product',price:29,categoryId:null,images:['/images/label-1.png'],highlights:[],active:false,featured:false,stock:2,badge:'',collectionIds:[]}],
 ]){
  const translations={fr:{name:'Contenu français',description:'Description en français',...(resource==='products'?{badge:'Nouveau',highlights:['Premier avantage']}: {})}};
  const created=await request('/api/admin/'+resource,{method:'POST',body:{...body,translations}});assert.equal(created.response.status,201);assert.deepEqual(created.data.translations,translations);
  const updated=await request(`/api/admin/${resource}/${created.data.id}`,{method:'PUT',body:{...body,name:'Updated base content'}});assert.equal(updated.response.status,200);assert.deepEqual(updated.data.translations,translations);
  const invalid=await request(`/api/admin/${resource}/${created.data.id}`,{method:'PUT',body:{...body,translations:{fr:{name:'x'.repeat(151)}}}});assert.equal(invalid.response.status,400);
 }
 const settings=store.settings;const fr={tagline:'Une signature française',announcement:'Annonce française',deliveryText:'Livraison confirmée avec vous'};
 assert.equal((await request('/api/admin/settings',{method:'PUT',body:{...settings,translations:{fr}}})).response.status,200);
 const {translations,...legacySettings}=settings;
 await request('/api/admin/settings',{method:'PUT',body:legacySettings});
 assert.deepEqual((await request('/api/store',{admin:false})).data.settings.translations.fr,fr);
 await request('/api/admin/settings',{method:'PUT',body:settings});
});

test('categories, collections and products persist, filter publicly, and enforce relationships',async()=>{
  let result=await request('/api/admin/categories',{method:'POST',body:{name:'Test accessories',slug:'test-accessories',description:'Test category',active:true,sortOrder:2}});assert.equal(result.response.status,201);const category=result.data;
  result=await request('/api/admin/collections',{method:'POST',body:{name:'Test collection',slug:'test-collection',description:'Test collection',active:true,featured:true,sortOrder:1,productIds:[]}});assert.equal(result.response.status,201);const collection=result.data;
  const product={name:'Test product',slug:'test-product',description:'A test-only catalogue product.',price:49,categoryId:category.id,images:['/images/label-1.png'],highlights:['Test highlight'],active:true,featured:false,stock:3,badge:'New',collectionIds:[collection.id]};
  result=await request('/api/admin/products',{method:'POST',body:product});assert.equal(result.response.status,201);const p=result.data;
  let store=(await request('/api/store',{admin:false})).data;assert.equal(store.products.find(item=>item.id===p.id).categoryId,category.id);assert.ok(store.collections.find(c=>c.id===collection.id).productIds.includes(p.id));
  assert.equal((await request(`/api/admin/categories/${category.id}`,{method:'DELETE',body:{}})).response.status,409);
  assert.equal((await request('/api/admin/categories',{method:'POST',body:{...category,id:undefined}})).response.status,409);
  await request(`/api/admin/categories/${category.id}`,{method:'PUT',body:{...category,active:false}});store=(await request('/api/store',{admin:false})).data;assert.equal(store.products.some(item=>item.id===p.id),false);assert.equal(store.collections.find(c=>c.id===collection.id).productIds.includes(p.id),false);
  await request(`/api/admin/categories/${category.id}`,{method:'PUT',body:{...category,active:true}});
  assert.equal(db.prepare('SELECT name FROM products WHERE id=?').get(p.id).name,'Test product');
});

test('orders use server prices, reject unavailable stock, and retry idempotently',async()=>{
  const forged=orderBody();forged.quotedSubtotal=1;assert.equal((await request('/api/orders',{method:'POST',body:forged,admin:false})).response.status,409);
  const hidden=orderBody('aron-polish',1,0);assert.equal((await request('/api/orders',{method:'POST',body:hidden,admin:false})).response.status,409);
  const badPhone=orderBody();badPhone.customer={...customer,phone:'123'};assert.equal((await request('/api/orders',{method:'POST',body:badPhone,admin:false})).response.status,400);
  const p=db.prepare("SELECT id FROM products WHERE slug='test-product'").get();const body=orderBody(p.id,2,49);
  const first=await request('/api/orders',{method:'POST',body,admin:false});assert.equal(first.response.status,201);assert.equal(first.data.total,98);assert.equal(first.data.shippingFee,null);
  assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(p.id).stock,1);
  const retry=await request('/api/orders',{method:'POST',body,admin:false});assert.equal(retry.response.status,200);assert.equal(retry.data.reference,first.data.reference);assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(p.id).stock,1);
  assert.equal(db.prepare('SELECT count(*) as n FROM orders WHERE idempotency_key=?').get(body.idempotencyKey).n,1);
  const changed={...body,customer:{...customer,name:'Different customer'}};assert.equal((await request('/api/orders',{method:'POST',body:changed,admin:false})).response.status,409);
  assert.equal((await request('/api/orders',{method:'POST',body:orderBody(p.id,2,49),admin:false})).response.status,409);
  assert.equal('customer'in first.data,false);
});

test('order transitions require confirmed delivery, reject stale updates and release stock once',async()=>{
  const data=(await request('/api/admin/data')).data;const order=data.orders.find(o=>o.subtotal===98);const p=db.prepare("SELECT id FROM products WHERE slug='test-product'").get();
  const update={status:'confirmed',shippingFee:null,notes:'Test note',expectedUpdatedAt:order.updatedAt};
  assert.equal((await request(`/api/admin/orders/${order.id}`,{method:'PATCH',body:update})).response.status,400);
  assert.equal((await request(`/api/admin/orders/${order.id}`,{method:'PATCH',body:{...update,status:'delivered',shippingFee:20}})).response.status,400);
  const confirmed=await request(`/api/admin/orders/${order.id}`,{method:'PATCH',body:{...update,shippingFee:20}});assert.equal(confirmed.response.status,200);assert.equal(confirmed.data.total,118);
  assert.equal((await request(`/api/admin/orders/${order.id}`,{method:'PATCH',body:{...update,status:'cancelled',shippingFee:20}})).response.status,409);
  const cancelled=await request(`/api/admin/orders/${order.id}`,{method:'PATCH',body:{status:'cancelled',shippingFee:20,notes:'Cancelled test',expectedUpdatedAt:confirmed.data.updatedAt}});assert.equal(cancelled.response.status,200);assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(p.id).stock,3);
  await request(`/api/admin/orders/${order.id}`,{method:'PATCH',body:{status:'cancelled',shippingFee:20,notes:'Cancelled test',expectedUpdatedAt:cancelled.data.updatedAt}});assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(p.id).stock,3);
});

test('checkout accepts only name, phone and address while validating all three',async()=>{
 const body=orderBody();body.customer={name:'Simple checkout',phone:'0612345678',address:'Street 1, Casablanca'};
 for(const field of ['name','phone','address']){
  const incomplete={...body,customer:{...body.customer}};delete incomplete.customer[field];
  assert.equal((await request('/api/orders',{method:'POST',body:incomplete,admin:false})).response.status,400);
 }
 const result=await request('/api/orders',{method:'POST',body,admin:false});assert.equal(result.response.status,201);
 const order=(await request('/api/admin/data')).data.orders.find(order=>order.reference===result.data.reference);
 assert.deepEqual(order.customer,{...body.customer,city:'',note:''});
});

test('settings, uploads and exports remain protected and validate their input',async()=>{
  const{data}=await request('/api/admin/data');const settings={...data.settings,shippingFee:25,freeShippingThreshold:500,announcement:'Test announcement'};
  assert.equal((await request('/api/admin/settings',{method:'PUT',body:settings})).response.status,200);
  const body=orderBody();body.quotedShipping=25;const result=await request('/api/orders',{method:'POST',body,admin:false});assert.equal(result.response.status,201);assert.equal(result.data.total,174);
  assert.equal((await request('/api/admin/uploads',{method:'POST',body:{mime:'image/svg+xml',data:Buffer.from('<svg/>').toString('base64')}})).response.status,400);
  const bytes=await readFile('public/images/label-1.png');const upload=await request('/api/admin/uploads',{method:'POST',body:{mime:'image/png',data:bytes.toString('base64')}});assert.equal(upload.response.status,201);assert.match(upload.data.url,/^\/uploads\/.+\.png$/);assert.equal((await request(upload.data.url,{admin:false})).response.status,200);
  assert.equal((await request('/api/admin/orders.csv',{admin:false})).response.status,401);
  const csv=await request('/api/admin/orders.csv');assert.equal(csv.response.status,200);assert.ok(csv.data.includes('Référence'));assert.ok(csv.data.includes('Test customer'));
  const stored=db.prepare('SELECT customer FROM orders LIMIT 1').get();assert.equal(JSON.parse(stored.customer).phone,'0612345678');
});

test('first sign-in requires a password change, removes setup credentials, and revokes other sessions',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'aron-first-login-'));let localDb,localServer;
  try{
    ({db:localDb}=await openDatabase(folder));
    const credentials=await readFile(join(folder,'initial-admin.txt'),'utf8');const initial=credentials.match(/^Password: (.+)$/m)[1];
    localServer=createApp({db:localDb,dataDirectory:folder}).listen(0,'127.0.0.1');await new Promise(r=>localServer.once('listening',r));const base=`http://127.0.0.1:${localServer.address().port}`;
    const signIn=async(secret)=>{const response=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'admin@aron.ma',password:secret})});return{response,data:await response.json(),cookie:response.headers.getSetCookie()[0]?.split(';')[0]};};
    const first=await signIn(initial);assert.equal(first.response.status,200);assert.equal(first.data.mustChangePassword,true);assert.match(first.response.headers.getSetCookie()[0],/HttpOnly/);assert.match(first.response.headers.getSetCookie()[0],/SameSite=Strict/);
    const second=await signIn(initial);
    assert.equal((await fetch(base+'/api/admin/data',{headers:{Cookie:first.cookie}})).status,403);
    const newPassword=randomBytes(20).toString('hex');const changed=await fetch(base+'/api/auth/password',{method:'POST',headers:{Cookie:first.cookie,'Content-Type':'application/json','X-CSRF-Token':first.data.csrf},body:JSON.stringify({currentPassword:initial,newPassword})});assert.equal(changed.status,200);assert.equal((await changed.json()).mustChangePassword,false);
    await assert.rejects(access(join(folder,'initial-admin.txt')));
    assert.equal((await fetch(base+'/api/admin/data',{headers:{Cookie:first.cookie}})).status,200);
    assert.equal((await fetch(base+'/api/auth/me',{headers:{Cookie:second.cookie}})).status,401);
    assert.equal((await signIn(initial)).response.status,401);assert.equal((await signIn(newPassword)).response.status,200);
  }finally{if(localServer)await new Promise(r=>localServer.close(r));localDb?.close();assert.ok(resolve(folder).startsWith(resolve(tmpdir())+requireSeparator()));await rm(folder,{recursive:true,force:true,maxRetries:5,retryDelay:100});}
});

test('the 149 DH four-bottle offer updates existing catalogues once and preserves historical orders',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'aron-offer-migration-'));let sample;
 try{
  sample=(await openDatabase(folder)).db;
  sample.prepare('DELETE FROM catalog_updates WHERE id=?').run('2026-12-four-bottle-pack-149');
  sample.prepare('UPDATE products SET price=?,images=? WHERE id=?').run(199,JSON.stringify(['/images/label-1.png','/images/label-2.png','/images/label-3.png']),'aron-parfum-pack');
  const settings=JSON.parse(sample.prepare('SELECT value FROM settings WHERE id=1').get().value);settings.announcement='باك البارفانات: الحامض، المانڭو والفاني بـ199 درهم';sample.prepare('UPDATE settings SET value=? WHERE id=1').run(JSON.stringify(settings));
  const historicalItem=[{id:'aron-parfum-pack',name:'Historical three-perfume pack',unitPrice:199,quantity:1,total:199,image:'/images/label-1.png'}];const now=new Date().toISOString();
  sample.prepare('INSERT INTO orders(id,reference,customer,items,subtotal,total,idempotency_key,fingerprint,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)').run(randomUUID(),'HISTORICAL-TEST',JSON.stringify(customer),JSON.stringify(historicalItem),199,199,randomUUID(),'historical-fixture',now,now);
  sample.close();sample=(await openDatabase(folder)).db;
  const product=sample.prepare('SELECT * FROM products WHERE id=?').get('aron-parfum-pack');assert.equal(product.price,149);assert.equal(JSON.parse(product.images).length,4);assert.ok(product.description.includes('بوليش'));
  const historical=sample.prepare('SELECT * FROM orders WHERE reference=?').get('HISTORICAL-TEST');assert.equal(historical.total,199);assert.deepEqual(JSON.parse(historical.items),historicalItem);
  assert.ok(JSON.parse(sample.prepare('SELECT value FROM settings WHERE id=1').get().value).announcement.includes('149'));
  sample.prepare('UPDATE products SET price=? WHERE id=?').run(169,'aron-parfum-pack');sample.close();sample=(await openDatabase(folder)).db;assert.equal(sample.prepare('SELECT price FROM products WHERE id=?').get('aron-parfum-pack').price,169);
 }finally{sample?.close();assert.ok(resolve(folder).startsWith(resolve(tmpdir())+requireSeparator()));await rm(folder,{recursive:true,force:true,maxRetries:5,retryDelay:100});}
});
