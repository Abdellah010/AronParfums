import {initialProducts,initialSettings} from './seed.mjs';

// Apply this requested offer once. Later administrator edits remain authoritative.
export function applyCatalogUpdates(db){
  db.exec('CREATE TABLE IF NOT EXISTS catalog_updates (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  const id='2026-12-four-bottle-pack-149';
  if(db.prepare('SELECT id FROM catalog_updates WHERE id=?').get(id))return;
  const offer=initialProducts.find(product=>product.id==='aron-parfum-pack');
  const now=new Date().toISOString();
  db.exec('BEGIN IMMEDIATE');
  try{
    const previous=db.prepare('SELECT images FROM products WHERE id=?').get(offer.id);
    if(previous){
      const images=JSON.parse(previous.images);
      const originals=images.length>0&&images.every(image=>/^\/images\/label-[1-4]\.png$/.test(image));
      db.prepare('UPDATE products SET name=?,description=?,price=?,badge=?,highlights=?,images=?,updated_at=? WHERE id=?').run(offer.name,offer.description,offer.price,offer.badge,JSON.stringify(offer.highlights),JSON.stringify(originals?offer.images:images),now,offer.id);
    }
    const row=db.prepare('SELECT value FROM settings WHERE id=1').get();
    if(row){
      const settings=JSON.parse(row.value);
      if(settings.announcement==='باك البارفانات: الحامض، المانڭو والفاني بـ199 درهم'){
        settings.announcement=initialSettings.announcement;
        db.prepare('UPDATE settings SET value=? WHERE id=1').run(JSON.stringify(settings));
      }
    }
    db.prepare('UPDATE collections SET description=? WHERE id=? AND description=?').run('ثلاث بارفانات وبوليش إيكلا 4 فـ1، مجموعين فباك واحد.','signature','ثلاث روايح مختلفة، ولمسة وحدة كتجمعهم: الأناقة.');
    db.prepare('INSERT INTO catalog_updates(id,applied_at) VALUES(?,?)').run(id,now);
    db.exec('COMMIT');
  }catch(error){db.exec('ROLLBACK');throw error;}
}
