import { defineConfig } from 'vite';
import {resolve} from 'node:path';
import {getAdminPath,isAdminPage,isOldAdminPage,adminPageHtml} from './server/admin-path.mjs';
export default defineConfig({
  plugins:[{
    name:'private-admin-entry',
    apply:'serve',
    configureServer(server){
      const adminPath=getAdminPath(process.env.ARON_DATA_DIR||resolve('data'));
      server.middlewares.use((req,res,next)=>{
        const path=(req.url||'/').split('?')[0];
        if(isOldAdminPage(path)){res.statusCode=404;res.end('Not Found');return;}
        if(isAdminPage(path,adminPath)){res.setHeader('Cache-Control','no-store');res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');res.setHeader('Referrer-Policy','no-referrer');}
        next();
      });
    },
    transformIndexHtml(html,context){
      const adminPath=getAdminPath(process.env.ARON_DATA_DIR||resolve('data'));
      const path=(context.originalUrl||context.path).split('?')[0];
      return isAdminPage(path,adminPath)?adminPageHtml(html,adminPath):html;
    },
  }],
  server: { proxy: { '/api': { target: process.env.ARON_API_URL || 'http://127.0.0.1:3001' }, '/uploads': { target: process.env.ARON_API_URL || 'http://127.0.0.1:3001' } } },
});
