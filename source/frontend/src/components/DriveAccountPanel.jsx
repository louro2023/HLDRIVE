import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../lib/i18n.jsx'

const button='hldrive-action rounded-lg border border-panel-border bg-panel-2 px-4 py-2 text-sm font-semibold hover:border-accent disabled:opacity-40'
export default function DriveAccountPanel({ connection, active, onConnected, onBrowse }) {
  const { t }=useI18n()
  const [status,setStatus]=useState(null),[clientId,setClientId]=useState(''),[secret,setSecret]=useState('')
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  const callback=useRef(onConnected),lastConnected=useRef(null),editing=useRef(false)
  callback.current=onConnected
  async function request(path,body) {
    const response=await fetch(`/api/drive/auth/${path}`,body===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
    const data=await response.json()
    if(!response.ok)throw new Error(data.error||t('hldrive.driveError'))
    return data
  }
  function accept(data) {
    setStatus(data)
    if(!editing.current)setClientId(data.client_id||'')
    if(lastConnected.current!==!!data.connected){lastConnected.current=!!data.connected;callback.current(!!data.connected)}
  }
  useEffect(()=>{
    if(connection!=='online')return
    let alive=true,timer
    async function poll(){
      try{const data=await request('status');if(alive){accept(data);setError('')}}
      catch(e){if(alive)setError(e.message)}
      finally{if(alive)timer=setTimeout(poll,4000)}
    }
    poll();return()=>{alive=false;clearTimeout(timer)}
  },[connection])
  async function act(path,body={}) {
    setBusy(true);setError('')
    try {
      await request(path,body)
      if(path==='config'){setSecret('');editing.current=false}
      accept(await request('status'))
    }catch(e){setError(e.message)}finally{setBusy(false)}
  }
  const disabled=busy||active||connection!=='online'
  return <section className="pmgr-panel rounded-2xl border border-panel-border p-5">
    <h2 className="text-lg font-bold">{t('hldrive.accountTitle')}</h2>
    <p className="mt-2 text-sm text-text-dim">{t('hldrive.accountHint')}</p>
    <p role="status" className="mt-3 text-sm">{t(status?.connected?'hldrive.accountConnected':status?.pending?'hldrive.accountPending':'hldrive.accountDisconnected')}</p>
    <div className="mt-3 flex flex-wrap gap-3">
      <button className={button} disabled={disabled||!status?.configured} onClick={()=>act('start')}>{t('hldrive.accountConnect')}</button>
      <button className={button} disabled={disabled||!status?.connected} onClick={onBrowse}>{t('hldrive.accountBrowse')}</button>
      <button className={button} disabled={disabled||(!status?.connected&&!status?.pending)} onClick={()=>act('disconnect')}>{t('hldrive.accountDisconnect')}</button>
    </div>
    <details className="mt-4 rounded-xl border border-panel-border bg-bg p-4">
      <summary className="cursor-pointer text-sm font-semibold">{t('hldrive.accountSetup')}</summary>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-text-dim">
        <li>{t('hldrive.accountSetup1')} <a className="text-accent underline" href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noreferrer">Google Cloud</a></li>
        <li>{t('hldrive.accountSetup2')}</li><li>{t('hldrive.accountSetup3')}</li>
      </ol>
      <form className="mt-4 space-y-3" onSubmit={e=>{e.preventDefault();act('config',{client_id:clientId.trim(),client_secret:secret.trim()})}}>
        <label className="block text-sm">{t('hldrive.accountClientId')}<input className="mt-1 block w-full rounded-lg border border-panel-border bg-panel px-3 py-2" autoComplete="off" required value={clientId} onChange={e=>{editing.current=true;setClientId(e.target.value)}}/></label>
        <label className="block text-sm">{t('hldrive.accountClientSecret')}<input className="mt-1 block w-full rounded-lg border border-panel-border bg-panel px-3 py-2" type="password" autoComplete="new-password" required value={secret} onChange={e=>setSecret(e.target.value)}/></label>
        <button className={button} disabled={disabled||!clientId.trim()||!secret.trim()}>{t('hldrive.accountSave')}</button>
      </form>
      <p className="mt-3 text-xs text-text-dim">{t('hldrive.accountStorage')}</p>
    </details>
    {(error||status?.error)&&<p role="alert" className="mt-3 text-sm text-err">{error||status.error}</p>}
  </section>
}
