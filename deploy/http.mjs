import {readFile} from 'node:fs/promises';
import {handleApi,imageSlots} from '../api.js';
import {bindStorage,createDatabase} from './storage.mjs';

const types = {html:'text/html; charset=utf-8',css:'text/css',js:'application/javascript',jpg:'image/jpeg'};
let bindings;

export async function serve(request, path = new URL(request.url).pathname, storage) {
  try {
    if (path === '/healthz') return new Response('OK');
    const slot = path.startsWith('/img/') ? path.slice(5) : '';
    if (path.startsWith('/api/') || imageSlots.includes(slot)) {
      const env = {...(storage ?? (bindings ??= bindStorage(createDatabase()))),PORTABLE:true,ADMIN_EMAIL:process.env.ADMIN_EMAIL};
      if (path.startsWith('/api/')) {
        const url = new URL(request.url);
        url.pathname = path;
        url.search = '';
        const headers = new Headers(request.headers);
        for (const name of [...headers.keys()]) if (name.startsWith('oai-')) headers.delete(name);
        const options = {method:request.method,headers};
        if (request.body) Object.assign(options,{body:request.body,duplex:'half'});
        return handleApi(new Request(url,options),env);
      }
      if (!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed',{status:405});
      const image = await env.BUCKET.get('site:'+slot);
      if (image) return new Response(request.method==='HEAD'?null:image.body,{
        headers:{'Content-Type':image.httpMetadata.contentType,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'},
      });
    }
    if (!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed',{status:405});
    const aliases = {'/':'/index.html','/admin':'/admin.html','/admin/':'/admin.html','/admin/login':'/admin-login.html','/admin/login/':'/admin-login.html'};
    const file = Object.hasOwn(aliases,path)?aliases[path]:path;
    if (!/^\/(?:img\/)?[a-z0-9][a-z0-9.-]*\.(?:html|js|css|jpg)$/i.test(file)) return new Response('Not found',{status:404});
    const bytes = await readFile(new URL('../public'+file,import.meta.url));
    return new Response(request.method==='HEAD'?null:bytes,{
      headers:{'Content-Type':types[file.split('.').pop()],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'},
    });
  } catch (error) {
    if (error.code === 'ENOENT') return new Response('Not found',{status:404});
    console.error('GaonGhar hosting request failed',error.code || error.name);
    return Response.json({detail:'Service temporarily unavailable. Check database setup.'},{status:503});
  }
}
