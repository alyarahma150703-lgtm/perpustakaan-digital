"use client"
import Script from "next/script"
import {useState} from "react"

const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID
const scope = "https://www.googleapis.com/auth/drive.file"
type OAuth = {
  initTokenClient(options: {
    client_id: string
    scope: string
    include_granted_scopes: boolean
    callback: (response: {access_token?: string}) => void
    error_callback: () => void
  }): {requestAccessToken(): void}
}

async function upload(slug:string, title:string, token:string) {
  if (!/^[a-z0-9-]+$/.test(slug)) throw Error()
  const pdf = await fetch("/ebooks/"+slug+".pdf")
  if (!pdf.ok) throw Error()
  const file = await pdf.blob()
  if (await file.slice(0,5).text() !== "%PDF-") throw Error()
  const authorization = "Bearer "+token
  const start = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,size", {
    method:"POST",
    headers:{authorization,"Content-Type":"application/json","X-Upload-Content-Type":"application/pdf","X-Upload-Content-Length":String(file.size)},
    body:JSON.stringify({name:title+".pdf",mimeType:"application/pdf"})
  })
  const location = start.headers.get("Location")
  if (!start.ok || !location || new URL(location).origin !== "https://www.googleapis.com") throw Error()
  const result = await fetch(location,{
    method:"PUT",headers:{authorization,"Content-Type":"application/pdf"},body:file
  })
  if (!result.ok) throw Error()
  const data = await result.json()
  if (!data.id || Number(data.size)!==file.size) throw Error()
  return "https://drive.google.com/file/d/"+encodeURIComponent(data.id)+"/view"
}

export function DriveSave({slug,title}:{slug:string,title:string}) {
  const [ready,setReady]=useState(false)
  const [busy,setBusy]=useState("")
  const [error,setError]=useState("")
  const [link,setLink]=useState("")
  function cancel(){
    setBusy("")
    setError("Akses belum diberikan. Izinkan pop-up dan pilih akun Google untuk mencoba lagi.")
  }
  function save(){
    if (!clientId || busy) return
    setError("")
    setBusy("Menunggu izin Google…")
    try {
      const {google} = window as Window & {google?:{accounts:{oauth2:OAuth}}}
      if (!google) return cancel()
      google.accounts.oauth2.initTokenClient({
        client_id:clientId,scope,include_granted_scopes:false,
        error_callback:cancel,
        callback:async ({access_token})=>{
          if (!access_token) return cancel()
          setBusy("Mengunggah PDF…")
          try {setLink(await upload(slug,title,access_token))}
          catch {setError("Unggahan belum terverifikasi. Periksa Drive sebelum mencoba lagi.")}
          finally {setBusy("")}
        }
      }).requestAccessToken()
    } catch {cancel()}
  }
  if (!clientId) return <small>Google Drive belum dikonfigurasi.</small>
  return <div aria-live="polite">
    <Script src="https://accounts.google.com/gsi/client" onReady={()=>setReady(true)}
      onError={()=>setError("Google gagal dimuat. Muat ulang halaman untuk mencoba lagi.")}/>
    {link ? <a className="download" href={link} target="_blank" rel="noopener noreferrer">Tersimpan / Buka di Google Drive</a>
      : <button type="button" className="download" disabled={!ready || !!busy} onClick={save}>
        <img alt="" src="/images/google-drive-2026.svg" width="22" height="22"/>
        {busy || "Simpan ke Google Drive"}
      </button>}
    {error && <p role="alert">{error}</p>}
  </div>
}
