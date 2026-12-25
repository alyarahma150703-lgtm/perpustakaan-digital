"use client"
import {useSearchParams} from "next/navigation"
import {Suspense} from "react"
import {DriveSave} from "@/components/drive-save"
const titles: Record<string,string> = {"wikidata":"Mengenal Wikidata","jangan-mengutip":"Jangan Mengutip dari Wikipedia!","creative-commons":"Made with Creative Commons","menyunting-wikipedia":"Berkontribusi di Wikipedia Bahasa Indonesia"}
export default function SavePage(){
 return <Suspense fallback={<p>Memuat buku...</p>}><BookSave/></Suspense>
}
function BookSave(){
 const slug=useSearchParams().get("buku") || "-"
 return <main className="stack" style={{maxWidth:480,margin:"10vh auto",padding:24}}>
 {Object.hasOwn(titles,slug) ? <>
 <h1>{titles[slug]}</h1>
 <DriveSave key={slug} slug={slug} title={titles[slug]}/>
 <a href={"/ebooks/"+slug+".pdf"} download>Unduh PDF</a>
 </> : <p>{slug?"Buku tidak ditemukan.":"Memuat buku…"}</p>}
 <a href="/digital-library/">Kembali ke katalog</a>
 </main>
}
