import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {getAdminPath} from '../server/admin-path.mjs';

test('private admin addresses persist and configured addresses cannot inject HTML or reuse public routes',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'aron-admin-path-'));const previous=process.env.ARON_ADMIN_PATH;
 try{
  delete process.env.ARON_ADMIN_PATH;const path=getAdminPath(directory);assert.match(path,/^\/gestion-[a-f0-9]{32}$/);assert.equal(getAdminPath(directory),path);assert.equal((await readFile(join(directory,'admin-path.txt'),'utf8')).trim(),path);
  for(const value of ['/admin','/api-something-private','/assets-private-page','/path/another-segment','/private"onload="unsafe']){process.env.ARON_ADMIN_PATH=value;assert.throws(()=>getAdminPath(directory),/ARON_ADMIN_PATH/);}
  process.env.ARON_ADMIN_PATH='/a-private-console';assert.equal(getAdminPath(directory),'/a-private-console');delete process.env.ARON_ADMIN_PATH;assert.equal(getAdminPath(directory),path);
 }finally{if(previous===undefined)delete process.env.ARON_ADMIN_PATH;else process.env.ARON_ADMIN_PATH=previous;assert.ok(resolve(directory).startsWith(resolve(tmpdir())+sep));await rm(directory,{recursive:true,force:true,maxRetries:5,retryDelay:100});}
});
