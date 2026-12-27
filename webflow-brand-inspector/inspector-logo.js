/* Reference-shape detection for logo clearance and contrast, with conservative confidence gates. */
(() => {
'use strict';
const priorAnalyze=analyze;
const markPath=[...LOGO_SVG.blueBlack.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)].map(m=>m[1]);
const maskCache=new Map();
function logoMask(word=false){
 const k=word?'word':'mark';if(maskCache.has(k))return maskCache.get(k);
 const w=word?216:64,h=40, a=document.createElement('canvas');a.width=w;a.height=h;const g=a.getContext('2d',{willReadFrequently:true});
 g.scale(w/(word?1080:288.606),h/181);
 g.fillStyle='#fff';for(let p of word?markPath.slice(1):markPath.slice(0,1))g.fill(new Path2D(p),'evenodd');
 const d=g.getImageData(0,0,w,h).data,m={w,h,alpha:Uint8Array.from({length:w*h},(_,i)=>d[i*4+3])};
 maskCache.set(k,m);return m;
}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function colorAt(d,w,h,x,y){x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=w||y>=h)return null;const i=(y*w+x)*4;return d[i+3]<235?null:[d[i],d[i+1],d[i+2]]}
function dominant(colors){if(!colors.length)return null;const bins=new Map();for(const c of colors){let key=c.map(n=>Math.round(n/8)).join(','),v=bins.get(key)||{n:0,s:[0,0,0]};v.n++;for(let t=0;t<3;t++)v.s[t]+=c[t];bins.set(key,v)}let top=[...bins.values()].sort((a,b)=>b.n-a.n)[0];return {color:top.s.map(x=>Math.round(x/top.n)),share:top.n/colors.length}}
// Match rotated reference masks, keeping aspect ratio and angle as evidence.
const alteredMasks=[];
function rotatedMasks(){
 if(alteredMasks.length)return alteredMasks;
 for(let angle of [-24,-20,-16,-12,-8,-4,4,8,12,16,20,24]){
  const cv=document.createElement('canvas');cv.width=400;cv.height=400;const g=cv.getContext('2d');g.translate(200,200);g.rotate(angle*Math.PI/180);g.translate(-144.303,-90.5);g.fillStyle='#fff';g.fill(new Path2D(markPath[0]),'evenodd');
  const d=g.getImageData(0,0,400,400).data;let l=400,t=400,r=0,b=0;for(let y=0;y<400;y++)for(let x=0;x<400;x++)if(d[(y*400+x)*4+3]>128){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
  if(r<=l||b<=t)continue;let w=r-l+1,h=b-t+1,alpha=new Uint8Array(64*40);for(let y=0;y<40;y++)for(let x=0;x<64;x++)alpha[y*64+x]=d[((t+Math.min(h-1,Math.floor((y+.5)*h/40)))*400+l+Math.min(w-1,Math.floor((x+.5)*w/64)))*4+3];
  alteredMasks.push({angle,ratio:w/h,w:64,h:40,alpha})
 }return alteredMasks
}
function logoCandidates(image){
 const {data:d,width:w,height:h}=image,m=logoMask(),out=[];
 for(let kind of ['blue','blueCore','dark','light']){
  const match=(r,g,b)=>kind==='blueCore'?Math.hypot(r-20,g-110,b-245)<32:kind==='blue'?b>140&&b-r>55&&b-g>45&&g-r>12:kind==='dark'?Math.max(r,g,b)<65:Math.min(r,g,b)>247;
  const cells=new Uint8Array(w*h),seen=new Uint8Array(w*h),q=new Int32Array(w*h);
  for(let p=0;p<cells.length;p++){let i=4*p;if(d[i+3]>235&&match(d[i],d[i+1],d[i+2]))cells[p]=1}
  for(let p=0;p<cells.length;p++){if(!cells[p]||seen[p])continue;let l=w,r=0,t=h,b=0,n=0,end=1;q[0]=p;seen[p]=1;
   while(n<end){let v=q[n++],x=v%w,y=Math.floor(v/w);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);for(let ix of [x>0?v-1:-1,x<w-1?v+1:-1,y>0?v-w:-1,y<h-1?v+w:-1])if(ix>=0&&cells[ix]&&!seen[ix]){seen[ix]=1;q[end++]=ix}}
   const bw=r-l+1,bh=b-t+1;if(bh<10||bw/bh<.35||bw/bh>3.8||end<50||end/(bw*bh)<.28||end/(bw*bh)>.88)continue;
   const matchMask=mm=>{let agree=0,all=0;for(let y=0;y<mm.h;y++)for(let x=0;x<mm.w;x++){let alpha=mm.alpha[y*mm.w+x];if(alpha>30&&alpha<225)continue;let sx=l+Math.min(bw-1,Math.floor((x+.5)*bw/mm.w)),sy=t+Math.min(bh-1,Math.floor((y+.5)*bh/mm.h));if(!!cells[sy*w+sx]===(alpha>=225))agree++;all++}return agree/all};
   const score=matchMask(m),ratio=bw/bh,normal=ratio>=1.35&&ratio<=1.86;
   if(normal&&score>.87){out.push({x:l,y:t,w:bw,h:bh,score,kind:kind==='blueCore'?'blue':kind});continue}
   if(!normal&&score>.94){out.push({x:l,y:t,w:bw,h:bh,score,kind:kind==='blueCore'?'blue':kind,distorted:true,ratio});continue}
   if(score>.55&&score<.94&&bw>=24&&bh>=16){
    let best=null;for(let mm of rotatedMasks()){if(Math.abs(ratio/mm.ratio-1)>.14)continue;let q=matchMask(mm);if(!best||q>best.score)best={angle:mm.angle,score:q}}
    if(best&&best.score>(kind==='blueCore'?.92:.94)&&best.score-score>.035)out.push({x:l,y:t,w:bw,h:bh,score:best.score,kind:kind==='blueCore'?'blue':kind,rotated:true,angle:best.angle});
   }
  }
 }
 return out.sort((a,b)=>b.score-a.score).filter((q,i,a)=>!a.slice(0,i).some(p=>Math.abs(p.x-q.x)<Math.min(p.w,q.w)*.20&&Math.abs(p.y-q.y)<Math.min(p.h,q.h)*.20&&Math.abs(p.w/q.w-1)<.25&&Math.abs(p.h/q.h-1)<.25)).slice(0,12);
}
function measureCandidate(im,b){
 const {width:w,height:h,data:d}=im,word=logoMask(true);let full={x:b.x,y:b.y,w:b.w*1080/288.606,h:b.h},fg=[],bg=[],mark=[];
 const at=(x,y)=>colorAt(d,w,h,x,y);
 for(let y=0;y<word.h;y++)for(let x=60;x<word.w;x++){let a=word.alpha[y*word.w+x];if(a>30&&a<240)continue;let c=at(full.x+(x+.5)*full.w/word.w,full.y+(y+.5)*full.h/word.h);if(!c)continue;(a>=240?fg:bg).push(c)}
 const f=dominant(fg),g=dominant(bg),mm=logoMask(false);
 for(let y=0;y<mm.h;y++)for(let x=0;x<mm.w;x++){if(mm.alpha[y*mm.w+x]<240)continue;let c=at(b.x+(x+.5)*b.w/mm.w,b.y+(y+.5)*b.h/mm.h);if(c)mark.push(c)}
 const mk=dominant(mark);if(!mk)return null;
 let verified=false,wordRatio=null,markRatio=null,backHex=null,wordHex=null,markHex=hex(mk.color),wordConfidence=0;
 if(f&&g&&g.share>.52&&f.share>.30&&dist(f.color,g.color)>9){
  const threshold=Math.max(5,dist(f.color,g.color)*.42);
  let inside=fg.filter(c=>dist(c,f.color)<threshold).length/fg.length,outside=bg.filter(c=>dist(c,g.color)<threshold).length/bg.length;
  wordConfidence=Math.min(inside,outside);verified=inside>.59&&outside>.75;
  if(verified){wordHex=hex(f.color);backHex=hex(g.color);wordRatio=contrast(wordHex,backHex);markRatio=contrast(markHex,backHex)}
 }
 return {...b,box:verified?full:{x:b.x,y:b.y,w:b.w,h:b.h},verified,wordConfidence,wordRatio,markRatio,backHex,wordHex,markHex};
}
function nearArtwork(im,c){
 if(!c.verified||!c.backHex)return null;
 const {data:d,width:w,height:h}=im,b=c.box,bg=rgb(c.backHex),margin=Math.floor(b.h), minRun=Math.max(3,Math.floor(b.h*.16));
 const strips=[['above',b.x,b.y,b.w,0,-1],['below',b.x,b.y+b.h,b.w,0,1],['left',b.x,b.y,b.h,-1,0],['right',b.x+b.w,b.y,b.h,1,0]];
 let hits=[];for(let [side,x,y,len,dx,dy] of strips){let found=false;for(let i=2;i<margin&&!found;i++){let run=0;
  for(let j=0;j<len;j++){let xx=x+dx*i+(dy?j:0),yy=y+dy*i+(dx?j:0),a=colorAt(d,w,h,xx,yy),z=colorAt(d,w,h,xx+dx,yy+dy);
   if(a&&z&&dist(a,bg)>55&&dist(z,bg)>55){if(++run>=minRun){hits.push({side,ratio:i/b.h});found=true;break}}else run=0;
  }
 }}return hits;
}
function findLogo(target){
 const factor=Math.min(1,1050/Math.max(target.width,target.height)),scaled=document.createElement('canvas');scaled.width=Math.round(target.width*factor);scaled.height=Math.round(target.height*factor);const ctx=scaled.getContext('2d',{willReadFrequently:true});ctx.drawImage(target,0,0,scaled.width,scaled.height);let im=ctx.getImageData(0,0,scaled.width,scaled.height);
 return logoCandidates(im).map(b=>b.distorted||b.rotated?{...b,verified:false,box:{x:b.x,y:b.y,w:b.w,h:b.h},markHex:null}:measureCandidate(im,b)).filter(Boolean).map(b=>({...b,near:nearArtwork(im,b),box:{x:b.box.x/factor,y:b.box.y/factor,w:b.box.w/factor,h:b.box.h/factor},h:b.h/factor}));
}
function auditLogos(r){
 if(!asset||asset.kind==='demo')return r;
 const context=$('assetContext')?.value||'owned';if(context==='guide')return r;
 if(!asset.logoFindings){try{asset.logoFindings=findLogo(canvas)}catch(e){asset.logoFindings=[];console.warn('Logo analysis unavailable',e.message)}}
 const candidates=asset.logoFindings, confirmed=candidates.filter(c=>c.verified),detected=confirmed.length?confirmed:candidates;
 if(!detected.length)return r;
 const scale=asset.width/canvas.width,unit=asset.type==='PDF'?'pt':'px';
 const clearance=detected.map(c=>({...c,gap:Math.max(0,Math.min(c.box.x,c.box.y,canvas.width-c.box.x-c.box.w,canvas.height-c.box.y-c.box.h))})).sort((a,b)=>a.gap/a.h-b.gap/b.h);
 let worst=clearance[0],ratio=worst.gap/worst.h,near=detected.flatMap(c=>c.near||[]).sort((a,b)=>a.ratio-b.ratio);
 const update=(id,n)=>{const i=r.findIndex(x=>x.id===id);if(i>=0)r[i]=n};
 if(!manualLogo){
  const ev='Reference-shaped W '+(worst.verified?'and aligned wordmark':'mark candidate')+'; nearest edge '+(worst.gap*scale).toFixed(1)+' '+unit+' · W height '+(worst.h*scale).toFixed(1)+' '+unit+' · '+ratio.toFixed(2)+'× ideal 1× spacing.'+(near.length?' Nearby contrasting region(s): '+near.map(n=>n.side+' '+n.ratio.toFixed(2)+'×').join(', ')+'. Verify interior clearspace.':'');
  if(ratio<.90&&worst.verified)update('clear',measuredRule('clear',false,ev,'Move the full logo inward until all edges allow one W-height; inspect neighboring objects too.','Reference shape + page geometry; Webflow ideal clearance',clearance.filter(c=>c.gap/c.h<.90).map(c=>c.box)));
  else update('clear',reviewRule('clear',ev,'Confirm full lockup boundaries and one W-height around nearby elements.','Reference shape + page geometry',detected.map(c=>c.box)));
 }
 const bad=confirmed.filter(c=>Math.min(c.wordRatio,c.markRatio)<3);
 if(bad.length){const c=bad.sort((a,b)=>Math.min(a.wordRatio,a.markRatio)-Math.min(b.wordRatio,b.markRatio))[0];update('logo',measuredRule('logo',false,'Reference-matched wordmark '+c.wordHex+' on '+c.backHex+': '+c.wordRatio.toFixed(2)+':1; W mark '+c.markRatio.toFixed(2)+':1. Below the inspector’s 3:1 visibility benchmark.','Use the dark or light approved logo variant appropriate to the background; preserve the W and wordmark.','Reference shape + local pixel contrast; 3:1 project benchmark, not WCAG logo requirement',bad.map(c=>c.box)))}
 else if(confirmed.length)update('logo',reviewRule('logo',confirmed.length+' reference-shaped lockup(s). Lowest sampled logo contrast '+Math.min(...confirmed.map(c=>Math.min(c.wordRatio,c.markRatio))).toFixed(2)+':1.','Verify variant, alignment, background and any internal clearspace visually.','Reference shape + local pixel contrast',confirmed.map(c=>c.box)));
 else update('logo',reviewRule('logo','Reference-shaped W candidate detected; the accompanying wordmark could not be verified.','Confirm the logo and its wordmark, inspect contrast and use an approved variant.','Reference shape candidate',detected.map(c=>c.box)));
 return r.sort((a,b)=>({fail:0,review:1,pass:2}[a.status]-{fail:0,review:1,pass:2}[b.status]));
}
function fontIdentity(name){
 let raw=String(name||'').trim().replace(/^[A-Z]{6}\+/,'').split(',')[0].replace(/["']/g,'').trim();
 let n=raw.toLowerCase().replace(/[ _-]/g,'');
 const m=n.match(/^(wfvisualsans(?:text|display)?|poppins|inter)(?:(regular|normal|book|medium|semibold|demibold|bold|light|extralight|thin|extrabold|black|heavy|italic|variable|vf|[1-9]00))*(?:italic)?$/);
 if(!m)return /^(sansserif|serif|monospace|systemui|unknown|type3|inherit|initial)$/.test(n)||!n?{raw,kind:'unknown'}:{raw,kind:'other'};
 let family=m[1],weight=m[2]||'unspecified'; if(weight==='600'||weight==='demibold')weight='semibold';if(weight==='400'||weight==='normal'||weight==='book')weight='regular';
 if(/italic$/.test(n))weight='italic';
 return {raw,family,weight,kind:'approved'};
}
function auditFonts(r){
 if(!asset||asset.kind==='demo')return r;const context=$('assetContext')?.value||'owned';if(context==='guide')return r;
 const items=asset.pdf?.items||asset.svg?.textItems||[], names=[...new Set(items.map(t=>t.font).filter(Boolean))];if(!names.length)return r;
 const identities=names.map(fontIdentity),bad=identities.filter(f=>f.kind==='other'),ambiguous=identities.filter(f=>f.kind==='unknown'),weight=identities.filter(f=>f.kind==='approved'&&((f.family==='poppins'&&!['semibold','unspecified','variable','vf'].includes(f.weight))||(f.family==='inter'&&!['regular','unspecified','variable','vf'].includes(f.weight))||(f.family.startsWith('wfvisualsans')&&!['regular','semibold','medium','unspecified','variable','vf'].includes(f.weight))));
 let id=r.findIndex(x=>x.id==='font');if(id<0)return r;let src=asset.pdf?'Embedded PDF font names':'SVG declared family names (rendered font may differ)';
 if(bad.length){let n=new Set(bad.map(f=>f.raw)), boxes=items.filter(t=>n.has(fontIdentity(t.font).raw)).map(t=>t.box).filter(Boolean).slice(0,14),ev='Non-approved '+(bad.length===1?'family':'families')+': '+bad.map(f=>f.raw).join(', ')+'. Matching the visual style does not satisfy the font rule.';if(context==='owned')r[id]=measuredRule('font',false,ev,'Use WF Visual Sans or the role-specific Poppins Semibold / Inter Regular alternatives.',src+' · strict family-name allowlist',boxes);else r[id]=reviewRule('font',ev,'Confirm whether these belong to a partner or product interface.',src,boxes)}
 else if(weight.length)r[id]=reviewRule('font','Approved family but weight requires review: '+weight.map(f=>f.raw).join(', ')+'.','Confirm headline vs. body roles, approved weights and emphasis exceptions.',src+' · weight-aware');
 else r[id]=reviewRule('font','Recognized family declarations: '+identities.filter(f=>f.kind==='approved').map(f=>f.raw).join(', ')+(ambiguous.length?'. Additional unknown font declarations.':'.')+' Visual font identity is not proven for outlined or rasterized type.','Use WF Visual Sans Semibold headings and Regular body, or Poppins Semibold headings and Inter Regular body. Verify actual typographic roles.',src+' · strict family-name allowlist');
 return r.sort((a,b)=>({fail:0,review:1,pass:2}[a.status]-{fail:0,review:1,pass:2}[b.status]));
}
/* A scoped precedent from Webflow's published CMS ebook, p. 19.
   This is an Inspector policy exception, not a change to Webflow's written rules. */
function auditEditorialEyebrows(r){
 if(!asset?.pdf||$('assetContext')?.value!=='owned')return r;
 const items=asset.pdf.items||[],biggest=Math.max(0,...items.map(t=>t.size||0));
 const chromatic=t=>{if(!t.color)return false;let c=rgb(t.color);return Math.max(...c)-Math.min(...c)>=14};
 const isEyebrow=t=>{let label=String(t.label||'').trim();return t.color?.toUpperCase()==='#146EF5'&&label.length>=3&&label.length<=65&&/[A-Z]/.test(label)&&label===label.toUpperCase()&&t.size>0&&t.size<=biggest*.55&&!!t.box};
 const allowed=items.filter(isEyebrow),bad=items.filter(t=>chromatic(t)&&!isEyebrow(t));if(!allowed.length)return r;
 let i=r.findIndex(x=>x.id==='text');if(i<0)return r;
 const src='PDF text-fill operators + published Webflow CMS ebook p.19 (observed exception)',note=' '+allowed.length+' short blue uppercase label(s) match the ebook precedent.';
 if(bad.length){r[i]=measuredRule('text',false,bad.length+' non-exempt colored text run(s): '+bad.slice(0,4).map(t=>'“'+t.label.slice(0,38)+'” '+t.color).join(' · ')+'.'+note,'Reserve blue for short editorial eyebrows; change other colored copy to black or white.',src,bad.map(t=>t.box).filter(Boolean).slice(0,14))}
 else if(items.some(t=>!t.color||(!chromatic(t)&&distance(rgb(t.color),rgb('#000000'))>16&&distance(rgb(t.color),rgb(INK))>16&&distance(rgb(t.color),rgb(WHITE))>16)))r[i]=reviewRule('text','No non-exempt chromatic text detected.'+note+' Unmatched or gray copy still needs review.','Verify remaining text and confirm editorial label roles.',src,allowed.map(t=>t.box))
 else r[i]=measuredRule('text',true,'Neutral copy;'+note,'Use the exception only for brief editorial labels, not headlines or body copy.',src);
 return r.sort((a,b)=>({fail:0,review:1,pass:2}[a.status]-{fail:0,review:1,pass:2}[b.status]));
}
analyze=()=>auditEditorialEyebrows(auditFonts(auditLogos(priorAnalyze())));
})();
