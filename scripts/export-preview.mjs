import next from 'next';
import http from 'node:http';
import { mkdir, writeFile, cp, rm } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { SignJWT } from 'jose';

if (process.env.DATABASE_URL || process.env.RESEND_API_KEY || process.env.STRIPE_SECRET_KEY) throw Error('Use an isolated demo environment.');
process.env.DATABASE_URL = 'file::memory:';
process.env.SESSION_SECRET = randomBytes(32).toString('hex');
process.env.ADMIN_PASSWORD = randomBytes(32).toString('hex');
process.env.STUDIO_STATIC_PREVIEW = "1";
const app = next({dev:false});
await app.prepare();
const server = http.createServer(app.getRequestHandler());
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin = 'http://127.0.0.1:'+server.address().port;
const token = await new SignJWT({role:'admin'}).setProtectedHeader({alg:'HS256'}).setExpirationTime('5m').sign(new TextEncoder().encode(process.env.SESSION_SECRET));
const routes = new Set(['','contacts','conversations','opportunities','contracts','estimates','invoices','calendar','packages','templates','delivery','automations','preferences'].map(p=>'/admin'+(p?'/'+p:'')));
for (const path of ["/","/book","/inquire","/inquire/thanks","/films","/packages","/faq","/media","/media/digital","/media/fpv","/media/real-estate","/media/about","/media/contact","/media/pricing"]) routes.add(path);
routes.add("/admin/automations/templates");
for (const doc of ["/pay/pay_maple", "/sign/sign_north", "/d/7-oak-ridge-court", "/admin/contacts/c_maple", "/admin/contacts/c_north", "/admin/contacts/c_oak", "/admin?pipeline=realestate", "/admin?pipeline=business"]) routes.add(doc);
for(const slug of ['wedding','commercial','listing']) routes.add('/request/'+slug);
for(const sort of ['recent','wedding','added','name']) routes.add('/admin/contacts?sort='+sort);
for(const kind of ['business','realestate']) routes.add('/admin/opportunities?pipeline='+kind);
const banner = '<div style="text-align:center;background:#172335;color:white;padding:6px;font:13px system-ui">Private preview · Sample data · Form tests stay in this browser tab</div>';
const revision = randomBytes(8).toString('hex');
const guard = '<meta name="studio-preview" content="1"><script src="/studio-preview.js"></script>';
try {
 await rm('dist',{recursive:true,force:true});
 await mkdir('dist',{recursive:true});
 await writeFile('dist/preview-version.txt',revision);
 await cp('public/studio-preview.js','dist/studio-preview.js');
 await cp('src/app/favicon.ico','dist/favicon.ico');
 await cp('.next/static','dist/_next/static',{recursive:true});
 for(const path of routes){
  const response=await fetch(origin+path,{headers:{cookie:'studio_session='+token},redirect:'manual'});
  if(response.status!==200)throw Error(path+' '+response.status);
  const html=await response.text();
  if(html.includes('NEXT_HTTP_ERROR_FALLBACK;404')||html.includes('id="__next_error__"'))throw Error('Rendering failed '+path);
  for (const [,link] of html.matchAll(/href="(\/admin\/contacts\/[A-Za-z0-9_-]+)"/g)){ routes.add(link); routes.add('/admin/conversations?c='+link.split('/').pop()); }
  for(const [,portal] of html.matchAll(/href="(\/project\/[a-f0-9]{64})"/g))routes.add(portal);
  for (const [,record] of html.matchAll(/href="(\/admin\/(?:invoices|contracts)\/[a-zA-Z0-9_-]+)"/g)) routes.add(record);
    for(const [,doc] of html.matchAll(/href="(\/(?:estimate|sign|pay|q|d)\/[a-zA-Z0-9_-]+)"/g))routes.add(doc);
  const result=html.replace('<head>','<head>'+guard).replace(/(<body[^>]*>)/,'$1'+banner);
  const url = new URL(path,origin);
  const directory = (path === "/" ? "/website" : url.pathname) + (url.search ? '/'+[...url.searchParams.values()][0] : '');
  await mkdir('dist'+directory,{recursive:true});await writeFile('dist'+directory+'/index.html',result);
  if(path.startsWith('/project/') && html.includes('Elena') && html.includes('Package preference')){
    await mkdir('dist/project/demo',{recursive:true});
    await writeFile('dist/project/demo/index.html',result);
  }
  if(path==='/admin')await writeFile('dist/index.html','<meta name="viewport" content="width=device-width"><meta http-equiv="refresh" content="0;url=/admin/"><a href="/admin/">Open Spangler Studio</a>');
  console.log('Rendered '+path);
 }
}finally{server.close();await app.close();}
process.exit(0);
