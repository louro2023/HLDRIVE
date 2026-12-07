// Local pop-up test. External navigation is intercepted; no Google requests.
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
   const context=await browser.newContext({viewport:{width:390,height:844}});
   await context.route('https://drive.google.com/**',route=>route.fulfill({contentType:'text/html',body:'<p>Local pop-up fixture</p>'}));
   const page=await context.newPage();
   const errors=[],external=[],consoleRequests=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.addInitScript(value=>localStorage.setItem('hldrive_locale',value),locale);
   await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin){external.push(u.href);return route.fulfill({contentType:'text/html',body:'<p>Google navigation intercepted for local test</p>'});}
    if(u.pathname==='/api/status')return route.fulfill({json:{name:'HLDRIVE'}});
    if(u.pathname==='/api/drive/browser'){consoleRequests.push(route.request().postDataJSON());return route.fulfill({json:{ok:true}});}
    if(u.pathname==='/api/drive/config')return route.fulfill({json:{url:''}});
    if(u.pathname==='/api/drive/auth/status')return route.fulfill({json:{configured:false,connected:false}});
   if(u.pathname==='/api/drive/jobs')return route.fulfill({json:{jobs:[]}});
    return route.continue();
   });
   await page.goto(origin+'/?console=1');
   const dictionary=JSON.parse(fs.readFileSync(path.resolve('source/frontend/src/locales/hldrive',locale+'.json'),'utf8'));
   await page.getByRole('button',{name:dictionary.openConsoleBrowser,exact:true}).click();
   await page.getByText(dictionary.consoleBrowserOpened,{exact:true}).waitFor();
   assert.deepEqual(consoleRequests,[{url:''}]);
   const button=page.getByRole('button',{name:dictionary.openBrowser,exact:true});
   await button.waitFor();
   const popupPromise=page.waitForEvent('popup');
   await button.click();
   const popup=await popupPromise;
   await popup.waitForLoadState('domcontentloaded');
   assert.equal(popup.url(),'https://drive.google.com/');
   assert.equal(await popup.evaluate(()=>window.opener),null);
   assert.equal(page.url(),origin+'/?console=1');
   await popup.close();
   await page.evaluate(()=>{window.open=()=>null});
   await button.click();
   await page.getByRole('alert').filter({hasText:dictionary.browserBlocked}).waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   assert.deepEqual(errors,[]);
   await context.close();
  }
  console.log('Drive pop-up UI passed: PT/EN/ES, separate window, null opener, blocked-window message, mobile layout. PS5 browser compatibility not tested.');
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1});
