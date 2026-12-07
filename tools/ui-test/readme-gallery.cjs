// Public documentation screenshots. All APIs and Google navigation are local fixtures.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const dist=path.resolve('source/frontend/dist');
const output=path.resolve('docs/images/drive-account-v1.2.0');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const watermark=`body::after{content:'DEMONSTRAÇÃO SIMULADA · HLDRIVE 1.2.0-dev.1 · SEM CONEXÃO REAL COM GOOGLE OU PS5';position:fixed;bottom:0;left:0;right:0;height:34px;display:grid;place-items:center;z-index:99999;background:#122945;color:#d8ecff;border-top:1px solid #4d94e4;font:600 12px system-ui;letter-spacing:.5px;pointer-events:none}`;
const googleIllustration=`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Abertura do Google — ilustração</title><style>
*{box-sizing:border-box}body{margin:0;background:#edf2f8;font:16px system-ui;color:#1f2937}.intro{padding:38px 60px;background:#101b2d;color:#fff}.tag{color:#8dbaff;font-size:13px;font-weight:700;letter-spacing:2px}h1{font-size:32px;margin:12px 0}.intro p{margin:10px 0;color:#bccadd;max-width:1000px;line-height:1.6}.browser{margin:42px 60px;background:white;border:1px solid #d1d9e6;border-radius:18px;box-shadow:0 20px 80px #16345c15;overflow:hidden}.bar{display:flex;align-items:center;gap:14px;padding:18px 24px;background:#f7f9fc;border-bottom:1px solid #e2e7ef;font-size:14px}.dots{color:#8d99ac;letter-spacing:5px}.address{background:#e8edf5;border-radius:24px;padding:9px 20px;flex:1}.illustration{color:#5a6372;font-size:12px;font-weight:700}.content{display:grid;grid-template-columns:1fr 1fr;gap:55px;padding:65px 60px 55px}.google{font-size:34px;font-weight:600;letter-spacing:-2px}.blue{color:#4285f4}.red{color:#ea4335}.yellow{color:#d59d00}.green{color:#34a853}h2{font-weight:500;font-size:32px;margin:25px 0 15px}.account{border:1px solid #d6dce5;border-radius:14px;padding:24px;display:flex;gap:16px;align-items:center;margin-top:18px}.avatar{background:#e5edff;color:#285bb2;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;font-weight:700}.muted{color:#697386;font-size:14px;margin-top:5px}.note{margin:0 60px 48px;padding:22px 26px;background:#eef4ff;border-radius:12px;line-height:1.7;font-size:15px}.steps{display:flex;gap:12px;margin:24px 60px 50px}.step{flex:1;padding:20px;border:1px solid #d2dcec;border-radius:12px;background:white;font-size:14px;line-height:1.7}.step b{display:block;color:#285bb2;margin-bottom:4px}${watermark}</style>
<header class="intro"><div class="tag">ABERTURA DO GOOGLE NO NAVEGADOR DO PS5 · ILUSTRAÇÃO</div><h1>Autorize a conta e volte ao HLDRIVE</h1><p>O botão “Conectar conta no PS5” solicita a abertura do domínio oficial do Google no console. Esta imagem ilustra o fluxo; não é uma captura do navegador do PS5.</p></header>
<div class="browser"><div class="bar"><span class="dots">● ● ●</span><span class="address">accounts.google.com · domínio do login oficial</span><span class="illustration">JANELA ILUSTRATIVA</span></div><div class="content"><div><div class="google"><span class="blue">G</span><span class="red">o</span><span class="yellow">o</span><span class="blue">g</span><span class="green">l</span><span class="red">e</span></div><h2>Escolher uma conta</h2><p>para continuar a autorização do HLDRIVE</p><p class="muted">Layout ilustrativo. A tela real é controlada pelo Google.</p></div><div><div class="account"><div class="avatar">D</div><div><strong>Conta de demonstração</strong><div class="muted">demonstracao@exemplo.invalid</div></div></div><p class="muted">Conta fictícia · nenhum dado de acesso foi utilizado.</p></div></div><div class="note"><strong>Permissão solicitada:</strong> ler e baixar arquivos do Google Drive. A configuração exige cliente OAuth próprio. O Google pode recusar a autorização neste navegador mesmo quando o login comum funciona.</div></div>
<div class="steps"><div class="step"><b>1 · Abrir</b>HLDRIVE solicita o navegador do PS5.</div><div class="step"><b>2 · Autorizar</b>O usuário entra e aceita a leitura no Google.</div><div class="step"><b>3 · Retornar</b>O retorno local abre o HLDRIVE e “Minhas pastas”.</div></div></html>`;
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname==='/google-opening-illustration'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(googleIllustration);}
  const file=path.resolve(dist,'.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(dist+path.sep)){res.writeHead(403);return res.end();}
  fs.readFile(file,(error,data)=>{res.writeHead(error?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(error?'Not found':data);});
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin=`http://127.0.0.1:${server.address().port}`;
 const root='https://drive.google.com/drive/folders/root',folder='https://drive.google.com/drive/folders/demo-homebrew';
 let browser;
 const screenshots=[],errors=[],external=[],mutations=[];
 try {
  browser=await chromium.launch({channel:'chrome',headless:true});
  const context=await browser.newContext({viewport:{width:1440,height:1100},reducedMotion:'reduce'});
  let connected=true,jobs=[];
  await context.route('**/*',route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.origin!==origin){external.push(url.origin);return route.abort();}
   if(!url.pathname.startsWith('/api/'))return route.continue();
   if(request.method()!=='GET'){
    mutations.push(url.pathname);
    if(url.pathname==='/api/drive/install'){
     assert.deepEqual(request.postDataJSON(),{id:'demo-download',confirm:'INSTALL'});
     jobs=[{...jobs[0],install_state:'installing',install_loaded:110100480,install_total:268435456}];
     return route.fulfill({json:{ok:true}});
    }
    return route.abort();
   }
   if(url.pathname==='/api/status')return route.fulfill({json:{name:'HLDRIVE',version:'1.2.0-dev.1'}});
   if(url.pathname==='/api/drive/auth/status')return route.fulfill({json:{configured:true,connected,pending:false}});
   if(url.pathname==='/api/drive/config')return route.fulfill({json:{url:''}});
   if(url.pathname==='/api/drive/jobs')return route.fulfill({json:{jobs}});
   if(url.pathname==='/api/drive/list'){
    assert.equal(url.searchParams.get('account'),'1');const current=url.searchParams.get('url');
    const entries=current===root?[{id:'demo-homebrew',name:'Homebrew · demonstração',is_dir:true,url:folder},{id:'demo-docs',name:'Documentação',is_dir:true,url:root}]:[
     {id:'demo-pkg',name:'Homebrew Demo.pkg',is_dir:false},{id:'demo-guide',name:'Instruções de uso.pdf',is_dir:false}];
    return route.fulfill({json:{name:current===root?'Meu Drive':'Homebrew · demonstração',url:current,account:true,entries}});
   }
   throw new Error('Unexpected fixture API '+url.pathname);
  });
  const page=await context.newPage();page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('hldrive_locale','pt-BR'));
  await page.goto(origin+'/?console=1');await page.getByText('Conta conectada ao HLDRIVE.',{exact:true}).waitFor();
  await page.addStyleTag({content:watermark});
  async function capture(name){await page.screenshot({path:path.join(output,name),animations:'disabled'});screenshots.push(name);}
  await capture('01-interface.png');
  const google=await context.newPage();await google.goto(origin+'/google-opening-illustration');
  await google.screenshot({path:path.join(output,'02-google-opening.png')});screenshots.push('02-google-opening.png');await google.close();
  await page.getByRole('button',{name:'Minhas pastas',exact:true}).click();
  await page.getByRole('button',{name:'Homebrew · demonstração',exact:true}).click();
  await page.locator('.hldrive-library-panel').scrollIntoViewIfNeeded();
  await capture('03-private-folders.png');
  jobs=[{id:'demo-download',name:'Homebrew Demo.pkg',state:'done',destination:'/data/Downloads',current:'/data/Downloads/Homebrew Demo.pkg',files:1,skipped:0,loaded:268435456,total:268435456,package_ready:true,transport_reason:5}];
  await page.getByRole('button',{name:'Instalar PKG',exact:true}).waitFor();
  await page.locator('.hldrive-transfers-panel').scrollIntoViewIfNeeded();
  await capture('04-download-completed.png');
  await page.getByRole('button',{name:'Instalar PKG',exact:true}).click();await page.getByRole('dialog').waitFor();
  await capture('05-install-confirmation.png');
  await page.getByRole('dialog').getByRole('button',{name:'Instalar PKG',exact:true}).click();
  await page.getByText('Instalando PKG no PS5…',{exact:true}).waitFor();
  await page.locator('.hldrive-transfers-panel').scrollIntoViewIfNeeded();
  await capture('06-install-progress.png');
  jobs=[{...jobs[0],install_state:'done',install_loaded:268435456}];
  await page.getByText('Instalação concluída pelo PS5.',{exact:true}).waitFor();
  await capture('07-install-completed.png');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(mutations,['/api/drive/install']);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify({version:'1.2.0-dev.1',simulated:true,googleOpening:'Local illustration, not a PS5 or Google screenshot',screenshots,externalRequests:0,realDownloads:0,realInstalls:0},null,2)+'\n');
  console.log(`README gallery: ${screenshots.length} screenshots, watermarked simulations; no external requests, downloads or installations.`);
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1});
