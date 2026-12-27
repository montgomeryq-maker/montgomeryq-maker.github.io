/* Simplified review-first experience; findings and policy originate in the engine. */
function renderPriority(){
 const target=$('priorityFixes'),count=$('findingCount');if(!target)return;
 const fail=currentRules.filter(r=>r.status==='fail').sort((a,b)=>Number(isBlockingLogoRule(b))-Number(isBlockingLogoRule(a))||b.weight-a.weight);
 const flagged=currentRules.filter(r=>r.status==='review'&&r.boxes?.length&&/crowded|low contrast|oversized|shadow|overlap|clipped|offset|gradient|distort|pill.shaped|misalign|clear zone/i.test(r.evidence)).sort((a,b)=>Number(b.id==='crowding')-Number(a.id==='crowding')||b.weight-a.weight);
 const top=[...fail,...flagged].slice(0,3);
 if(count)count.textContent='('+currentRules.length+')';
 target.innerHTML=top.length?top.map(r=>'<button class="priority-item" data-priority="'+esc(r.id)+'"><span class="status-mini '+r.status+'">'+(isBlockingLogoRule(r)?'Hard fail':r.status==='fail'?'Fix required':'Review')+'</span><strong>'+esc(r.name)+'</strong><span class="origin-tag '+(ruleOrigin(r)==='Inspector judgment'?'judgment':'')+'">'+esc(ruleOrigin(r))+'</span><p>'+esc(r.fix)+'</p></button>').join(''):'<p class="sub">'+(currentRules.some(r=>r.status==='review')?'No confirmed failures or specific visual fixes detected. Review unresolved findings before approval.':'No fixes required by the measured checks.')+'</p>';
 target.querySelectorAll('[data-priority]').forEach(b=>b.addEventListener('click',()=>{selectedRule=b.dataset.priority;filter='all';syncFilter();$('allFindings').open=true;setAnnotationMode(true);renderRules();renderOverlay();document.querySelector('[data-rule="'+selectedRule+'"]')?.scrollIntoView({block:'nearest',behavior:'smooth'});}));
}
const previousDemo=loadDemo;
loadDemo=async kind=>{
 if(kind!=='flat')return previousDemo(kind);
 const req=++requestId;setError('');$('sample').value='flat';stageMessage('Preparing flattened artwork…');
 await Promise.all([logosReady,fontPromise]);if(req!==requestId)return;
 // Render the existing sample, then discard *all* authored metadata.
 // A PNG goes through exactly the same upload and OCR path as user artwork.
 demoMetadata('launch');
 let blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(req!==requestId||!blob)return;
 await loadFile(new File([blob],'launch-flattened.png',{type:'image/png'}));
 if(asset?.name==='launch-flattened.png'){$('sample').value='flat';$('downloadSample').hidden=false;$('fileMeta').textContent='1200 × 900 px · flattened PNG · pixel and OCR evidence only';log('sample-flattened');}
};
loadDemo('flat');
