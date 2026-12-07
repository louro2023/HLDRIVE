import { useI18n } from '../lib/i18n.jsx'
import { driveMessage } from '../lib/driveMessages.js'
import { useEffect, useRef, useState } from 'react'
import PathPickerModal from '../components/PathPickerModal.jsx'
import DriveAccountPanel from '../components/DriveAccountPanel.jsx'
import { Dialog } from '../components/Dialog.jsx'
import { FolderIcon, FileIcon, CopyIcon, DownloadIcon } from '../components/icons.jsx'
async function driveRequest(path, body, t) {
  const response = await fetch(`/api/drive/${path}`, body === undefined ? {} : {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)})
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || t('hldrive.driveError'))
  return data
}
function size(bytes, t) {
  if (bytes < 0 || bytes === undefined) return t('hldrive.unknownSize')
  const units = ['B','KiB','MiB','GiB','TiB']; let unit=0
  while(bytes>=1024 && unit<units.length-1) {bytes/=1024;unit++}
  return `${bytes.toFixed(unit ? 1 : 0)} ${units[unit]}`
}

const button='hldrive-action rounded-lg border border-panel-border bg-panel-2 px-4 py-2 text-sm font-semibold hover:border-accent disabled:opacity-40'
const savedLinksKey='hldrive_saved_links'
function folderKey(value) {
  try {
    const parsed=new URL(value)
    if(parsed.protocol!=='https:'||parsed.hostname!=='drive.google.com')return null
    return parsed.pathname.match(/^\/drive\/(?:u\/\d+\/)?folders\/([\w-]+)\/?$/)?.[1]||null
  } catch {return null}
}
function loadLinks() {
  try {
    const links=JSON.parse(localStorage.getItem(savedLinksKey)||'[]')
    return Array.isArray(links)?links.filter(link=>typeof link?.name==='string'&&typeof link?.url==='string'&&folderKey(link.url)):[]
  } catch {return []}
}
function eta(job, t) {
  if (!(job.speed > 0) || !(job.total > 0)) return ''
  const seconds=Math.max(0,Math.ceil((job.total-job.loaded)/job.speed))
  return seconds>=3600?t('hldrive.remaining',{time:`${Math.floor(seconds/3600)}h ${Math.ceil((seconds%3600)/60)}min`}):seconds>=60?t('hldrive.remaining',{time:`${Math.ceil(seconds/60)}min`}):t('hldrive.remaining',{time:`${seconds}s`})
}
function speedLabel(bytes, t) {
  return `${(bytes*8/1000000).toFixed(1)} Mbps (${size(bytes,t)}/s)`
}
export default function DriveView({connection,onOpenFiles}) {
  const { t, locale } = useI18n()
  const request = (path, body) => driveRequest(path, body, t)
  const states={queued:t('hldrive.queued'),running:t('hldrive.running'),done:t('hldrive.done'),error:t('hldrive.error'),canceled:t('hldrive.canceled')}
  const [url,setUrl]=useState(''), [listing,setListing]=useState(null), [crumbs,setCrumbs]=useState([])
  const [selected,setSelected]=useState(new Set()), [clipboard,setClipboard]=useState(null)
  const [jobs,setJobs]=useState([]), [error,setError]=useState(''), [busy,setBusy]=useState(false)
  const [picker,setPicker]=useState(null), [search,setSearch]=useState(''), [notice,setNotice]=useState('')
  const [destination,setDestination]=useState('/data'), [pollError,setPollError]=useState('')
  const [conflict,setConflict]=useState('skip')
  const [savedLinks,setSavedLinks]=useState(loadLinks), [linkName,setLinkName]=useState('')
  const [installConfirm,setInstallConfirm]=useState(null),[installBusy,setInstallBusy]=useState(false)
  const currentFolder=folderKey(url.trim())
  const alreadySaved=!!currentFolder&&savedLinks.some(link=>folderKey(link.url)===currentFolder)
  function updateLinks(next) {
    try {localStorage.setItem(savedLinksKey,JSON.stringify(next));setSavedLinks(next);setError('');return true}
    catch {setError(t('hldrive.linksStorageError'));return false}
  }
  function saveLink() {
    if(!currentFolder){setError(t('hldrive.invalidSavedLink'));return}
    if(alreadySaved)return
    const name=linkName.trim()||(listing&&folderKey(listing.url)===currentFolder?listing.name:'')||t('hldrive.folder')
    if(updateLinks([...savedLinks,{name,url:url.trim()}])){setLinkName('');setNotice({key:'linkSaved'})}
  }
  const generation=useRef(0)
  useEffect(() => {let alive=true;request('config').then(data=>{if(alive)setUrl(data.url||'')}).catch(()=>{});return()=>{alive=false}},[])
  useEffect(() => {
    if(connection !== 'online') return
    let alive=true, timer
    const poll=async()=>{try {const data=await request('jobs');if(alive){setJobs(data.jobs||[]);setPollError('')}}catch(e){if(alive)setPollError(e.message||t('hldrive.pollError'))}finally{if(alive)timer=setTimeout(poll,1500)}}
    poll(); return()=>{alive=false;clearTimeout(timer)}
  },[connection])
  async function browse(next, history, account=false) {
    const seq=++generation.current;setBusy(true);setError('');setNotice('')
    try {
      const data=await request(`list?url=${encodeURIComponent(next.trim())}${account?'&account=1':''}`)
      if(seq!==generation.current)return
      setListing(data);setSelected(new Set());setSearch('');setCrumbs([...history,{name:data.name||t('hldrive.folder'),url:data.url}])
      if(history.length===0&&!account){await request('config',{url:data.url});setUrl(data.url)}
    } catch(e){if(seq===generation.current)setError(e.message)}finally{if(seq===generation.current)setBusy(false)}
  }
  function openBrowser() {
    const target=listing?.url||(currentFolder?url.trim():'https://drive.google.com/')
    const popup=window.open(target,'hldrive-drive-browser','popup=yes,width=1100,height=760,scrollbars=yes,resizable=yes')
    if(popup){popup.opener=null;popup.focus()}
    else setError(t('hldrive.browserBlocked'))
  }
  async function openConsoleBrowser() {
    setError('')
    try {
      await request('browser',{url:listing?.url||(currentFolder?url.trim():'')})
      setNotice({key:'consoleBrowserOpened'})
    } catch(e) {setError(`${t('hldrive.consoleBrowserFailed')} ${e.message}`)}
  }
  function copySelection() {
    setClipboard({url:listing.url,ids:[...selected],account:!!listing.account})
    setNotice({key:'copied',vars:{count:selected.size}})
  }
  async function paste(path) {
    setError('')
    try {await request('copy',{...picker,destination:path,conflict});setDestination(path);setPicker(null);setNotice({key:'added'});const data=await request('jobs');setJobs(data.jobs||[])}
    catch(e){setError(e.message);throw e}
  }
  async function clearFinished() {
    try {
      await request('clear',{})
      const result = await request('jobs')
      setJobs(result.jobs || [])
    } catch (e) { setError(e.message) }
  }
  const filtered=(listing?.entries||[]).filter(e=>e.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()))
  const entries=[...filtered].sort((a,b)=>a.is_dir===b.is_dir?a.name.localeCompare(b.name,locale):a.is_dir?-1:1)
  const active=jobs.some(j=>j.state==='running'||j.state==='queued'||['queued','installing','unknown'].includes(j.install_state))
  function accountChanged(connected) {
    if(!connected){
      if(listing?.account){generation.current++;setListing(null);setCrumbs([]);setSelected(new Set());setBusy(false)}
      if(clipboard?.account)setClipboard(null)
    } else if(new URLSearchParams(window.location.search).get('drive_account')==='1') {
      const location=new URL(window.location.href);location.searchParams.delete('drive_account');window.history.replaceState(null,'',location)
      browse('https://drive.google.com/drive/folders/root',[],true)
    }
  }
  async function installPackage() {
    setInstallBusy(true);setError('')
    try {await request('install',{id:installConfirm.id,confirm:'INSTALL'});setInstallConfirm(null);const data=await request('jobs');setJobs(data.jobs||[])}
    catch(e){setError(e.message)}finally{setInstallBusy(false)}
  }
  return <div className="hldrive-drive mx-auto max-w-[1500px] space-y-5">
    <DriveAccountPanel connection={connection} active={active||busy} onConnected={accountChanged} onBrowse={()=>browse('https://drive.google.com/drive/folders/root',[],true)}/>
    <section className="hldrive-drive-panel pmgr-panel rounded-2xl border border-panel-border p-5">
      <h2 className="text-lg font-bold">{t('hldrive.library')}</h2>
      <p className="mt-1 text-sm text-text-dim">{t('hldrive.intro')}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className={button} onClick={openBrowser}>{t('hldrive.openBrowser')}</button>
        <button type="button" className={button} title={t('hldrive.consoleBrowserHint')} disabled={connection!=='online'} onClick={openConsoleBrowser}>{t('hldrive.openConsoleBrowser')}</button>
        <span className="text-xs text-text-dim">{t('hldrive.browserHint')}</span>
      </div>
      <details className="mt-4 rounded-xl border border-panel-border bg-bg p-4">
        <summary className="cursor-pointer text-sm font-semibold">{t('hldrive.googleLoginTest')}</summary>
        <p className="mt-3 text-sm text-text-dim">{t('hldrive.googleLoginTestHint')}</p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-text-dim">
          <li>{t('hldrive.googleLoginStep1')}</li>
          <li>{t('hldrive.googleLoginStep2')}</li>
          <li>{t('hldrive.googleLoginStep3')}</li>
        </ol>
        <a className={`${button} mt-4 inline-block text-accent`} href="https://accounts.google.com/ServiceLogin?continue=https%3A%2F%2Fdrive.google.com%2F" referrerPolicy="no-referrer">{t('hldrive.googleLoginOpen')}</a>
        <p className="mt-3 text-xs text-text-dim">{t('hldrive.googleLoginTestLimit')}</p>
      </details>
      <form className="mt-4 flex flex-wrap gap-3" onSubmit={e=>{e.preventDefault();browse(url,[])}}>
        <input aria-label={t('hldrive.folderLink')} type="url" required value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://drive.google.com/drive/folders/…" className="min-w-0 flex-1 rounded-xl border border-panel-border bg-bg px-4 py-3 text-sm outline-none focus:border-accent"/>
        <button className={`${button} bg-accent text-white`} disabled={busy||active||connection!=='online'}>{busy?t('hldrive.opening'):t('hldrive.openFolder')}</button>
      </form>
      <div className="mt-3 flex flex-wrap gap-3">
        <input aria-label={t('hldrive.linkName')} value={linkName} maxLength={100} onChange={e=>setLinkName(e.target.value)} placeholder={t('hldrive.linkName')} className="min-w-0 flex-1 rounded-xl border border-panel-border bg-bg px-4 py-2 text-sm outline-none focus:border-accent"/>
        <button type="button" className={button} disabled={!url.trim()||alreadySaved} onClick={saveLink}>{t(alreadySaved?'hldrive.linkAlreadySaved':'hldrive.saveLink')}</button>
      </div>
      <div className="mt-5 border-t border-panel-border pt-4">
        <h3 className="text-sm font-bold">{t('hldrive.savedLinks')}</h3>
        <p className="mt-1 text-xs text-text-dim">{t('hldrive.savedLinksHint')}</p>
        {!savedLinks.length&&<p className="mt-3 text-sm text-text-dim">{t('hldrive.noSavedLinks')}</p>}
        <ul className="mt-3 space-y-2">{savedLinks.map(link=><li key={folderKey(link.url)} className="flex flex-wrap items-center gap-3 rounded-xl border border-panel-border bg-bg p-3">
          <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{link.name}</p><p className="mt-1 break-all text-xs text-text-dim">{link.url}</p></div>
          <button type="button" className={`${button} text-accent`} disabled={busy||active||connection!=='online'} aria-label={t('hldrive.openSavedLink',{name:link.name})} onClick={()=>{setUrl(link.url);browse(link.url,[])}}>{t('hldrive.openFolder')}</button>
          <button type="button" className={`${button} text-err`} aria-label={t('hldrive.deleteSavedLink',{name:link.name})} onClick={()=>{if(updateLinks(savedLinks.filter(item=>folderKey(item.url)!==folderKey(link.url))))setNotice({key:'linkDeleted'})}}>{t('hldrive.deleteShort')}</button>
        </li>)}</ul>
      </div>
      {active&&<p className="mt-3 text-xs text-text-dim">{t('hldrive.busy')}</p>}
    </section>
    {error&&<div role="alert" className="rounded-xl border border-err/30 bg-err/10 p-4 text-sm text-err">{driveMessage(error,t)}</div>}
    {notice&&<div role="status" className="rounded-xl bg-accent/10 p-4 text-sm">{t(`hldrive.${notice.key}`,notice.vars)}</div>}
    {listing&&<section className="hldrive-library-panel pmgr-panel overflow-hidden rounded-2xl border border-panel-border">
      <div className="flex flex-wrap items-center gap-2 border-b border-panel-border p-4">
        <nav aria-label={t('hldrive.folders')} className="flex flex-1 flex-wrap gap-2 text-sm">{crumbs.map((c,i)=><span key={`${c.url}-${i}`}><button disabled={busy||active} className="text-accent hover:underline" onClick={()=>browse(c.url,crumbs.slice(0,i),!!listing.account)}>{c.name}</button>{i<crumbs.length-1?' / ':''}</span>)}</nav>
        <button className={button} disabled={busy||active} onClick={()=>browse(listing.url,crumbs.slice(0,-1),!!listing.account)}>{t('hldrive.refresh')}</button>
      </div>
      <div className="flex flex-wrap items-center gap-3 p-4">
        <input aria-label={t('hldrive.search')} value={search} onChange={e=>setSearch(e.target.value)} placeholder={t('hldrive.searchPlaceholder')} className="min-w-0 flex-1 rounded-lg border border-panel-border bg-bg px-3 py-2 text-sm"/>
        <button className={button} disabled={!selected.size||busy||active} onClick={copySelection}><span className="flex items-center gap-2"><CopyIcon size={16}/>{t('hldrive.copy',{count:selected.size})}</span></button>
        <button className={button} disabled={!clipboard||busy||active} onClick={()=>setPicker(clipboard)}>{t('hldrive.paste')}</button>
        <button className={button} disabled={!selected.size||busy||active} onClick={()=>setPicker({url:listing.url,ids:[...selected],account:!!listing.account})}>{t('hldrive.downloadSelected')}</button>
      </div>
      <label className="flex flex-wrap items-center gap-3 px-4 pb-4 text-sm text-text-dim">{t('hldrive.ifExists')}
        <select aria-label={t('hldrive.conflicts')} value={conflict} disabled={active||busy||!!picker} onChange={e=>setConflict(e.target.value)} className="rounded-lg border border-panel-border bg-bg px-3 py-2 text-text">
          <option value="skip">{t('hldrive.skip')}</option><option value="keep_both">{t('hldrive.keepBoth')}</option><option value="cancel">{t('hldrive.cancelItem')}</option>
        </select>
      </label>
      <div className="overflow-auto"><table className="w-full text-left text-sm"><thead className="bg-panel-2 text-text-dim"><tr><th className="w-12 p-4"><input type="checkbox" aria-label={t('hldrive.selectAll')} checked={entries.length>0&&entries.every(e=>selected.has(e.id))} onChange={e=>setSelected(e.target.checked?new Set(entries.map(x=>x.id)):new Set())}/></th><th className="p-3">{t('hldrive.name')}</th><th className="p-3">{t('hldrive.type')}</th><th className="p-3">{t('hldrive.action')}</th></tr></thead>
        <tbody>{entries.map(entry=><tr key={entry.id} className="border-t border-panel-border hover:bg-panel-2"><td className="p-4"><input type="checkbox" aria-label={t('hldrive.select',{name:entry.name})} checked={selected.has(entry.id)} onChange={()=>setSelected(prev=>{const next=new Set(prev);next.has(entry.id)?next.delete(entry.id):next.add(entry.id);return next})}/></td><td className="p-3"><button disabled={!entry.is_dir||busy||active} onClick={()=>browse(entry.url,crumbs,!!listing.account)} className={`flex items-center gap-3 text-left ${entry.is_dir?'text-accent':'text-text'}`}>{entry.is_dir?<FolderIcon size={20}/>:<FileIcon size={20}/>}<span className="break-all">{entry.name}</span></button></td><td className="p-3 text-text-dim">{entry.is_dir?t('hldrive.folder'):t('hldrive.file')}</td><td className="p-3"><button className={button} disabled={busy||active} onClick={()=>setPicker({url:listing.url,ids:[entry.id],account:!!listing.account})}><span className="flex items-center gap-2"><DownloadIcon size={16}/>{t('hldrive.download')}</span></button></td></tr>)}</tbody>
      </table></div>
      {!entries.length&&<p className="p-8 text-center text-text-dim">{search?t('hldrive.noResults'):t('hldrive.empty')}</p>}
      <p className="border-t border-panel-border p-4 text-xs text-text-dim">{t('hldrive.listingHint',{count:listing.entries.length})}</p>
    </section>}
    <section className="hldrive-transfers-panel pmgr-panel rounded-2xl border border-panel-border p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold">{t('hldrive.transfers')}</h2><div className="flex flex-wrap gap-2">
        <button className={button} disabled={!jobs.some(j=>!['running','queued'].includes(j.state))} onClick={clearFinished}>{t('hldrive.clear')}</button>
        <button className={button} onClick={onOpenFiles}>{t('hldrive.openFiles')}</button></div></div>
      {pollError&&<p role="alert" className="mt-3 text-warn">{driveMessage(pollError,t)}</p>}
      {!jobs.length&&<p className="py-8 text-center text-sm text-text-dim">{t('hldrive.emptyQueue')}</p>}
      <div className="space-y-3 pt-4">{[...jobs].reverse().map(job=><article key={job.id} data-state={job.state} className="hldrive-transfer-card rounded-xl border border-panel-border bg-panel-2 p-4">
        <div className="flex justify-between gap-3"><strong className="break-all text-sm">{job.name}</strong><span className="hldrive-job-state shrink-0 text-xs text-text-dim">{states[job.state]||job.state}</span></div>
        <p className="mt-1 break-all text-xs text-text-dim">{job.current||job.destination}</p>
        {job.state==='running'&&<><progress className="hldrive-progress mt-3 h-2 w-full" aria-label={t('hldrive.progress',{name:job.name})} max={job.total>0?job.total:undefined} value={job.total>0?job.loaded:undefined}/><p className="mt-1 text-xs text-text-dim">{size(job.loaded,t)}{job.total>0?t('hldrive.ofTotal',{total:size(job.total,t)}):''}{job.speed>0?` · ${speedLabel(job.speed,t)} · ${eta(job,t)}`:''}</p></>}
        <p className="mt-2 text-xs text-text-dim">{t('hldrive.totals',{files:job.files||0,skipped:job.skipped||0})}</p>
        {job.average_speed>0&&<p className="mt-1 text-xs text-text-dim">{t('hldrive.averageSpeed',{speed:speedLabel(job.average_speed,t)})}</p>}
        {job.transport_reason>=0&&<p className="mt-1 text-xs text-text-dim">{job.transport_reason===0?t('hldrive.parallelMode',{active:job.connections||0,max:job.max_connections||0}):t(`hldrive.sequentialReason${job.transport_reason}`)}</p>}
        {job.notice&&<p role="status" className="mt-2 text-sm text-warn">{driveMessage(job.notice,t)}</p>}
        {job.error&&<p role="alert" className="mt-2 text-sm text-err">{driveMessage(job.error,t)}</p>}
        {job.package_ready&&(!job.install_state||job.install_state==='error')&&<button className={`${button} mt-3`} disabled={active||installBusy||connection!=='online'} onClick={()=>setInstallConfirm(job)}>{t('hldrive.installPkg')}</button>}
        {job.install_state&&<div className="mt-3 text-sm" role="status">
          <p>{t(`hldrive.installState_${job.install_state}`)}</p>
          {job.install_total>0&&<progress className="mt-2 w-full" aria-label={t('hldrive.installPkg')} max={job.install_total} value={job.install_loaded}/>}
          {job.install_error&&<p className="mt-2 text-err">{job.install_error}</p>}
        </div>}
        {(job.state==='running'||job.state==='queued')&&<button className={`${button} mt-3`} onClick={()=>request('cancel',{id:job.id}).catch(e=>setError(e.message))}>{t('hldrive.cancel')}</button>}
      </article>)}</div>
      <p className="mt-4 text-xs text-text-dim">{t('hldrive.queueHint')}</p>
    </section>
    {picker&&<PathPickerModal title={t('hldrive.paste')} description={t('hldrive.destinationHint',{policy:t(conflict==='skip'?'hldrive.skip':conflict==='keep_both'?'hldrive.keepBoth':'hldrive.cancelItem')})} initialPath={destination} actionLabel={t('hldrive.startCopy')} validateSelection={p=>p==='/data'||p.startsWith('/data/')||p.startsWith('/mnt/usb')||p.startsWith('/mnt/ext')?'':t('hldrive.destinationError')} onClose={()=>setPicker(null)} onSelect={paste}/>}
    {installConfirm&&<Dialog title={t('hldrive.installPkg')} description={t('hldrive.installConfirmHint')} onClose={()=>{if(!installBusy)setInstallConfirm(null)}} renderFooter={()=><><button autoFocus className={button} disabled={installBusy} onClick={()=>setInstallConfirm(null)}>{t('hldrive.cancel')}</button><button className={button} disabled={installBusy||active} onClick={installPackage}>{t('hldrive.installPkg')}</button></>}>
      <p className="break-all text-sm">{installConfirm.current}</p>
      {error&&<p role="alert" className="mt-3 text-sm text-err">{driveMessage(error,t)}</p>}
    </Dialog>}
  </div>
}
