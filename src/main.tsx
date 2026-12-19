import React,{Suspense,lazy} from 'react';
import {createRoot} from 'react-dom/client';
const Storefront=lazy(()=>import('./Storefront'));
const Admin=lazy(()=>import('./Admin'));
const isAdmin=window.location.pathname==='/admin'||window.location.pathname.startsWith('/admin/');
createRoot(document.getElementById('root')!).render(<React.StrictMode><Suspense fallback={<div style={{padding:'60px',textAlign:'center',fontFamily:'sans-serif'}}>ARON · Chargement… / كنحمّلو…</div>}>{isAdmin?<Admin/>:<Storefront/>}</Suspense></React.StrictMode>);
