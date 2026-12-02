import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const $=id=>document.getElementById(id);
const supabase=createClient(window.XYAI_SUPABASE_URL,window.XYAI_SUPABASE_ANON_KEY);
const models=[
["deepseek-v4-flash:free","DeepSeek V4 Flash"],["deepseek-v4-pro:free","DeepSeek V4 Pro"],["glm-5.2:free","GLM 5.2"],["nemotron-3-ultra-550b-a55b:free","Nemotron 3 Ultra"],["gpt-5.5:free","GPT 5.5"],["gpt-5.4:free","GPT 5.4"],["gemma-4-31b-it:free","Gemma 4 31B"],["qwen3.5-397b-a17b:free","Qwen 3.5 397B"],["step-3.7-flash:free","Step 3.7 Flash"],["minimax-m2.7:free","MiniMax M2.7"],["glm-4.5-flash:free","GLM 4.5 Flash"],["gpt-6.2-astra","GPT 6.2 Astra"]];
let user=null,profile=null,selectedModel=models[0][0],currentChat=null,chats=[],busy=false,signup=false;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(s){$("toast").textContent=s;$("toast").classList.remove("hidden");setTimeout(()=>$("toast").classList.add("hidden"),2600)}
function showAuth(){ $("auth").classList.remove("hidden");$("app").classList.add("hidden");}
function showApp(){ $("auth").classList.add("hidden");$("app").classList.remove("hidden");}
function renderModels(){ $("model-menu").innerHTML=models.map(([id,n])=>'<button class="model-option '+(id===selectedModel?'selected':'')+'" data-model="'+esc(id)+'">'+esc(n)+'<small>'+esc(id)+'</small></button>').join("");$("model-label").textContent=models.find(m=>m[0]===selectedModel)?.[1]||selectedModel;}
function renderHistory(){ $("history").innerHTML=chats.map(c=>'<div class="history-item '+(c.id===currentChat?'active':'')+'" data-chat="'+esc(c.id)+'"><span>'+esc(c.title||"Chat baru")+'</span><button data-delete="'+esc(c.id)+'" title="Hapus">×</button></div>').join("")}
async function loadProfile(){const {data}=await supabase.from("xyai_profiles").select("*").eq("id",user.id).maybeSingle();profile=data||{display_name:user.user_metadata?.full_name||user.email,role:"user",plan:"normal"};$("user-name").textContent=profile.display_name||user.email;$("user-plan").textContent=(profile.plan||"normal").toUpperCase();$("avatar").textContent=(profile.display_name||user.email||"U").slice(0,1).toUpperCase();if(profile.role==="admin")$("admin-open").classList.remove("hidden");}
async function loadChats(){const {data,error}=await supabase.from("xyai_chats").select("id,title,updated_at").eq("user_id",user.id).order("updated_at",{ascending:false}).limit(80);if(error){toast("Riwayat belum siap. Jalankan SQL migration.");chats=[]}else chats=data||[];renderHistory()}
function addMessage(role,text){const wrap=document.createElement("div");wrap.className="message "+role;wrap.innerHTML=(role==="assistant"?'<div class="role">XY</div>':'')+'<div class="content"></div>'+(role==="user"?'<div class="role">K</div>':'');wrap.querySelector(".content").textContent=text;$("messages").append(wrap);$("messages").scrollTop=$("messages").scrollHeight;return wrap.querySelector(".content")}
async function openChat(id){currentChat=id;$("welcome").classList.add("hidden");$("messages").classList.remove("hidden");$("messages").innerHTML="";const {data}=await supabase.from("xyai_messages").select("role,content").eq("chat_id",id).order("created_at");(data||[]).forEach(m=>addMessage(m.role,m.content));renderHistory()}
async function send(){const text=$("prompt").value.trim();if(!text||busy)return;if(!user){showAuth();return}busy=true;$("send").disabled=true;$("prompt").value="";$("welcome").classList.add("hidden");$("messages").classList.remove("hidden");if(!currentChat){const {data,error}=await supabase.from("xyai_chats").insert({user_id:user.id,title:text.slice(0,56)}).select().single();if(error){toast("Tidak dapat membuat chat. Jalankan migration SQL.");busy=false;$("send").disabled=false;return}currentChat=data.id;chats.unshift(data)}await supabase.from("xyai_messages").insert({chat_id:currentChat,user_id:user.id,role:"user",content:text,model:selectedModel});addMessage("user",text);const target=addMessage("assistant","Sedang berpikir…");try{const {data:session}=await supabase.auth.getSession();const res=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+session.session.access_token},body:JSON.stringify({model:selectedModel,messages:[...Array.from($("messages").querySelectorAll(".message")).slice(-16).map(el=>({role:el.classList.contains("user")?"user":"assistant",content:el.querySelector(".content").textContent})).filter(m=>m.content!=="Sedang berpikir…")] })});const result=await res.json();if(!res.ok)throw new Error(result.error||"Permintaan gagal");const answer=result.choices?.[0]?.message?.content||result.output_text||"Model tidak mengembalikan teks.";target.textContent=answer;await supabase.from("xyai_messages").insert({chat_id:currentChat,user_id:user.id,role:"assistant",content:answer,model:selectedModel});await supabase.from("xyai_chats").update({updated_at:new Date().toISOString()}).eq("id",currentChat);await loadChats()}catch(e){target.textContent="Gagal: "+e.message;toast("Periksa konfigurasi API dan model.")}finally{busy=false;$("send").disabled=false;$("messages").scrollTop=$("messages").scrollHeight}}
function authMessage(message,isError=false){$("auth-error").textContent=message;$("auth-error").classList.toggle("error",isError)}
function fieldError(id,message){const input=$(id),out=$(id+"-error");if(input)input.setAttribute("aria-invalid",message?"true":"false");if(out)out.textContent=message||"";return !message}
$("auth-form").addEventListener("submit",async e=>{
 e.preventDefault();authMessage("");
 const email=$("email").value.trim(),password=$("password").value;
 let valid=true;
 valid=fieldError("email-error",/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)?"":"Masukkan alamat email yang valid.")&&valid;
 valid=fieldError("password-error",password.length>=8?"":"Password minimal 8 karakter.")&&valid;
 if(signup){
  valid=fieldError("name-error",$("name").value.trim()?"":"Nama wajib diisi.")&&valid;
  valid=fieldError("confirm-error",$("confirm-password").value===password&&password?"":"Konfirmasi password tidak sama.")&&valid;
 }
 if(!valid)return;
 const btn=$("auth-submit"),original=btn.textContent;btn.disabled=true;btn.textContent=signup?"Membuat akun…":"Memproses…";
 try{
  if(signup){
   const {error}=await supabase.auth.signUp({email,password,options:{data:{full_name:$("name").value.trim()}}});
   if(error)throw error;
   authMessage("Pendaftaran berhasil. Periksa email untuk verifikasi jika konfirmasi email diaktifkan.");
  }else{
   const {error}=await supabase.auth.signInWithPassword({email,password});
   if(error)throw error;
  }
 }catch(error){authMessage(error.message||"Terjadi kesalahan. Coba lagi.",true)}
 finally{btn.disabled=false;btn.textContent=original}
});
$("auth-switch").onclick=()=>{
 signup=!signup;
 $("name-label").classList.toggle("hidden",!signup);
 $("confirm-label").classList.toggle("hidden",!signup);
 $("auth-title").textContent=signup?"Buat akun baru":"Masuk ke akunmu";
 $("auth-subtitle").textContent=signup?"Mulai menggunakan XY AI.":"Selamat datang kembali di XY AI.";
 $("auth-submit").textContent=signup?"Buat akun":"Masuk";
 $("password").autocomplete=signup?"new-password":"current-password";
 $("auth-switch-text").textContent=signup?"Sudah punya akun?":"Belum punya akun?";
 $("auth-switch").textContent=signup?"Masuk":"Daftar";
 $("forgot-password").classList.toggle("hidden",signup);
 $("confirm-password").value="";authMessage("");
 document.querySelectorAll(".field-error").forEach(el=>el.textContent="");
 document.querySelectorAll(".auth-field input").forEach(el=>el.removeAttribute("aria-invalid"));
};
document.querySelectorAll("[data-toggle]").forEach(button=>button.addEventListener("click",()=>{
 const input=$(button.dataset.toggle),show=input.type==="password";input.type=show?"text":"password";
 button.setAttribute("aria-label",show?"Sembunyikan password":"Tampilkan password");
 button.innerHTML=show?'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2 2l12 12M6.6 3.7A6.3 6.3 0 0 1 8 3.5C12.2 3.5 14.5 8 14.5 8a10 10 0 0 1-1.9 2.4M9.4 12.3A6.3 6.3 0 0 1 8 12.5C3.8 12.5 1.5 8 1.5 8a10 10 0 0 1 2-2.5"/></svg>':'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M1.5 8S3.8 3.5 8 3.5 14.5 8 14.5 8 12.2 12.5 8 12.5 1.5 8 1.5 8Z"/><circle cx="8" cy="8" r="2"/></svg>';
}));
$("forgot-password").onclick=async()=>{
 const email=$("email").value.trim();
 if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)){authMessage("Masukkan email terlebih dahulu untuk menerima tautan reset password.",true);$("email").focus();return}
 const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:location.origin});
 authMessage(error?error.message:"Jika email terdaftar, tautan reset password akan dikirim ke kotak masukmu.",!!error);
};
$("google-login").onclick=()=>supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin}});
$("logout").onclick=()=>supabase.auth.signOut();
$("new-chat").onclick=()=>{currentChat=null;$("messages").innerHTML="";$("messages").classList.add("hidden");$("welcome").classList.remove("hidden");renderHistory();if(innerWidth<700)$("sidebar").classList.add("closed")};
$("send").onclick=send;$("prompt").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send()}});$("prompt").addEventListener("input",e=>{e.target.style.height="auto";e.target.style.height=Math.min(e.target.scrollHeight,180)+"px"});
$("model-button").onclick=()=>$("model-menu").classList.toggle("hidden");$("model-menu").onclick=e=>{const b=e.target.closest("[data-model]");if(b){selectedModel=b.dataset.model;renderModels();$("model-menu").classList.add("hidden")}};
$("history").onclick=e=>{const d=e.target.closest("[data-delete]");if(d){e.stopPropagation();supabase.from("xyai_chats").delete().eq("id",d.dataset.delete).then(loadChats);if(currentChat===d.dataset.delete){currentChat=null;$("messages").classList.add("hidden");$("welcome").classList.remove("hidden")}return}const c=e.target.closest("[data-chat]");if(c)openChat(c.dataset.chat)};
$("search-toggle").onclick=()=>$("history-search").classList.toggle("hidden");$("history-search").oninput=e=>{const q=e.target.value.toLowerCase();document.querySelectorAll(".history-item").forEach(el=>el.classList.toggle("hidden",!el.textContent.toLowerCase().includes(q)))};
$("collapse").onclick=()=>$("sidebar").classList.toggle("closed");$("mobile-menu").onclick=()=>$("sidebar").classList.toggle("closed");$("theme-toggle").onclick=()=>document.body.classList.toggle("light");
document.querySelectorAll("[data-prompt]").forEach(b=>b.onclick=()=>{$("prompt").value=b.dataset.prompt;$("prompt").focus()});
function modal(html){$("modal-content").innerHTML=html;$("modal").classList.remove("hidden")}$("modal-close").onclick=()=>$("modal").classList.add("hidden");$("modal").onclick=e=>{if(e.target.id==="modal")$("modal").classList.add("hidden")};
$("plans-open").onclick=()=>modal('<h2>Paket XY AI</h2><p class="muted">Kuota gambar dihitung per bulan. Pembuatan gambar belum aktif sampai penyedia API gambar dikonfigurasi.</p>'+[['Normal','3 gambar/bulan','Basic'],['Go','10 gambar/bulan','Standard'],['Plus','50 gambar/bulan','Advanced'],['Pro','Tanpa batas gambar','Premium']].map(p=>'<div class="plan-row"><b>'+p[0]+'</b><br><small>'+p[1]+' · Kualitas '+p[2]+'</small></div>').join("")+'<p class="muted">Harga paket akan ditampilkan setelah admin mengaturnya.</p>');
$("settings-open").onclick=()=>modal('<h2>Pengaturan</h2><p>Akun: '+esc(user.email)+'</p><p>Login Google/email dikelola melalui Supabase.</p><button class="secondary wide" id="signout-modal">Keluar dari akun</button>');
$("admin-open").onclick=()=>modal('<h2>Panel Admin</h2><p>Role admin terdeteksi untuk akun ini.</p><p>Pengaturan harga paket, kuota, dan pemetaan model disimpan di tabel xyai_settings. Pastikan migration dan kebijakan RLS sudah diterapkan.</p><p class="muted">Email admin: rayyimut098@gmail.com. Tetapkan role admin melalui SQL, jangan gunakan password yang pernah dibagikan di chat.</p>');
$("modal-content").addEventListener("click",e=>{if(e.target.id==="signout-modal")supabase.auth.signOut()});
renderModels();supabase.auth.onAuthStateChange(async(_event,session)=>{if(session?.user){user=session.user;showApp();await loadProfile();await loadChats()}else{user=null;profile=null;showAuth()}});
const {data:{session}}=await supabase.auth.getSession();if(session?.user){user=session.user;showApp();await loadProfile();await loadChats()}else showAuth();