(()=>{'use strict';
const $=id=>document.getElementById(id);
const PASSWORD_SHA256='9fd3b0f5e84c01e6e3f0f1697f3361b153129326a731f16394497174da8a8e33';
const USERNAME='rayy';
let configData={supportUrl:'',supportDescription:'',supportText:'',announcement:''};
const hex=b=>Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,'0')).join('');
async function digest(s){return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))}
function showDashboard(){ $('loginPanel').classList.add('hide');$('dashboard').classList.remove('hide'); }
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();$('loginStatus').textContent='Memeriksa kredensial…';try{const u=$('adminUser').value.trim().toLowerCase();const p=$('adminPass').value;const h=await digest(p);if(u!==USERNAME||h!==PASSWORD_SHA256){$('loginStatus').textContent='Username atau password salah.';return;}sessionStorage.setItem('xysolar_admin_unlocked','1');$('adminPass').value='';showDashboard();}catch(err){$('loginStatus').textContent='Browser tidak mendukung pemeriksaan login.';}});
async function loadConfig(){try{const r=await fetch('/site-config.json?'+Date.now());if(!r.ok)throw Error();const c=await r.json();configData={...configData,...c};}catch(e){}$('supportUrl').value=configData.supportUrl||'';$('supportDescription').value=configData.supportDescription||'';$('supportText').value=configData.supportText||'';$('announcement').value=configData.announcement||'';}
function collect(){return {supportUrl:$('supportUrl').value.trim(),supportDescription:$('supportDescription').value.trim(),supportText:$('supportText').value.trim(),announcement:$('announcement').value.trim()};}
$('settingsForm').addEventListener('submit',e=>{e.preventDefault();configData=collect();$('saveStatus').textContent='Perubahan siap. Tekan “Salin JSON konfigurasi”, lalu tempel ke file site-config.json di GitHub dan commit.';});
$('copyConfig').addEventListener('click',async()=>{configData=collect();const value=JSON.stringify(configData,null,2);try{await navigator.clipboard.writeText(value);$('saveStatus').textContent='JSON berhasil disalin. Buka GitHub, ganti isi site-config.json, lalu Commit changes.';}catch(e){$('saveStatus').textContent='Clipboard tidak tersedia. Salin JSON berikut secara manual: '+value;}});
$('logout').addEventListener('click',()=>{sessionStorage.removeItem('xysolar_admin_unlocked');$('dashboard').classList.add('hide');$('loginPanel').classList.remove('hide');$('loginStatus').textContent='Kamu sudah keluar.';});
if(sessionStorage.getItem('xysolar_admin_unlocked')==='1')showDashboard();
loadConfig();
})();