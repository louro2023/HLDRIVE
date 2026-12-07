// Local UI test. Google navigation is intercepted; no credentials or external traffic.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
(async()=>{
 const dist=path.resolve('source/frontend/dist');
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
 const server=http.createServer((req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname;
  const file=path.resolve(dist,'.'+(name==='/'?'/index.html':name));
  if(!file.startsWith(dist+path.sep)){res.writeHead(403);res.end();return;}
  fs.readFile(file,(err,data)=>{res.writeHead(err?404:200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(err?'Not found':data);});
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin=`http://127.0.0.1:${server.address().port}`;
 let browser;
 try {
  browser=await chromium.launch({channel:'chrome',headless:true});
  for(const [locale,title,label] of [
   ['pt-BR','Testar login Google no PS5','Abrir login oficial do Google'],
   ['en-US','Test Google sign-in on PS5','Open official Google sign-in'],
   ['es-AR','Probar inicio de sesión de Google en PS5','Abrir inicio de sesión oficial de Google']]){
   const page=await browser.newPage({viewport:{width:390,height:844}});
   const errors=[],external=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.addInitScript(value=>localStorage.setItem('hldrive_locale',value),locale);
   await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin){external.push(u.href);return route.fulfill({contentType:'text/html',body:'<p>Google navigation intercepted for local test</p>'});}
    if(u.pathname==='/api/status')return route.fulfill({json:{name:'HLDRIVE'}});
    if(u.pathname==='/api/drive/config')return route.fulfill({json:{url:''}});
    if(u.pathname==='/api/drive/auth/status')return route.fulfill({json:{configured:false,connected:false}});
   if(u.pathname==='/api/drive/jobs')return route.fulfill({json:{jobs:[]}});
    return route.continue();
   });
   await page.goto(origin+'/?console=1');
   await page.getByText(title,{exact:true}).click();
   const link=page.getByRole('link',{name:label,exact:true});
   assert.equal(await link.getAttribute('referrerpolicy'),'no-referrer');
   assert.equal(await link.getAttribute('target'),null);
   assert.equal(await page.locator('input[type=password]:visible').count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   assert.deepEqual(external,[]);
   await link.click();
   await page.waitForURL('https://accounts.google.com/**');
   assert.equal(external.length,1);
   const url=new URL(external[0]);
   assert.equal(url.pathname,'/ServiceLogin');
   assert.equal(url.searchParams.get('continue'),'https://drive.google.com/');
   await page.goto(origin+'/?console=1');
   await page.getByText(title,{exact:true}).waitFor();
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('Google login UI passed: PT/EN/ES, mobile layout, official same-window navigation, reload, no password form or startup Google traffic. Google/PS5 compatibility not tested.');
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1});
