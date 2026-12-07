// Private Drive and PKG workflow with local API fixtures; no Google/console requests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const dist=path.resolve('source/frontend/dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'};
(async()=>{
 const server=http.createServer((req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname;
  const file=path.resolve(dist,'.'+(name==='/'?'/index.html':name));
  if(!file.startsWith(dist+path.sep)){res.writeHead(403);return res.end();}
  fs.readFile(file,(error,data)=>{res.writeHead(error?404:200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(error?'Not found':data);});
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin=`http://127.0.0.1:${server.address().port}`;
 let browser;
 try {
  browser=await chromium.launch({channel:'chrome',headless:true});
  for(const locale of ['pt-BR','en-US','es-AR']){
   const t=JSON.parse(fs.readFileSync(path.resolve('source/frontend/src/locales/hldrive',locale+'.json'),'utf8'));
   const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(15000);
   await page.addInitScript(value=>localStorage.setItem('hldrive_locale',value),locale);
   const errors=[],calls=[];page.on('pageerror',e=>errors.push(e.message));
   let account={configured:false,connected:false,pending:false},jobs=[],copy=null,installCount=0;
   await page.route('**/*',route=>{
    const request=route.request(),url=new URL(request.url());assert.equal(url.origin,origin);
    if(!url.pathname.startsWith('/api/'))return route.continue();
    const body=request.method()==='POST'?request.postDataJSON():null;
    calls.push({path:url.pathname,body});
    if(url.pathname==='/api/status')return route.fulfill({json:{name:'HLDRIVE'}});
    if(url.pathname==='/api/drive/config')return route.fulfill({json:{url:''}});
    if(url.pathname==='/api/drive/auth/status')return route.fulfill({json:account});
    if(url.pathname==='/api/drive/auth/config'){
     assert.equal(body.client_id,'fixture.apps.googleusercontent.com');assert.equal(body.client_secret,'fixture-secret');
     account={configured:true,connected:false,client_id:body.client_id};return route.fulfill({json:{ok:true}});
    }
    if(url.pathname==='/api/drive/auth/start'){account.pending=true;return route.fulfill({json:{ok:true}});}
    if(url.pathname==='/api/drive/auth/disconnect'){account={...account,connected:false,pending:false};return route.fulfill({json:{ok:true}});}
    if(url.pathname==='/api/drive/jobs')return route.fulfill({json:{jobs}});
    if(url.pathname==='/api/drive/list'){
     assert.equal(url.searchParams.get('account'),'1');const folder=url.searchParams.get('url');
     return route.fulfill({json:{name:folder.endsWith('/root')?'Meu Drive':'Privada',url:folder,account:true,entries:folder.endsWith('/root')?
      [{id:'private',name:'Privada',is_dir:true,url:'https://drive.google.com/drive/folders/private'}]:[{id:'file',name:'Homebrew.pkg',is_dir:false}]}});
    }
    if(url.pathname==='/api/ftp/list')return route.fulfill({json:{path:'/data',entries:[]}});
    if(url.pathname==='/api/drive/copy'){
     copy=body;assert.equal(copy.account,true);assert.deepEqual(copy.ids,['file']);assert.equal(copy.destination,'/data');
     jobs=[{id:'download',name:'Homebrew.pkg',state:'done',destination:'/data',current:'/data/Homebrew.pkg',files:1,package_ready:true,transport_reason:5}];
     return route.fulfill({json:{ids:['download']}});
    }
    if(url.pathname==='/api/drive/install'){
     installCount++;assert.deepEqual(body,{id:'download',confirm:'INSTALL'});
     if(installCount===1)return route.fulfill({status:409,json:{error:'Installer busy fixture'}});
     jobs[0].install_state='installing';return route.fulfill({json:{ok:true}});
    }
    throw new Error('Unexpected API '+url.pathname);
   });
   await page.goto(origin+'/?console=1');
   await page.getByText(t.accountDisconnected,{exact:true}).waitFor();
   assert(await page.getByRole('button',{name:t.accountBrowse,exact:true}).isDisabled());
   await page.getByText(t.accountSetup,{exact:true}).click();
   await page.getByLabel(t.accountClientId,{exact:true}).fill('fixture.apps.googleusercontent.com');
   await page.getByLabel(t.accountClientSecret,{exact:true}).fill('fixture-secret');
   await page.getByRole('button',{name:t.accountSave,exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('input[type=password]').value==='');
   await page.getByRole('button',{name:t.accountConnect,exact:true}).click();
   await page.getByText(t.accountPending,{exact:true}).waitFor();
   account={...account,pending:false,connected:true};
   await page.getByText(t.accountConnected,{exact:true}).waitFor();
   await page.getByRole('button',{name:t.accountBrowse,exact:true}).click();
   await page.getByRole('button',{name:'Privada',exact:true}).click();
   await page.locator('tbody').getByRole('button',{name:t.download,exact:true}).click();
   await page.getByRole('dialog').getByRole('button',{name:t.startCopy,exact:true}).click();
   await page.getByRole('button',{name:t.installPkg,exact:true}).waitFor();assert(copy);
   await page.getByRole('button',{name:t.installPkg,exact:true}).click();
   await page.getByRole('dialog').getByRole('button',{name:t.cancel,exact:true}).click();
   await page.getByRole('dialog').waitFor({state:'hidden'});assert.equal(installCount,0);
   await page.getByRole('button',{name:t.installPkg,exact:true}).click();
   await page.getByRole('dialog').getByRole('button',{name:t.installPkg,exact:true}).click();
   await page.getByRole('dialog').getByRole('alert').filter({hasText:'Installer busy fixture'}).waitFor();
   await page.getByRole('dialog').getByRole('button',{name:t.installPkg,exact:true}).click();
   await page.getByText(t.installState_installing,{exact:true}).waitFor();
   assert(await page.getByRole('button',{name:t.accountDisconnect,exact:true}).isDisabled());
   jobs[0].install_state='unknown';await page.getByText(t.installState_unknown,{exact:true}).waitFor();
   assert(await page.getByRole('button',{name:t.accountDisconnect,exact:true}).isDisabled());
   jobs[0].install_state='done';await page.getByText(t.installState_done,{exact:true}).waitFor();
   await page.getByRole('button',{name:t.accountDisconnect,exact:true}).click();
   await page.getByText(t.accountDisconnected,{exact:true}).waitFor();
   assert.equal(await page.locator('tbody').count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   assert.equal(calls.filter(c=>c.path==='/api/drive/install').length,2);assert.deepEqual(errors,[]);
   console.log(`Drive account UI ${locale}: OAuth config, pending/connected, private folders/download, explicit install/cancel/retry/status, disconnect and mobile passed`);
   await page.close();
  }
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1});
