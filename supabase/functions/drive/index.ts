import {createClient} from "npm:@supabase/supabase-js@2.120.0"
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"}
const reply=(data:object,status=200)=>Response.json(data,{headers,status})
const fail=(error:string,status=400)=>reply({error},status)
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers})
 if(req.method!=="POST")return fail("Metode tidak diizinkan",405)
 try {
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}})
 const input=await req.json()
 const {id,action}=input
 const token=req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1]
 let admin:string|undefined
 if(token){
 const {data:{user}}=await db.auth.getUser(token)
 if(user){
 const {data}=await db.from("profiles").select("id").eq("id",user.id).eq("role","admin").eq("is_active",true).maybeSingle()
 admin=data?.id
 }
 }
 let file=input.drive_file_id
 if(action==="open"){
 let q=db.from("digital_documents").select("drive_file_id").eq("id",id)
 if(!admin) q=q.eq("is_published",true)
 const {data}=await q.maybeSingle()
 if(!data)return fail("Dokumen tidak tersedia",404)
 file=data.drive_file_id
 }else if(action!=="save"||!admin)return fail("Akses ditolak",403)
 if(typeof file!=="string"||!/^[\w-]{10,200}$/.test(file))return fail("ID Drive tidak valid")
 const key=Deno.env.get("GOOGLE_DRIVE_API_KEY")
 if(!key)return fail("Kunci API Drive belum dikonfigurasi",503)
 const response=await fetch("https://www.googleapis.com/drive/v3/files/"+file+"?fields=id,name,mimeType,size,webViewLink,thumbnailLink,trashed&supportsAllDrives=true",{headers:{"X-Goog-Api-Key":key},signal:AbortSignal.timeout(10000)})
 if(!response.ok)return fail(response.status===404?"File tidak ditemukan atau tidak dibagikan":"Periksa izin file, kuota, dan konfigurasi Drive",502)
 const f=await response.json()
 if(f.trashed||f.id!==file||!/^https:\/\/(drive|docs)\.google\.com\//.test(f.webViewLink)||["application/vnd.google-apps.folder","application/vnd.google-apps.shortcut"].includes(f.mimeType))return fail("File tidak dapat dibuka")
 if(action==="open")return reply({link:f.webViewLink})
 const row={drive_file_id:file,book_id:input.book_id||null,title:input.title?.trim()||f.name,description:input.description||null,is_published:input.is_published===true,file_size:f.size??null,mime_type:f.mimeType,web_view_link:f.webViewLink,thumbnail_url:f.thumbnailLink??null,last_synced_at:new Date().toISOString()}
 const table=db.from("digital_documents")
 const {error}=await (id?table.update(row).eq("id",id):table.insert({...row,created_by:admin})).select("id").single()
 if(error)return fail(error.code==="23505"?"File sudah terdaftar":"Gagal menyimpan metadata")
 return reply({ok:true})
 }catch{return fail("Permintaan gagal. Coba lagi.",502)}
})
