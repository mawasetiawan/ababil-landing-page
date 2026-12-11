import {defaultLoading,validateLoading,loadingImagePath,createLoadingScreen} from './loading-screen.mjs?v=0.3.49';
import {parseRemoteLayout,token,readForEdit,saveLayout} from './hud-layout.mjs?v=0.3.49';
import {picker,assetField,assetName,uploadsPending,repositoryAssetsReady,repositoryAssetExists} from './asset-library.mjs?v=0.3.55';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const button=(text,fn,cls='')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
export async function openLoadingStudio({runtime,canWrite,editable,readRemote,saveRemote,backup=true}){
 const dialog=el('dialog','rb3-loading-studio'),head=el('header','rb3-loading-studio-head'),body=el('div','rb3-loading-studio-body'),aside=el('aside','rb3-loading-studio-properties'),work=el('section','rb3-loading-studio-workspace'),stage=el('div','rb3-loading-preview'),bar=el('div','rb3-loading-preview-bar'),fields=el('div','rb3-loading-fields'),list=el('div','rb3-loading-image-list'),status=el('p','rb3-status','Loading settings…');
 let data=defaultLoading(),revision=null,preview=null,dead=false,ready=false,busy=false,dirty=false;
 const alive=()=>!dead&&dialog.isConnected&&dialog.open;
 function dispose(){if(dead)return;dead=true;preview?.dispose();dialog.remove()}
 function close(){if(busy)return;if(dirty&&!confirm('Tutup tanpa menyimpan loading screen?'))return;dialog.close()}
 dialog.addEventListener('close',dispose,{once:true});dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
 function paint(){preview?.dispose();preview=createLoadingScreen(stage,data,{preview:true})}
 function changed(){dirty=true;paint()}
 function add(value){if(!editable||!alive())return;const path=loadingImagePath(value);if(!path)throw Error('Format gambar tidak valid.');if(data.images.includes(path))return;if(data.images.length>=24)throw Error('Maksimal 24 gambar.');data.images.push(path);changed();renderList()}
 function renderList(){list.replaceChildren();for(let k=0;k<data.images.length;k++){const path=data.images[k],row=el('div','rb3-loading-image-row'),label=el('span','',assetName(path)),up=button('↑',()=>{[data.images[k-1],data.images[k]]=[data.images[k],data.images[k-1]];changed();renderList()}),down=button('↓',()=>{[data.images[k+1],data.images[k]]=[data.images[k],data.images[k+1]];changed();renderList()}),remove=button('Remove',()=>{data.images.splice(k,1);changed();renderList()});label.title=path;up.disabled=!editable||k===0;down.disabled=!editable||k===data.images.length-1;remove.disabled=!editable;row.append(label,up,down,remove);list.append(row)}if(!data.images.length)list.append(el('p','rb3-status','No images · default gradient'))}
 const save=button('Save Loading Screen',async()=>{if(!ready||busy||!editable)return;if(uploadsPending()){status.textContent='Tunggu upload asset selesai.';return}busy=true;save.disabled=true;aside.inert=true;try{if(!canWrite())throw Error('Admin Firebase harus online.');const value=validateLoading(data);if(value.images.length&&(!repositoryAssetsReady()||value.images.some(p=>!repositoryAssetExists(p))))throw Error('Refresh Asset Browser dan pastikan semua gambar masih tersedia.');revision=await saveRemote('loading',JSON.stringify(value),revision);runtime.acceptRemote({loading:revision});data=value;dirty=false;status.textContent='✓ Saved globally · loading screen applied';const auth=token();if(backup&&auth&&alive()&&canWrite()){try{const latest=await readForEdit('loading',auth);const r=await saveLayout(value,latest.sha,auth,()=>alive()&&canWrite());status.textContent='✓ Saved globally + GitHub · '+r.commit.slice(0,8)}catch(e){status.textContent='✓ Saved globally · GitHub backup failed: '+e.message}}}catch(e){status.textContent=e.message}finally{busy=false;aside.inert=false;save.disabled=!editable}},'primary');save.disabled=true;
 function field(label,input){const row=el('label','rb3-loading-field',label);input.disabled=!editable;row.append(input);fields.append(row)}
 function render(){fields.replaceChildren();const select=(label,key,options)=>{const s=el('select');for(const [val,name] of options){const opt=el('option','',name);opt.value=val;s.append(opt)}s.value=data[key];s.onchange=()=>{data[key]=s.value;changed()};field(label,s)};
 select('Loading mode','mode',[['single','Single image (first)'],['random','Random image per load'],['slideshow','Slideshow · in order'],['random-slideshow','Random slideshow']]);
 select('Image fit','fit',[['cover','Fill screen (Cover)'],['contain','Fit image (Contain)']]);
 const numeric=(label,key,min,max,step)=>{const a=el('input');a.type='number';a.min=min;a.max=max;a.step=step;a.value=data[key];a.onchange=()=>{if(a.value!==''&&Number.isFinite(+a.value))data[key]=Math.max(min,Math.min(max,+a.value));a.value=data[key];changed()};field(label,a)};
 numeric('Image duration (seconds)','interval',1,30,.5);numeric('Minimum loading (seconds)','minimum',0,15,.5);
 const dim=el('input');dim.type='range';dim.min=0;dim.max=.9;dim.step=.05;dim.value=data.dim;dim.oninput=()=>{data.dim=+dim.value;changed()};field('Background dim',dim);
 const title=el('input');title.type='text';title.maxLength=80;title.value=data.title;title.onchange=()=>{data.title=title.value.trim()||defaultLoading().title;title.value=data.title;changed()};field('Loading text',title);
 const progress=el('input');progress.type='checkbox';progress.checked=data.showProgress;progress.onchange=()=>{data.showProgress=progress.checked;changed()};field('Show actual asset progress',progress);
 renderList();paint()}
 head.append(el('strong','','HUD Settings · Loading Screen'),save,button('Close',close));
 bar.append(button('Desktop',()=>stage.dataset.aspect='desktop'),button('Mobile',()=>stage.dataset.aspect='mobile'),el('span','rb3-status','Live appearance preview · sample progress'));
 const pick=picker({kind:'image',get:()=>'',set:add,empty:'Add image from Asset Browser',disabled:!editable});
 aside.append(el('h3','','Presentation'),fields,el('h3','','Image pool'),assetField(pick,{kind:'image',context:'image.loading-screen',editable,onUploaded:r=>add(r.url)}),list,el('p','rb3-status','Remove only unassigns the image. Save uses your active admin session. Uploading a new file to GitHub still requires a connected GitHub token.'));
 work.append(bar,stage,status);body.append(aside,work);dialog.append(head,body);document.body.append(dialog);dialog.showModal();
 try{let stored=runtime.data.loading;if(editable&&canWrite()){const rows=await readRemote();revision=rows.loading;stored=parseRemoteLayout(revision,'loading')||stored}if(!alive())return {dispose};data=validateLoading(stored||defaultLoading());ready=true;save.disabled=!editable;render();status.textContent=editable?'Choose images and mode, then Save Loading Screen.':'Read only · online admin required.'}catch(e){status.textContent=e.message}
 return {dispose}
}
