/* Source-aware layout checks for text safe zones, typography, complex contrast and logo geometry. */
(() => {
'use strict';
const previous=analyze;
const extraWeights={accent:10,palette:10,neutral:5,text:5,contrast:15,logo:10,clear:10,gradients:5,font:10,margin:10,leading:5,effects:3,placement:2};
Object.assign(ruleNames,{margin:'Text-safe margins & clipping',leading:'Typographic line spacing',effects:'Text drop shadows',placement:'Logo placement & alignment'});
const refPaths=[...LOGO_SVG.blueBlack.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)].map(m=>m[1]);
const mask=(paths,w,h)=>{let a=document.createElement('canvas');a.width=64;a.height=40;let c=a.getContext('2d');c.scale(64/w,40/h);c.fillStyle='#fff';for(let p of paths)c.fill(new Path2D(p),'evenodd');return c.getImageData(0,0,64,40).data};
let reference;
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const matrix=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
const point=(m,x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
function pathBox(p,v){let m=matrix(v,p.matrix),[x1,y1,x2,y2]=p.bounds,pts=[point(m,x1,y1),point(m,x2,y2),point(m,x1,y2),point(m,x2,y1)],xs=pts.map(x=>x[0]),ys=pts.map(x=>x[1]);return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys),m}}
function pathString(p,b){let result=[];for(let sub of p.commands){let d=[];for(let i=0;i<sub.length;){let op=sub[i++];if(op===4){d.push('Z');continue}let n=op===0||op===1?2:op===2?6:op===3?4:0;if(!n||i+n>sub.length)return [];let a=[];for(let j=0;j<n;j+=2){let xy=point(b.m,sub[i+j],sub[i+j+1]);a.push(xy[0]-b.x,xy[1]-b.y)}i+=n;d.push((op===0?'M':op===1?'L':op===2?'C':'Q')+a.join(' '))}result.push(d.join(' '))}return result}
function vectorMarks(pdf){
 let out=[],v=pdf.viewport;if(!v||!pdf.paths?.length)return out;
 if(!reference)reference=mask(refPaths.slice(0,1),288.606,181);
 let paths=pdf.paths.map(p=>({...p,b:pathBox(p,v)}));
 for(let i=0;i<paths.length;i++){let p=paths[i],b=p.b;if(b.h<10||b.w/b.h<1.42||b.w/b.h>1.78||b.w>canvas.width*.65||p.commands[0]?.length<25||p.commands[0]?.length>120)continue;
  let d=pathString(p,b);if(!d.length)continue;let data=mask(d,b.w,b.h),agree=0,n=0;for(let k=3;k<data.length;k+=4){if(reference[k]>30&&reference[k]<225)continue;agree+=(reference[k]>=225)===(data[k]>=128)?1:0;n++}if(agree/n<.95)continue;
  // A full lockup is normally represented by seven adjacent wordmark paths.
  let adjacent=paths.slice(i+1,i+8),wh=adjacent.filter(q=>q.b.x>=b.x+b.w*.94&&q.b.x<b.x+b.w*4.2&&q.b.y>=b.y-b.h*.3&&q.b.y+q.b.h<=b.y+b.h*1.3&&q.b.h>b.h*.15&&q.color===adjacent[0].color);
  let box={x:b.x,y:b.y,w:b.w,h:b.h},word=null;
  if(wh.length===7){let x=Math.min(...wh.map(q=>q.b.x)),y=Math.min(...wh.map(q=>q.b.y)),r=Math.max(...wh.map(q=>q.b.x+q.b.w)),bottom=Math.max(...wh.map(q=>q.b.y+q.b.h));word={x,y,w:r-x,h:bottom-y,color:wh[0].color};box={x:b.x,y:Math.min(b.y,y),w:r-b.x,h:Math.max(b.y+b.h,bottom)-Math.min(b.y,y)}}
  out.push({box,mark:b,word,index:p.index,wordEnd:Math.max(p.index,...wh.map(q=>q.index)),ratio:word?word.h/b.h:null,score:agree/n,color:p.color})
 }return out
}
function make(id,status,evidence,fix,source,boxes=[]){return {id,name:ruleNames[id],status,evidence,fix,source,boxes,weight:extraWeights[id]}}
function put(r,id,status,evidence,fix,src,boxes=[]){let rule=make(id,status,evidence,fix,src,boxes),i=r.findIndex(x=>x.id===id);if(i<0)r.push(rule);else r[i]=rule}
const short=t=>String(t.label||'').trim().slice(0,39);
const isLabel=t=>/^[A-Z0-9\s:–-]+$/.test(t.label||'')&&(t.label||'').length<=65;
const role=(t,largest)=>/^\s*(start building|learn more|try it|sign up|get started|book a demo|contact sales)\s*$/i.test(t.label||'')?'cta':isLabel(t)&&t.size<=largest*.55?'label':t.size>=largest*.65?'headline':'body';
function fonts(r,items){
 const largest=Math.max(...items.map(t=>t.size||0)),bad=[];
 for(let t of items){if(!t.font)continue;let name=t.font.toLowerCase().replace(/[ _-]/g,'');let kind=role(t,largest),valid=null;
  if(name.startsWith('poppins'))valid=(kind==='label'||kind==='cta')?/poppins(?:medium|semibold)$/.test(name):kind==='headline'?/poppinssemibold$/.test(name):/poppins(?:medium|semibold)$/.test(name)?null:false;
  else if(name.startsWith('inter'))valid=kind==='body'?/^inter(?:regular)?$/.test(name):(kind==='label'||kind==='cta')?/^inter(?:medium|semibold|regular)?$/.test(name):false;
  else if(name.startsWith('wfvisualsans')){if(/italic|light|extrabold|(?<!semi)bold|black|heavy/.test(name))valid=false;else if(kind==='headline'&&/regular$/.test(name))valid=items.filter(q=>q.font===t.font&&role(q,largest)==='headline').length>=3;else if(kind==='body'&&/semibold|medium/.test(name))valid=null}
  else valid=false;
  if(valid===false)bad.push({t,kind})
 }
 if(bad.length){let names=[...new Set(bad.map(x=>x.t.font+' ('+x.kind+')'))];put(r,'font','fail','Non-compliant family or weight: '+names.join(' · ')+'.','Use WF Visual Sans Semibold headline / Regular body, or Poppins Semibold headlines and Inter Regular body. Allow documented exceptions.','Embedded PDF font identities + inferred typographic roles',bad.map(x=>x.t.box).filter(Boolean).slice(0,15))}
}
function leading(r,items){
 let lines=items.filter(t=>t.box&&Number.isFinite(t.baseline)&&t.size>0).sort((a,b)=>a.baseline-b.baseline),largest=Math.max(...lines.map(t=>t.size)),scale=canvas.width/asset.width,pairs=[];
 for(let i=1;i<lines.length;i++){let a=lines[i-1],b=lines[i];if(a.font!==b.font||Math.abs(a.size-b.size)>a.size*.05||Math.abs(a.box.x-b.box.x)>a.size*scale*.28||isLabel(a)||isLabel(b))continue;let ratio=(b.baseline-a.baseline)/(a.size*scale);if(ratio<.55||ratio>4)continue;let k=role(a,largest);pairs.push({a,b,ratio,k,fail:k==='headline'?ratio>1.4||ratio<.95:ratio>1.8||ratio<1.35})}
 let bad=pairs.filter(p=>p.fail);if(bad.length){let p=bad.sort((a,b)=>b.ratio-a.ratio)[0];put(r,'leading','fail',p.k+' baseline spacing '+Math.round(p.ratio*100)+'% of font size; '+bad.length+' line pair(s) outside the review tolerance.','Aim for headings around 104–130% and paragraphs around 160–165%; adjust leading in the design source.','PDF baselines + font size; tolerant role-based guideline',bad.flatMap(p=>[p.a.box,p.b.box]).slice(0,12))}
 else if(pairs.length)put(r,'leading','pass',pairs.length+' adjacent line pair(s) within heading/body tolerances.','Maintain consistent leading; check intentionally differentiated roles.','PDF baselines + font size');
 else put(r,'leading','review','No comparable multiline text runs with identifiable baselines.','Check leading in the original design.','Insufficient PDF text geometry');
}
function margins(r,items){
 let pct=textSafeFraction(canvas.width,canvas.height),limit=Math.min(canvas.width,canvas.height)*pct,good=items.filter(t=>t.box&&t.label?.trim()),bad=good.map(t=>({t,gap:Math.min(t.box.x,t.box.y,canvas.width-t.box.x-t.box.w,canvas.height-t.box.y-t.box.h)})).filter(t=>t.gap<limit-3).sort((a,b)=>a.gap-b.gap);
 if(bad.length){let min=bad[0],clip=bad.filter(t=>t.gap<0);put(r,'margin','fail',bad.length+' text run(s) enter '+Math.round(pct*100)+'% text-safe margin; '+(clip.length?clip.length+' may be clipped by the page. ':'')+'Nearest: “'+short(min.t)+'” ('+((min.gap/Math.min(canvas.width,canvas.height))*100).toFixed(1)+'%).','Move text inside the inset on all four sides. Background graphics may bleed freely.','Inspector text-safe policy; PDF text bounds, not a published Webflow universal margin',bad.map(x=>x.t.box).slice(0,18))}
 else if(good.length)put(r,'margin','pass','All '+good.length+' extracted text runs inside the '+Math.round(pct*100)+'% safe area.','Maintain text padding; allow background artwork to bleed.','Inspector text-safe policy; extracted text only');
 else put(r,'margin','review','No text bounds available.','Visually confirm margins and cropping.','Insufficient source text');
}
function sampleContrast(r,items){
 let im=ctx.getImageData(0,0,canvas.width,canvas.height),w=im.width,h=im.height,d=im.data,largest=Math.max(...items.map(t=>t.size||0)),fail=[],mixed=[],measured=0,shadow=[];
 const at=(x,y)=>x<0||x>=w||y<0||y>=h?null:[d[(y*w+x)*4],d[(y*w+x)*4+1],d[(y*w+x)*4+2]];
 for(let t of items){if(!t.color||!t.box||t.label.length<5)continue;let fg=rgb(t.color),b=t.box,x0=Math.max(0,Math.floor(b.x)),y0=Math.max(0,Math.floor(b.y)),x1=Math.min(w-1,Math.ceil(b.x+b.w)),y1=Math.min(h-1,Math.ceil(b.y+b.h)),step=Math.max(2,Math.round(b.h/18)),offset=Math.max(3,Math.round(b.h*.11)),target=role(t,largest)==='headline'?3:4.5,ratios=[],nearColors=[],darkBelow=0,darkAbove=0,edges=0;
  for(let y=y0;y<=y1;y+=step)for(let x=x0;x<=x1;x+=step){let c=at(x,y);if(!c||dist(c,fg)>13)continue;
   for(let [dx,dy] of [[offset,0],[-offset,0],[0,offset],[0,-offset]]){let bg=at(x+dx,y+dy),b2=at(x+dx*2,y+dy*2);if(!bg||!b2||dist(bg,fg)<35||dist(b2,fg)<35||dist(bg,b2)>38)continue;let ratio=contrast(t.color,hex(bg));ratios.push(ratio);nearColors.push(bg);if(dy>0&&Math.max(...bg)<50)darkBelow++;if(dy<0&&Math.max(...bg)<50)darkAbove++;edges++}
  }
  if(ratios.length<16)continue;measured++;
  // On a uniform surface, intermediate RGB values on the line between
  // glyph ink and background are antialiasing, not alternate backgrounds.
  let counts=new Map();for(let c of nearColors){let k=hex(c),q=counts.get(k)||{c,n:0};q.n++;counts.set(k,q)}
  let dominant=[...counts.values()].sort((a,b)=>b.n-a.n)[0];
  if(dominant&&dominant.n/nearColors.length>.60&&nearColors.filter(c=>segDistance(c,fg,dominant.c)<7).length/nearColors.length>.93)ratios=Array(ratios.length).fill(contrast(t.color,hex(dominant.c)));
  let low=ratios.filter(q=>q<target).length/ratios.length,sorted=ratios.sort((a,b)=>a-b),p10=sorted[Math.floor(sorted.length*.1)],hi=sorted[Math.floor(sorted.length*.9)];
  if(low>.12)fail.push({t,p10,low,target});else if(hi-p10>4||low>.025)mixed.push({t,p10,hi,low});
  if(edges>25&&darkBelow-darkAbove>edges*.09&&nearColors.some(c=>Math.max(...c)>100))shadow.push(t);
 }
 if(fail.length){let x=fail.sort((a,b)=>b.low-a.low)[0];put(r,'contrast','fail',fail.length+' text run(s) have low local contrast; “'+short(x.t)+'” has '+Math.round(x.low*100)+'% of sampled neighboring points below '+x.target+':1 (10th percentile '+x.p10.toFixed(2)+':1).'+(mixed.length?' '+mixed.length+' additional runs show uneven background contrast; check readability, even where sampled contrast passes.':''),'Place copy over a consistent dark/light surface; avoid relying on drop shadows.','Estimated local glyph-neighborhood samples; not a full WCAG audit',[...fail,...mixed].map(x=>x.t.box).slice(0,12))}
 else if(mixed.length)put(r,'contrast','review',mixed.length+' text run(s) over varying luminance; readability may suffer even when most measured samples pass.','Inspect bright bands, texture and busy graphics behind text.','Local glyph-neighborhood contrast estimates',mixed.map(x=>x.t.box).slice(0,12));
 if(shadow.length)put(r,'effects','review','Asymmetric dark halo near '+shadow.length+' text run(s), consistent with possible drop shadow.','Review any decorative shadow on text and remove it where appropriate. Shading on graphics is allowed.','Pixel halo candidate, not a verified authored effect',shadow.map(t=>t.box).slice(0,12));
 else {
  let v=asset.pdf.viewport,boxes=items.filter(t=>t.box).map(t=>t.box),l=Math.min(...boxes.map(b=>b.x)),top=Math.min(...boxes.map(b=>b.y)),right=Math.max(...boxes.map(b=>b.x+b.w)),bottom=Math.max(...boxes.map(b=>b.y+b.h)),matches=[];
  for(let p of asset.pdf.imageOps||[]){let b=pathBox({matrix:p.matrix,bounds:[0,0,1,1]},v),near=Math.min(canvas.width,canvas.height)*.065,coverage=(Math.max(0,Math.min(right,b.x+b.w)-Math.max(l,b.x))*Math.max(0,Math.min(bottom,b.y+b.h)-Math.max(top,b.y)))/Math.max(1,b.w*b.h);
   if(coverage>.8&&Math.abs(b.x-l)<near&&Math.abs(b.x+b.w-right)<near&&Math.abs(b.y-top)<near&&Math.abs(b.y+b.h-bottom)<near&&b.w*b.h<canvas.width*canvas.height*.85)matches.push(b)}
  if(matches.length)put(r,'effects','review','A separate raster effect aligns closely with the text block, consistent with a flattened shadow or glow.','Review the text layers and remove decorative text shadows; shading on graphics is allowed.','PDF image placement + text geometry; likely effect, not exact authoring metadata',matches);
  else put(r,'effects','review','Text shadow/effect metadata is not retained reliably in exported PDF.','Review decorative text shadows only; lighting and shading on graphics are allowed.','Human creative review');}
}
function audit(r){
 if(!asset?.pdf){
  if(asset&&asset.kind!=='demo'){
   const found=asset.svg?.textShadowLabels||[];
   r.push({id:'effects',name:ruleNames.effects,status:'review',weight:0,boxes:[],evidence:found.length?found.length+' text element(s) declare a drop-shadow effect: '+found.slice(0,4).map(x=>'“'+x+'”').join(' · ')+'.':asset.svg?'No explicit text shadow identified; complex styles and outlined text may hide effects.':'Flattened pixels do not reliably identify text-specific drop shadows.',fix:'Review text shadows only. Graphics and illustrations may use lighting and shading.',source:found.length?'SVG text filter / style declarations':'Human creative review'});
  }
  return r.sort((a,b)=>({fail:0,review:1,pass:2}[a.status]-{fail:0,review:1,pass:2}[b.status]))
 }let strict=$('assetContext')?.value==='owned',items=asset.pdf.items||[];
 if(!strict)return r;
 if(items.length){fonts(r,items);margins(r,items);leading(r,items);sampleContrast(r,items)}
 if(!asset.vectorLogoMatches)try{asset.vectorLogoMatches=vectorMarks(asset.pdf)}catch(e){asset.vectorLogoMatches=[];console.warn(e)}
 let vector=asset.vectorLogoMatches||[],pixel=asset.logoFindings||[];
 const all=vector.length?vector:pixel.map(p=>({box:p.box,mark:{h:p.h},word:p.verified?{}:null,score:p.score}));
 if(all.length){
  let worst=all.map(x=>({...x,g:Math.max(0,Math.min(x.box.x,x.box.y,canvas.width-x.box.x-x.box.w,canvas.height-x.box.y-x.box.h))})).sort((a,b)=>a.g/a.mark.h-b.g/b.mark.h)[0],ratio=worst.g/worst.mark.h;
  if(ratio<.90&&!manualLogo)put(r,'clear','fail','Nearest logo/mark edge: '+ratio.toFixed(2)+'× W-height; ideal 1.00×.','Increase clearance to one W-height on all sides, including adjacent objects.','Published Webflow ideal + '+(vector.length?'PDF vector geometry':'reference shape estimate'),[worst.box]);
  else if(vector.length&&!manualLogo)put(r,'clear','review','Measured edge clearance '+ratio.toFixed(2)+'× W-height; inspect all interior spacing.','Maintain one W-height of clearance from nearby content.','PDF vector paths + page geometry',[worst.box]);
  let wrong=vector.filter(v=>v.word&&Math.abs(v.ratio-.80)>.075);if(wrong.length){let q=wrong[0];put(r,'logo','fail','Wordmark height '+(q.ratio*100).toFixed(0)+'% of W height; reference lockup ≈80%. Mark and wordmark have been scaled disproportionately.','Replace the complete lockup with the official asset; never resize the mark independently.','PDF vector path shape + normalized lockup proportions',wrong.map(q=>q.box))}
  else if(vector.some(v=>v.word)&&!pixel.some(p=>p.verified))put(r,'logo','review','Vector W and wordmark found at reference proportions; contrast and background still require review.','Verify the official color variant and legibility on the actual backdrop.','PDF vector geometry',[worst.box]);
  const body=items.filter(t=>t.box&&!isLabel(t));let left=Math.min(...body.map(t=>t.box.x)),right=Math.max(...body.map(t=>t.box.x+t.box.w)),bottom=Math.max(...body.map(t=>t.box.y+t.box.h)),b=worst.box;let notes=[];
  if(Number.isFinite(left)&&Math.min(Math.abs(b.x-left),Math.abs(b.x+b.w-right))>worst.mark.h*.35)notes.push('lockup does not align with the main text column');
  if(Number.isFinite(bottom)&&b.y>bottom+worst.mark.h*1.35)notes.push('large separation from the preceding copy');
  if(Number.isFinite(bottom)&&b.y+b.h<Math.min(...body.map(t=>t.box.y)))notes.push('logo sits above the text on the illustration');
  if(pixel.some(p=>p.near?.length))notes.push('contrasting artwork enters the surrounding clear zone');
  put(r,'placement','review',notes.length?'Creative review: '+notes.join('; ')+'.':'Logo placement detected; relationship to layout and hierarchy requires creative judgment.','Align the lockup intentionally with the composition and preserve quiet space; do not penalize intentional asymmetry automatically.','Geometric placement signals + human creative judgment',[b]);
 }else put(r,'placement','review','No reliable logo bounds for placement review.','Check the logo relationship to the grid, text and image.','Human creative review');
 let badFills=(asset.pdf.paths||[]).filter(p=>p.color&&colorClass(rgb(p.color))==='Other color').map(p=>({p,b:pathBox(p,asset.pdf.viewport)})).filter(o=>o.b.w*o.b.h>canvas.width*canvas.height*.1);
 let distinct=[...new Set(badFills.map(x=>x.p.color))];if(distinct.length>=3)put(r,'palette','fail','Multiple large vector fills outside the approved hue families: '+distinct.slice(0,6).join(' · ')+'.','Use a single approved family and neutral anchors; inspect illustration exceptions.','PDF vector fill colors + document area',badFills.slice(0,3).map(x=>x.b));
 for(let id of Object.keys(extraWeights))if(!r.some(x=>x.id===id))r.push(make(id,'review','Insufficient source evidence.','Verify in the design source.','Human verification'));
 return r.map(x=>({...x,weight:extraWeights[x.id]??x.weight})).sort((a,b)=>({fail:0,review:1,pass:2}[a.status]-{fail:0,review:1,pass:2}[b.status]))
}
// Inspect the original SVG without executing its content; only effects applied to text qualify.
const baseSvgInspect=inspectSvgSource;
inspectSvgSource=raw=>{
 const old=baseSvgInspect(raw),doc=new DOMParser().parseFromString(raw,'image/svg+xml'),root=doc.documentElement;
 const shadowFilters=new Set([...root.querySelectorAll('filter')].filter(f=>f.querySelector('feDropShadow')||(f.querySelector('feOffset')&&f.querySelector('feGaussianBlur'))).map(f=>f.id).filter(Boolean));
 const isShadow=v=>!!v&&(/drop-shadow\s*\(/i.test(v)||[...v.matchAll(/url\(\s*['"]?#([^)'"]+)/gi)].some(m=>shadowFilters.has(m[1])));
 const isTextShadow=v=>!!v&&!/^none$|^initial$|^inherit$|^unset$/i.test(v.trim());
 const shadowStyles=[];
 for(let st of root.querySelectorAll('style'))for(let m of st.textContent.matchAll(/([^{}]+)\{([^{}]+)\}/g)){
  if(isShadow(m[2])||[...m[2].matchAll(/(?:^|;)\s*text-shadow\s*:\s*([^;]+)/gi)].some(q=>isTextShadow(q[1])))try{for(let e of root.querySelectorAll(m[1].trim()))shadowStyles.push(e)}catch{}
 }
 old.textShadowLabels=[...root.querySelectorAll('text,tspan')].filter(t=>t.textContent.trim()&&!t.querySelector('tspan')).filter(t=>{
  for(let e=t;e?.getAttribute;e=e.parentElement){if(shadowStyles.includes(e)||isShadow(e.getAttribute('filter')||'')||isTextShadow(e.getAttribute('text-shadow'))||isShadow(e.getAttribute('style')||'')||[...(e.getAttribute('style')||'').matchAll(/(?:^|;)\s*text-shadow\s*:\s*([^;]+)/gi)].some(m=>isTextShadow(m[1])))return true}return false
 }).map(t=>t.textContent.trim().slice(0,50));
 return old
};
analyze=()=>audit(previous());
if($('safeMargin')&&typeof $('assetContext')?.onchange==='function')$('safeMargin').onchange=()=>$('assetContext').onchange();
})();

/* Locally executed OCR for flattened or partially flattened artwork.
   Only text geometry is inferred; OCR does not identify font families. */
globalThis.biParseOCR=function(tsv){
 const groups=new Map();for(const row of String(tsv||'').split(/\r?\n/).slice(1)){
  const a=row.split('\t');if(a.length<12||a[0]!=='5')continue;
  const label=a.slice(11).join('\t').trim(),confidence=Number(a[10]),[x,y,w,h]=a.slice(6,10).map(Number);
  if(!label||confidence<35||!w||!h)continue;const k=a.slice(1,5).join(':');
  if(!groups.has(k))groups.set(k,[]);groups.get(k).push({label,confidence,x,y,w,h});
 }
 return [...groups.values()].map(g=>{let x=Math.min(...g.map(t=>t.x)),y=Math.min(...g.map(t=>t.y)),r=Math.max(...g.map(t=>t.x+t.w)),b=Math.max(...g.map(t=>t.y+t.h));return {label:g.map(t=>t.label).join(' '),confidence:g.reduce((n,t)=>n+t.confidence,0)/g.length,box:{x,y,w:r-x,h:b-y}}}).filter(t=>t.label.length>=4&&t.confidence>=55);
};
(()=>{
 let workerPromise=null,chain=Promise.resolve();
 globalThis.biOCR=function(target){
  if(!globalThis.Tesseract)return Promise.resolve({unavailable:true});
  const task=async()=>{try{
   if(!workerPromise)workerPromise=globalThis.Tesseract.createWorker('eng',1,{workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js',logger:()=>{}});
   const w=await workerPromise;await w.setParameters({tessedit_pageseg_mode:'11'});
   const result=await w.recognize(target,{}, {tsv:true});return {lines:globalThis.biParseOCR(result.data.tsv)};
  }catch(e){workerPromise=null;return {unavailable:true}}};
  const result=chain.then(task);chain=result.catch(()=>{});return result;
 };
})();
/* General design-quality review: keep subjective judgments unscored. */
(()=>{
'use strict';
const before=analyze, scoreBefore=getScore, renderBefore=typeof renderAll==="function"?renderAll:null;
const rules={hierarchy:'Heading spacing & hierarchy',edgeInk:'Text clipping & edge safety',obstruction:'Content obstruction',cta:'CTA sizing & alignment',relevance:'Imagery & secondary identity',qr:'QR destination & quiet zone',logoEffects:'Logo effects',logoProportions:'Logo mark-to-wordmark proportions',case:'Sentence case',crowding:'Spacing & crowding'};
Object.assign(ruleNames,rules);
function set(r,id,status,evidence,fix,source,boxes=[]){
 const entry={id,name:ruleNames[id],status,evidence,fix,source,boxes,weight:r.find(x=>x.id===id)?.weight??0};
 const i=r.findIndex(x=>x.id===id);if(i<0)r.push(entry);else r[i]=entry;
}
const mat=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
function bounds(p,v){const m=mat(v,p.matrix),[l,t,r,b]=p.bounds,pts=[[l,t],[l,b],[r,t],[r,b]].map(([x,y])=>[x*m[0]+y*m[2]+m[4],x*m[1]+y*m[3]+m[5]]),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)}}
const area=b=>b.w*b.h, intersect=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
const union=bs=>{const x=Math.min(...bs.map(b=>b.x)),y=Math.min(...bs.map(b=>b.y));return{x,y,w:Math.max(...bs.map(b=>b.x+b.w))-x,h:Math.max(...bs.map(b=>b.y+b.h))-y}};
const delta=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function at(im,x,y){x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=im.width||y>=im.height)return null;let k=(y*im.width+x)*4;return Array.from(im.data.slice(k,k+3))}
// Locate QR-like finder patterns even if the payload is not recoverable.
// A recognized finder and dense neighboring binary grid constitute a review
// candidate, never a fabricated destination.
function qrLike(im){
 const {width:w,height:h,data:d}=im,step=Math.max(1,Math.floor(Math.min(w,h)/600)),found=[];
 const bit=(x,y)=>{if(x<0||y<0||x>=w||y>=h)return -1;let k=(y*w+x)*4,r=d[k],g=d[k+1],b=d[k+2];return Math.max(r,g,b)<85?1:Math.min(r,g,b)>220?0:-1};
 const fit=a=>{let m=a.reduce((x,y)=>x+y,0)/7;return m>=2&&a.every((q,i)=>Math.abs(q/m-(i===2?3:1))<(i===2?.8:.55))?m:0};
 for(let y=0;y<h;y+=step){let runs=[],start=0,last=bit(0,y);for(let x=1;x<=w;x++){let z=x===w?-2:bit(x,y);if(z===last)continue;runs.push({val:last,a:start,n:x-start});if(runs.length>5)runs.shift();start=x;last=z;
  if(runs.length!==5||runs.some((q,i)=>q.val!==(i%2===0?1:0)))continue;
  let m=fit(runs.map(q=>q.n));if(!m||m>Math.min(w,h)/16)continue;let cx=Math.round(runs[2].a+runs[2].n/2);if(bit(cx,y)!==1)continue;
  let t=y,b=y;while(t>0&&bit(cx,t-1)===1)t--;while(b<h-1&&bit(cx,b+1)===1)b++;let u=t-1,v=b+1;while(u>=0&&bit(cx,u)===0)u--;while(v<h&&bit(cx,v)===0)v++;let a=u,z2=v;while(a>=0&&bit(cx,a)===1)a--;while(z2<h&&bit(cx,z2)===1)z2++;
  let vm=fit([u-a,t-u-1,b-t+1,v-b-1,z2-v]);if(!vm||Math.abs(vm/m-1)>.45)continue;
  let cy=(t+b)/2;if(found.some(q=>Math.hypot(q.x-cx,q.y-cy)<m*3))continue;found.push({x:cx,y:cy,m});if(found.length>=30)break;
 }}
 for(let f of found){for(let dx of [-1,1])for(let dy of [-1,1]){let n=0,changes=0,valid=0;
  for(let j=4;j<19;j++){let last=-1;for(let i=4;i<19;i++){let v=bit(Math.round(f.x+dx*i*f.m),Math.round(f.y+dy*j*f.m));n++;if(v>=0){valid++;if(last>=0&&v!==last)changes++;last=v}else last=-1;}}
  if(valid/n>.83&&changes/n>.23)return {x:Math.max(0,Math.min(f.x,f.x+dx*19*f.m)-4*f.m),y:Math.max(0,Math.min(f.y,f.y+dy*19*f.m)-4*f.m),w:23*f.m,h:23*f.m};
 }}return null
}
function qrCheck(r,im){
 if(!asset.qrAudit){
  if(typeof globalThis.jsQR!=='function')asset.qrAudit={unavailable:true};
  else try{
   let out=[],data=new Uint8ClampedArray(im.data);
   for(let n=0;n<5;n++){
    const q=globalThis.jsQR(data,im.width,im.height,{inversionAttempts:'attemptBoth'});if(!q||!String(q.data||'').trim())break;
    const p=q.location,tl=p.topLeftCorner,tr=p.topRightCorner,bl=p.bottomLeftCorner,br=p.bottomRightCorner,modules=17+4*q.version;
    if(!modules||!tl||!tr||!bl||!br)break;
    const corners=[tl,tr,bl,br],b=union(corners.map(c=>({x:c.x,y:c.y,w:0,h:0}))),coord=(u,v)=>({x:tl.x*(1-u)*(1-v)+tr.x*u*(1-v)+bl.x*(1-u)*v+br.x*u*v,y:tl.y*(1-u)*(1-v)+tr.y*u*(1-v)+bl.y*(1-u)*v+br.y*u*v});
    // QR quiet zone is four modules on each side. Sample the entire ring
    // at half-module resolution, not just the overall white-space bounding box.
    let total=0,bad=0,clipped=0;const quiet=4;
    for(let y=-quiet+.25;y<modules+quiet;y+=.5)for(let x=-quiet+.25;x<modules+quiet;x+=.5){
     if(x>=0&&x<modules&&y>=0&&y<modules)continue;
     let pt=coord(x/modules,y/modules),c=at(im,pt.x,pt.y);total++;if(!c){clipped++;continue}
     if(Math.min(...c)<220||Math.max(...c)-Math.min(...c)>25)bad++;
    }
    let payload=String(q.data||''),host='';try{let u=new URL(payload);if(['https:','http:'].includes(u.protocol))host=u.hostname.toLowerCase()}catch{}
    const expected=host==='webflow.com'||host.endsWith('.webflow.com');
    out.push({payload,host,expected,b,bad:bad/total,clipped:clipped/total});
    // Mask the detected code in a copy only; never change the original artwork.
    for(let y=Math.max(0,Math.floor(b.y-3));y<Math.min(im.height,Math.ceil(b.y+b.h+3));y++)for(let x=Math.max(0,Math.floor(b.x-3));x<Math.min(im.width,Math.ceil(b.x+b.w+3));x++){let k=(y*im.width+x)*4;data[k]=data[k+1]=data[k+2]=data[k+3]=255}
   }asset.qrAudit={out};
  }catch(e){asset.qrAudit={unavailable:true}}
 }
 const a=asset.qrAudit;
 if(a.unavailable){set(r,'qr','review','QR decoder unavailable; no destination or clearance verified.','Scan any QR code and verify a four-module quiet zone.','Local QR decoding');return}
 if(!a.out.length){let b=qrLike(im);if(!b&&asset.pdf?.viewport){let p=asset.pdf.paths.find(p=>p.color&&Math.max(...rgb(p.color))<75&&p.commands.some(q=>q.length>1200));if(p){let q=bounds(p,asset.pdf.viewport);if(q.w/q.h>.9&&q.w/q.h<1.1&&q.w>25&&q.w<im.width*.65)b=q}}if(b)set(r,'qr','review','QR-like finder pattern and binary modules detected, but no payload could be decoded. Destination unknown.','Replace or test the original QR code; preserve a four-module quiet zone.','Local independent pattern detection and unsuccessful decode',[b]);return}
 const bad=a.out.some(q=>q.bad>.025||q.clipped>0),other=a.out.some(q=>!q.expected);
 const msg=a.out.map(q=>'Decoded: '+q.payload.slice(0,1000)+' · '+(q.host?'domain '+q.host:'non-web or unrecognized payload')+' · '+(q.bad>.025||q.clipped>0?'four-module quiet zone interrupted or clipped':'four-module light quiet zone appears clear')+(!q.expected?' · verify unexpected destination':'')).join(' | ');
 set(r,'qr',bad?'fail':other?'review':'pass',msg,'Keep at least four modules of uninterrupted quiet space; confirm the destination is intentional. Do not open unknown links automatically.','Local QR decode + sampled quiet zone; destination not visited',a.out.map(q=>q.b));
}
function design(r){
 if(!asset||asset.kind==='demo'||$('assetContext')?.value==='guide')return r;
 let im=ctx.getImageData(0,0,canvas.width,canvas.height),W=im.width,H=im.height,pdf=asset.pdf,items=pdf?.items||[],ocr=(pdf?.ocr||asset.ocr)?.lines||[],paths=pdf?.paths?.map(p=>({...p,b:bounds(p,pdf.viewport)}))||[],images=pdf?.imageOps?.map(p=>({...p,b:bounds({...p,bounds:[0,0,1,1]},pdf.viewport)}))||[];
 qrCheck(r,im);
 if($('assetContext')?.value!=='owned')return r;
 // Strong path shape match plus actual aspect ratio is direct distortion
 // evidence. Raster quantization needs a minimum native size and tolerance.
 for(let v of vectorLogosSafe()){let ratio=v.mark.w/v.mark.h;if(Math.abs(ratio/1.603-1)>.05&&v.score>=.95)set(r,'logo','fail','Vector W aspect ratio '+ratio.toFixed(3)+':1 differs '+Math.round(Math.abs(ratio/1.603-1)*100)+'% from the reference.','Restore the official untransformed lockup.','PDF vector path reference and measured transform',[v.box]);}
 function vectorLogosSafe(){return asset.vectorLogoMatches||[]}
 for(let c of (asset.logoFindings||[]).filter(c=>c.verified&&!c.distorted&&!c.rotated&&c.score>.95&&c.h>=28)){
  let actual=c.box.w/3.742/c.h,err=Math.abs(actual/1.603-1);
  if(err>.055&&r.find(q=>q.id==='logo')?.status!=='fail')set(r,'logo',err>.065&&c.h>=32?'fail':'review','Measured W aspect ratio '+actual.toFixed(3)+':1 differs about '+Math.round(err*100)+'% from the reference.','Compare the complete lockup with the original reference and restore proportions.','High-confidence raster W shape, measured aspect; resolution-aware tolerance',[c.box]);
 }
 // Small reference-shaped mark: corroborate width with actual glyph extent
 // before reporting a distortion, and keep quantized geometry at review severity.
 for(let c of (asset.logoFindings||[]).filter(c=>c.verified&&!c.rotated&&!c.distorted&&c.score>.97&&c.h>=19&&c.h<28&&c.wordConfidence>.8)){
  let nativeRatio=c.w/c.h,err=nativeRatio/1.603-1,mark=c.box,expected=mark.x+5.97*c.h,fg=rgb(c.wordHex||'#080808'),last=-1;
  for(let x=Math.ceil(mark.x+c.h*1.8);x<Math.min(W-1,Math.ceil(expected+c.h*.65));x++)for(let y=Math.ceil(mark.y);y<mark.y+c.h;y++){let q=at(im,x,y);if(q&&delta(q,fg)<25)last=Math.max(last,x)}
  let stretch=(last+1-mark.x)/(5.97*c.h)-1;
  if(err>.06&&stretch>.045)set(r,'logo','review','Small lockup appears horizontally stretched about '+Math.round(stretch*100)+'%; mark and visible wordmark extent agree, but pixel quantization limits confidence.','Compare the native logo to the official reference.','Reference mark aspect and visible native wordmark extent',[c.box]);
 }
 // Compare authored W shape with what survives rendering. A path alone
 // does not establish that a logo is actually visible.
 for(let v of asset.vectorLogoMatches||[]){
  const mark=v.mark,b=v.box,fg=rgb(v.color),ring=[];
  for(let i=0;i<24;i++){let f=(i+.5)/24;for(let [x,y] of [[mark.x+mark.w*f,mark.y-mark.h*.08],[mark.x+mark.w*f,mark.y+mark.h*1.08],[mark.x-mark.h*.08,mark.y+mark.h*f]]){let c=at(im,x,y);if(c)ring.push(c)}}
  const bins=new Map();for(let c of ring){let k=c.map(n=>Math.round(n/12)).join(','),q=bins.get(k)||{c,n:0};q.n++;bins.set(k,q)}
  const bg=[...bins.values()].sort((a,b)=>b.n-a.n)[0],uniform=bg&&bg.n/ring.length>.75;
  let visible=0,n=0,backgrounds=[];
  for(let y=mark.y+1;y<mark.y+mark.h-1;y+=Math.max(1,mark.h/80))for(let x=mark.x+1;x<mark.x+mark.w-1;x+=Math.max(1,mark.h/80)){
   const c=at(im,x,y);if(!c)continue;n++;if(delta(c,fg)<17)visible++;else if(!bg||delta(c,bg.c)<15||segDistance(c,fg,bg.c)>12)backgrounds.push(c)
  }
  if(uniform&&contrast(v.color,hex(bg.c))<3){
   set(r,'logo','fail','Default W is rendered against a low-contrast color field ('+contrast(v.color,hex(bg.c)).toFixed(2)+':1). Check the reversed/monochrome logo variant.','Use the approved logo variant for a colored backdrop.','PDF vector reference plus uniform surrounding pixels; 3:1 inspector visibility benchmark',[b]);
  }else if(uniform&&v.word&&visible/Math.max(1,n)<.10){
   set(r,'logo','fail','The source contains a W path but less than 10% of its expected region retains visible mark ink; symbol appears missing or covered.','Restore the complete visible lockup.','PDF reference mark geometry plus actual rendered pixels',[b]);
  }else{
   let local=new Map();for(let c of backgrounds){let k=c.map(n=>Math.round(n/16)).join(','),q=local.get(k)||{c,n:0};q.n++;local.set(k,q)}
   let low=[...local.values()].filter(q=>q.n>=backgrounds.length*.16&&q.n>=n*.045&&contrast(v.color,hex(q.c))<3);
   if(low.length)set(r,'logo','fail','W mark crosses a low-contrast background; sampled colors '+low.map(q=>hex(q.c)+' ('+contrast(v.color,hex(q.c)).toFixed(2)+':1)').join(', ')+'.','Use an appropriate official logo variant on a consistent, high-contrast background.','Vector logo color + local screenshot background samples; 3:1 inspector benchmark',[b]);
  }
 }
 // A seven-glyph lockup with a consistently tilted baseline: verify the symbol
 // candidate with nearby vector geometry, rather than calling all tilted art a logo.
 if(!asset.vectorLogoMatches?.length)for(let i=0;i<paths.length-7;i++){
  let p=paths[i],b=p.b,g=paths.slice(i+1,i+8);if(colorClass(rgb(p.color))!=='Blue'||b.w/b.h<1.15||b.w/b.h>2.05||b.h<H*.015||b.h>H*.15||!g.every(q=>q.color===g[0].color&&q.b.x>b.x+b.w*.85&&q.b.x<b.x+b.w*4.1&&Math.abs(q.b.y-b.y)<b.h*.85))continue;
  let pts=g.map(q=>[q.b.x+q.b.w/2,q.b.y+q.b.h]),mx=pts.reduce((s,x)=>s+x[0],0)/pts.length,my=pts.reduce((s,x)=>s+x[1],0)/pts.length;
  let slope=pts.reduce((s,x)=>s+(x[0]-mx)*(x[1]-my),0)/pts.reduce((s,x)=>s+(x[0]-mx)**2,0),angle=Math.atan(slope)*180/Math.PI;
  if(Math.abs(angle)>2.5&&Math.abs(angle)<25){set(r,'logo','review','Likely angled vector lockup; wordmark baseline approximately '+Math.abs(angle).toFixed(1)+'° from horizontal.','Restore the official horizontal lockup and align it to the layout grid.','Seven adjacent glyph outlines; probable logo, not exact template match',[union([b,...g.map(x=>x.b)])]);break}
 }
 // Standalone, off-palette vector graphics are stronger evidence than colors baked into photography.
 let off=paths.filter(p=>colorClass(rgb(p.color))==='Other color'&&area(p.b)>W*H*.008&&area(p.b)<W*H*.35&&p.b.w<W*.8&&p.b.h<H*.8&&p.commands?.length);
 if(off.length){set(r,'relevance','review','Independent off-palette vector graphic(s): '+off.map(x=>x.color).join(', ')+'. Check whether these are authorized secondary brand marks or unrelated imagery.','Remove unrelated marks or document a legitimate partner identity.','PDF vector object bounds and source color; semantic purpose requires review',off.map(p=>p.b))}
 else set(r,'relevance','review','Review whether imagery and secondary symbols communicate the headline or product story.','Flag unrelated imagery, unauthorized marks and competing identities; judge intentional metaphors in context.','Creative judgment; no live semantic vision model');
 // Look for simple character/portrait icon motifs. Geometric patterns
 // support a human style review; they do not identify people or provenance.
 if(paths.length){
  const shape=paths.filter(p=>p.b.w>5&&p.b.h>5&&p.b.w<W*.55&&p.b.h<H*.6&&area(p.b)>W*H*.0004);
  const round=p=>p.commands?.some(x=>x.length>=25&&x.length<=55)&&p.b.w/p.b.h>.8&&p.b.w/p.b.h<1.2;
  const gray=p=>Math.max(...rgb(p.color))-Math.min(...rgb(p.color))<20;
  for(let p of shape.filter(round)){let b=p.b;if(area(b)<W*H*.008)continue;
   let eyes=shape.filter(q=>q!==p&&round(q)&&intersect(b,q.b)>area(q.b)*.95&&q.b.w/b.w>.07&&q.b.w/b.w<.23&&Math.max(...rgb(q.color))<100);
   let pair=eyes.some(q=>eyes.some(z=>z!==q&&Math.abs(z.b.y-q.b.y)<b.h*.10&&Math.abs(z.b.x-q.b.x)>b.w*.2));
   let panel=shape.find(q=>q.index<p.index&&gray(q)&&intersect(q.b,b)>area(b)*.95&&q.b.w>b.w*1.7&&q.b.h>b.h*2);
   let shoulders=shape.find(q=>q!==p&&q.index>p.index&&gray(q)&&q.b.y>b.y+b.h*.65&&q.b.y<b.y+b.h*1.9&&q.b.w>b.w*1.5&&Math.abs(q.b.x+q.b.w/2-b.x-b.w/2)<b.w*.4);
   if(pair||panel&&shoulders){set(r,'relevance','review',pair?'Simplified face-like illustration with paired circular features; verify that character style is appropriately serious and technical.':'Generic portrait/avatar-like placeholder with circular head and simplified shoulders; verify customer-story context and avoid generic stock-style imagery.','Confirm subject, source and brand-approved visual style with a human reviewer.','PDF vector shape arrangement; semantic identity or provenance not established',[pair?b:panel.b]);break}
  }
 }
 if(!items.length){
  const scale=Math.min(1,420/Math.max(W,H)),w=Math.round(W*scale),h=Math.round(H*scale),cv=document.createElement('canvas');cv.width=w;cv.height=h;const cx=cv.getContext('2d');cx.drawImage(canvas,0,0,w,h);const data=cx.getImageData(0,0,w,h).data,seen=new Uint8Array(w*h),components=[];
  const key=i=>{let j=i*4;return (Math.round(data[j]/12)*24+Math.round(data[j+1]/12))*24+Math.round(data[j+2]/12)};
  for(let i=0;i<seen.length;i++){if(seen[i])continue;let color=key(i),q=[i],l=w,r=0,t=h,b=0;seen[i]=1;
   for(let j=0;j<q.length;j++){let z=q[j],x=z%w,y=Math.floor(z/w);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);for(let k of [x>0?z-1:-1,x<w-1?z+1:-1,y>0?z-w:-1,y<h-1?z+w:-1])if(k>=0&&!seen[k]&&key(k)===color){seen[k]=1;q.push(k)}}
   let bw=r-l+1,bh=b-t+1;if(bw<5||bh<5||q.length<15||q.length>w*h*.48||q.length/(bw*bh)<.35)continue;components.push({b:{x:l,y:t,w:bw,h:bh},c:[data[i*4],data[i*4+1],data[i*4+2]],fill:q.length/(bw*bh)})
  }
  const neutral=p=>Math.max(...p.c)-Math.min(...p.c)<20;
  const circle=p=>p.b.w/p.b.h>.80&&p.b.w/p.b.h<1.25&&p.fill>.55&&p.fill<.90;
  for(let p of components.filter(circle)){let b=p.b;if(area(b)<w*h*.009||area(b)>w*h*.18)continue;
   let eyes=components.filter(z=>circle(z)&&Math.max(...z.c)<100&&intersect(b,z.b)>.95*area(z.b)&&z.b.w/b.w>.06&&z.b.w/b.w<.23);
   let pair=eyes.some(q=>eyes.some(z=>z!==q&&Math.abs(z.b.y-q.b.y)<b.h*.12&&Math.abs(z.b.x-q.b.x)>b.w*.20&&z.b.y<b.y+b.h*.65));
   let panel=components.find(q=>neutral(q)&&q!==p&&q.b.w>b.w*1.7&&q.b.h>b.h*2&&intersect(q.b,b)>.95*area(b));
   let shoulder=components.find(q=>neutral(q)&&q!==p&&q.b.y>b.y+b.h*.6&&q.b.y<b.y+b.h*2.1&&q.b.w>b.w*1.5&&Math.abs(q.b.x+q.b.w/2-b.x-b.w/2)<b.w*.4);
   if(pair&&p.c[0]>180&&p.c[0]-p.c[2]>30||neutral(p)&&panel&&shoulder){let q=pair?b:panel.b;set(r,'relevance','review',pair?'Simplified face-like illustration with paired dark round features; verify serious/technical style.':'Generic avatar-like placeholder silhouette; verify customer-story context and avoid stock-style imagery.','Verify imagery style, context and provenance with a human reviewer.','Raster flat-shape geometry; semantic identity and source not established',[{x:q.x/scale,y:q.y/scale,w:q.w/scale,h:q.h/scale}]);break}
  }
 }
 // Heading/body spacing where source text is available; a separate review for missing text.
 let safe=textSafeFraction(W,H)*Math.min(W,H);
 if(!ocr.length&&(!pdf||items.length<3))set(r,'edgeInk','review','OCR did not recover reliable text geometry.','Inspect all text-safe margins and clipped lettering manually.','OCR unavailable or insufficient evidence');
 // Protect the official logo from prose OCR. The W frequently reads as WY/WW.
 const logos=asset.logoFindings||[],vectorLogos=asset.vectorLogoMatches||[];
 const logoWord=t=>/(?:w|n|\\n)?ebf[lti]o?w|webflow/i.test(t.label||'');
 const pageLogos=[...vectorLogos.map(q=>({box:q.box,h:q.mark.h})),...logos.filter(q=>!q.rotated&&!q.distorted).map(q=>({box:q.verified?q.box:{...q.box,w:q.h*5.97},h:q.h}))];
 const standaloneWords=ocr.filter(t=>t.confidence>=75&&/^webflow$/i.test(t.label.trim())&&t.box.y<H*.4);
 for(let t of standaloneWords)if(!pageLogos.some(q=>intersect(q.box,t.box)>area(t.box)*.6))pageLogos.push({box:t.box,h:t.box.h,standalone:true});
 const isLogoText=t=>pageLogos.some(q=>{let b=q.box,ov=intersect(b,t.box)/Math.max(1,area(t.box));return ov>.76&& (logoWord(t)||ov>.93)&&t.box.h<=b.h*1.5;});
 const textLines=ocr.filter(t=>t.confidence>=70&&/[a-z]{2}/i.test(t.label)&&!isLogoText(t)&&!/^.{0,2}ebf.{0,5}$/i.test(t.label)&&!asset.qrAudit?.out?.some(q=>intersect(q.b,t.box)>area(t.box)*.5));
 // Estimate a solid foreground endpoint on a flat background. Use exact
 // full-resolution colors (downsampled anti-alias colors are unreliable).
 function solidEndpoint(b,bg){
  const counts=new Map();let n=0,ink=0;
  const step=Math.max(1,Math.floor(Math.sqrt(area(b)/100000)));
  for(let y=Math.max(0,Math.ceil(b.y));y<Math.min(H,b.y+b.h);y+=step)for(let x=Math.max(0,Math.ceil(b.x));x<Math.min(W,b.x+b.w);x+=step){
   const c=at(im,x,y);if(!c)continue;n++;const d=delta(c,bg);if(d<23)continue;ink++;
   const k=hex(c),v=counts.get(k)||{color:c,n:0,d};v.n++;counts.set(k,v);
  }
  if(ink<12||ink>n*.78)return null;
  const supported=[...counts.values()].filter(v=>v.n>=Math.max(5,ink*.012)).sort((a,b)=>b.d-a.d);
  if(!supported.length)return null;
  const top=supported[0],near=supported.filter(v=>delta(v.color,top.color)<16);
  if(near.reduce((a,v)=>a+v.n,0)<Math.max(8,ink*.035))return null;
  return top;
 }
 // OCR-guided solid-glyph analysis. Avoid attempting a font identity from pixels.
 if(ocr.length){
  const evidence=[];
  for(let t of textLines){
   if(t.confidence<75||!/[a-z]{3}/i.test(t.label)||t.box.h<9)continue;
   const b=t.box,edge=Math.max(3,b.h*.045),ring=[],step=Math.max(2,Math.floor(b.h/16));
   for(let x=b.x;x<b.x+b.w;x+=step)for(let y of [b.y-edge,b.y+b.h+edge]){let c=at(im,x,y);if(c)ring.push(c)}
   for(let y=b.y;y<b.y+b.h;y+=step)for(let x of [b.x-edge,b.x+b.w+edge]){let c=at(im,x,y);if(c)ring.push(c)}
   const bins=(cs,q=12)=>{let m=new Map();for(let c of cs){let k=c.map(x=>Math.round(x/q)).join(','),v=m.get(k)||{n:0,c};v.n++;m.set(k,v)}return [...m.values()].sort((a,b)=>b.n-a.n)};
   let bg=bins(ring)[0];if(!bg||bg.n/ring.length<.87)continue;
   // Estimate the opaque glyph endpoint from native pixels, not the most
   // frequent edge shade. Repeated exact endpoint colors are stronger than
   // anti-aliased mixtures; weak evidence stays unscored.
   const fg=solidEndpoint(b,bg.c);
   if(!fg)continue;
   const largest=Math.max(...textLines.map(q=>q.box.h)),eyebrow=t.label===t.label.toUpperCase()&&t.label.length<=65&&b.h<largest*.55;
   const isCTA=/^(?:start|learn|try|get|book|see|sign|join|explore|contact|request|read|watch|discover|build)\b/i.test(t.label)&&t.label.length<40;
   const color=fg.color, chromatic=Math.max(...color)-Math.min(...color)>45;
   const badColor=chromatic&&!isCTA&&!(eyebrow&&delta(color,rgb('#146EF5'))<24);
   const ratio=contrast(hex(color),hex(bg.c)),target=isCTA||b.h<largest*.55?4.5:3;
   evidence.push({t,badColor,ratio,target,colors:badColor?[hex(color)]:[],bg:hex(bg.c)});

  }
  const bad=evidence.filter(q=>q.badColor),low=evidence.filter(q=>q.ratio<q.target);
  if(bad.length&&r.find(q=>q.id==='text')?.status!=='fail')set(r,'text','fail',bad.length+' OCR text '+(bad.length===1?'region has':'regions have')+' sampled chromatic glyph colors: '+bad.slice(0,3).map(q=>'“'+q.t.label.slice(0,35)+'” '+q.colors.join('/')).join(' · ')+'.','Verify visible heading and body colors; neutral copy is the default and short blue editorial eyebrows are a documented exception.','OCR region + dominant pixel clusters; color attribution is estimated',bad.map(q=>q.t.box));
  if(low.length&&r.find(q=>q.id==='contrast')?.status!=='fail')set(r,'contrast',low.some(q=>q.ratio<q.target*.82)?'fail':'review',low.length+' OCR text '+(low.length===1?'region appears':'regions appear')+' low contrast on a uniform background: '+low.slice(0,3).map(q=>'“'+q.t.label.slice(0,35)+'” '+q.ratio.toFixed(2)+':1').join(' · ')+'.','Improve foreground/background contrast; check the original artwork.','OCR text regions + sampled dominant colors; estimated',low.map(q=>q.t.box));
 }
 // Recover a text-like low-contrast band even when OCR cannot read it.
 // Require neutral, flat page background; repeated separated glyph columns;
 // exclude high-contrast glyph cores (antialias edges are not text color).
 if(!items.length&&r.find(q=>q.id==='contrast')?.status!=='fail'){
  const bg=at(im,Math.round(W*.025),Math.round(H*.025));
  if(bg&&Math.max(...bg)-Math.min(...bg)<12&&(Math.max(...bg)<35||Math.min(...bg)>235)){
   const lumCache=new Map(),classify=c=>{if(!c||Math.max(...c)-Math.min(...c)>10||delta(c,bg)<25)return 0;const k=c[0];if(!lumCache.has(k))lumCache.set(k,contrast(hex(c),hex(bg)));return lumCache.get(k)<4.45?1:2};
   const row=[];for(let y=Math.round(H*.09);y<H*.72;y++){let xs=[];for(let x=Math.round(W*.025);x<W*.92;x++){if(classify(at(im,x,y))===1)xs.push(x)}if(xs.length>=5)row.push({y,l:xs[0],r:xs.at(-1)})}
   const bands=[];for(let q of row){let g=bands.at(-1);if(g&&q.y-g.b<=2){g.b=q.y;g.l=Math.min(g.l,q.l);g.r=Math.max(g.r,q.r)}else bands.push({t:q.y,b:q.y,l:q.l,r:q.r})}
   const found=[];for(let q of bands){let h=q.b-q.t+1,w=q.r-q.l+1;if(h<5||h>Math.min(W,H)*.065||w<h*4||w>W*.92)continue;let cols=[],hi=0,lo=0,hist=new Map();
    for(let x=q.l;x<=q.r;x++){let ink=0;for(let y=q.t;y<=q.b;y++){let c=at(im,x,y),k=classify(c);if(k===1){ink++;lo++;let n=c[0];hist.set(n,(hist.get(n)||0)+1)}else if(k===2)hi++}cols.push(ink>0)}
    let runs=cols.reduce((n,c,i)=>n+(c&&(i===0||!cols[i-1])?1:0),0);if(runs<6||hi>Math.max(4,lo*.05)||lo<30||lo/(w*h)>.55)continue;
    let endpoint=[...hist].filter(([k,n])=>n>=Math.max(5,lo*.025)).sort((a,b)=>contrast(hex([b[0],b[0],b[0]]),hex(bg))-contrast(hex([a[0],a[0],a[0]]),hex(bg)))[0];if(!endpoint)continue;
    let ratio=contrast(hex([endpoint[0],endpoint[0],endpoint[0]]),hex(bg));if(ratio<4.4)found.push({ratio,box:{x:q.l,y:q.t,w,h}});
   }
   if(found.length)set(r,'contrast','review','Text-like neutral glyph bands with estimated contrast '+found.map(q=>q.ratio.toFixed(2)+':1').join(', ')+'; OCR could not reliably recover the text.','Verify body text contrast against the 4.5:1 accessibility threshold.','Uniform raster background and separated neutral glyph-like ink; human verification required',found.map(q=>q.box));
  }
 }
 // Logo treatments are distinct from allowable shading in illustration.
 // Compare outer-edge color profiles to a uniform remote background and detect
 // secondary solid color associated with OCR wordmark glyphs. Avoid calling a
 // complex photo or a normal antialias edge a logo effect.
 function edgeSamples(b,side,f){
  let d=Math.max(2,b.h*f),arr=[],count=44;
  for(let j=0;j<count;j++){let u=(j+.5)/count,x,y;
   if(side==='top'||side==='bottom'){x=b.x+b.w*u;y=side==='top'?b.y-d:b.y+b.h+d}
   else{x=side==='left'?b.x-d:b.x+b.w+d;y=b.y+b.h*u}
   let p=at(im,x,y);if(p)arr.push(p)
  }return arr
 }
 const avgColor=cs=>cs.length?[0,1,2].map(k=>cs.reduce((s,q)=>s+q[k],0)/cs.length):null;
 function haloEvidence(b,skipRight=false){
  let hits=[];
  for(let side of ['top','left','bottom','right']){
   if(skipRight&&side==='right')continue;
   let far=edgeSamples(b,side,.40),near=edgeSamples(b,side,.055),mid=edgeSamples(b,side,.19);
   if(far.length<30||near.length<30||mid.length<30)continue;
   let base=avgColor(far);if(far.filter(q=>delta(q,base)<15).length/far.length<.85)continue;
   let n=near.map(q=>delta(q,base)),m=mid.map(q=>delta(q,base)),nMean=n.reduce((s,v)=>s+v,0)/n.length,mMean=m.reduce((s,v)=>s+v,0)/m.length;
   if(n.filter(v=>v>23).length/n.length>.55&&nMean>30&&mMean>9&&nMean>mMean*1.42&&nMean-mMean>11)hits.push(side)
  }return hits
 }
 function wordShadow(b){
  const ring=[...edgeSamples(b,'top',.12),...edgeSamples(b,'bottom',.12),...edgeSamples(b,'left',.12),...edgeSamples(b,'right',.12)];
  let bg=avgColor(ring);if(!bg||ring.length<100||Math.max(...bg)-Math.min(...bg)>22||ring.filter(q=>delta(q,bg)<18).length/ring.length<.88)return null;
  let fg=0,secondary=0,adjacent=0,n=0,step=Math.max(1,Math.round(b.h/75)),offset=Math.max(3,Math.round(b.h*.045)),colors=[];
  for(let y=b.y;y<b.y+b.h;y+=step)for(let x=b.x;x<b.x+b.w;x+=step){
   let c=at(im,x,y);if(!c)continue;n++;
   const neutralInk=p=>p&&Math.max(...p)-Math.min(...p)<28&&delta(p,bg)>130;
   if(neutralInk(c)){fg++;continue}
   if(Math.max(...c)-Math.min(...c)<35||delta(c,bg)<40)continue;
   secondary++;colors.push(c);
   if([[0,-offset],[-offset,0],[-offset,-offset],[0,offset],[offset,0],[offset,offset]].some(([dx,dy])=>neutralInk(at(im,x+dx,y+dy))))adjacent++;
  }
  if(fg/n>.12&&secondary/n>.055&&adjacent/Math.max(1,secondary)>.24){let c=avgColor(colors);return {share:secondary/n,color:hex(c)}}
  return null
 }
 // A verified lockup embedded in the baseline of adjacent prose is a hard fail.
 const logoCandidates=asset.logoFindings||[];
 let violations=[],logoBoxes=[],effects=[],effectBoxes=[],proportions=[],proportionBoxes=[];
 const addLogo=(message,b)=>{violations.push(message);if(b)logoBoxes.push(b)};
 for(let c of logoCandidates){
  if(!c.rotated&&!c.distorted&&c.score>.94){
   const mark={x:c.box.x,y:c.box.y,w:c.verified?c.h*1.594:c.box.w,h:c.box.h},halo=haloEvidence(mark,c.verified);
   if(halo.length>=2){effects.push('Glowing or feathered halo around the W symbol: gradual fade beyond '+halo.join(' and ')+' edges.');effectBoxes.push(mark)}
  }
  if(c.distorted)addLogo('Reference W has distorted proportions ('+c.ratio.toFixed(2)+':1 instead of approximately 1.59:1).',c.box);
  if(c.rotated){
   addLogo('Reference W is rotated about '+Math.abs(c.angle)+'°.',c.box);
   // Rotation can be found from the saturated core even when a pale blur
   // has extended the colored component beyond the logo. Check directional
   // fade well outside its core; ordinary antialiasing cannot reach this far.
   if(c.kind==='blue'&&c.score>.92){
    let near=edgeSamples(c.box,'bottom',.10),mid=edgeSamples(c.box,'bottom',.24),far=edgeSamples(c.box,'bottom',.65);
    const tint=q=>q[2]-q[0]>15&&q[2]>180&&q[0]>70,share=a=>a.filter(tint).length/Math.max(1,a.length);
    const strength=a=>a.reduce((n,q)=>n+Math.max(0,q[2]-q[0]),0)/Math.max(1,a.length);
    if(near.length>=30&&mid.length>=30&&far.length>=30&&far.filter(q=>Math.min(...q)>235).length/far.length>.88&&share(near)>.55&&share(mid)>.35&&share(far)<.12&&strength(near)>strength(mid)*1.35&&strength(mid)>strength(far)+10){effects.push('Diffuse blue shadow extends below the rotated W core and fades into the light background.');effectBoxes.push({...c.box,h:c.box.h*1.55})}
   }
  }
  if(!c.verified)continue;
  let b=c.box,inline=ocr.filter(t=>t.confidence>=70&&/[a-z]{2}/i.test(t.label)&&!/^webflow$/i.test(t.label.trim())&&t.box.h>b.h*.45&&t.box.h<b.h*1.65&&Math.min(b.y+b.h,t.box.y+t.box.h)-Math.max(b.y,t.box.y)>Math.min(b.h,t.box.h)*.5&&(t.box.x<b.x-b.h*.42&&t.box.x+t.box.w>=b.x-b.h*.9||t.box.x+t.box.w>b.x+b.w+b.h*.42&&t.box.x<=b.x+b.w+b.h*.9)&&!isLogoText(t));
  if(inline.length){const q=inline[0],prefix=/^.{0,5}Webflow\s+[A-Z]/.test(q.label)&&q.box.x>=b.x-b.h*.25;if(!prefix&&W/H<3)addLogo('Logo is used inline in a copy sentence (“'+q.label.slice(0,55)+'”).',union([b,q.box]));else if(r.find(z=>z.id==='logo')?.status!=='fail'&&!r.find(z=>z.id==='logo')?.evidence?.includes('stretched'))set(r,'logo','review','Logo next to a separate text block; verify it is not inserted into a sentence.','Keep the logo separate from copy.','OCR line merges adjacent elements; not proof of misuse',[union([b,q.box])]);}
 }
 for(let t of ocr.filter(t=>t.confidence>=75&&/^webflow$/i.test(t.label.trim())&&t.box.y<H*.40&&t.box.h>H*.02)){
  let b=t.box,near=logoCandidates.some(c=>!c.distorted&&!c.rotated&&Math.abs(c.box.y+b.h*.0-b.y)<Math.max(c.box.h,b.h)*.6&&c.box.x<b.x&&b.x-c.box.x<c.box.h*3);
  // Check for an unusually abrupt horizontal truncation of the recognized wordmark.
  // Sample its last visible row against the local background; a rounded official wordmark has
  // only isolated stroke tips at the extreme baseline, unlike a broad crop across glyphs.
  const shadow=wordShadow(b),bg=at(im,b.x+b.w*.5,b.y+b.h+Math.max(3,b.h*.06));
  if(bg&&!shadow){
   let rows=[],dx=Math.max(1,Math.round(b.w/400));
   for(let y=Math.max(0,Math.floor(b.y));y<Math.min(H,Math.ceil(b.y+b.h+b.h*.06));y++){
    let ink=0,n=0;for(let x=b.x;x<b.x+b.w;x+=dx){let c=at(im,x,y);if(!c)continue;n++;if(delta(c,bg)>90)ink++}rows.push({y,ratio:ink/Math.max(1,n)});
   }
   const last=rows.filter(q=>q.ratio>.018).at(-1);
   if(last&&last.ratio>.30&&last.y>=b.y+b.h*.84&&last.y<H-2&&rows.some(q=>q.y>last.y&&q.ratio<.018)&&(near||b.y+b.h>H-b.h*.15)&&b.y+b.h>H-b.h*.15){const old=r.find(q=>q.id==='logo');if(old?.status!=='fail')set(r,'logo','review','Wordmark has a possible abrupt lower cutoff near the artwork edge; inspect the complete lockup.','Verify cropping against the official logo.','Raster baseline alone is insufficient to confirm clipping',[b]);}
  }
  if(shadow){effects.push('Secondary '+shadow.color+' shadow/glow color overlaps the neutral wordmark strokes ('+Math.round(shadow.share*100)+'% of the OCR region).');effectBoxes.push(b)}
  // Measure the separate glyph and W geometry, regardless of whether they
  // are aligned properly or stacked. The standard wordmark is ~80% of W height.
  let companion=logoCandidates.find(c=>!c.distorted&&!c.rotated&&c.score>.94&&((c.box.x<b.x&&Math.abs(c.box.y-b.y)<c.h*.55&&b.x-c.box.x<c.h*2.5)||(!c.verified&&c.box.y+c.box.h<=b.y+b.h*.15&&b.y-c.box.y-c.box.h<c.box.h*.8&&Math.abs(c.box.x+c.box.w/2-b.x-b.w/2)<b.w*.4)));
  if(companion&&!companion.verified&&companion.h>=26){
   const mh=companion.h,mw=companion.verified?mh*1.594:companion.box.w,hr=b.h/mh,wr=b.w/mw;
   if(Math.abs(hr-.8)>.085||Math.abs(wr-2.60)>.32){proportions.push('Wordmark height '+Math.round(hr*100)+'% of W height (reference approximately 80%); wordmark width '+wr.toFixed(2)+'× W width (reference approximately 2.6×).');proportionBoxes.push(union([companion.box,b]))}
  }
  if(near||asset.vectorLogoMatches?.length)continue;
  let stacked=logoCandidates.find(c=>!c.verified&&c.box.y+c.box.h<=b.y+b.h*.15&&b.y-c.box.y-c.box.h<c.box.h*.8&&Math.abs(c.box.x+c.box.w/2-b.x-b.w/2)<b.w*.4);
  if(stacked){addLogo('W symbol and wordmark are stacked; the official horizontal lockup is altered.',union([stacked.box,b]));continue}
  // Empty, uniform background in the expected symbol location, or not enough
  // room at the edge to fit the mark, proves the complete horizontal lockup is absent.
  let expectedW=b.h*2,expectedGap=b.h*.22,left=b.x-expectedGap-expectedW,colors=[];
  for(let y=b.y-b.h*.08;y<b.y+b.h*1.08;y+=Math.max(2,b.h/10))for(let x=Math.max(0,left);x<b.x-expectedGap;x+=Math.max(2,b.h/10)){let c=at(im,x,y);if(c)colors.push(c)}
  let common=new Map();for(let c of colors){let key=c.map(x=>Math.round(x/12)).join(','),q=common.get(key)||0;common.set(key,q+1)}
  let uniform=colors.length&&Math.max(...common.values())/colors.length>.92;
  if(Math.min(b.x,b.y,W-b.x-b.w,H-b.y-b.h)<b.h*.8)set(r,'clear','fail','The recognized wordmark is very close to the artwork edge; there is insufficient room for the full lockup and its clearspace.','Move the complete lockup inward and preserve about one W-height of room.','OCR wordmark bounds; estimated clearance',[b]);
  if(uniform||left<0&&b.x<W*.10)addLogo('Recognizable standalone wordmark lacks the required W symbol'+(left<0?'; the complete lockup cannot fit at this position and is missing or cropped.':'.'),b);
  else if(!logoCandidates.length)set(r,'logo','review','Recognizable wordmark, but the full W symbol/lockup could not be verified.','Inspect the original logo source for cropping, distortion or a missing icon.','OCR wordmark and reference shape search',[b]);
 }
 if(!logoCandidates.length&&!vectorLogos.length)for(let t of ocr.filter(t=>t.confidence>=75&&/^webflow\b/i.test(t.label.trim())&&t.box.y<H*.35)){
  let b=t.box,ring=[],left=b.x-b.h*2.6,right=b.x-b.h*.2;
  for(let y=b.y-b.h*.1;y<b.y+b.h*1.1;y+=Math.max(1,b.h/12))for(let x=Math.max(0,left);x<right;x+=Math.max(1,b.h/12)){let q=at(im,x,y);if(q)ring.push(q)}
  const bg=ring[0];if(ring.length>20&&bg&&Math.max(...bg)-Math.min(...bg)>65&&ring.filter(q=>delta(q,bg)<15).length/ring.length>.94)set(r,'logo','review','Recognized Webflow wordmark on a colored field, but expected W region is uniformly colored and the mark is not visible. Check logo variant or missing mark.','Use the complete appropriate monochrome/reversed lockup.','OCR wordmark and uniform expected symbol region; verify source',[{x:Math.max(0,left),y:b.y,w:b.w+b.x-Math.max(0,left),h:b.h}]);
 }
 // Compare visible wordmark extents with the official normalized lockup.
 // PDF vector outlines establish expected bounds, but clipping can still hide
 // glyphs without changing the paths. On PNGs use a uniform backdrop and
 // adequate native resolution; marginal evidence goes to review.
 for(let c of logoCandidates.filter(c=>!c.rotated&&!c.distorted&&c.score>.95&&c.h>=24)){
  const v=vectorLogos.find(v=>intersect(v.mark,c.box)>area(v.mark)*.7),mark=v?.mark||{x:c.box.x,y:c.box.y,w:c.verified?c.box.w/3.742:c.box.w,h:c.h};
  const bx=mark.x+mark.w*1.025,by=mark.y-mark.h*.08,ex=mark.x+mark.w*3.9,ey=mark.y+mark.h*1.08;
  if(ex>W||by<0||ey>H)continue;
  const bg=c.backHex?rgb(c.backHex):at(im,mark.x+mark.w*2.2,by), fg=c.wordHex?rgb(c.wordHex):bg&&Math.max(...bg)<110?[255,255,255]:[8,8,8];
  if(!bg||delta(bg,fg)<110)continue;let l=Infinity,t=Infinity,rr=-Infinity,bb=-Infinity,n=0;
  for(let y=Math.ceil(by);y<ey;y++)for(let x=Math.ceil(bx);x<ex;x++){let p=at(im,x,y);if(p&&delta(p,fg)<30){l=Math.min(l,x);t=Math.min(t,y);rr=Math.max(rr,x);bb=Math.max(bb,y);n++}}
  if(n<40||!Number.isFinite(l))continue;let wb={x:l,y:t,w:rr-l+1,h:bb-t+1},expected=v?.word||{x:mark.x+mark.w*1.125,y:mark.y+mark.h*.1,w:mark.w*2.617,h:mark.h*.806},dw=(expected.w-wb.w)/expected.w,dh=(expected.h-wb.h)/expected.h;
  if(Math.abs(l-expected.x)>mark.h*.22||Math.abs(t-expected.y)>mark.h*.25)continue;
  const fullRatio=(rr+1-mark.x)/mark.h,markRatio=mark.w/mark.h,fullStretch=fullRatio/(1080/180.027)-1;
  if(c.verified&&c.wordConfidence>.65&&c.h>=28&&Math.abs(fullStretch)>.055&&Math.abs(markRatio/1.603-1)>.03&&Math.sign(fullStretch)===Math.sign(markRatio/1.603-1)&&Math.abs(wb.w/mark.w/2.617-1)<.08)
   addLogo('Complete lockup is '+(fullStretch<0?'compressed':'stretched')+' horizontally about '+Math.round(Math.abs(fullStretch)*100)+'% relative to the official proportions; both symbol and wordmark corroborate the transform.',union([mark,wb]));

  if(dw>.12&&dh>.10&&!c.verified&&wb.h/mark.h<.74&&wb.w/mark.w<2.35){proportions.push('Visible wordmark is '+Math.round(wb.h/mark.h*100)+'% of W height and '+(wb.w/mark.w).toFixed(2)+'× W width; reference ≈80% and 2.6×.');proportionBoxes.push(union([mark,wb]));}
  else if(dw>.045&&dw<.20&&Math.abs(dh)<.16&&c.verified&&c.wordConfidence<.87&&expected.x+expected.w-(rr+1)>Math.max(2,mark.h*.13)){
   let ob=union([mark,expected]),ev='Visible wordmark ends '+Math.round(expected.x+expected.w-rr-1)+' px before the expected reference edge; possible trailing-edge crop.';
   if(v?.word&&dw>.05)addLogo(ev,ob);else if(r.find(z=>z.id==='logo')?.status!=='fail')set(r,'logo','review',ev,'Compare the trailing wordmark against the official asset.','Reference-normalized visible glyph extent; verify clipping',[ob]);
  }
 }
 if(effects.length)set(r,'logoEffects','fail',effects.join(' '),'Remove glows, drop shadows and other decorative treatments from the logo. Keep the official flat asset unchanged; illustration shading is allowed.','Localized logo-edge fade and secondary glyph-adjacent colors',effectBoxes);
 if(proportions.length)set(r,'logoProportions','fail',proportions.join(' '),'Use the complete official lockup; do not independently resize the mark or wordmark.','Reference W bounds and recognized wordmark geometry',proportionBoxes);
 if(violations.length){const old=r.find(q=>q.id==='logo');if(old?.status==='fail'&&!violations.includes(old.evidence)){violations.unshift(old.evidence);logoBoxes.push(...(old.boxes||[]))}set(r,'logo','fail',violations.join(' '),'In brand-owned assets use the complete unmodified horizontal logo, never crop, stretch, rotate, stack or insert it into a sentence.','High-confidence reference shape and OCR layout geometry',logoBoxes)}
 // Distinct intentional flat graphic colors, including the logo, count toward one accent.
 // Avoid elevating photographic pixel-family matches by themselves.
 const flatColors=[];
 for(let [family,token] of PALETTE){
  let total=0,stable=0,step=Math.max(2,Math.round(Math.min(W,H)/360)),tc=rgb(token);
  for(let y=step;y<H-step;y+=step)for(let x=step;x<W-step;x+=step){let col=at(im,x,y);if(!col||delta(col,tc)>24)continue;total++;let neighbor=at(im,x+step,y);if(neighbor&&delta(col,neighbor)<10)stable++}
  let share=stable/((W/step)*(H/step));if(share>=.0026&&stable/Math.max(1,total)>.72)flatColors.push({family,share});
 }
 // Small deliberate swatches count even below global area threshold.
 for(let [family,token] of PALETTE){
  if(flatColors.some(q=>q.family===family))continue;
  let ref=rgb(token),vec=paths.find(p=>p.color===token&&p.b.w>=3&&p.b.h>=3&&area(p.b)>16&&area(p.b)<W*H*.015);
  if(vec){flatColors.push({family,share:area(vec.b)/(W*H),box:vec.b});continue}
  if(pdf?.images||pdf?.shading)continue;
  // A connected solid swatch of at least 12 native pixels, with a uniform
  // surrounding field, avoids incidental antialias edges and photo noise.
  const w=W,h=H,mark=new Uint8Array(w*h),seen=new Uint8Array(w*h);
  for(let k=0;k<mark.length;k++){let j=k*4;mark[k]=im.data[j+3]>235&&Math.abs(im.data[j]-ref[0])<=2&&Math.abs(im.data[j+1]-ref[1])<=2&&Math.abs(im.data[j+2]-ref[2])<=2?1:0}
  for(let k=0;k<mark.length;k++){if(!mark[k]||seen[k])continue;let q=[k],l=w,t=h,rr=0,bb=0;seen[k]=1;
   for(let i=0;i<q.length;i++){let a=q[i],x=a%w,y=Math.floor(a/w);l=Math.min(l,x);rr=Math.max(rr,x);t=Math.min(t,y);bb=Math.max(bb,y);for(let j of [x>0?a-1:-1,x<w-1?a+1:-1,y>0?a-w:-1,y<h-1?a+w:-1])if(j>=0&&mark[j]&&!seen[j]){seen[j]=1;q.push(j)}}
   let bw=rr-l+1,bh=bb-t+1;if(q.length<12||bw<4||bh<4||q.length/(bw*bh)<.47||bw/bh<.4||bw/bh>2.5||q.length>W*H*.003)continue;
   let ring=[[l-3,t-3],[rr+3,t-3],[l-3,bb+3],[rr+3,bb+3],[l-3,(t+bb)/2],[rr+3,(t+bb)/2]].map(([x,y])=>at(im,x,y));if(ring.some(x=>!x)||ring.some(x=>delta(x,ring[0])>12))continue;
   flatColors.push({family,share:q.length/(W*H),box:{x:l,y:t,w:bw,h:bh}});break
  }
 }
 const logoBlue=logoCandidates.some(c=>c.kind==='blue'&&(c.verified||c.distorted||c.rotated||c.score>=.96))||(asset.vectorLogoMatches||[]).some(c=>colorClass(rgb(c.color))==='Blue');
 if(logoBlue&&!flatColors.some(x=>x.family==='Blue'))flatColors.push({family:'Blue',share:0,logo:true});
 if(flatColors.length>1)set(r,'accent','fail','Multiple deliberate accent colors: '+flatColors.map(c=>c.family+(c.logo?' (logo)': ' '+(c.share*100).toFixed(c.share<.001?3:1)+'%')).join(' · ')+'. The logo color counts; only one accent is allowed.','Use black, white and exactly one approved accent; when another accent is chosen, use an appropriate monochrome logo.','Flat token-color regions and reference logo evidence',flatColors.flatMap(c=>c.box?[c.box]:pixelReport.clusters(c.family)).slice(0,8));
 // Smooth full-bleed, chromatic gradient background: compare four outer
 // strips away from text. A continuous transition across all four edges is
 // stronger evidence than color variation in photos or textured illustrations.
 const edgeLines=[...([.025,.975].map(f=>Array.from({length:31},(_,i)=>at(im,W*f,H*(.025+.95*i/30))))),...([.025,.975].map(f=>Array.from({length:31},(_,i)=>at(im,W*(.025+.95*i/30),H*f))))];
 const isSmooth=line=>line.every(c=>c)&&Math.max(...line.map(c=>Math.max(...c)-Math.min(...c)))>18&&delta(line[0],line.at(-1))>35&&line.slice(1).every((c,i)=>delta(c,line[i])<15);
 const smooth=edgeLines.filter(isSmooth),parallel=[[edgeLines[0],edgeLines[1]],[edgeLines[2],edgeLines[3]]].some(([a,b])=>isSmooth(a)&&isSmooth(b)&&a.filter((c,i)=>delta(c,b[i])<23).length/a.length>.85);
 if((smooth.length>=3||parallel)&&r.find(x=>x.id==='gradients')?.status!=='fail')set(r,'gradients','fail','Continuous chromatic transitions across matching outer edges indicate a full-bleed gradient fill.','Replace the gradient graphic background with an approved flat single-color fill; photographic lighting is not penalized.','Continuous pixel-color transitions on unobstructed outer strips',[{x:0,y:0,w:W,h:H}]);
 const marginHits=textLines.filter(t=>!(items.length&&pageLogos.some(q=>intersect(q.box,t.box)>area(q.box)*.25))&&Math.min(t.box.x,t.box.y,W-t.box.x-t.box.w,H-t.box.y-t.box.h)<safe);
 if(marginHits.length){
  const clip=marginHits.filter(t=>Math.min(t.box.x,t.box.y,W-t.box.x-t.box.w,H-t.box.y-t.box.h)<3);
  set(r,'margin','fail',marginHits.length+' OCR text line(s) enter the '+Math.round(safe/Math.min(W,H)*100)+'% safe inset'+(clip.length?'; '+clip.length+' reach the page boundary and may be clipped':'')+'. Example: “'+marginHits[0].label.slice(0,75)+'”.','Move text inside the inset on all sides. Only background art may bleed.','Inspector text-safe policy; raster OCR text geometry (not source fonts)',marginHits.map(t=>t.box).slice(0,12))
 }
 let hierarchy=[],largest=Math.max(0,...items.map(t=>t.size||0));
 for(let a of items.filter(t=>t.box&&t.size>=largest*.7))for(let b of items.filter(t=>t.box&&t.size<a.size*.7)){
  let gap=b.box.y-a.box.y-a.box.h;
  if(gap>=-a.box.h*.12&&gap<a.box.h*.25&&Math.min(a.box.x+a.box.w,b.box.x+b.box.w)>Math.max(a.box.x,b.box.x))hierarchy.push(a.box,b.box)
 }
 for(let a of textLines.filter(t=>t.box.h>Math.max(...textLines.map(q=>q.box.h))*.7))for(let b of textLines.filter(t=>t.box.h<a.box.h*.58)){
  let gap=b.box.y-a.box.y-a.box.h,hgap=Math.max(b.box.x-a.box.x-a.box.w,a.box.x-b.box.x-b.box.w,0);
  if(gap>=-a.box.h*.15&&gap<a.box.h*.4&&hgap<a.box.h*.3)hierarchy.push(a.box,b.box)
 }
 set(r,'hierarchy','review',hierarchy.length?'Heading and smaller copy appear crowded; inspect the annotated gap.':'Verify headline-to-body spacing, alignment, visual hierarchy and consistent grouping'+(items.length<3?'; much of the copy is flattened.':'.'),'Maintain a deliberate gap between heading, eyebrow and body; avoid touching or crowded type.','General design-quality review; source text geometry where available',hierarchy.slice(0,8));
 // Thin repeated dark runs at a page boundary are a useful clipping candidate,
 // but full-bleed photography or artwork may produce the same pattern.
 let edge=[];
 for(let side of ['right','left']){let rows=[],x=side==='right'?W-2:1;for(let y=Math.round(H*.08);y<H*.92;y++){
  let c=at(im,x,y),inside=at(im,side==='right'?x-8:x+8,y);if(c&&inside&&Math.max(...c)<95&&Math.max(...inside)<150)rows.push(y)
 }let groups=[];for(let y of rows){let g=groups.at(-1);if(g&&y===g[1]+1)g[1]=y;else groups.push([y,y])}
 let narrow=groups.filter(([a,b])=>b-a>=1&&b-a<=H*.012);if(narrow.length>=3)edge.push({x:side==='right'?W-W*.08:0,y:narrow[0][0],w:W*.08,h:narrow.at(-1)[1]-narrow[0][0]+1})}
 if(edge.length)set(r,'edgeInk','review','Repeated narrow ink runs touch a left or right page edge; possible clipped text.','Inspect the edge; text must stay inside the text-safe inset, while background artwork may bleed.','Raster edge signal, not OCR',edge);
 // Layered images painted later than the main image can cover protected content.
 let front=images.slice(1).filter(x=>area(x.b)>W*H*.018&&area(x.b)<W*H*.75);
 if(front.length){
  let logoBoxes=[...(asset.vectorLogoMatches||[]).map(x=>x.box),...(asset.logoFindings||[]).map(x=>x.box)];
  // A damaged lockup may only yield the W: estimate the wordmark's expected footprint for review.
  for(let q of asset.logoFindings||[])if(!q.verified)logoBoxes.push({...q.box,w:q.box.h*5.97});
  let textHits=textLines.filter(t=>front.some(x=>intersect(x.b,t.box)>area(t.box)*.15)),logoHits=logoBoxes.filter(t=>front.some(x=>intersect(x.b,t)>area(t)*.08));
  set(r,'obstruction','review','Separate foreground image layer(s) cross the composition'+(textHits.length?'; intersects '+textHits.length+' OCR text '+(textHits.length===1?'region':'regions'):'')+(logoHits.length?'; intersects the logo or expected lockup footprint':'')+'. Verify actual obstruction.','Move foreground art away from protected content; check legibility and logo clearance.','PDF image stacking and bounding regions; transparent bounds may overstate overlap',[...logoHits,...textHits.map(t=>t.box),...front.map(x=>x.b)].slice(0,14))
 }
 else set(r,'obstruction','review','Check for artwork over text, logos or calls to action.','Keep protected content legible and unobstructed; intentional backgrounds may sit behind text.','Creative review; image bounds alone cannot prove occlusion');
 // On flattened art, a flat colored band abruptly interrupting a short
 // headline and extending into the next headline's column is a review cue.
 if(!items.length){const big=Math.max(0,...textLines.map(t=>t.box.h)),heads=textLines.filter(t=>t.box.h>=big*.65).sort((a,b)=>a.box.y-b.box.y);
  for(let i=0;i<heads.length-1;i++){let a=heads[i].box,b=heads[i+1].box;if(Math.abs(a.x-b.x)>W*.025||b.y-a.y>big*1.7||a.w>b.w*.75)continue;let cy=Math.round(a.y+a.h*.55),start=Math.ceil(a.x+a.w+2),end=Math.min(W-1,Math.floor(b.x+b.w));
   for(let x=start;x<end;x+=2){let c=at(im,x,cy);if(!c||Math.max(...c)-Math.min(...c)<80)continue;let rr=x;while(rr<end&&delta(at(im,rr,cy),c)<14)rr++;if(rr-x<a.h*.8)continue;
    let xx=Math.round((x+rr)/2),top=cy,bot=cy;while(top>0&&delta(at(im,xx,top-1),c)<14)top--;while(bot<H-1&&delta(at(im,xx,bot+1),c)<14)bot++;
    if(bot-top>a.h*.45&&top<a.y+a.h*.8&&bot>a.y+a.h*.4&&top>a.y-a.h*.5&&bot<a.y+a.h*1.4){set(r,'obstruction','review','Flat graphic crosses the headline line and may obscure missing letters. Inspect the marked region.','Keep foreground graphics off protected text.','Raster OCR truncation and adjacent flat color band',[a,{x,y:top,w:rr-x,h:bot-top+1}]);break}
   }
  }
 }
 // Verify foreground vector fills drawn after text and intersecting glyph
 // geometry. Restrict to substantial overlapping regions with matching
 // rendered fill pixels, avoiding text's own background and tiny edges.
 if(items.length){const overlaps=[];
  for(let t of items.filter(t=>t.box&&Number.isFinite(t.operatorIndex)))for(let p of paths.filter(p=>p.index>t.operatorIndex&&p.color&&p.b.w>t.box.h*.5&&p.b.h>t.box.h*.20)){
   let b=t.box,ov=intersect(b,p.b)/area(b);if(ov<.06||ov>.95||p.b.w>W*.9||p.b.h>H*.8)continue;
   let l=Math.max(b.x,p.b.x),top=Math.max(b.y,p.b.y),rr=Math.min(b.x+b.w,p.b.x+p.b.w),bb=Math.min(b.y+b.h,p.b.y+p.b.h),n=0,hit=0,fg=rgb(p.color);
   for(let y=top+1;y<bb-1;y+=Math.max(1,(bb-top)/10))for(let x=l+1;x<rr-1;x+=Math.max(1,(rr-l)/12)){let q=at(im,x,y);if(q){n++;if(delta(q,fg)<13)hit++}}
   if(n>=12&&hit/n>.72)overlaps.push({t,p,ov});
  }
  if(overlaps.length)set(r,'obstruction','review',overlaps.length+' foreground vector fill(s) overlap text drawn earlier; “'+overlaps[0].t.label+'” has '+Math.round(overlaps[0].ov*100)+'% bounding-box overlap.','Move foreground graphics away from copy; inspect the visible glyphs.','PDF paint order, source text bounds and visible fill samples',overlaps.flatMap(q=>[q.t.box,q.p.b]).slice(0,10));
 }
 // Raster CTA candidates: detect small filled controls with a contrasting
 // central, text-like cluster. No need for a successfully OCR'd button label.
 function rasterButtons(){
  const scale=Math.min(1,480/Math.max(W,H)),w=Math.round(W*scale),h=Math.round(H*scale),cv=document.createElement('canvas');cv.width=w;cv.height=h;let g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(canvas,0,0,w,h);let data=g.getImageData(0,0,w,h).data;
  const tokens=[['Black','#080808'],['White','#FFFFFF'],...PALETTE],out=[],size=w*h;
  const atp=(x,y)=>{let j=(y*w+x)*4;return [data[j],data[j+1],data[j+2]]};
  for(let [name,token] of tokens){
   let ref=rgb(token),m=new Uint8Array(size),seen=new Uint8Array(size),q=new Int32Array(size);
   for(let i=0;i<size;i++){let j=i*4;if(data[j+3]>235&&Math.hypot(data[j]-ref[0],data[j+1]-ref[1],data[j+2]-ref[2])<30)m[i]=1}
   for(let i=0;i<size;i++){if(!m[i]||seen[i])continue;let l=w,r=0,t=h,b=0,head=0,tail=1;q[0]=i;seen[i]=1;
    while(head<tail){let j=q[head++],x=j%w,y=Math.floor(j/w);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);for(let k of [x>0?j-1:-1,x<w-1?j+1:-1,y>0?j-w:-1,y<h-1?j+w:-1])if(k>=0&&m[k]&&!seen[k]){seen[k]=1;q[tail++]=k}}
    const bw=r-l+1,bh=b-t+1,ratio=bw/bh;
    if(bw<w*.115||bw>w*.70||bh<h*.035||bh>h*.30||ratio<1.8||ratio>10||t<h*.19||tail/bw/bh<.54||tail/bw/bh>.98)continue;
    // Require one central text-like strip: multiple alternating strokes,
    // and no large non-fill holes or image texture near the candidate boundary.
    let cols=[],ink=0,centerN=0,inkRows=[],inkColors=[];
    const x0=l+Math.round(bw*.14),x1=r-Math.round(bw*.14),y0=t+Math.round(bh*.19),y1=b-Math.round(bh*.19);
    for(let x=x0;x<=x1;x++){let hit=0;for(let y=y0;y<=y1;y++){let px=atp(x,y);centerN++;if(delta(px,ref)>85){hit++;ink++;inkColors.push(px)}}cols.push(hit>0)}
    let runs=cols.reduce((n,c,k)=>n+(c&&(k===0||!cols[k-1])?1:0),0);
    const candidateBox={x:l/scale,y:t/scale,w:bw/scale,h:bh/scale},label=(ocr||[]).find(t=>/^(start|learn|try|get|book|see|sign|join|explore|contact|request|read|watch|discover|build)\b/i.test(t.label)&&intersect(candidateBox,t.box)>area(t.box)*.85);if((runs<3||ink/Math.max(1,centerN)<.035||ink/Math.max(1,centerN)>.54)&&!label)continue;
    for(let y=y0;y<=y1;y++){let hits=0;for(let x=x0;x<=x1;x++)if(delta(atp(x,y),ref)>85)hits++;if(hits>1)inkRows.push(y)}
    if((!inkRows.length||inkRows.at(-1)-inkRows[0]>bh*.64)&&!label)continue;
    let insets=[];for(let f of [.065,.12])for(let y of [t+Math.round((bh-1)*f),b-Math.round((bh-1)*f)]){
     let a=l,z=r;while(a<r&&!m[y*w+a])a++;while(z>l&&!m[y*w+z])z--;if(a<z)insets.push((a-l+r-z)/2/bh)
    }
    if(insets.length<4)continue;
    const cornerInset=insets.reduce((s,v)=>s+v,0)/insets.length,pill=cornerInset>.13&&runs>=3;
    let fgBins=new Map();for(let c of inkColors){let k=c.map(n=>Math.round(n/16)).join(','),v=fgBins.get(k)||{c,n:0};v.n++;fgBins.set(k,v)}
    let native={x:(l+bw*.12)/scale,y:(t+bh*.17)/scale,w:bw*.76/scale,h:bh*.66/scale};
    let endpoint=solidEndpoint(native,ref),contrastRatio=endpoint?contrast(hex(endpoint.color),token):null;
    out.push({box:{x:l/scale,y:t/scale,w:bw/scale,h:bh/scale},pill,cornerInset,color:name,contrastRatio,runs,labelFraction:label?label.box.w/candidateBox.w:(cols.lastIndexOf(true)-cols.indexOf(true)+1)/bw});
   }
  }return out.sort((a,b)=>b.box.y-a.box.y).slice(0,5)
 }
 const detectedButtons=asset.ctaCandidates||(asset.ctaCandidates=rasterButtons());
 // Recover CTA from explicit text even when the shape is overpadded
 // or overlaps an illustration: find a flat filled rectangle around label.
 const action=t=>/^(start|learn|try|get|book|see|sign|join|explore|contact|request|read|watch|discover|build)\b/i.test(t.label||'')&&t.label.length<45;
 for(let t of [...items,...ocr].filter(t=>t.box&&action(t))){
  if(detectedButtons.some(q=>intersect(q.box,t.box)>area(t.box)*.7))continue;
  let b=t.box,p=paths.find(p=>p.b.w/p.b.h>1.5&&p.b.w<W*.85&&p.b.h<H*.26&&intersect(p.b,b)>area(b)*.8&&area(p.b)>area(b)*1.5);
  if(p){detectedButtons.push({box:p.b,pill:false,contrastRatio:null,labelFraction:b.w/p.b.w});continue}
  const cy=Math.round(b.y+b.h/2),cx=Math.round(b.x+b.w/2),sample=at(im,b.x-3,cy);if(!sample||Math.max(...sample)-Math.min(...sample)<60)continue;
  let l=Math.floor(b.x-3),rr=Math.ceil(b.x+b.w+3),top=cy,bot=cy;
  while(l>0&&delta(at(im,l-1,cy),sample)<16)l--;while(rr<W-1&&delta(at(im,rr+1,cy),sample)<16)rr++;
  const xx=Math.round((l+b.x)/2);while(top>0&&delta(at(im,xx,top-1),sample)<16)top--;while(bot<H-1&&delta(at(im,xx,bot+1),sample)<16)bot++;
  if(rr-l>b.w*1.15&&bot-top>b.h*1.2&&rr-l<W*.8&&bot-top<H*.28&&((rr-l)/(bot-top))>1.5)detectedButtons.push({box:{x:l,y:top,w:rr-l+1,h:bot-top+1},pill:false,contrastRatio:null,labelFraction:b.w/(rr-l+1)});
 }
 // Filled accent rectangle around one short label: report excessive whitespace as review.
 const ctas=paths.filter(x=>colorClass(rgb(x.color))==='Blue'&&x.b.w/x.b.h>2&&x.b.w/x.b.h<12&&area(x.b)<W*H*.18);
 let candidates=[];for(let p of ctas)for(let t of items){if(!t.box||t.label.length>65||intersect(p.b,t.box)<area(t.box)*.8)continue;let ratio=t.box.w/p.b.w;if(ratio<.5)candidates.push({p,t,ratio})}
 if(candidates.length){let c=candidates[0],body=textLines.filter(t=>t.box.y+t.box.h<c.p.b.y&&t.box.y>c.p.b.y-H*.55&&Math.abs(t.box.x-c.p.b.x)<W*.1&&t.label.length>9),lefts=body.map(t=>t.box.x).sort((a,b)=>a-b),left=lefts[Math.floor(lefts.length/2)],misalign=Number.isFinite(left)&&Math.abs(left-c.p.b.x)>W*.012;set(r,'cta','review','CTA label occupies only '+Math.round(c.ratio*100)+'% of its button width; '+(misalign?'button is offset from the nearby OCR text column. ':'')+'Check oversized box, text treatment and alignment to body copy.' ,'Fit the button to its label and padding; align it to the intended grid and use appropriate CTA copy and typography.','PDF rectangle and text bounds; size is a creative criterion',[c.p.b,c.t.box])}
 else set(r,'cta','review','Check any CTA for appropriate size, padding, alignment, font, label and hierarchy.','Use a clear action, approved typography and intentional spacing.','General design-quality review');
 if(detectedButtons.length){
  let pills=detectedButtons.filter(q=>q.pill),low=detectedButtons.filter(q=>q.contrastRatio!==null&&q.contrastRatio<4.5);
  const q=detectedButtons[0],prior=r.find(z=>z.id==='cta'),lines=(items.length?items:textLines).filter(t=>t.box&&t.label.length>9&&t.box.y+t.box.h<q.box.y&&!action(t)&&!isLogoText(t)),xs=lines.map(t=>t.box.x).sort((a,b)=>a-b);
  const col=xs.find(x=>xs.filter(y=>Math.abs(y-x)<W*.009).length>=2),column=Number.isFinite(col)?xs.filter(x=>Math.abs(x-col)<W*.009):[],align=column.length?column[Math.floor(column.length/2)]:null;
  const centered=lines.length>=2&&lines.every(t=>Math.abs(t.box.x+t.box.w/2-W/2)<W*.035)&&Math.abs(q.box.x+q.box.w/2-W/2)<W*.04;
  const offset=!centered&&align!==null&&Math.abs(align-q.box.x)>Math.max(3,W*.009);

  let notes=[];
  if(pills.length)notes.push(pills.length+' pill-shaped button candidate(s): strongly rounded ends differ from the slightly rounded rectangles in published campaign examples.');
  if(low.length)notes.push(low.map(q=>'Button label contrast '+q.contrastRatio.toFixed(2)+':1 (4.5:1 accessibility threshold)').join('; ')+'.');
  const confirmedLow=low.filter(q=>q.labelFraction>=.48&&q.contrastRatio<4.45);
  if(confirmedLow.length){const oldContrast=r.find(z=>z.id==='contrast'),e=confirmedLow.map(q=>'CTA '+q.contrastRatio.toFixed(2)+':1').join('; ');set(r,'contrast','fail',e+' — below 4.5:1 accessibility threshold.'+(oldContrast?.status==='fail'?' '+oldContrast.evidence:''),'Increase CTA foreground/background contrast.','Accessibility check · native pixel foreground endpoint and flat button fill; not a Webflow rule',confirmedLow.map(q=>q.box))}

  const oversized=detectedButtons.filter(x=>x.labelFraction<.55);if(oversized.length)notes.push(oversized.length+' CTA label(s) occupy less than 55% of button width; check excessive horizontal padding.');
  if(offset)notes.push('CTA is offset from the repeated text column by '+Math.round(Math.abs(align-q.box.x)*asset.width/W)+' '+(asset.type==='PDF'?'pt':'px')+'.');if(offset&&q.box.y<H*.80&&q.box.x>W*.20)notes.push('CTA sits mid-art, away from the copy column; review placement and hierarchy.');
  if(prior?.evidence?.includes('occupies only'))notes.push(prior.evidence);
  if(!notes.length)notes.push(detectedButtons.length+' filled button candidate(s); corner geometry is consistent with modest rounding. Verify copy, accessibility, and alignment.');
  set(r,'cta','review',notes.join(' '),'Prefer subtly rounded rectangular buttons based on observed Webflow marketing assets. Confirm appropriate labels, padding, placement and contrast; pill shapes are review-only, not a published violation.','Raster component bounds, edge curvature and central contrast; reference-based guidance', (pills.length?pills:detectedButtons).map(x=>x.box));
 }
 // Detect distinct content blocks with source or OCR geometry. Separate
 // brand-rule sentence case from the unscored visual design-quality review.
 const buttonBoxes=detectedButtons.map(q=>q.box);
 for(let p of ctas)if(items.some(t=>t.box&&intersect(p.b,t.box)>area(t.box)*.80&&t.label.length<=65))buttonBoxes.push(p.b);
 const isButtonText=t=>buttonBoxes.some(b=>intersect(b,t.box)>area(t.box)*.70);
 const sourceLines=items.filter(t=>t.box&&t.label?.trim()&&/[a-z]{2}/i.test(t.label)&&!isLogoText(t));
 const copy=(sourceLines.length>=2?sourceLines:textLines).filter(t=>!isButtonText(t)&&!/^webflow$/i.test(t.label.trim()));
 const big=Math.max(0,...copy.map(t=>t.box.h));const headline=copy.filter(t=>t.box.h>=big*.58);
 const topHead=Math.min(...headline.map(t=>t.box.y));
 const uppercase=copy.filter(t=>{const words=t.label.match(/[A-Za-z]+/g)||[];const editorial=t.box.y+t.box.h<topHead&&t.box.h<big*.60;return !editorial&&words.join('').length>=8&&words.every(w=>w===w.toUpperCase())&&words.some(w=>w.length>=5)});
 const titlecase=headline.filter(t=>{let words=t.label.match(/[A-Za-z]+/g)||[];return words.length>=3&&words.every(w=>/^[A-Z][a-z]+$/.test(w))&&words.slice(1).some(w=>/^(The|A|An|Of|To|And|Or|For|In|On|Your|You|With|By|At)$/i.test(w))});
 if(uppercase.length||titlecase.length){let bad=[...uppercase,...titlecase];set(r,'case','fail',bad.map(t=>(uppercase.includes(t)?'All-uppercase copy':'Title-case headline')+': “'+t.label+'”').join(' · ')+'. Marketing headings and body copy use sentence case.','Rewrite in sentence case; retain proper nouns, acronyms and genuine editorial eyebrows.','Published Webflow sentence-case convention + '+(sourceLines.length>=2?'PDF text':'OCR text and relative size'),bad.map(t=>t.box));}
 const gaps=[],horizontal=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)),near=(a,b)=>horizontal(a,b)>=Math.min(a.w,b.w)*.20;
 const gap=(a,b)=>b.y-a.y-a.h;
 const record=(type,a,b,d,min)=>{if(d>=-Math.min(a.h,b.h)*.12&&d<min*(type.includes('CTA')?.92:1))gaps.push({type,a,b,d,min})};
 // Grid consistency independent of the absolute safe margin. Require
 // two repeated text lefts, and ignore centered compositions.
 const gridLines=(items.length?items:textLines).filter(t=>t.box&&t.label.length>=5&&!isButtonText(t)&&!isLogoText(t)),xsGrid=gridLines.map(t=>t.box.x).sort((a,b)=>a-b),anchor=xsGrid.find(x=>xsGrid.filter(y=>Math.abs(y-x)<W*.008).length>=3);
 if(anchor!==undefined)for(let l of pageLogos){let b=l.box,deltaX=Math.abs(b.x-anchor);if(deltaX>Math.max(3,W*.007)&&deltaX<W*.08&&Math.abs(b.x+b.w/2-W/2)>W*.05){set(r,'placement','review','Logo is offset '+Math.round(deltaX*asset.width/W)+' '+(asset.type==='PDF'?'pt':'px')+' from the repeated text column.','Align the lockup to the intended grid, unless the offset is deliberate.','Detected reference logo and repeated text column geometry',[b]);break}}
 // Compare outer edges of typographic blocks. Same-size wrapped headline
 // lines remain one block; the nearest line to each other component counts.
 for(let mark of pageLogos){
  let b=mark.box,below=headline.filter(t=>t.box.y>=b.y&&near(b,t.box)).sort((a,z)=>a.box.y-z.box.y)[0];
  if(below)record('logo to headline',b,below.box,gap(b,below.box),Math.max(mark.h,below.box.h*.42));
  let above=headline.filter(t=>t.box.y<b.y&&near(b,t.box)).sort((a,z)=>z.box.y+z.box.h-a.box.y-a.box.h)[0];
  if(above)record('headline to logo',above.box,b,gap(above.box,b),Math.max(mark.h,above.box.h*.42));
 }
 for(let b of buttonBoxes){
  const bodyAbove=copy.filter(t=>!headline.includes(t)&&t.box.y<b.y&&near(b,t.box)).sort((a,z)=>z.box.y+z.box.h-a.box.y-a.box.h)[0];if(bodyAbove)record('body to CTA',bodyAbove.box,b,gap(bodyAbove.box,b),Math.max(bodyAbove.box.h*.65,b.h*.32));
  const above=headline.filter(t=>t.box.y<b.y&&near(b,t.box)).sort((a,z)=>z.box.y+z.box.h-a.box.y-a.box.h)[0];
  if(above)record('headline to CTA',above.box,b,gap(above.box,b),Math.max(above.box.h*.65,b.h*.48));
  const below=headline.filter(t=>t.box.y>b.y&&near(b,t.box)).sort((a,z)=>a.box.y-z.box.y)[0];
  if(below)record('CTA to headline',b,below.box,gap(b,below.box),Math.max(below.box.h*.65,b.h*.48));
 }
 // Flag excessive isolated whitespace in narrow compositions rather than
 // treating every deliberate negative-space layout as an error.
 if(W/H<.5&&copy.length>=3){const top=Math.min(...copy.map(t=>t.box.y)),bottom=Math.max(...copy.map(t=>t.box.y+t.box.h));if(top<H*.23&&bottom<H*.38&&!buttonBoxes.length)set(r,'hierarchy','review','All recovered copy is concentrated in the top '+Math.round(bottom/H*100)+'% of the narrow layout, with no detected CTA; review excessive negative space.','Check intentional distribution of copy, artwork and CTA.','Inspector judgment; sparse vertical layout geometry',copy.map(t=>t.box));}
 // Automatic minimum is 5%; a repeated text column close to that
 // boundary deserves creative review, not a hard failure.
 if(($('safeMargin')?.value||'auto')==='auto'&&Math.max(W,H)/Math.min(W,H)<3&&r.find(q=>q.id==='margin')?.status!=='fail'){
  const shortEdge=Math.min(W,H),source=(sourceLines.length>=2?sourceLines:textLines).filter(t=>!isButtonText(t)),borders=[];
  for(let side of ['left','right','top','bottom']){
   let near=source.filter(t=>{let b=t.box,d=side==='left'?b.x:side==='right'?W-b.x-b.w:side==='top'?b.y:H-b.y-b.h;return d>=shortEdge*.047&&d<=shortEdge*.058});
   if(near.length>=2)borders.push({side,near});
  }
  if(borders.length){let b=borders[0],p=Math.min(...b.near.map(t=>{let q=t.box;return b.side==='left'?q.x:b.side==='right'?W-q.x-q.w:b.side==='top'?q.y:H-q.y-q.h}))/shortEdge*100;set(r,'margin','review',b.near.length+' copy lines sit at approximately '+p.toFixed(1)+'% from the '+b.side+' edge, close to the 5% automatic minimum. Review generous text padding.','Use a suitable format-specific margin; keep copy and CTA legible without penalizing intentionally bleeding graphics.','Inspector judgment: repeated copy bounds near the automatic margin',b.near.map(t=>t.box));}
 }
 // Look for a substantial graphic immediately beside a CTA, not just
 // nearby text. Verify an actual flat foreground stripe separated by a
 // short gap, and exclude the background and the button itself.
 for(let b of buttonBoxes){
  if(b.w<20||b.h<12)continue;
  const step=Math.max(1,Math.round(b.w/44)),row=(y)=>{let cs=[];for(let x=b.x+b.w*.15;x<b.x+b.w*.85;x+=step){let c=at(im,x,y);if(c)cs.push(c)}if(cs.length<8)return null;let bins=new Map();for(let c of cs){let k=c.map(x=>Math.round(x/12)).join(','),v=bins.get(k)||{c,n:0};v.n++;bins.set(k,v)}let top=[...bins.values()].sort((a,b)=>b.n-a.n)[0];return top&&top.n/cs.length>.80?top.c:null;};
  for(let side of ['above','below']){
   let dir=side==='above'?-1:1,edge=side==='above'?b.y:b.y+b.h,inner=row(edge-dir*Math.max(2,b.h*.1));if(!inner)continue;
   let gapColor=null,gapStart=null,graphic=null,graphicStart=null,maxGap=Math.max(4,b.h*.22);
   for(let d=0;d<=maxGap+3;d++){let y=Math.round(edge+dir*d),c=row(y),next=row(y+dir);if(!c||!next||delta(c,next)>18)continue;
    if(!gapColor){if(delta(c,inner)<20)continue;gapColor=c;gapStart=y;continue}
    if(delta(c,gapColor)<20)continue;graphic=c;graphicStart=y;break;
   }
   if(!graphic||!gapColor)continue;
   let depth=0;for(let d=0;d<Math.max(7,b.h*.65);d++){let c=row(graphicStart+dir*d);if(!c||delta(c,graphic)>22)break;depth++}
   let outside=at(im,b.x-3,graphicStart+dir*Math.min(3,depth/2));
   // Solid page background is not a graphic; demand color separation
   // from the gap and a foreground boundary or an independently verified path.
   let gbox={x:b.x+b.w*.15,y:Math.min(graphicStart,graphicStart+dir*depth),w:b.w*.70,h:depth};
   const vec=paths.some(p=>p.b.w>gbox.w*.8&&p.b.h>b.h*.55&&p.b.w<W*.92&&p.b.h<H*.85&&intersect(p.b,gbox)>area(gbox)*.65&&delta(rgb(p.color),graphic)<20);
   const boundedSide=outside&&delta(outside,graphic)>30;
   if(depth>=Math.max(6,b.h*.48)&&(vec||boundedSide)&&delta(gapColor,graphic)>30){
    let d=Math.abs(graphicStart-gapStart);record(side==='above'?'graphic to CTA':'CTA to graphic',side==='above'?gbox:b,side==='above'?b:gbox,d,Math.max(5,b.h*.25));break;
   }
  }
 }
 if(gaps.length)set(r,'crowding','review',gaps.map(q=>q.type+': '+Math.max(0,q.d).toFixed(0)+' px gap versus ~'+q.min.toFixed(0)+' px suggested breathing room').join('; ')+'. Adjacent elements appear crowded.','Separate the logo, headline and CTA intentionally. Preserve the logo quiet zone and enough space for each element to read as its own visual group.','General design-quality spacing heuristic, not a Webflow-published minimum; rendered artwork bounds',gaps.flatMap(q=>[q.a,q.b]).slice(0,12));
 else if(headline.length&&(pageLogos.length||buttonBoxes.length))set(r,'crowding','pass','No crowding found between the detected headline, logo and CTA boundaries.','Retain clear visual grouping; verify any elements not detected.','General design-quality heuristic; only detected elements were measured');
 else set(r,'crowding','review','Unable to recover enough separate element bounds to evaluate crowding.','Visually inspect spacing between logo, headline, body, and CTA.','Insufficient element geometry');
 return r.sort((a,b)=>({fail:0,review:1,pass:2}[a.status]-{fail:0,review:1,pass:2}[b.status]));
}
analyze=()=>design(before());
const loadBefore=typeof loadFile==='function'?loadFile:null;
if(loadBefore)loadFile=async file=>{await loadBefore(file);let current=asset;if(!current||current.pdf||current.kind==='demo')return;stageMessage('Reading flattened text…');let copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;copy.getContext('2d').drawImage(canvas,0,0);const ocr=await globalThis.biOCR(copy);if(asset===current){asset.ocr=ocr;renderAll();stageMessage('')}};

getScore=()=>{const s=scoreBefore();return {...s,score:s.coverage<50?null:s.score}};
if(renderBefore)renderAll=()=>{renderBefore();let s=getScore();if(s.coverage<50&&!s.fail){$('verdict').textContent='Insufficient evidence';$('summary').textContent=s.fail?s.fail+' confirmed issue(s); more evidence needed for a reliable score.':'Not enough measured evidence for a score. Complete the unresolved checks.';}};
})();
