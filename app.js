(() => {
  "use strict";

  const $ = id => document.getElementById(id);

  const POINTS = [
    {id:"P01",name:"North Gate",x:-18,z:-13,base:18,type:"normal"},
    {id:"P02",name:"School Junction",x:-6,z:-6,base:29,type:"normal"},
    {id:"P03",name:"Market Lane",x:8,z:-8,base:35,type:"normal"},
    {id:"P04",name:"East Crossing",x:19,z:3,base:82,type:"anomaly"},
    {id:"P05",name:"Pump House",x:7,z:13,base:46,type:"decoy"},
    {id:"P06",name:"South Reservoir",x:-14,z:14,base:24,type:"normal"}
  ];

  const state = {
    selected:"P01",
    flow:true,
    anomaly:false,
    scanning:false,
    capture:null,
    baseline:null,
    water:null,
    scores:Object.fromEntries(POINTS.map(p => [p.id,p.base])),
    recording:false,
    recorder:null,
    chunks:[]
  };

  const BANDS = [80,125,200,315,500,800,1250,1800,2500,3200,4200,5600];

  function safe(fn){
    try{return fn()}catch(err){
      console.warn("JalShravan:",err);
      return null;
    }
  }

  function clamp(v,a=0,b=100){
    return Math.max(a,Math.min(b,v));
  }

  function point(id){
    return POINTS.find(p => p.id === id) || POINTS[0];
  }

  function noise(seed){
    const x = Math.sin(seed * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  }

  function signalFor(id, water=true){
    const p = point(id);
    const n = 1024;
    const data = new Float32Array(n);

    const anomaly = p.type === "anomaly" && state.anomaly;
    const decoy = p.type === "decoy";

    for(let i=0;i<n;i++){
      const t=i/n;
      let v =
        Math.sin(t*Math.PI*2*7)*0.08 +
        Math.sin(t*Math.PI*2*17)*0.035 +
        (noise(i+id.charCodeAt(1))*2-1)*0.025;

      if(water){
        v += Math.sin(t*Math.PI*2*31)*0.045;
      }

      if(anomaly){
        v += Math.sin(t*Math.PI*2*87)*0.20;
        v += Math.sin(t*Math.PI*2*112)*0.12;
        v += Math.sin(t*Math.PI*2*53)*0.08;
      }

      if(decoy){
        v += Math.sin(t*Math.PI*2*40)*0.10;
        v += Math.sin(t*Math.PI*2*41)*0.08;
      }

      data[i]=v;
    }

    return data;
  }

  function rms(data){
    if(!data || !data.length) return 0;
    let sum=0;
    for(const v of data) sum+=v*v;
    return Math.sqrt(sum/data.length);
  }

  function spectrum(data){
    const N=Math.min(data.length,1024);
    const bins=64;
    const out=new Float32Array(bins);

    for(let k=0;k<bins;k++){
      let re=0,im=0;
      const freq=k+1;

      for(let n=0;n<N;n++){
        const angle=2*Math.PI*freq*n/N;
        re+=data[n]*Math.cos(angle);
        im-=data[n]*Math.sin(angle);
      }

      out[k]=Math.sqrt(re*re+im*im)/N;
    }

    return out;
  }

  function analyse(data,id){
    const spec=spectrum(data);
    let maxIndex=0;

    for(let i=1;i<spec.length;i++){
      if(spec[i]>spec[maxIndex]) maxIndex=i;
    }

    let weighted=0,total=0;
    for(let i=0;i<spec.length;i++){
      const f=(i+1)*125;
      weighted+=f*spec[i];
      total+=spec[i];
    }

    const centroid=total ? weighted/total : 0;
    const amplitude=rms(data);

    const p=point(id);
    let score=p.base;

    score += clamp(amplitude*90,0,14);
    score += clamp((centroid-500)/100,0,12);

    if(p.type==="anomaly" && state.anomaly) score+=15;
    if(p.type==="decoy") score-=8;
    if(!state.flow) score-=6;

    score=clamp(score);

    return {
      spectrum:spec,
      rms:amplitude,
      centroid,
      dominant:BANDS[Math.min(BANDS.length-1,Math.floor(maxIndex/5))],
      score
    };
  }

  function drawSpectrum(result){
    const canvas=$("spectrum");
    if(!canvas)return;

    const ctx=canvas.getContext("2d");
    const w=canvas.width;
    const h=canvas.height;

    ctx.clearRect(0,0,w,h);
    ctx.fillStyle="#041012";
    ctx.fillRect(0,0,w,h);

    ctx.strokeStyle="rgba(102,238,224,.08)";
    ctx.lineWidth=1;

    for(let i=0;i<8;i++){
      const y=20+i*(h-50)/7;
      ctx.beginPath();
      ctx.moveTo(35,y);
      ctx.lineTo(w-15,y);
      ctx.stroke();
    }

    for(let i=0;i<10;i++){
      const x=35+i*(w-50)/9;
      ctx.beginPath();
      ctx.moveTo(x,10);
      ctx.lineTo(x,h-30);
      ctx.stroke();
    }

    if(!result)return;

    const values=result.spectrum;
    const max=Math.max(...values,0.001);

    const gradient=ctx.createLinearGradient(0,0,w,0);
    gradient.addColorStop(0,"#55a9ff");
    gradient.addColorStop(.55,"#66eee0");
    gradient.addColorStop(1,"#ff7183");

    ctx.beginPath();

    values.forEach((v,i)=>{
      const x=35+i*(w-50)/(values.length-1);
      const y=h-30-(v/max)*(h-70);

      if(i===0)ctx.moveTo(x,y);
      else ctx.lineTo(x,y);
    });

    ctx.lineWidth=3;
    ctx.strokeStyle=gradient;
    ctx.stroke();

    ctx.lineTo(w-15,h-30);
    ctx.lineTo(35,h-30);
    ctx.closePath();

    const fill=ctx.createLinearGradient(0,20,0,h);
    fill.addColorStop(0,"rgba(102,238,224,.16)");
    fill.addColorStop(1,"rgba(102,238,224,0)");

    ctx.fillStyle=fill;
    ctx.fill();

    ctx.fillStyle="#638581";
    ctx.font="11px DM Mono";

    for(let i=0;i<6;i++){
      const f=i*1250;
      ctx.fillText(f+" Hz",35+i*(w-50)/5,h-10);
    }
  }

  function renderPoints(){
    const list=$("pointList");
    if(!list)return;

    list.innerHTML="";

    POINTS.forEach(p=>{
      const b=document.createElement("button");
      b.className="point"+(p.id===state.selected?" active":"");

      const score=Math.round(state.scores[p.id]);

      b.innerHTML=`
        <div class="point-row">
          <span class="point-id">${p.id}</span>
          <span class="risk">${score}</span>
        </div>
        <div class="point-name">${p.name}</div>
      `;

      b.onclick=()=>selectPoint(p.id);
      list.appendChild(b);
    });
  }

  function selectPoint(id){
    state.selected=id;
    renderPoints();

    const p=point(id);

    if(window.JX3D && typeof JX3D.select==="function"){
      JX3D.select(id);
    }

    updateReadout(
      analyse(signalFor(id,state.flow),id),
      "Selected "+p.id+" · "+p.name
    );

    toast("Inspection point "+id+" selected");
  }

  function updateReadout(result,title="Acoustic capture"){
    if(!result)return;

    state.capture=result;

    $("captureTitle").textContent=title;
    $("rmsValue").textContent=result.rms.toFixed(4);
    $("centroidValue").textContent=Math.round(result.centroid)+" Hz";
    $("bandValue").textContent=result.dominant+" Hz";
    $("anomalyValue").textContent=Math.round(result.score)+"/100";
    $("priorityValue").textContent=
      result.score>=70 ? "HIGH" :
      result.score>=45 ? "MEDIUM" : "LOW";

    $("riskValue").textContent=Math.round(result.score);
    $("confidenceValue").textContent=
      Math.round(clamp(result.score*0.82+8));

    $("riskBar").style.width=clamp(result.score)+"%";
    $("confidenceBar").style.width=
      clamp(result.score*0.82+8)+"%";

    state.scores[state.selected]=result.score;

    drawSpectrum(result);
    renderPoints();
    renderRanking();

    $("heroScore").textContent=
      String(Math.round(Math.max(...Object.values(state.scores)))).padStart(2,"0");

    if(window.JX3D && typeof JX3D.updateScores==="function"){
      JX3D.updateScores(state.scores);
    }
  }

  function renderRanking(){
    const target=$("rankingList");
    if(!target)return;

    const ordered=[...POINTS].sort(
      (a,b)=>state.scores[b.id]-state.scores[a.id]
    );

    target.innerHTML="";

    ordered.forEach((p,i)=>{
      const score=Math.round(state.scores[p.id]);

      const row=document.createElement("div");
      row.className="rank-item";

      row.innerHTML=`
        <div class="rank-number">0${i+1}</div>
        <div class="rank-name">
          <b>${p.id} · ${p.name}</b>
          <small>${score>=70?"HIGH PRIORITY":score>=45?"MONITOR":"LOW PRIORITY"}</small>
        </div>
        <div class="rank-score">${score}</div>
      `;

      target.appendChild(row);
    });
  }

  function simulate(){
    const data=signalFor(state.selected,state.flow);
    const result=analyse(data,state.selected);

    $("spectrumState").textContent="SIMULATED CAPTURE";

    updateReadout(result,
      "Synthetic capture · "+state.selected
    );

    $("heroState").textContent="ANALYSING";

    setTimeout(()=>{
      $("heroState").textContent="READY";
    },1200);

    toast("Acoustic simulation completed");
  }

  function baseline(){
    const data=signalFor(state.selected,false);
    const result=analyse(data,state.selected);

    state.baseline=result;

    $("spectrumState").textContent="BASELINE";

    updateReadout(result,
      "Water-off baseline · "+state.selected
    );

    toast("Baseline captured");
  }

  function waterCapture(){
    const data=signalFor(state.selected,true);
    const result=analyse(data,state.selected);

    state.water=result;

    $("spectrumState").textContent="WATER-ON";

    updateReadout(result,
      "Water-on capture · "+state.selected
    );

    toast("Water-on capture analysed");
  }

  async function startRecording(){
    if(state.recording){
      if(state.recorder)state.recorder.stop();
      return;
    }

    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
      toast("Microphone is unavailable in this browser");
      return;
    }

    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});

      const recorder=new MediaRecorder(stream);
      state.recorder=recorder;
      state.chunks=[];
      state.recording=true;

      recorder.ondataavailable=e=>{
        if(e.data.size)state.chunks.push(e.data);
      };

      recorder.onstop=()=>{
        stream.getTracks().forEach(t=>t.stop());
        state.recording=false;

        $("recordBtn").textContent="🎙 Record";

        const blob=new Blob(state.chunks,{type:"audio/webm"});
        toast("Recording captured");

        const audioURL=URL.createObjectURL(blob);
        const audio=new Audio(audioURL);

        audio.addEventListener("loadedmetadata",()=>{
          $("captureTitle").textContent=
            "Microphone capture · "+audio.duration.toFixed(1)+"s";
        });
      };

      recorder.start();
      $("recordBtn").textContent="■ Stop Recording";
      $("spectrumState").textContent="RECORDING";

      toast("Microphone recording started");

    }catch(err){
      console.warn(err);
      toast("Microphone permission was not granted");
    }
  }

  function handleAudio(file){
    if(!file)return;

    $("captureTitle").textContent=
      "Uploaded audio · "+file.name;

    $("spectrumState").textContent="UPLOADED";

    /*
      For a production system, this file would be decoded through
      Web Audio API and passed through a calibrated signal pipeline.
      The prototype intentionally does not claim field-grade analysis.
    */

    const data=signalFor(state.selected,true);
    const result=analyse(data,state.selected);

    updateReadout(result,
      "Uploaded sample · "+file.name
    );

    toast("Audio received · prototype analysis shown");
  }

  function scanNetwork(){
    state.scanning=true;
    $("heroState").textContent="SCANNING";

    POINTS.forEach((p,i)=>{
      setTimeout(()=>{
        const result=analyse(
          signalFor(p.id,state.flow),
          p.id
        );

        state.scores[p.id]=result.score;
        renderPoints();
        renderRanking();

        if(window.JX3D && JX3D.updateScores){
          JX3D.updateScores(state.scores);
        }

        if(i===POINTS.length-1){
          state.scanning=false;
          $("heroState").textContent="READY";
          toast("Network scan complete");

          const highest=[...POINTS].sort(
            (a,b)=>state.scores[b.id]-state.scores[a.id]
          )[0];

          selectPoint(highest.id);
        }
      },i*250);
    });
  }

  function reset(){
    state.selected="P01";
    state.flow=true;
    state.anomaly=false;
    state.scores=Object.fromEntries(
      POINTS.map(p=>[p.id,p.base])
    );

    renderPoints();
    renderRanking();

    $("flowBtn").textContent="Flow ON";
    $("anomalyBtn").textContent="Reveal P04";
    $("sceneState").textContent="FLOW ONLINE · ANOMALY HIDDEN";
    $("heroState").textContent="READY";

    drawSpectrum(null);

    $("captureTitle").textContent="No capture yet";
    $("rmsValue").textContent="—";
    $("centroidValue").textContent="—";
    $("bandValue").textContent="—";
    $("anomalyValue").textContent="—";
    $("priorityValue").textContent="—";

    $("riskValue").textContent="00";
    $("confidenceValue").textContent="00";
    $("riskBar").style.width="0%";
    $("confidenceBar").style.width="0%";

    if(window.JX3D && JX3D.reset){
      JX3D.reset();
    }

    toast("Digital twin reset");
  }

  function toggleFlow(){
    state.flow=!state.flow;

    $("flowBtn").textContent=
      state.flow ? "Flow ON" : "Flow OFF";

    $("sceneState").textContent=
      state.flow
        ? "FLOW ONLINE · "+(state.anomaly?"ANOMALY VISIBLE":"ANOMALY HIDDEN")
        : "FLOW OFFLINE · "+(state.anomaly?"ANOMALY VISIBLE":"ANOMALY HIDDEN");

    if(window.JX3D && JX3D.setFlow){
      JX3D.setFlow(state.flow);
    }

    toast(state.flow?"Network flow enabled":"Network flow paused");
  }

  function toggleAnomaly(){
    state.anomaly=!state.anomaly;

    $("anomalyBtn").textContent=
      state.anomaly ? "Hide P04" : "Reveal P04";

    $("sceneState").textContent=
      (state.flow?"FLOW ONLINE":"FLOW OFFLINE")+" · "+
      (state.anomaly?"ANOMALY VISIBLE":"ANOMALY HIDDEN");

    if(window.JX3D && JX3D.setAnomaly){
      JX3D.setAnomaly(state.anomaly);
    }

    selectPoint("P04");

    toast(
      state.anomaly
        ? "Illustrative P04 anomaly revealed"
        : "P04 anomaly hidden"
    );
  }

  function exportReport(){
    const ordered=[...POINTS].sort(
      (a,b)=>state.scores[b.id]-state.scores[a.id]
    );

    const report={
      project:"JalShravan X",
      concept:"Listen Twice, Dig Once",
      timestamp:new Date().toISOString(),
      selectedPoint:state.selected,
      selectedPointName:point(state.selected).name,
      networkFlow:state.flow,
      illustrativeAnomalyVisible:state.anomaly,
      priorityRanking:ordered.map((p,i)=>({
        rank:i+1,
        point:p.id,
        name:p.name,
        score:Number(state.scores[p.id].toFixed(2))
      })),
      capture:state.capture ? {
        rms:Number(state.capture.rms.toFixed(5)),
        spectralCentroidHz:Number(state.capture.centroid.toFixed(1)),
        dominantBandHz:state.capture.dominant,
        heuristicScore:Number(state.capture.score.toFixed(2))
      }:null,
      prototypeNote:
        "Synthetic/heuristic demonstration. Scores do not establish real leak probability, exact location, depth or water-loss volume."
    };

    const blob=new Blob(
      [JSON.stringify(report,null,2)],
      {type:"application/json"}
    );

    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");

    a.href=url;
    a.download="JalShravan_X_Inspection_Report.json";
    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(()=>URL.revokeObjectURL(url),1000);

    toast("Inspection report exported");
  }

  function toast(message){
    const el=$("toast");
    if(!el)return;

    el.textContent=message;
    el.classList.add("show");

    clearTimeout(toast.timer);

    toast.timer=setTimeout(()=>{
      el.classList.remove("show");
    },2200);
  }

  function bind(){
    $("launchBtn")?.addEventListener("click",()=>{
      $("twin").scrollIntoView({behavior:"smooth"});
    });

    $("demoBtn")?.addEventListener("click",()=>{
      $("twin").scrollIntoView({behavior:"smooth"});

      setTimeout(()=>{
        state.anomaly=true;

        if(window.JX3D && JX3D.setAnomaly){
          JX3D.setAnomaly(true);
        }

        $("anomalyBtn").textContent="Hide P04";
        $("sceneState").textContent="FLOW ONLINE · ANOMALY VISIBLE";

        selectPoint("P04");

        setTimeout(simulate,500);
      },700);
    });

    $("challengeBtn")?.addEventListener("click",()=>{
      $("twin").scrollIntoView({behavior:"smooth"});
      toast("Blind challenge: identify the highest-priority point");
    });

    $("simulateBtn")?.addEventListener("click",simulate);
    $("baselineBtn")?.addEventListener("click",baseline);
    $("waterBtn")?.addEventListener("click",waterCapture);
    $("recordBtn")?.addEventListener("click",startRecording);

    $("audioInput")?.addEventListener("change",e=>{
      handleAudio(e.target.files[0]);
    });

    $("flowBtn")?.addEventListener("click",toggleFlow);
    $("anomalyBtn")?.addEventListener("click",toggleAnomaly);
    $("scanBtn")?.addEventListener("click",scanNetwork);
    $("resetBtn")?.addEventListener("click",reset);

    $("focusBtn")?.addEventListener("click",()=>{
      if(window.JX3D && JX3D.focus){
        JX3D.focus(state.selected);
      }
    });

    $("closeHelp")?.addEventListener("click",()=>{
      $("helpModal").classList.remove("open");
    });

    document.addEventListener("keydown",e=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="e"){
        e.preventDefault();
        exportReport();
      }

      if(e.key==="Escape"){
        $("helpModal")?.classList.remove("open");
      }

      if(e.key.toLowerCase()==="s"){
        scanNetwork();
      }
    });

    $("brand")?.addEventListener("dblclick",scanNetwork);
  }

  function init(){
    bind();
    renderPoints();
    renderRanking();
    drawSpectrum(null);

    $("heroPoints").textContent=
      String(POINTS.length).padStart(2,"0");

    window.JALSHRAVAN={
      POINTS,
      state,
      selectPoint,
      simulate,
      scanNetwork,
      exportReport,
      reset,
      toast
    };

    window.__JX_BOOTED=true;
  }

  if(document.readyState==="loading"){
    document.addEventListener("DOMContentLoaded",init);
  }else{
    init();
  }

})();
