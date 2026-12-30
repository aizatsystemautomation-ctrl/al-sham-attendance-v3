/* Al Sham V3.1.9 — local analysis and PDF renderer, no external services. */
(function(){
'use strict';
const blue='#173b91',navy='#142b70',gold='#caa54c',ink='#18294b',muted='#60708b',pale='#f0f3fa';
const palette=[blue,'#a22a37',gold,'#287d86','#7d62b1','#668152','#a8afbc'];
const statusNames=['Present','Absent','Replacement','Late','Medical Leave','Excused','Pending'];
const statusColors=Object.fromEntries(statusNames.map((n,i)=>[n,palette[i]]));
const slots=['MORNING','AFTERNOON','EVENING','NIGHT'];
const days=['','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const monthName=x=>new Date(x.slice(0,7)+'-01T12:00:00Z').toLocaleDateString('en-MY',{month:'long',year:'numeric',timeZone:'UTC'});
const displayDate=d=>d.split('-').reverse().join('/');
const dayName=x=>days[x.iso_weekday]||new Date(x.session_date+'T12:00:00Z').toLocaleDateString('en-MY',{weekday:'long',timeZone:'UTC'});
const clean=x=>String(x??'').trim();
const mark=z=>z.test_mark!==null&&z.test_mark!==undefined&&z.test_mark!==''&&Number.isFinite(Number(z.test_mark))&&Number(z.test_mark)>=0&&Number(z.test_mark)<=100?Number(z.test_mark):null;
const fmt=n=>n===null?'—':Number(n.toFixed(2))+'%';
const taskPrefix='\u2063• ';
function unpackTasks(text){
 const s=String(text??'');
 return !s.trim()?[]:s.startsWith(taskPrefix)?s.slice(taskPrefix.length).split('\n'+taskPrefix):[s];
}
function packTasks(values){
 const a=values.map(x=>x.replaceAll('\u2063• ','• ').trim()).filter(Boolean);
 return a.length>1?taskPrefix+a.join('\n'+taskPrefix):a[0]||null;
}
function taskText(value){
 const a=unpackTasks(value);
 return a.length?a.map((v,i)=>(i+1)+'. '+v).join('\n'):'—';
}
function build(a,subject='',from='',to=''){
 const m=a.period_month.slice(0,7);if(from&&(!from.startsWith(m+'-')||from>to&&to))throw Error('Choose a valid start date in the selected month.');
 if(to&&!to.startsWith(m+'-'))throw Error('Choose an end date in the selected month.');
 const records=(a.detail||[]).filter(x=>(!from||x.session_date>=from)&&(!to||x.session_date<=to)&&(!subject||(x.subjects||[]).some(z=>z.subject_id===subject))).map(x=>({...x,subjects:(x.subjects||[]).filter(z=>!subject||z.subject_id===subject)})).sort((x,y)=>x.session_date.localeCompare(y.session_date)||slots.indexOf(x.session_slot)-slots.indexOf(y.session_slot)||String(x.record_id).localeCompare(String(y.record_id)));
 const counts=Object.fromEntries(statusNames.map(n=>[n,0]));
 let other=0;for(const x of records){const k=x.status==='PENDING'?'Pending':x.status;if(Object.hasOwn(counts,k))counts[k]++;else other++;}
 if(other){counts.Other=other;}
 const attended=counts.Present+counts.Replacement+counts.Late,denom=attended+counts.Absent;
 const names=new Map((a.available_subjects||[]).filter(z=>!subject||z.subject_id===subject).map(z=>[z.subject_id,z.name]));
 const series=new Map();const tests=[];
 records.forEach((r,index)=>{for(const z of r.subjects){const v=mark(z);if(v!==null){if(!series.has(z.subject_id))series.set(z.subject_id,{name:names.get(z.subject_id)||z.name,points:[]});series.get(z.subject_id).points.push({index,value:v});tests.push(v);}}});
 return {student:a.student,month:m,monthLabel:monthName(m),asOf:a.as_of,scope:a.scope,from,to,subject,subjectLabel:subject?(names.get(subject)||'Selected subject'):(names.size?[...names.values()].join(', '):'All subjects'),records,counts,attended,rate:denom?Math.round(attended/denom*1000)/10:null,series:[...series.values()],testCount:tests.length,avg:tests.length?tests.reduce((s,v)=>s+v,0)/tests.length:null,latest:tests.length?tests.at(-1):null};
}
function text(ctx,t,x,y,size=12,color=ink,weight='400',align='left'){ctx.font=weight+' '+size+'px Arial, sans-serif';ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='alphabetic';ctx.fillText(String(t),x,y);}
function rect(ctx,x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
function line(ctx,x1,y1,x2,y2,color,width=1){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
function wrap(ctx,t,w,size=12,weight='400'){
 ctx.font=weight+' '+size+'px Arial, sans-serif';const result=[];
 for(const para of String(t??'').replace(/\r/g,'').split('\n')){
  let buf='';for(const word of para.split(/\s+/).filter(Boolean)){
   if(buf&&ctx.measureText(buf+' '+word).width<=w){buf+=' '+word;continue;}
   if(buf){result.push(buf);buf='';}
   let piece='';for(const ch of Array.from(word)){if(piece&&ctx.measureText(piece+ch).width>w){result.push(piece);piece='';}piece+=ch;}buf=piece;
  }result.push(buf);
 }return result.length?result:[''];
}
function drawWrapped(ctx,t,x,y,w,size=12,color=ink,weight='400',lh=size+4){const lines=wrap(ctx,t,w,size,weight);for(const l of lines){text(ctx,l,x,y,size,color,weight);y+=lh;}return y;}
function legendColor(n){return statusColors[n]||'#777f8d';}
function donut(ctx,model,x,y,w,h){
 const entries=Object.entries(model.counts);const total=model.records.length;
 const r=Math.min(w*.20,h*.34),cx=x+r+6,cy=y+h*.47;let angle=-Math.PI/2;
 if(!total){ctx.strokeStyle='#e2e8f0';ctx.lineWidth=r*.45;ctx.beginPath();ctx.arc(cx,cy,r*.75,0,Math.PI*2);ctx.stroke();}
 for(const [key,n] of entries){if(!n)continue;const end=angle+Math.PI*2*n/total;ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,r,angle,end);ctx.closePath();ctx.fillStyle=legendColor(key);ctx.fill();angle=end;}
 ctx.fillStyle='white';ctx.beginPath();ctx.arc(cx,cy,r*.61,0,Math.PI*2);ctx.fill();
 text(ctx,total,cx,cy+5,Math.max(13,r*.42),navy,'700','center');text(ctx,'sessions',cx,cy+17,8,muted,'400','center');
 const lx=x+r*2+20,lw=w-(lx-x)-3,lh=Math.min(19,(h-6)/entries.length);
 entries.forEach(([key,n],i)=>{const yy=y+13+i*lh;rect(ctx,lx,yy-8,8,8,legendColor(key));text(ctx,key,lx+13,yy,Math.max(8,Math.min(11,lw/11)),ink);text(ctx,n,x+w-2,yy,10,navy,'700','right');});
}
function graph(ctx,model,x,y,w,h){
 const series=model.series,records=model.records;const left=x+27,right=x+w-8,top=y+9,bottom=y+h-33;
 if(!model.testCount){text(ctx,'No recorded test marks',x+w/2,y+h/2,12,muted,'400','center');return;}
 const idx=[...new Set(series.flatMap(s=>s.points.map(p=>p.index)))].sort((a,b)=>a-b),positions=new Map(idx.map((v,i)=>[v,idx.length===1?(left+right)/2:left+i*(right-left)/(idx.length-1)]));
 for(const v of [0,25,50,75,100]){const yy=bottom-(bottom-top)*v/100;line(ctx,left,yy,right,yy,'#e1e7f2',.7);text(ctx,v+'%',left-5,yy+3,8,muted,'400','right');}
 for(let i=0;i<series.length;i++){const points=series[i].points,color=palette[i%palette.length];ctx.beginPath();points.forEach((p,j)=>{const xx=positions.get(p.index),yy=bottom-(bottom-top)*p.value/100;j?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);});ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke();for(const p of points){const xx=positions.get(p.index),yy=bottom-(bottom-top)*p.value/100;ctx.beginPath();ctx.arc(xx,yy,2.8,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();}}
 const maxLabels=Math.max(2,Math.floor((right-left)/45)),chosen=new Set();for(let i=0;i<Math.min(maxLabels,idx.length);i++)chosen.add(Math.round(i*(idx.length-1)/Math.max(1,Math.min(maxLabels,idx.length)-1)));
 for(const i of chosen){const r=records[idx[i]],xx=positions.get(idx[i]);text(ctx,r.session_date.slice(8)+'/'+r.session_date.slice(5,7),xx,bottom+13,8,muted,'400','center');text(ctx,r.session_slot.slice(0,3),xx,bottom+23,7,muted,'400','center');}
}
function paintCanvas(canvas,model,kind){const w=420,h=182;canvas.width=w*2;canvas.height=h*2;const ctx=canvas.getContext('2d');ctx.scale(2,2);rect(ctx,0,0,w,h,'white');(kind==='donut'?donut:graph)(ctx,model,8,4,w-16,h-8);}
function drawWeb(model){const d=document.getElementById('attendanceChart'),g=document.getElementById('testChart');if(d)paintCanvas(d,model,'donut');if(g)paintCanvas(g,model,'graph');}
function loadLogo(){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(Error('Report logo unavailable. Refresh the app before generating PDF.'));i.src='./report-logo.webp';});}
const W=620,H=877,S=2,margin=34,bodyW=W-margin*2;
function pageCanvas(){const c=document.createElement('canvas');c.width=W*S;c.height=H*S;const ctx=c.getContext('2d');ctx.scale(S,S);rect(ctx,0,0,W,H,'#fff');return {c,ctx};}
function header(ctx,model,logo,index){
 rect(ctx,0,0,W,105,navy);rect(ctx,0,105,W,4,gold);
 ctx.drawImage(logo,margin-15,5,86,89);
 text(ctx,'AL SHAM',margin+70,34,22,'#fff','700');text(ctx,'ATTENDANCE & ACADEMIC REPORT',margin+70,53,11,'#efd385','700');
 text(ctx,model.monthLabel,W-margin,82,11,'#fff','400','right');
 let y=134;
 text(ctx,index?'SESSION PROGRESS  /  CONTINUED':'STUDENT PROFILE',margin,y,10,blue,'700');y+=22;
 y=drawWrapped(ctx,model.student.student_name,margin,y,bodyW,20,navy,'700',24);
 y=drawWrapped(ctx,'Student ID: '+model.student.student_code+'  |  '+(model.from||model.to?'Date range: '+(model.from||model.month+'-01')+' to '+(model.to||model.asOf||'month end'):'Month: '+model.monthLabel),margin,y,bodyW,11,muted,'400',15);
 y=drawWrapped(ctx,'Subject: '+model.subjectLabel,margin,y,bodyW,11,ink,'400',15);
 y=drawWrapped(ctx,'Data as of: '+(model.asOf||'—')+(model.scope==='TEACHER_SUBJECT_SCOPE'?'  |  Teacher-authorized subject scope':''),margin,y,bodyW,9,muted,'400',13);
 return y+8;
}
function footer(ctx,num,total){line(ctx,margin,H-38,W-margin,H-38,gold,1);text(ctx,'Al Sham · Student Attendance & Academic Report',margin,H-20,9,muted);text(ctx,'Page '+num+' of '+total,W-margin,H-20,9,blue,'700','right');}
function chartBlock(ctx,model,y){
 const metrics=[['Recorded sessions',model.records.length],['Attendance rate',fmt(model.rate)],['Tests recorded',model.testCount],['Average mark',fmt(model.avg)]];
 const cw=(bodyW-18)/4;metrics.forEach(([k,v],i)=>{const x=margin+i*(cw+6);rect(ctx,x,y,cw,48,pale);rect(ctx,x,y,3,48,gold);text(ctx,k,x+8,y+17,9,muted);text(ctx,v,x+8,y+35,16,navy,'700');});y+=69;
 const gap=16,half=(bodyW-gap)/2;const x2=margin+half+gap;
 text(ctx,'ATTENDANCE STATUS',margin,y,11,blue,'700');text(ctx,'TEST MARK TREND (%)',x2,y,11,blue,'700');y+=9;
 donut(ctx,model,margin,y,half,151);graph(ctx,model,x2,y,half,151);y+=160;
 const label=model.series.map(s=>s.name);let lx=x2,ly=y;
 model.series.forEach((s,i)=>{ctx.font='9px Arial';const wid=Math.min(half,ctx.measureText(s.name).width+18);if(lx+wid>x2+half){ly+=12;lx=x2;}rect(ctx,lx,ly-7,7,7,palette[i%palette.length]);text(ctx,s.name.length>30?s.name.slice(0,29)+'…':s.name,lx+10,ly,9,ink);lx+=wid+8;});
 y=Math.max(y,ly)+21;
 y=drawWrapped(ctx,'Attendance rate = (Present + Replacement + Late) / (Present + Replacement + Late + Absent). Pending and excused sessions are not counted in the rate.',margin,y,bodyW,9,muted,'400',12);
 return y+7;
}
function encodeJPEG(canvas){return new Promise((res,rej)=>canvas.toBlob(b=>b?b.arrayBuffer().then(v=>res(new Uint8Array(v)),rej):rej(Error('PDF page encoding failed')),'image/jpeg',.92));}
function pdfBytes(images){
 const enc=new TextEncoder(),parts=[];let pos=0;const offsets=[0],n=2+images.length*3;
 function append(v){const b=typeof v==='string'?enc.encode(v):v;parts.push(b);pos+=b.length;}
 function obj(id,body,stream){offsets[id]=pos;append(id+' 0 obj\n'+body);if(stream){append('\nstream\n');append(stream);append('\nendstream');}append('\nendobj\n');}
 append('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Count '+images.length+' /Kids ['+images.map((_,i)=>(3+3*i)+' 0 R').join(' ')+'] >>');
 images.forEach((b,i)=>{const pid=3+3*i,img=pid+1,content=pid+2;obj(pid,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+img+' 0 R >> >> /Contents '+content+' 0 R >>');obj(img,'<< /Type /XObject /Subtype /Image /Width '+(W*S)+' /Height '+(H*S)+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+b.length+' >>',b);const c=enc.encode('q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n');obj(content,'<< /Length '+c.length+' >>',c);});
 const start=pos;append('xref\n0 '+(n+1)+'\n0000000000 65535 f \n');for(let i=1;i<=n;i++)append(String(offsets[i]).padStart(10,'0')+' 00000 n \n');append('trailer\n<< /Size '+(n+1)+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');return new Blob(parts,{type:'application/pdf'});
}
async function makePDF(model,logo){
 const pages=[];let p,y;
 function open(first){p=pageCanvas();pages.push(p);y=header(p.ctx,model,logo,pages.length-1);if(first)y=chartBlock(p.ctx,model,y);if(y>H-107){p=pageCanvas();pages.push(p);y=header(p.ctx,model,logo,pages.length-1);}text(p.ctx,'SESSION PROGRESS',margin,y,11,blue,'700');y+=14;}
 function ensure(h){if(y+h>H-52)open(false);}
 open(true);
 if(!model.records.length){text(p.ctx,'No session records for the selected filters.',margin,y+17,12,muted);}
 for(const [i,r] of model.records.entries()){
  const heading=displayDate(r.session_date)+'  ·  '+dayName(r)+'  ·  '+r.session_slot+'  ·  '+r.status;
  const teacher='Teacher: '+clean(r.teacher_name);
  const items=[];
  if(r.replacement)items.push('Replacement for: '+clean(r.replacement.original_teacher_name)+' · '+(days[r.replacement.original_iso_weekday]||'')+' · '+clean(r.replacement.original_session_slot));
  for(const z of r.subjects){items.push(clean(z.name)+' | Test: '+fmt(mark(z))+'\nProgress\n'+taskText(z.progress)+(clean(z.remark)?'\nRemark: '+clean(z.remark):''));}
  if(!items.length)items.push('No academic entries.');
  const lines=items.flatMap((s,j)=>wrap(p.ctx,s,bodyW-20,11).concat(j<items.length-1?['']:[]));
  const headingLines=wrap(p.ctx,heading,bodyW-20,11,'700'),teacherLines=wrap(p.ctx,teacher,bodyW-20,10);
  const hh=headingLines.length*14+teacherLines.length*13+15;
  ensure(hh+28);
  rect(p.ctx,margin,y,bodyW,hh,pale);rect(p.ctx,margin,y,3,hh,gold);
  let yy=y+14;for(const l of headingLines){text(p.ctx,l,margin+10,yy,11,navy,'700');yy+=14;}for(const l of teacherLines){text(p.ctx,l,margin+10,yy,10,muted);yy+=13;}y+=hh+15;
  for(const l of lines){if(y+15>H-52){open(false);text(p.ctx,displayDate(r.session_date)+' · '+r.session_slot+' (continued)',margin,y,11,navy,'700');y+=18;}text(p.ctx,l,margin+10,y,11,ink);y+=15;}
  line(p.ctx,margin,y+1,W-margin,y+1,'#e0e5ef',.7);y+=13;
 }
 pages.forEach((p,i)=>footer(p.ctx,i+1,pages.length));const images=[];for(const p of pages)images.push(await encodeJPEG(p.c));return pdfBytes(images);
}
async function generate(model){return makePDF(model,await loadLogo());}
function base64(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('Unable to read PDF'));reader.readAsDataURL(blob);});}
function save(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
window.AttendanceReport={packTasks,unpackTasks,taskText,build,drawWeb,generate,base64,save,fmt,dayName,displayDate,palette,makePDF};
})();
