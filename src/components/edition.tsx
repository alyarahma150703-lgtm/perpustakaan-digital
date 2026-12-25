import {DriveSave} from "./drive-save"
import {useState} from "react"
import type {Book} from "@/types/database.types"
import {db} from "@/services/library"

export function Edition({book}:{book:Book}) {
 const [page,setPage]=useState(0)
 const [failed,fail]=useState(false)
 const edition=book.open_edition
 if(!edition || !/^[a-z0-9-]+$/.test(edition.slug)) return null
 const {slug,pages,source}=edition
 const pdf=db.storage.from("open-books").getPublicUrl(slug+".pdf",{download:slug+".pdf"}).data.publicUrl
 function move(next:number){fail(false);setPage(next)}
 return <div className="edition stack">
 {page>0 && <div className="reader">
 <div className="row">
 <button disabled={page===1} onClick={()=>move(page-1)}>Sebelumnya</button>
 <select aria-label="Halaman" value={page} onChange={e=>move(Number(e.target.value))}>{Array.from({length:pages},(_,i)=><option key={i} value={i+1}>{i+1} / {pages}</option>)}</select>
 <button disabled={page===pages} onClick={()=>move(page+1)}>Berikutnya</button>
 </div>
 {failed?<p role="alert">Halaman gagal dimuat. Buka PDF asli di bawah.</p>:<img key={page} alt={book.title+", halaman "+page} onError={()=>fail(true)} src={"/reader/"+slug+"/"+page+".jpg"}/>}
 <a className="link" href={"/ebooks/"+slug+".pdf"} target="_blank" rel="noopener">Buka PDF asli dengan teks</a>
 </div>}
 <div className="actions">
 <button className="primary" onClick={()=>move(page?0:1)}>{page?"Tutup pembaca":"Baca online"}</button>
 <a className="download" href={pdf} download>Unduh PDF</a>
 <DriveSave key={slug} slug={slug} title={book.title}/>
 </div>
 <small>PDF / {pages} halaman / Wikimedia Indonesia / <a href={source} target="_blank" rel="noopener">Sumber</a> / <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.id" target="_blank" rel="noopener">CC BY-SA 4.0</a></small>
 </div>
}
