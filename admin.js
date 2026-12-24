(() => {
"use strict";
const SUPABASE_URL="https://dqbzjzsteuaraqfsatpb.supabase.co";
const SUPABASE_KEY="sb_publishable_b3ft4ELVXRGVtOayaRd8YA_QxVl5E1p";
const ADMIN_EMAIL="webukmkomsiuinkhasjember@gmail.com";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=s=>document.querySelector(s);
let currentUser=null,busy=false,youtubeMeta=null,youtubeMetaUrl="",metadataRequest=0,metadataTimer=null;
const clean=v=>String(v||"").trim();
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function notice(id,msg,kind){const n=$(id);n.textContent=msg||"";n.style.color=kind==="success"?"#28734d":kind==="error"?"#a54a4a":""}
function toast(msg,kind){const n=document.createElement("div");n.className="toast "+(kind||"");n.textContent=msg;$("#toastRegion").appendChild(n);setTimeout(()=>n.remove(),4200)}
function allowed(){return Boolean(currentUser&&currentUser.email&&currentUser.email.toLowerCase()===ADMIN_EMAIL)}
function normalizeYouTubeUrl(value){
 const raw=clean(value);if(!raw)return null;
 let url;try{url=new URL(raw)}catch(_){throw new Error("Masukkan tautan YouTube yang lengkap.")}
 const host=url.hostname.toLowerCase().replace(/^www\./,"");let id="";
 if(host==="youtu.be")id=url.pathname.split("/").filter(Boolean)[0]||"";
 else if(host==="youtube.com"||host==="m.youtube.com"||host==="music.youtube.com"||host==="youtube-nocookie.com"){
  id=url.searchParams.get("v")||"";
  if(!id){const m=url.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})/);if(m)id=m[1]}
 }else throw new Error("Gunakan tautan dari YouTube.");
 if(!/^[A-Za-z0-9_-]{11}$/.test(id))throw new Error("Link YouTube tidak valid. Pastikan berisi ID video.");
 return "https://www.youtube.com/watch?v="+id;
}

