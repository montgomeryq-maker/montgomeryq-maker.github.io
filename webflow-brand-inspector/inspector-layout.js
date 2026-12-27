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
  out.push({box,mark:b,word,ratio:word?word.h/b.h:null,score:agree/n,color:p.color})
 }return out
}
function make(id,status,evidence,fix,source,boxes=[]){return {id,name:ruleNames[id],status,evidence,fix,source,boxes,weight:extraWeights[id]}}
function put(r,id,status,evidence,fix,src,boxes=[]){let rule=make(id,status,evidence,fix,src,boxes),i=r.findIndex(x=>x.id===id);if(i<0)r.push(rule);else r[i]=rule}
const short=t=>String(t.label||'').trim().slice(0,39);
const isLabel=t=>/^[A-Z0-9\s:–-]+$/.test(t.label||'')&&(t.label||'').length<=65;
const role=(t,largest)=>isLabel(t)&&t.size<=largest*.55?'label':t.size>=largest*.65?'headline':'body';
function fonts(r,items){
 const largest=Math.max(...items.map(t=>t.size||0)),bad=[];
 for(let t of items){if(!t.font)continue;let name=t.font.toLowerCase().replace(/[ _-]/g,'');let kind=role(t,largest),valid=null;
  if(name.startsWith('poppins'))valid=kind==='label'?/poppins(?:medium|semibold)$/.test(name):kind==='headline'?/poppinssemibold$/.test(name):false;
  else if(name.startsWith('inter'))valid=kind==='body'?/^inter(?:regular)?$/.test(name):kind==='label'?/^inter(?:medium|semibold|regular)?$/.test(name):false;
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
 let pct=Number($('safeMargin')?.value||8)/100,limit=Math.min(canvas.width,canvas.height)*pct,good=items.filter(t=>t.box&&t.label?.trim()),bad=good.map(t=>({t,gap:Math.min(t.box.x,t.box.y,canvas.width-t.box.x-t.box.w,canvas.height-t.box.y-t.box.h)})).filter(t=>t.gap<limit-3).sort((a,b)=>a.gap-b.gap);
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
  if(ratios.length<16)continue;measured++;let low=ratios.filter(q=>q<target).length/ratios.length,sorted=ratios.sort((a,b)=>a-b),p10=sorted[Math.floor(sorted.length*.1)],hi=sorted[Math.floor(sorted.length*.9)];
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
  if(ratio<.99&&!manualLogo)put(r,'clear','fail','Nearest logo/mark edge: '+ratio.toFixed(2)+'× W-height; ideal 1.00×.','Increase clearance to one W-height on all sides, including adjacent objects.','Published Webflow ideal + '+(vector.length?'PDF vector geometry':'reference shape estimate'),[worst.box]);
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
