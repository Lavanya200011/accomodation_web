import http from 'node:http';
import {Readable} from 'node:stream';
import {serve} from './http.mjs';

http.createServer(async (req,res) => {
  try {
    const headers = new Headers();
    for (const [key,value] of Object.entries(req.headers)) if (value) headers.set(key,Array.isArray(value)?value.join(', '):value);
    const protocol = headers.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
    const base = new URL(protocol+'://'+req.headers.host);
    const url = new URL(req.url,base);
    if (url.origin !== base.origin) { res.writeHead(400).end(); return; }
    const options = {method:req.method,headers};
    if (!['GET','HEAD'].includes(req.method)) Object.assign(options,{body:Readable.toWeb(req),duplex:'half'});
    const response = await serve(new Request(url,options));
    const outgoing = Object.fromEntries(response.headers);
    const cookies = response.headers.getSetCookie();
    if (cookies.length) outgoing['set-cookie'] = cookies;
    res.writeHead(response.status,outgoing);
    if (response.body) Readable.fromWeb(response.body).pipe(res);
    else res.end();
  } catch {
    if (!res.headersSent) res.writeHead(400);
    res.end();
  }
}).listen(Number(process.env.PORT||3000),'0.0.0.0');