function videoIdFromUrl(value){const canonical=normalizeYouTubeUrl(value);return canonical?canonical.split("v=")[1]:null}
function setYouTubePreview(meta,status,isError=false){
 const box=$("#youtubePreview"),img=$("#youtubePreviewImage"),title=$("#youtubePreviewTitle"),artist=$("#youtubePreviewArtist"),state=$("#youtubeMetaStatus");
 if(!box)return;
 if(!meta&&!status){box.hidden=true;img.removeAttribute("src");return}
 box.hidden=false;
 if(meta){img.src=meta.thumbnail;title.textContent=meta.title;artist.textContent=meta.artist||"Kanal YouTube";state.textContent="Informasi video berhasil ditemukan."}
 else{img.removeAttribute("src");title.textContent="Pratinjau video YouTube";artist.textContent="";state.textContent=status||""}
 state.style.color=isError?"#a54a4a":"";
}
async function loadYouTubeMetadata(value){
 const canonical=normalizeYouTubeUrl(value);if(!canonical)throw new Error("Tempel link YouTube yang valid terlebih dahulu.");
 const request=++metadataRequest;
 setYouTubePreview(null,"Sedang mengambil judul, kanal, dan thumbnail...");
 const endpoint="https://www.youtube.com/oembed?url="+encodeURIComponent(canonical)+"&format=json";
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
 try{
  const response=await fetch(endpoint,{signal:controller.signal,headers:{Accept:"application/json"}});
  if(!response.ok)throw new Error("Informasi video tidak dapat diakses. Pastikan video YouTube bersifat publik atau tidak dibatasi.");
  const data=await response.json();
  if(request!==metadataRequest)return null;
  if(!data||!data.title||!data.author_name||!data.thumbnail_url)throw new Error("Metadata video YouTube tidak lengkap.");
  const meta={url:canonical,title:String(data.title).trim().slice(0,180),artist:String(data.author_name).trim().slice(0,180),thumbnail:data.thumbnail_url,videoId:videoIdFromUrl(canonical)};
  youtubeMeta=meta;youtubeMetaUrl=canonical;setYouTubePreview(meta);return meta;
 }catch(error){
  if(request!==metadataRequest)return null;
  youtubeMeta=null;youtubeMetaUrl="";
  const message=error.name==="AbortError"?"Waktu mengambil informasi YouTube habis. Coba lagi.":error.message||"Gagal mengambil informasi YouTube.";
  setYouTubePreview(null,message,true);throw new Error(message);
 }finally{clearTimeout(timeout)}
}
function scheduleYouTubeMetadata(){
 const input=$('#uploadForm [name="youtube"]');if(!input)return;
 clearTimeout(metadataTimer);youtubeMeta=null;youtubeMetaUrl="";
 const value=clean(input.value);
 if(!value){setYouTubePreview(null,"");return}
 setYouTubePreview(null,"Menyiapkan informasi video...");
 metadataTimer=setTimeout(()=>{loadYouTubeMetadata(value).catch(error=>notice("#uploadNotice",error.message,"error"))},550);
}
function showSession(){const ok=allowed();$("#loginPanel").hidden=ok;$("#dashboard").hidden=!ok;if(ok)refreshSongs().catch(e=>toast("Gagal memuat koleksi: "+e.message,"error"))}
async function signIn(e){e.preventDefault();const f=e.currentTarget,email=clean(f.elements.email.value).toLowerCase(),password=f.elements.password.value;if(email!==ADMIN_EMAIL){notice("#loginNotice","Email ini bukan email admin yang diizinkan.","error");return}const b=$("#loginButton");b.disabled=true;notice("#loginNotice","Memeriksa akun admin...");try{const {data,error}=await db.auth.signInWithPassword({email,password});if(error)throw error;if(!data.user||!data.user.email||data.user.email.toLowerCase()!==ADMIN_EMAIL){await db.auth.signOut();throw new Error("Akun ini tidak memiliki akses admin.")}currentUser=data.user;f.reset();notice("#loginNotice","");showSession();toast("Berhasil masuk ke Portal Admin.","success")}catch(err){notice("#loginNotice",err.message||"Login gagal.","error")}finally{b.disabled=false}}
async function signOut(){const {error}=await db.auth.signOut();if(error){toast("Gagal keluar: "+error.message,"error");return}currentUser=null;showSession()}
async function refreshSongs(){const {data,error}=await db.from("songs").select("id,title,artist,genre,audio_url,cover_url,youtube_url,play_count,created_at").order("created_at",{ascending:false});if(error)throw error;const songs=data||[];$("#totalSongs").textContent=String(songs.length);$("#totalPlays").textContent=String(songs.reduce((s,x)=>s+Number(x.play_count||0),0));$("#totalGenres").textContent=String(new Set(songs.map(x=>clean(x.genre).toLowerCase()).filter(Boolean)).size);$("#songList").innerHTML=songs.length?songs.map(x=>{const cover=x.cover_url?'<img class="cover" src="'+esc(x.cover_url)+'" alt="">':'<span class="cover">♫</span>';return '<article class="song-row" data-song-row="'+esc(x.id)+'"><div class="song-main">'+cover+'<div class="song-copy"><strong>'+esc(x.title||"Tanpa judul")+'</strong><small>'+esc(x.artist||"Artis tidak diketahui")+' · '+esc(x.genre||"Lainnya")+' · '+Number(x.play_count||0)+' pemutaran</small></div></div><button class="delete" type="button" data-delete-id="'+esc(x.id)+'">Hapus</button><div class="song-youtube-editor"><label for="youtube-'+esc(x.id)+'">Embed YouTube</label><div><input id="youtube-'+esc(x.id)+'" type="url" inputmode="url" data-youtube-input placeholder="Tempel link YouTube (opsional)" value="'+esc(x.youtube_url||"")+'"><button class="save-youtube" type="button" data-save-youtube-id="'+esc(x.id)+'">Simpan</button></div></div></article>'}).join(""):'<p class="muted">Belum ada lagu dalam koleksi.</p>'}
async function saveYoutubeUrl(id,button){if(!allowed()){toast("Akses admin diperlukan.","error");return}const row=button.closest("[data-song-row]"),input=row&&row.querySelector("[data-youtube-input]");if(!input)return;let youtubeUrl;try{youtubeUrl=normalizeYouTubeUrl(input.value)}catch(error){toast(error.message,"error");input.focus();return}button.disabled=true;button.textContent="Menyimpan...";try{const {error}=await db.from("songs").update({youtube_url:youtubeUrl}).eq("id",id);if(error)throw error;const {data,error:verifyError}=await db.from("songs").select("id,youtube_url").eq("id",id).maybeSingle();if(verifyError)throw verifyError;if(!data||data.youtube_url!==youtubeUrl)throw new Error("Perubahan belum terverifikasi. Periksa izin UPDATE di Supabase.");toast(youtubeUrl?"Embed YouTube berhasil disimpan.":"Embed YouTube dihapus dari lagu.","success")}catch(error){toast("Gagal menyimpan YouTube: "+error.message,"error")}finally{button.disabled=false;button.textContent="Simpan"}}

