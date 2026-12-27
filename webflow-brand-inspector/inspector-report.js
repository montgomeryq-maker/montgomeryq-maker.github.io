/* Client-side PDF review report. No artwork leaves the browser. */
(() => {
'use strict';
let library;
const clean=v=>String(v??'').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[\u2013\u2014]/g,' - ').replace(/…/g,'...').replace(/→/g,'->').replace(/×/g,'x').replace(/[^\x20-\x7e\xa0-\xff\n]/g,'?');
globalThis.biReportPreview=()=>{
 try{let out=document.createElement('canvas'),ratio=Math.min(1,850/Math.max(canvas.width,canvas.height));out.width=Math.max(1,Math.round(canvas.width*ratio));out.height=Math.max(1,Math.round(canvas.height*ratio));let c=out.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,out.width,out.height);c.drawImage(canvas,0,0,out.width,out.height);return {data:out.toDataURL('image/jpeg',.83),width:out.width,height:out.height,boxes:overlayBoxes().map(b=>({x:b.x/canvas.width,y:b.y/canvas.height,w:b.w/canvas.width,h:b.h/canvas.height,status:b.status,rule:b.rule,number:b.number}))}}catch(e){return null}
};
globalThis.biReportRow=()=>({...getScore(),page:1,preview:globalThis.biReportPreview(),findings:currentRules.map(r=>({id:r.id,name:r.name,status:r.status,evidence:r.evidence,source:r.source,fix:r.fix,origin:ruleOrigin(r),originNote:ruleOriginNote(r),hardFail:isBlockingLogoRule(r)}))});
globalThis.biReviewNotes=()=>({Typography:$('reviewType').value,Illustration:$('reviewImage').value,Messaging:$('reviewVoice').value,Notes:$('reviewNote').value||'None',Decision:decision});
globalThis.biBuildPdf=(payload,PDF)=>{
 const p=new PDF({unit:'pt',format:'letter',compress:true}), W=612,H=792,M=44,R=W-M, blue='#146ef5',dark='#171719',muted='#5b6068';let y=0,section='Report overview';
 const font=(size,bold=false,color=dark)=>{p.setFont('helvetica',bold?'bold':'normal');p.setFontSize(size);p.setTextColor(color)};
 const start=()=>{p.setFillColor(blue);p.rect(0,0,W,6,'F');font(9,true,muted);p.text('BRAND INSPECTOR',M,30);p.text(clean(section),R,30,{align:'right'});y=52};
 const next=()=>{p.addPage();start()};const ensure=h=>{if(y+h>H-49)next()};
 const para=(v,{size=10,bold=false,color=dark,x=M,width=R-M,after=6}={})=>{font(size,bold,color);let lines=p.splitTextToSize(clean(v),width);for(let l of lines){ensure(size*1.35);font(size,bold,color);p.text(l,x,y+size);y+=size*1.35}y+=after};
 const rule=()=>{ensure(12);p.setDrawColor('#dcdde1');p.line(M,y,R,y);y+=9};
 start();para('Brand review report',{size:28,bold:true,after:9});para(payload.filename,{size:14,bold:true});para(payload.context+' | '+payload.rows.length+' of '+payload.total+' pages reviewed',{color:muted});if(payload.rows.length<payload.total)para('Partial report: unscanned pages are not assessed.',{bold:true,color:'#a04d00'});para('Measured checks are not creative approval. Review findings require human judgment. Independent concept by Paul Browning; not endorsed by Webflow.',{color:muted});para('Brand guidelines: https://brand.webflow.com/',{color:blue});if(payload.batchNote)para(payload.batchNote,{bold:true});y+=10;
 for(let [i,r] of payload.rows.entries()){
  section='Page '+r.page+' review';if(i>0)next();else ensure(280);
  para(payload.total===1?'Artwork review':'Page '+r.page,{size:22,bold:true,after:5});para((r.hardFail?'FAIL - logo violation':r.score==null?'Unscored':r.score+'/100')+' | '+r.coverage+'% coverage | '+r.fail+' fail | '+r.review+' review | '+(r.pass??r.findings.filter(f=>f.status==='pass').length)+' pass',{size:12,bold:true});
  const v=r.preview;if(v?.data){let scale=Math.min((R-M)/v.width,270/v.height),w=v.width*scale,h=v.height*scale;ensure(h+30);let x=M+(R-M-w)/2;try{p.addImage(v.data,'JPEG',x,y,w,h);let markers=new Map();for(let b of v.boxes||[]){let col=b.status==='review'?'#a36e00':'#b23631',bx=x+Math.max(0,b.x)*w,by=y+Math.max(0,b.y)*h,bw=Math.min(w-(bx-x),b.w*w),bh=Math.min(h-(by-y),b.h*h);if(bw<=0||bh<=0)continue;p.setDrawColor(col);p.setLineWidth(1.4);p.rect(bx,by,bw,bh);if(!markers.has(b.rule)||markers.get(b.rule).y>by)markers.set(b.rule,{col,number:b.number,y:by})}let list=[...markers.values()].sort((a,b)=>a.y-b.y||a.number-b.number),step=Math.min(16,Math.max(8,(h-14)/Math.max(1,list.length-1))),ys=list.map(b=>Math.max(y+7,Math.min(y+h-7,b.y+7)));for(let i=1;i<ys.length;i++)ys[i]=Math.max(ys[i],ys[i-1]+step);if(ys.at(-1)>y+h-7){ys[ys.length-1]=y+h-7;for(let i=ys.length-2;i>=0;i--)ys[i]=Math.min(ys[i],ys[i+1]-step)}list.forEach((b,i)=>{p.setFillColor(b.col);p.circle(x-11,ys[i],6.5,'F');font(8,true,'#ffffff');p.text(String(b.number),x-11,ys[i]+2.7,{align:'center'})});y+=h+8;para('One numbered marker per finding; outlined regions show the evidence.',{size:9,color:muted});}catch(e){para('Artwork preview unavailable.',{color:muted})}}
  else para('Artwork preview unavailable for this scanned page.',{color:muted});
  para('Findings',{size:16,bold:true});let nums=new Map((v?.boxes||[]).map(b=>[b.rule,b.number]));
  for(let f of r.findings){ensure(70);rule();const n=nums.get(f.id),status=String(f.status||'review').toUpperCase(),color=f.status==='fail'?'#b23631':f.status==='review'?'#946000':'#1c704b';para((f.hardFail?'HARD FAIL':status)+' | '+(n?'['+n+'] ':'')+(f.name||f.id),{size:11,bold:true,color});if(f.origin)para(f.origin+(f.originNote?' | '+f.originNote:''),{size:9,bold:true,color:muted});para(f.evidence);if(f.fix)para('Action: '+f.fix);if(f.source)para('Evidence source: '+f.source,{size:9,color:muted});}
 }
 if(payload.notes){section='Creative review';ensure(100);rule();para('Creative review'+(payload.noteScope?' - '+payload.noteScope:''),{size:16,bold:true});for(let [k,v] of Object.entries(payload.notes))para(k+': '+v)}
 let pages=p.getNumberOfPages();for(let n=1;n<=pages;n++){p.setPage(n);p.setDrawColor('#dcdde1');p.line(M,H-40,R,H-40);font(9,false,muted);p.text('Brand Inspector | Independent concept',M,H-24);p.text(n+' / '+pages,R,H-24,{align:'right'})}return p;
};
globalThis.biDownloadReport=async data=>{
 const b=$('exportReport');b.disabled=true;let old=b.textContent;b.textContent='Preparing PDF...';
 try{if(!globalThis.jspdf?.jsPDF){library??=new Promise((resolve,reject)=>{let s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js';s.onload=resolve;s.onerror=()=>reject(Error('PDF library could not load'));document.head.appendChild(s)});await library}let pdf=globalThis.biBuildPdf(data,globalThis.jspdf.jsPDF);pdf.save('brand-review-'+data.filename.replace(/\.[^.]+$/,'').replace(/[^a-zA-Z0-9._-]+/g,'-')+'.pdf');toast('PDF review exported.');log('export-review')}catch(e){library=null;toast('PDF export failed. Reconnect and try again.');console.error(e)}finally{b.disabled=false;b.textContent=old}
};
const hint=()=>{const v=$('safeMargin')?.value,e=$('marginHint');if(e)e.textContent=v==='auto'?'Automatic: 5% of the shorter edge, including banners. Graphics may bleed. Inspector judgment; choose a stricter format-specific inset if needed.':'Text only: keep text '+v+'% of the shorter edge away from all sides. Graphics may bleed. Inspector judgment, not a Webflow rule.'};
$('safeMargin')?.addEventListener('change',hint);hint();
})();
