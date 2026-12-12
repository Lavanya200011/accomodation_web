import { sampleData } from './sample-data.js';

const textEncoder = new TextEncoder();
const json = (value, status = 200, headers = {}) => Response.json(value, {status, headers: {'cache-control':'no-store', ...headers}});
const ok = () => json({ok:true});
const fail = (code, message) => { throw Object.assign(new Error(message), {code}); };
const today = () => new Date(Date.now() + 19800000).toISOString().slice(0,10);
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const digest = async value => hex(await crypto.subtle.digest('SHA-256', textEncoder.encode(value)));
export async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey('raw', textEncoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:textEncoder.encode(salt),iterations:100000,hash:'SHA-256'},key,256));
}
function string(value, label, min, max) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) fail(400,'Please enter a valid '+label+'.');
  return value.trim();
}
function number(value,label,min,max) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value<min || value>max) fail(400,'Please check the '+label+'.');
  return value;
}
function choice(value, values, label) {
  if (!values.includes(value)) fail(400,'Please choose a valid '+label+'.');
  return value;
}
function phone(value) {
  if (!/^\d{10}$/.test(value || '') || typeof value !== 'string') fail(400,'Enter a 10-digit mobile number.');
  return value;
}
function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10)!==value) fail(400,'Choose a valid date.');
  return value;
}
const bind = (db, sql, ...args) => db.prepare(sql).bind(...args);
const all = async (db,sql,...args) => (await bind(db,sql,...args).all()).results;
const first = (db, sql,...args) => bind(db,sql,...args).first();
const run = (db,sql,...args) => bind(db,sql,...args).run();
const publicUser = ({id,name,phone,role,created}) => ({id,name,phone,role,created,created_at:created});
const seedRooms = () => sampleData().rooms.map(room => ({...room,sample:true,mine:false,phone:'',moderation:'approved',place:room.village,occupied:room.status==='occupied',images:room.imgs}));
function listing(row, member) {
  const r=JSON.parse(row.content);
  const occupied=!!r.occupied && (!r.until || r.until>today());
  return {...r,id:row.id+1000,place:r.village,occupied,until:occupied?r.until:null,mine:row.member===member,
    sample:false,verified:false,moderation:row.status,status:occupied?'occupied':r.from<=today()?'now':'soon'};
}
async function adminEmailHash(env) {
  return env.ADMIN_EMAIL ? digest(env.ADMIN_EMAIL.trim().toLowerCase()) : env.ADMIN_EMAIL_HASH;
}
function adminCookie(value, maxAge) {
  return {'Set-Cookie': 'gg_admin='+value+'; Path=/api/admin; Secure; HttpOnly; SameSite=Strict; Max-Age='+maxAge};
}
function adminToken(request) {
  const token = request.headers.get('X-GaonGhar-Admin-Session');
  if (token && /^[a-f0-9]{64}$/.test(token)) return token;
  return request.headers.get('cookie')?.match(/(?:^|;\s*)gg_admin=([a-f0-9]{64})(?:;|$)/)?.[1];
}
async function adminAuth(request, env, id, body) {
  const db = env.DB;
  const expected = await adminEmailHash(env);
  const ownerEmail = request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
  const isOwner = !!(expected && ownerEmail && request.headers.get('oai-authenticated-user-id')
    && await digest(ownerEmail) === expected);
  const method = request.method;
  if (id === 'setup' && method === 'GET') return json({email:isOwner ? ownerEmail : null, portable:!!env.PORTABLE});
  if (method !== 'POST') fail(405,'Method not supported.');
  if (!expected) fail(503,'Administrator login is unavailable.');
  const token = adminToken(request);
  if (id === 'logout') {
    if (token) await run(db,'DELETE FROM admin_sessions WHERE token_hash=?',await digest(token));
    return json({ok:true},200,adminCookie('',0));
  }
  if (id === 'setup' && (env.PORTABLE || !isOwner)) fail(403,'Only the site owner can set the admin password.');
  const min = id === 'setup' ? 12 : 1;
  if (typeof body.password !== 'string' || body.password.length < min || body.password.length > 120) {
    fail(400,'Enter a password between '+min+' and 120 characters.');
  }
  if (id === 'setup') {
    const salt = random();
    await run(db,'INSERT INTO admin_credentials VALUES(?,?,?) ON CONFLICT(email_hash) DO UPDATE SET password_hash=excluded.password_hash,salt=excluded.salt',expected,await passwordHash(body.password,salt),salt);
    await run(db,'DELETE FROM attempts WHERE phone=?','admin:'+expected);
    return json({ok:true},200,adminCookie('',0));
  }
  const email = string(body.email,'email',3,254).toLowerCase();
  const emailHash = await digest(email);
  if (emailHash !== expected) fail(401,'Email or password is incorrect.');
  const key = 'admin:'+expected;
  const now = Date.now();
  const cutoff = now-300000;
  const attempts = await first(db,'INSERT INTO attempts(phone,since,count) VALUES(?,?,1) ON CONFLICT(phone) DO UPDATE SET count=CASE WHEN since<? THEN 1 ELSE count+1 END,since=CASE WHEN since<? THEN excluded.since ELSE since END RETURNING count',key,now,cutoff,cutoff);
  if (attempts.count > 8) fail(429,'Too many attempts. Try again in five minutes.');
  const credentials = await first(db,'SELECT password_hash,salt FROM admin_credentials WHERE email_hash=?',expected);
  const computed = await passwordHash(body.password,credentials?.salt || 'unconfigured-admin');
  if (!credentials || credentials.password_hash !== computed) fail(401,'Email or password is incorrect.');
  await run(db,'DELETE FROM attempts WHERE phone=?',key);
  await run(db,'DELETE FROM admin_sessions WHERE expires_at<=?',now);
  const session = random();
  const seconds = 28800;
  await run(db,'INSERT INTO admin_sessions VALUES(?,?,?,?)',await digest(session),expected,credentials.salt,now+seconds*1000);
  return json({ok:true,session},200,adminCookie(session,seconds));
}
async function adminAllowed(request,env) {
  const token = adminToken(request);
  if (!token) return false;
  const expected = await adminEmailHash(env);
  if (!expected) return false;
  return !!await first(env.DB,'SELECT 1 FROM admin_sessions s JOIN admin_credentials c ON c.email_hash=s.email_hash AND c.salt=s.credential_salt WHERE s.token_hash=? AND s.email_hash=? AND s.expires_at>?',await digest(token),expected,Date.now());
}
async function validatePhotos(db,urls,member) {
  if (!Array.isArray(urls) || urls.length>4 || new Set(urls).size!==urls.length) fail(400,'Choose up to four different photos.');
  for (const url of urls) {
    if (typeof url!=='string' || !/^\/api\/uploads\/[a-f0-9-]{36}$/.test(url) || !await first(db,'SELECT id FROM photos WHERE id=? AND member=?',url.split('/').pop(),member)) fail(400,'Please upload that photo again.');
  }
  return urls;
}
async function listingInput(db,b,member,prior={}) {
  const from=date(b.available_from??b.from??prior.from);
  const rent=number(b.rent??prior.rent,'monthly rent',300,20000);
  if (!Number.isInteger(rent)) fail(400,'Enter rent in whole rupees.');
  const rawDeposit=Object.hasOwn(b,'deposit')?b.deposit:prior.deposit;
  const deposit=rawDeposit==null ? null : number(rawDeposit,'deposit',0,1000000);
  const amen=b.amenities??b.amen??prior.amen??[];
  if (!Array.isArray(amen) || amen.length>8) fail(400,'Choose valid amenities.');
  const images=await validatePhotos(db,b.images??prior.images??[],member);
  return {...prior,title:string(b.title??prior.title,'title',3,80),type:choice(b.type??prior.type,['single','shared','family','pg','farm'],'room type'),
    village:string(b.village??b.place??prior.village,'town or village',2,60),near:string(b.near??prior.near??'','landmark',0,100),
    lat:number(b.lat??prior.lat,'latitude',-90,90),lng:number(b.lng??prior.lng,'longitude',-180,180),rent,deposit,
    from,amen:[...new Set(amen.map(x=>choice(x,['water','toilet','kitchen','power','wifi','parking','furnished','bus'],'amenity')))],
    owner:string(b.owner??prior.owner,'owner name',1,50),phone:phone(b.phone??prior.phone),
    tenant:choice(b.tenant??prior.tenant??'Any',['Any','Male','Female','Family','Students','Working men','Women'],'tenant preference'),
    images,listed:prior.listed??today(),occupied:prior.occupied??false,until:prior.until??null,perDay:null,size:null,food:false};
}
export const imageSlots = ['hero.jpg','room1.jpg','room2.jpg','room3.jpg','room4.jpg','room5.jpg','room6.jpg'];
function decodePhoto(data) {
    const match=typeof data==='string' && data.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
    if(!match) fail(400,'Choose a JPEG, PNG or WebP photo.');
    let bytes; try {bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));}catch {fail(400,'Unreadable photo.');}
    const magic=hex(bytes.slice(0,12));
    if(!(match[1]==='jpeg' && magic.startsWith('ffd8ff') || match[1]==='png' && magic.startsWith('89504e470d0a1a0a') || match[1]==='webp' && magic.startsWith('52494646') && magic.endsWith('57454250'))) fail(400,'Invalid photo format.');
    return {bytes,contentType:'image/'+match[1]};
}
async function route(request,env) {
  const db=env.DB;
  const url=new URL(request.url);
  const [, ,resource,id,sub]=url.pathname.split('/');
  const method=request.method;
  if (method!=='GET' && request.headers.has('origin') && request.headers.get('origin')!==url.origin) fail(403,'This action must be sent from GaonGhar.');
  let b={};
  if (['POST','PUT','PATCH'].includes(method) && request.body) {
    const max=resource==='uploads'||(resource==='admin'&&id==='images')?1700000:24000;
    if (Number(request.headers.get('content-length'))>max) fail(413,'That file or form is too large.');
    const raw=await request.text();
    if(raw.length>max) fail(413,'That file or form is too large.');
    try {b=JSON.parse(raw);} catch {fail(400,'Please send a valid form.');}
    if (!b || typeof b!=='object' || Array.isArray(b)) fail(400,'Please send a valid form.');
  }
  if (resource==='admin') {
    if (['login','logout','setup'].includes(id)) return adminAuth(request,env,id,b);
    if (!await adminAllowed(request,env)) fail(403,'Administrator access is required.');
    if(id==='state' && method==='GET') {
      const [rows,users]=await Promise.all([all(db,'SELECT * FROM listings ORDER BY id DESC'),all(db,'SELECT id,name,phone,role,created FROM members ORDER BY created DESC')]);
      return json({listings:rows.map(row=>listing(row,null)),users:users.map(publicUser),imageSlots:env.PORTABLE?imageSlots:[]});
    }
    if (env.PORTABLE && id === 'images' && imageSlots.includes(sub)) {
      if (method === 'PUT') {
        const {bytes,contentType} = decodePhoto(b.data);
        await env.BUCKET.put('site:'+sub,bytes,{httpMetadata:{contentType}});
        return ok();
      }
      if (method === 'DELETE') {
        await env.BUCKET.delete('site:'+sub);
        return ok();
      }
    }
    if(id==='listings' && /^\d+$/.test(sub) && method==='PATCH') {
      const status=choice(b.status??b.moderation,['approved','rejected','hidden','pending'],'moderation status');
      const row=await first(db,'UPDATE listings SET status=? WHERE id=? RETURNING *',status,Number(sub)-1000);
      if(!row) fail(404,'Listing not found.');
      return json(listing(row,null));
    }
    fail(404,'Admin page not found.');
  }
  if(resource==='uploads' && id && method==='GET'){
    if (!/^[a-f0-9-]{36}$/.test(id)) fail(404,'Photo not found.');
    const object=await env.BUCKET.get(id);
    if(!object) fail(404,'Photo not found.');
    return new Response(object.body,{headers:{'Content-Type':object.httpMetadata?.contentType||'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'public,max-age=86400'}});
  }
  const token=request.headers.get('cookie')?.match(/(?:^|;\s*)gg_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  const session=token?await digest(token):null;
  const u=session?await first(db,'SELECT m.id,m.name,m.phone,m.role,m.created FROM members m JOIN sessions s ON s.member=m.id WHERE s.token=? AND s.expiry>?',session,Date.now()):null;
  const who = role => { if(!u) fail(401,'Please sign in to continue.'); if(role && u.role!==role) fail(403,'This action requires a room '+role+' account.'); };
  if(resource==='auth'){
    if(id==='session' && method==='GET') return json({user:u?publicUser(u):null});
    if(method!=='POST') fail(405,'Method not supported.');
    if(id==='logout'){
      if(session) await run(db,'DELETE FROM sessions WHERE token=?',session);
      return json({ok:true},200,{'Set-Cookie':'gg_session=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0'});
    }
    if(!['login','register'].includes(id)) fail(404,'Unknown account action.');
    const p=phone(b.phone);
    if(typeof b.password!=='string' || b.password.length<(id==='register'?6:1) || b.password.length>120) fail(400,'Use a password between 6 and 120 characters.');
    let member;
    if(id==='register'){
      const role=choice(b.role,['searcher','owner'],'account type');
      const name=string(b.name,'name',2,50);
      const salt=random();
      const uid=crypto.randomUUID();
      member=await first(db,'INSERT INTO members(id,name,phone,role,password_hash,salt,created) VALUES(?,?,?,?,?,?,?) ON CONFLICT(phone) DO NOTHING RETURNING id,name,phone,role,created',uid,name,p,role,await passwordHash(b.password,salt),salt,today());
      if(!member) fail(409,'An account already uses this mobile number.');
    } else {
      const windowStart=Date.now()-300000;
      const attempts=await first(db,'INSERT INTO attempts(phone,since,count) VALUES(?,?,1) ON CONFLICT(phone) DO UPDATE SET count=CASE WHEN since<? THEN 1 ELSE count+1 END,since=CASE WHEN since<? THEN excluded.since ELSE since END RETURNING count',p,Date.now(),windowStart,windowStart);
      if(attempts.count>8) fail(429,'Too many attempts. Try again in five minutes.');
      member=await first(db,'SELECT * FROM members WHERE phone=?',p);
      const calculated=await passwordHash(b.password,member?.salt||'missing-account');
      if(!member || member.password_hash!==calculated) fail(401,'Mobile number or password is incorrect.');
      await run(db,'DELETE FROM attempts WHERE phone=?',p);
    }
    const rawToken=random(), seconds=b.remember===false?43200:2592000;
    await run(db,'INSERT INTO sessions VALUES(?,?,?)',await digest(rawToken),member.id,Date.now()+seconds*1000);
    return json({user:publicUser(member)},200,{'Set-Cookie':'gg_session='+rawToken+'; Path=/; Secure; HttpOnly; SameSite=Lax'+(b.remember===false?'':'; Max-Age='+seconds)});
  }
  if(resource==='state' && method==='GET'){
    const member=u?.id??'';
    const [rows,aggregate,saved,visits,incoming,myRatings,prefs]=await Promise.all([
      all(db,"SELECT * FROM listings WHERE status='approved' OR member=? ORDER BY id",member),
      all(db,'SELECT room,ROUND(AVG(stars),1) AS avg,COUNT(*) AS n FROM ratings GROUP BY room'),
      u?all(db,'SELECT room FROM bookmarks WHERE member=?',member):[],
      u?all(db,'SELECT id,roomId,date,name,phone,status,at FROM visits WHERE member=? ORDER BY date',member):[],
      u?.role==='owner'?all(db,'SELECT v.id,v.roomId,v.date,v.name,v.phone,v.status,v.at FROM visits v JOIN listings l ON l.id=v.roomId-1000 WHERE l.member=? ORDER BY v.date',member):[],
      u?all(db,'SELECT room,stars FROM ratings WHERE member=?',member):[],
      u?all(db,'SELECT name,value FROM preferences WHERE member=?',member):[]]);
    const listings=rows.map(row=>listing(row,member));
    return json({user:u?publicUser(u):null,showSamples:!env.PORTABLE,rooms:[...(env.PORTABLE?[]:seedRooms()),...listings],listings,incomingVisits:incoming,visits,
      saved:saved.map(x=>x.room),ratings:Object.fromEntries(aggregate.map(x=>[x.room,[x.avg,x.n]])),
      myRatings:Object.fromEntries(myRatings.map(x=>[x.room,x.stars])),prefs:Object.fromEntries(prefs.map(x=>[x.name,JSON.parse(x.value)]))});
  }
  if(resource==='prefs' && method==='PUT'){
    who(); const values={lang:['hi','en'],theme:['light','dark'],lowData:[true,false]};
    if(!Object.hasOwn(values,id)) fail(400,'Unknown preference.');
    choice(b.value,values[id],'preference');
    await run(db,'INSERT INTO preferences VALUES(?,?,?) ON CONFLICT(member,name) DO UPDATE SET value=excluded.value',u.id,id,JSON.stringify(b.value)); return ok();
  }
  if(resource==='uploads' && method==='POST'){
    who('owner');
    const {bytes,contentType} = decodePhoto(b.data);
    const photoId=crypto.randomUUID();
    await env.BUCKET.put(photoId,bytes,{httpMetadata:{contentType}});
    try {await run(db,'INSERT INTO photos VALUES(?,?)',photoId,u.id);} catch(e){await env.BUCKET.delete(photoId);throw e;}
    return json({url:'/api/uploads/'+photoId},201);
  }
  if(resource==='listings'){
    who('owner');
    if(!id && method==='POST'){
      const content=await listingInput(db,b,u.id);
      const row=await first(db,'INSERT INTO listings(member,content) VALUES(?,?) RETURNING *',u.id,JSON.stringify(content));
      return json(listing(row,u.id),201);
    }
    const roomId=Number(id);
    const row=await first(db,'SELECT * FROM listings WHERE id=? AND member=?',roomId-1000,u.id);
    if(!row) fail(404,'Your listing could not be found.');
    if(method==='DELETE' && !sub){
      await db.batch([bind(db,'DELETE FROM listings WHERE id=? AND member=?',roomId-1000,u.id),
        ...['bookmarks','ratings'].map(table=>bind(db,'DELETE FROM '+table+' WHERE room=?',roomId)),
        bind(db,'DELETE FROM visits WHERE roomId=?',roomId)]);
      return ok();
    }
    const prior=JSON.parse(row.content);
    let content,moderate=true;
    if(sub==='occupancy' && method==='PATCH'){
      if(typeof b.occupied!=='boolean') fail(400,'Choose an occupancy status.');
      const until=b.occupied && b.until?date(b.until):null;
      if(until && until<=today()) fail(400,'Select a future date.');
      content={...prior,occupied:b.occupied,until,from:b.occupied?(until??prior.from):today()}; moderate=false;
    }else if(sub==='images' && method==='PUT'){
      content={...prior,images:await validatePhotos(db,b.images,u.id)};
    }else if(!sub && ['PATCH','PUT'].includes(method)){
      content=await listingInput(db,b,u.id,prior);
    }else fail(405,'Unsupported listing action.');
    const next=await first(db,"UPDATE listings SET content=?,status=CASE WHEN ?=1 THEN 'pending' ELSE status END WHERE id=? AND member=? AND content=? RETURNING *",JSON.stringify(content),Number(moderate),roomId-1000,u.id,row.content);
    if(!next) fail(409,'This listing changed. Refresh your dashboard and try again.');
    return json(listing(next,u.id));
  }
  async function visibleRoom(roomId){
    if(!Number.isSafeInteger(roomId) || roomId<1) fail(404,'Room not found.');
    if(!env.PORTABLE && roomId<1000){const r=seedRooms().find(x=>x.id===roomId);if(r)return r;}
    const row=await first(db,"SELECT * FROM listings WHERE id=? AND status='approved'",roomId-1000);
    if(!row) fail(404,'This room is no longer listed.');
    return listing(row,u?.id);
  }
  if(resource==='saved' && ['PUT','DELETE'].includes(method)){
    who('searcher'); const roomId=Number(id);
    if(method==='PUT'){ await visibleRoom(roomId);await run(db,'INSERT OR IGNORE INTO bookmarks VALUES(?,?)',u.id,roomId);}
    else await run(db,'DELETE FROM bookmarks WHERE member=? AND room=?',u.id,roomId);
    return ok();
  }
  if(resource==='ratings' && ['PUT','DELETE'].includes(method)){
    who('searcher');const roomId=Number(id);
    if(method==='PUT'){
      await visibleRoom(roomId);
      choice(b.stars,[1,2,3,4,5],'star rating');
      await run(db,'INSERT INTO ratings VALUES(?,?,?) ON CONFLICT(member,room) DO UPDATE SET stars=excluded.stars',u.id,roomId,b.stars);
    }else await run(db,'DELETE FROM ratings WHERE member=? AND room=?',u.id,roomId);
    const sum=await first(db,'SELECT ROUND(AVG(stars),1) AS avg,COUNT(*) AS count FROM ratings WHERE room=?',roomId);
    return json({...sum,roomId,mine:method==='PUT'?b.stars:null});
  }
  if(resource==='visits'){
    if(!id && method==='POST'){
      who('searcher');const roomId=b.room_id??b.roomId,room=await visibleRoom(roomId);
      if(room.sample) fail(400,'This is a sample room. Choose an owner-listed room to request a visit.');
      const day=date(b.date);
      if(day<today()) fail(400,'Pick today or a future visit date.');
      if(room.occupied && (!room.until || day<room.until)) fail(409,'This room is occupied on your chosen date.');
      const visit=await first(db,'INSERT INTO visits(id,member,roomId,date,name,phone,at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(member,roomId,date) DO NOTHING RETURNING id,roomId,date,name,phone,status,at',
        crypto.randomUUID(),u.id,roomId,day,string(b.name,'name',1,50),phone(b.phone),Date.now());
      if(!visit) fail(409,'You already requested a visit for that date.');
      return json(visit,201);
    }
    if(id && method==='DELETE'){
      who('searcher');const result=await run(db,'DELETE FROM visits WHERE id=? AND member=?',id,u.id);
      if(!result.meta.changes) fail(404,'Visit not found.');return ok();
    }
    if(id && method==='PATCH'){
      who('owner');const status=choice(b.status,['confirmed','declined'],'visit response');
      const visit=await first(db,'UPDATE visits SET status=? WHERE id=? AND roomId IN (SELECT id+1000 FROM listings WHERE member=?) RETURNING id,roomId,date,name,phone,status,at',status,id,u.id);
      if(!visit) fail(404,'Visit not found.');return json(visit);
    }
  }
  fail(404,'Page not found.');
}
export async function handleApi(request,env) {
  try {return await route(request,env);} catch(error) {
    if(!error.code) console.error('GaonGhar API failure',error.message);
    return json({detail:error.code?error.message:'Unable to complete this action. Please try again.'},typeof error.code==='number'?error.code:500);
  }
}
