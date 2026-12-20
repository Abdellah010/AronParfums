import React,{Suspense,lazy} from 'react';
import {createRoot} from 'react-dom/client';
import BrandLoader from './BrandLoader';
const Storefront=lazy(()=>import('./Storefront'));
const Admin=lazy(()=>import('./Admin'));
const isAdmin=window.location.pathname==='/admin'||window.location.pathname.startsWith('/admin/');
createRoot(document.getElementById('root')!).render(<React.StrictMode><Suspense fallback={<BrandLoader/>}>{isAdmin?<Admin/>:<Storefront/>}</Suspense></React.StrictMode>);
