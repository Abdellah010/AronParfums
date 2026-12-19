export function applyCatalogTranslations(db){
  for(const table of ['products','categories','collections']){
    if(!db.prepare(`PRAGMA table_info(${table})`).all().some(column=>column.name==='translations'))db.exec(`ALTER TABLE ${table} ADD COLUMN translations TEXT NOT NULL DEFAULT '{}'`);
  }
  const id='2026-12-french-arabic-catalog';
  if(db.prepare('SELECT id FROM catalog_updates WHERE id=?').get(id))return;
  const content={
    products:{
      'aron-parfum-pack':{name:'Pack ARON · 4 produits',description:'Quatre flacons ARON pour votre voiture : les parfums Citron, Mangue et Vanille, accompagnés du Polish Éclat 4 en 1. Chaque flacon contient 200 ml, soit 800 ml au total. Un pack à 149 DH qui réunit trois personnalités olfactives et le soin des détails. Suivez les instructions et les précautions de chaque emballage.',badge:'4 flacons · un seul pack',highlights:['Citron + Mangue + Vanille + Polish Éclat 4 en 1','200 ml par flacon · 800 ml au total','149 DH pour le pack complet','Flacons ARON avec pulvérisateur']},
      'aron-polish':{name:'Polish Éclat 4 en 1',description:'Le flacon bleu de 200 ml est inclus dans le pack ARON de quatre produits. Un produit de soin automobile à utiliser selon les instructions de son emballage. Faites un essai sur une petite zone peu visible avant utilisation.',badge:'Soin automobile',highlights:['Brillance et protection selon les indications de l’emballage','200 ml','Inclus dans le pack ARON']},
    },
    categories:{fragrances:{name:'Parfums voiture',description:'Des senteurs pour changer l’ambiance de vos trajets.'},'car-care':{name:'Soin automobile',description:'Le soin des détails de votre voiture.'}},
    collections:{signature:{name:'Collection Signature',description:'Trois parfums et Polish Éclat 4 en 1, réunis dans un pack.'}},
  };
  db.exec('BEGIN IMMEDIATE');
  try{
    for(const [table,items] of Object.entries(content))for(const [itemId,fr]of Object.entries(items)){
      const row=db.prepare(`SELECT translations FROM ${table} WHERE id=?`).get(itemId);
      if(row){const translations=JSON.parse(row.translations||'{}');translations.fr={...fr,...translations.fr};db.prepare(`UPDATE ${table} SET translations=? WHERE id=?`).run(JSON.stringify(translations),itemId);}
    }
    const row=db.prepare('SELECT value FROM settings WHERE id=1').get();
    if(row){const settings=JSON.parse(row.value);settings.translations={...settings.translations,fr:{tagline:'L’élégance en route.',announcement:'Pack ARON : trois parfums + Polish Éclat 4 en 1 · quatre flacons à 149 DH',deliveryText:'Les frais et délais de livraison sont confirmés avec vous avant la validation de la commande.',...settings.translations?.fr}};db.prepare('UPDATE settings SET value=? WHERE id=1').run(JSON.stringify(settings));}
    db.prepare('INSERT INTO catalog_updates(id,applied_at) VALUES(?,?)').run(id,new Date().toISOString());
    db.exec('COMMIT');
  }catch(error){db.exec('ROLLBACK');throw error;}
}