function setUploadMode(mode){
 const manual=mode==="manual",form=$("#uploadForm");
 $("#youtubeUploadFields").hidden=manual;
 $("#manualUploadFields").hidden=!manual;
 form.dataset.mode=manual?"manual":"youtube";
 $('#uploadForm [name="youtube"]').required=!manual;
 ["title","artist","genre"].forEach(name=>{
  const input=$('#uploadForm [name="'+name+'"]');
  input.disabled=!manual;input.required=manual;
 });
 $('#uploadForm [name="cover"]').disabled=!manual;
 document.querySelectorAll("[data-upload-mode]").forEach(button=>{
  const active=button.dataset.uploadMode===(manual?"manual":"youtube");
  button.classList.toggle("active",active);
  button.setAttribute("aria-pressed",String(active));
 });
 notice("#uploadNotice","");
}
function fileName(f){const ext=(f.name.split(".").pop()||"bin").toLowerCase().replace(/[^a-z0-9]/g,""),base=f.name.replace(/\.[^.]+$/,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"file";return Date.now()+"-"+Math.random().toString(36).slice(2,8)+"-"+base+"."+ext}
async function uploadFile(bucket,file){const path=fileName(file),{error}=await db.storage.from(bucket).upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type||undefined});if(error)throw new Error(bucket+": "+error.message);const {data}=db.storage.from(bucket).getPublicUrl(path);if(!data||!data.publicUrl)throw new Error("URL publik bucket "+bucket+" tidak tersedia.");return data.publicUrl}

