import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {v2 as cloudinary} from 'cloudinary';
import handler from '../api/index.js';
import {seal,unseal,session,validPhotoId,sameOrigin} from '../server/security.js';
import {defaults,validSettings,shuffle,eventSettings} from '../src/shared.js';
import {reviewSnapshot,stages} from '../src/event-content.js';
const secret='test-session-secret-32-characters-minimum';
Object.assign(process.env,{CLOUDINARY_CLOUD_NAME:'unit-test',CLOUDINARY_API_KEY:'test-key',CLOUDINARY_API_SECRET:'test-secret',SESSION_SECRET:secret,ADMIN_PASSWORD:'testing-host-password-only',GUEST_CODE:'test-guest-code',APP_ORIGIN:'http://localhost:5173',EVENT_ID:'fire-water'});
let stored=new Map(),settingsData=null,uploads=0;
const realFetch=globalThis.fetch;
globalThis.fetch=async url=>{if(String(url).includes('/raw/download'))return settingsData?new Response(JSON.stringify(settingsData),{status:200}):new Response('',{status:404});return realFetch(url)};
cloudinary.uploader.upload=async(data,options)=>{if(options.resource_type==='raw'){settingsData=JSON.parse(Buffer.from(data.split(',')[1],'base64').toString());return {public_id:options.public_id}};uploads++;await new Promise(r=>setTimeout(r,2));if(!stored.has(options.public_id))stored.set(options.public_id,{public_id:options.public_id,version:1,created_at:new Date().toISOString(),bytes:Buffer.from(data.split(',')[1],'base64').length,tags:options.tags});return stored.get(options.public_id)};
cloudinary.api.resources=async({next_cursor})=>{const offset=Number(next_cursor||0),all=[...stored.values()];return {resources:all.slice(offset,offset+500),next_cursor:offset+500<all.length?String(offset+500):undefined}};
cloudinary.uploader.add_tag=async(tag,ids)=>{ids.forEach(id=>{const p=stored.get(id);if(p&&!p.tags.includes(tag))p.tags.push(tag)})};
cloudinary.uploader.remove_tag=async(tag,ids)=>{ids.forEach(id=>{const p=stored.get(id);if(p)p.tags=p.tags.filter(x=>x!==tag)})};
cloudinary.uploader.destroy=async id=>{stored.delete(id);return {result:'ok'}};
function request(action,{body,token,role='guest',origin='http://localhost:5173',query={}}={}){const req={method:body?'POST':'GET',body,query:{action,...query},headers:{origin,cookie:token?`fw_${role}=${token}`:'','x-forwarded-for':'127.0.0.1'},url:'/api/'+action};const headers={};let code;return new Promise(async(resolve,reject)=>{const res={setHeader(k,v){headers[k]=v},status(n){code=n;return this},json(data){resolve({code,data,headers})}};try{await handler(req,res)}catch(e){reject(e)}})}
test('tokens reject tampering, wrong role and expiry',()=>{const t=session('admin',secret);assert.ok(unseal(t,secret,'admin'));assert.equal(unseal(t+'x',secret,'admin'),null);assert.equal(unseal(t,secret,'guest'),null);assert.equal(unseal(seal({role:'admin',exp:0},secret),secret,'admin'),null)});
test('strict event IDs and same-origin checks',()=>{assert.ok(validPhotoId('fire-water/'+'a'.repeat(32)+'/4','fire-water'));assert.equal(validPhotoId('other/'+'a'.repeat(32)+'/1','fire-water'),false);assert.equal(validPhotoId('fire-water/../../settings.json','fire-water'),false);assert.equal(sameOrigin({headers:{origin:'https://evil.test'}},process.env.APP_ORIGIN),false)});
test('settings and shuffle preserve valid data',()=>{assert.ok(validSettings(defaults));assert.equal(validSettings({...defaults,schedule:[['x']]}),false);const ids=Array.from({length:1500},(_,i)=>i),q=shuffle(ids);assert.equal(new Set(q).size,1500);assert.deepEqual([...q].sort((a,b)=>a-b),ids)});
test('server authorization, 300 concurrent optimized uploads, approval, delete, pause and export',async()=>{
 const admin=session('admin',secret);
 assert.equal((await request('photos',{query:{admin:'1'}})).code,401);
 assert.equal((await request('settings',{body:defaults,token:admin,role:'admin',origin:'https://evil.test'})).code,403);
 assert.equal((await request('login',{body:{role:'admin',password:'wrong'}})).code,401);
 const login=await request('login',{body:{role:'admin',password:process.env.ADMIN_PASSWORD}});assert.equal(login.code,200);assert.match(login.headers['Set-Cookie'],/HttpOnly; SameSite=Strict/);
 const jpg=await sharp({create:{width:1800,height:1200,channels:3,background:'#dd8751'}}).jpeg().toBuffer();const image='data:image/jpeg;base64,'+jpg.toString('base64');
 const guest=session('guest',secret);
 assert.equal((await request('upload',{body:{image,slot:0}})).code,401);
 const anonymous=await request('guest',{body:{}});assert.equal(anonymous.code,200);assert.deepEqual(anonymous.data.availableSlots,[0,1,2,3,4]);assert.match(anonymous.headers['Set-Cookie'],/fw_guest=.*HttpOnly; SameSite=Strict/);
 assert.equal((await request('guest',{body:{},origin:'https://evil.test'})).code,403);
 const anonymousToken=anonymous.headers['Set-Cookie'].split(';')[0].split('=')[1];const reused=await request('guest',{body:{},token:anonymousToken});assert.equal(reused.headers['Set-Cookie'].split(';')[0].split('=')[1],anonymousToken);
 assert.equal((await request('login',{body:{role:'guest',password:'anything'}})).code,401);
 assert.equal((await request('upload',{body:{image,slot:5},token:guest})).code,400);
 const before=Date.now();const results=await Promise.all(Array.from({length:300},()=>request('upload',{body:{image,slot:0},token:session('guest',secret)})));assert.ok(results.every(r=>r.code===200),JSON.stringify(results.filter(r=>r.code!==200).slice(0,2)));assert.equal(stored.size,300);
 console.log(`MOCKED PROVIDER: 300 concurrent uploads in ${Date.now()-before}ms; ${[...stored.values()].reduce((n,p)=>n+p.bytes,0)} bytes stored`);
 assert.equal((await request('photos')).data.photos.length,0);
 const id=results[0].data.id;assert.equal((await request('moderate',{body:{id,operation:'approve'},token:admin,role:'admin'})).code,200);
 const publicList=await request('photos');assert.equal(publicList.data.photos.length,1);assert.match(publicList.data.photos[0].url,/\/authenticated\/s--/);
 assert.equal((await request('export',{token:admin,role:'admin'})).data.photos.length,300);
 assert.equal((await request('moderate',{body:{id,operation:'delete'},token:admin,role:'admin'})).code,200);assert.equal((await request('photos')).data.photos.length,0);
 await request('settings',{body:{...defaults,uploadsEnabled:false},token:admin,role:'admin'});
 assert.equal((await request('guest',{body:{}})).code,403);
 assert.equal((await request('upload',{body:{image,slot:1},token:guest})).code,403);
 await request('settings',{body:{...defaults,autoApprove:true},token:admin,role:'admin'});
 assert.deepEqual((await request('guest',{body:{},token:guest})).data.availableSlots,[0,1,2,3,4]);const pendingUpload=await request('upload',{body:{image,slot:1},token:guest});assert.equal(pendingUpload.code,200);assert.deepEqual((await request('guest',{body:{},token:guest})).data.availableSlots,[0,2,3,4]);assert.equal(pendingUpload.data.approved,false);assert.equal((await request('settings')).data.autoApprove,false);assert.equal((await request('photos')).data.photos.length,0);
 const batch=reviewSnapshot(results.slice(1,4).map(r=>({id:r.data.id,approved:false})),new Set([results[2].data.id]));assert.equal((await request('moderate',{body:{ids:batch.approved,operation:'approve'}})).code,401);for(const id of batch.rejected)assert.equal((await request('moderate',{body:{id,operation:'delete'},token:admin,role:'admin'})).code,200);await request('moderate',{body:{ids:batch.approved,operation:'approve'},token:admin,role:'admin'});const reviewed=(await request('photos')).data.photos;assert.equal(reviewed.length,2);assert.ok(!reviewed.some(p=>p.id===results[2].data.id));assert.ok(!reviewed.some(p=>p.id===pendingUpload.data.id));
 for(let i=0;i<1300;i++)stored.set(`fire-water/${i.toString(16).padStart(32,'0')}/3`,{public_id:`fire-water/${i.toString(16).padStart(32,'0')}/3`,tags:['approved'],bytes:100,version:1});
 await request('moderate',{body:{id:results[1].data.id,operation:'approve'},token:admin,role:'admin'});
 const paged=await request('photos',{token:admin,role:'admin',query:{admin:'1'}});assert.equal(paged.data.photos.length,1599);
});

