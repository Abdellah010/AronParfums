import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {randomBytes} from 'node:crypto';

export function getAdminPath(dataDirectory){
  const validate=value=>{
    if(!/^\/[a-z0-9][a-z0-9_-]{11,95}$/.test(value)||/^\/(?:admin|api|assets|images|uploads)(?:$|[-_])/.test(value))throw Error('ARON_ADMIN_PATH must be a private, single-segment path of 12–96 lowercase letters, digits, hyphens or underscores.');
    return value;
  };
  if(process.env.ARON_ADMIN_PATH)return validate(process.env.ARON_ADMIN_PATH);
  mkdirSync(dataDirectory,{recursive:true});
  const file=resolve(dataDirectory,'admin-path.txt');
  try{return validate(readFileSync(file,'utf8').trim());}catch(error){if(error.code!=='ENOENT')throw error;}
  try{writeFileSync(file,`/gestion-${randomBytes(16).toString('hex')}\n`,{flag:'wx',mode:0o600});}catch(error){if(error.code!=='EEXIST')throw error;}
  return validate(readFileSync(file,'utf8').trim());
}

export const isAdminPage=(path,adminPath)=>path===adminPath||path.startsWith(adminPath+'/');
export const isOldAdminPage=path=>/^\/admin(?:\/|$)/i.test(path);
export const adminPageHtml=(html,adminPath)=>html.replace('<div id="root">',`<div id="root" data-admin-path="${adminPath}">`);