async function compressYouTubeThumbnail(url){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 let bitmap;
 try{
  const response=await fetch(url,{mode:"cors",signal:controller.signal,cache:"force-cache"});
  if(!response.ok)throw new Error("Thumbnail YouTube gagal diunduh.");
  const sourceBlob=await response.blob();
  if(!sourceBlob.type.startsWith("image/"))throw new Error("File thumbnail dari YouTube bukan gambar yang valid.");
  if(!("createImageBitmap" in window))throw new Error("Browser tidak mendukung pemrosesan thumbnail otomatis.");
  bitmap=await createImageBitmap(sourceBlob);
  let width=bitmap.width,height=bitmap.height;
  const maxDimension=1280,scale=Math.min(1,maxDimension/Math.max(width,height));
  width=Math.max(1,Math.round(width*scale));height=Math.max(1,Math.round(height*scale));
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{alpha:false});
  if(!ctx)throw new Error("Gagal menyiapkan kompresi gambar.");
  const toJpeg=(quality)=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Gagal mengompres thumbnail.")),"image/jpeg",quality));
  let output=null;
  for(let resize=0;resize<7;resize++){
   canvas.width=width;canvas.height=height;
   ctx.fillStyle="#ffffff";ctx.fillRect(0,0,width,height);ctx.drawImage(bitmap,0,0,width,height);
   for(const quality of [0.84,0.74,0.64,0.54,0.44]){
    output=await toJpeg(quality);
    if(output.size<1000000)break;
   }
   if(output&&output.size<1000000)break;
   width=Math.max(320,Math.round(width*0.82));height=Math.max(180,Math.round(height*0.82));
  }
  if(!output||output.size>=1000000)throw new Error("Thumbnail belum bisa diperkecil hingga di bawah 1 MB.");
  return new File([output],"youtube-thumbnail-"+Date.now()+".jpg",{type:"image/jpeg",lastModified:Date.now()});
 }catch(error){
  if(error.name==="AbortError")throw new Error("Waktu mengunduh thumbnail YouTube habis. Coba lagi.");
  if(error instanceof TypeError)throw new Error("Thumbnail YouTube tidak dapat diakses untuk dikompres. Coba video lain.");
  throw error;
 }finally{clearTimeout(timer);if(bitmap)bitmap.close()}
}
async function compressManualCover(file){
 if(!(file instanceof File)||!file.size)throw new Error("Pilih file cover gambar yang valid.");
 if(!file.type.startsWith("image/"))throw new Error("File cover harus berupa gambar.");
 if(!("createImageBitmap" in window))throw new Error("Browser tidak mendukung kompresi gambar otomatis.");
 let bitmap;
 try{
  bitmap=await createImageBitmap(file);
  let width=bitmap.width,height=bitmap.height;
  if(!width||!height)throw new Error("Dimensi gambar cover tidak valid.");
  const maxDimension=1600,scale=Math.min(1,maxDimension/Math.max(width,height));
  width=Math.max(1,Math.round(width*scale));height=Math.max(1,Math.round(height*scale));
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{alpha:false});
  if(!ctx)throw new Error("Gagal menyiapkan kompresi cover.");
  const toJpeg=quality=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Gagal mengompres cover.")),"image/jpeg",quality));
  let output=null;
  for(let resize=0;resize<8;resize++){
   canvas.width=width;canvas.height=height;
   ctx.fillStyle="#ffffff";ctx.fillRect(0,0,width,height);ctx.drawImage(bitmap,0,0,width,height);
   for(const quality of [0.86,0.78,0.70,0.62,0.54,0.46,0.38]){
    output=await toJpeg(quality);
    if(output.size<1000000)break;
   }
   if(output&&output.size<1000000)break;
   width=Math.max(240,Math.round(width*0.8));height=Math.max(135,Math.round(height*0.8));
  }
  if(!output||output.size>=1000000)throw new Error("Cover belum bisa diperkecil hingga di bawah 1 MB.");
  return new File([output],(file.name.replace(/\.[^.]+$/,"")||"cover")+"-compressed.jpg",{type:"image/jpeg",lastModified:Date.now()});
 }catch(error){
  if(error.name==="InvalidStateError"||error.name==="EncodingError")throw new Error("File cover tidak dapat dibaca. Coba gunakan gambar lain.");
  throw error;
 }finally{if(bitmap)bitmap.close()}
}
async function uploadSong(e){
 e.preventDefault();if(busy)return;if(!allowed()){toast("Login admin diperlukan.","error");return}
 const f=e.currentTarget,v=new FormData(f),manual=f.dataset.mode==="manual",youtubeInput=clean(v.get("youtube")),audio=v.get("audio"),cover=v.get("cover");
 if(!(audio instanceof File)||!audio.size){notice("#uploadNotice","File audio wajib diisi.","error");return}
 if(audio.size>100*1024*1024){notice("#uploadNotice","Ukuran audio maksimal 100 MB.","error");return}
 if(manual&&cover instanceof File&&cover.size>10*1024*1024){notice("#uploadNotice","Ukuran cover maksimal 10 MB.","error");return}
 let meta=null;
 if(manual){
  meta={title:clean(v.get("title")),artist:clean(v.get("artist")),genre:clean(v.get("genre")),thumbnail:null,url:null};
  if(!meta.title||!meta.artist||!meta.genre){notice("#uploadNotice","Judul, artis, dan genre wajib diisi.","error");return}
 }else{
  try{const canonical=normalizeYouTubeUrl(youtubeInput);meta=youtubeMeta&&youtubeMetaUrl===canonical?youtubeMeta:await loadYouTubeMetadata(canonical);if(!meta)throw new Error("Metadata YouTube belum berhasil dimuat.")}
  catch(error){notice("#uploadNotice",error.message,"error");return}
 }
 busy=true;const b=$("#uploadButton");b.disabled=true;$("#progress").hidden=false;$("#progressBar").style.width="5%";notice("#uploadNotice","Informasi lagu berhasil diambil. Mengunggah file audio...");
 try{
  const audioUrl=await uploadFile("audio",audio);$("#progressBar").style.width="55%";
  let coverUrl=null;
  if(manual&&cover instanceof File&&cover.size){
   notice("#uploadNotice","Mengompres cover manual menjadi di bawah 1 MB...");
   const compressedCover=await compressManualCover(cover);
   coverUrl=await uploadFile("covers",compressedCover);
  }else if(!manual){
   notice("#uploadNotice","Mengompres thumbnail YouTube menjadi di bawah 1 MB...");
   const compressedThumbnail=await compressYouTubeThumbnail(meta.thumbnail);
   coverUrl=await uploadFile("covers",compressedThumbnail);
  }
  $("#progressBar").style.width="75%";
  const {error}=await db.from("songs").insert({title:meta.title,artist:meta.artist,genre:manual?meta.genre:"YouTube",audio_url:audioUrl,cover_url:coverUrl,youtube_url:meta.url,duration:null,play_count:0});
  if(error)throw error;
  $("#progressBar").style.width="100%";f.reset();youtubeMeta=null;youtubeMetaUrl="";setYouTubePreview(null,"");notice("#uploadNotice",manual?"Lagu non-YouTube berhasil ditambahkan.":"Lagu berhasil ditambahkan. Judul, kanal, cover, dan embed terisi otomatis.","success");toast("Lagu berhasil ditambahkan ke library.","success");await refreshSongs();
 }catch(err){notice("#uploadNotice","Upload gagal: "+(err.message||"Kesalahan tidak diketahui."),"error");toast("Upload gagal.","error")}
 finally{busy=false;b.disabled=false;setTimeout(()=>{$("#progress").hidden=true;$("#progressBar").style.width="0"},1800)}
}
async function removeFile(url,bucket){const marker="/storage/v1/object/public/"+bucket+"/";if(!url||!url.includes(marker))return;const raw=url.split(marker)[1].split(/[?#]/)[0];let path;try{path=decodeURIComponent(raw)}catch(_){path=raw}const {error}=await db.storage.from(bucket).remove([path]);if(error)throw new Error(bucket+": "+error.message)}
async function deleteSong(id){if(!allowed()){toast("Akses admin diperlukan.","error");return}const {data,error:readError}=await db.from("songs").select("id,title,audio_url,cover_url").eq("id",id).maybeSingle();if(readError){toast("Gagal membaca lagu: "+readError.message,"error");return}if(!data){toast("Lagu tidak ditemukan.","error");return}if(!confirm('Hapus lagu "'+data.title+'" dari library?'))return;const {error}=await db.from("songs").delete().eq("id",id);if(error){toast("Gagal menghapus lagu: "+error.message,"error");return}const problems=[];try{await removeFile(data.audio_url,"audio")}catch(e){problems.push(e.message)}try{await removeFile(data.cover_url,"covers")}catch(e){problems.push(e.message)}await refreshSongs();toast(problems.length?"Data lagu terhapus, tetapi file storage perlu diperiksa: "+problems.join("; "):"Lagu berhasil dihapus.",problems.length?"error":"success")}
document.addEventListener("DOMContentLoaded",async()=>{$("#loginForm").addEventListener("submit",signIn);$("#logoutButton").addEventListener("click",signOut);$("#uploadForm").addEventListener("submit",uploadSong);document.querySelectorAll("[data-upload-mode]").forEach(button=>button.addEventListener("click",()=>setUploadMode(button.dataset.uploadMode)));setUploadMode("youtube");const youtubeInput=$('#uploadForm [name="youtube"]');youtubeInput.addEventListener("input",scheduleYouTubeMetadata);youtubeInput.addEventListener("paste",()=>setTimeout(scheduleYouTubeMetadata,0));$("#refreshButton").addEventListener("click",()=>refreshSongs().catch(e=>toast(e.message,"error")));$("#songList").addEventListener("click",e=>{const save=e.target.closest("[data-save-youtube-id]");if(save){saveYoutubeUrl(save.dataset.saveYoutubeId,save);return}const b=e.target.closest("[data-delete-id]");if(b)deleteSong(b.dataset.deleteId)});const {data,error}=await db.auth.getSession();if(error)notice("#loginNotice",error.message,"error");currentUser=data&&data.session?data.session.user:null;showSession();db.auth.onAuthStateChange((_event,session)=>{currentUser=session?session.user:null;showSession()})});
})();