test('setup mode never treats an anonymous visitor as a signed-in host',async()=>{const old=process.env.CLOUDINARY_API_SECRET;delete process.env.CLOUDINARY_API_SECRET;try{assert.equal((await request('photos')).code,200);assert.equal((await request('photos',{query:{admin:'1'}})).code,503);assert.equal((await request('settings',{body:defaults})).code,503);}finally{process.env.CLOUDINARY_API_SECRET=old}});

test('single-event guest setup needs no code and old placeholder content is upgraded',async()=>{const old=process.env.GUEST_CODE;delete process.env.GUEST_CODE;try{assert.equal((await request('health')).data.configured,true);}finally{if(old)process.env.GUEST_CODE=old}const migrated=eventSettings({...defaults,title:'Fire & Water',tagline:'Two elements. One unforgettable night.',uploadsEnabled:false,autoApprove:true});assert.equal(migrated.title,'Amicus Parallel');assert.equal(migrated.tagline,'Fire & Ice Masquerade');assert.equal(migrated.uploadsEnabled,false);assert.equal(migrated.autoApprove,false);assert.equal(eventSettings({...defaults,description:'Host-edited description'}).description,'Host-edited description');});

test('review snapshot excludes unticked and already-live images, and does not include later arrivals',()=>{const photos=[{id:'one',approved:false},{id:'two',approved:false},{id:'live',approved:true}];const batch=reviewSnapshot(photos,new Set(['two']));photos.push({id:'arrived-later',approved:false});assert.deepEqual(batch,{approved:['one'],rejected:['two']});assert.equal(validSettings({...defaults,musicUrl:'javascript:alert(1)'}),false);assert.equal(validSettings({...defaults,musicUrl:'https://example.com/playlist'}),true);assert.equal(stages.length,3);assert.equal(stages[0].sets[0][0],'23:00 — 23:45');});
