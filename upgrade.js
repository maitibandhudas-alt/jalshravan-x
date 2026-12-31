(() => {
  "use strict";

  const $=id=>document.getElementById(id);

  let scene,camera,renderer,root;
  let raycaster,mouse;
  let markers={};
  let particles=[];
  let pipes=[];
  let anomalyObjects=[];
  let flowObjects=[];
  let animationId=0;
  let selected="P01";
  let flow=true;
  let anomaly=false;

  const POINTS=[
    {id:"P01",name:"North Gate",x:-18,z:-13},
    {id:"P02",name:"School Junction",x:-6,z:-6},
    {id:"P03",name:"Market Lane",x:8,z:-8},
    {id:"P04",name:"East Crossing",x:19,z:3},
    {id:"P05",name:"Pump House",x:7,z:13},
    {id:"P06",name:"South Reservoir",x:-14,z:14}
  ];

  function safe(fn){
    try{return fn()}catch(e){
      console.warn("3D module recovered:",e);
      return null;
    }
  }

  function init(){
    createHero();

    if(!window.THREE){
      fallback();
      return;
    }

    const canvas=$("sceneCanvas");
    const container=$("scene");

    if(!canvas||!container){
      return;
    }

    scene=new THREE.Scene();
    scene.background=new THREE.Color(0x061315);
    scene.fog=new THREE.FogExp2(0x061315,.026);

    camera=new THREE.PerspectiveCamera(
      48,
      container.clientWidth/Math.max(container.clientHeight,1),
      .1,
      500
    );

    camera.position.set(32,30,38);
    camera.lookAt(0,0,0);

    renderer=new THREE.WebGLRenderer({
      canvas,
      antialias:true,
      alpha:false,
      powerPreference:"high-performance"
    });

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio||1,2)
    );

    renderer.setSize(
      container.clientWidth,
      container.clientHeight,
      false
    );

    renderer.outputColorSpace=THREE.SRGBColorSpace;

    root=new THREE.Group();
    scene.add(root);

    scene.add(
      new THREE.HemisphereLight(
        0x9eece5,
        0x061014,
        2.2
      )
    );

    const light=new THREE.DirectionalLight(
      0x8edfff,
      2.5
    );

    light.position.set(20,45,15);
    scene.add(light);

    raycaster=new THREE.Raycaster();
    mouse=new THREE.Vector2();

    createEnvironment();
    createRoads();
    createNetwork();
    createBuildings();
    createTrees();
    createReservoir();
    createMarkers();
    createDrone();

    canvas.addEventListener("pointerdown",onPointer);
    window.addEventListener("resize",resize);

    animate();
  }

  function createHero(){
    const canvas=$("heroCanvas");
    if(!canvas)return;

    const ctx=canvas.getContext("2d");

    function draw(t){
      const w=canvas.width=canvas.clientWidth*devicePixelRatio;
      const h=canvas.height=canvas.clientHeight*devicePixelRatio;

      ctx.clearRect(0,0,w,h);

      const cx=w/2;
      const cy=h/2;

      ctx.fillStyle="#061315";
      ctx.fillRect(0,0,w,h);

      ctx.save();
      ctx.translate(cx,cy);
      ctx.rotate(t*.00012);

      for(let r=40;r<Math.min(w,h)*.38;r+=38){
        ctx.beginPath();

        for(let i=0;i<=120;i++){
          const a=i/120*Math.PI*2;
          const pulse=Math.sin(a*5+t*.002)*3;
          const x=Math.cos(a)*(r+pulse);
          const y=Math.sin(a)*(r+pulse*.4);

          if(i===0)ctx.moveTo(x,y);
          else ctx.lineTo(x,y);
        }

        ctx.strokeStyle="rgba(102,238,224,.07)";
        ctx.stroke();
      }

      ctx.rotate(-t*.00024);

      const size=Math.min(w,h)*.23;

      ctx.strokeStyle="rgba(102,238,224,.5)";
      ctx.lineWidth=2;

      for(let i=0;i<6;i++){
        const a=i*Math.PI/3+t*.0004;
        const x=Math.cos(a)*size;
        const y=Math.sin(a)*size;

        ctx.beginPath();
        ctx.moveTo(0,0);
        ctx.lineTo(x,y);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(0,0,size*.58,0,Math.PI*2);
      ctx.strokeStyle="rgba(85,169,255,.4)";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0,0,size*.22,0,Math.PI*2);
      ctx.fillStyle="rgba(102,238,224,.18)";
      ctx.fill();

      ctx.restore();

      requestAnimationFrame(draw);
    }

    requestAnimationFrame(draw);
  }

  function fallback(){
    const canvas=$("sceneCanvas");

    if(canvas){
      const ctx=canvas.getContext("2d");

      function resizeFallback(){
        canvas.width=canvas.clientWidth*devicePixelRatio;
        canvas.height=canvas.clientHeight*devicePixelRatio;

        const w=canvas.width;
        const h=canvas.height;

        ctx.fillStyle="#061315";
        ctx.fillRect(0,0,w,h);

        ctx.strokeStyle="rgba(102,238,224,.09)";

        for(let x=0;x<w;x+=55){
          ctx.beginPath();
          ctx.moveTo(x,0);
          ctx.lineTo(x,h);
          ctx.stroke();
        }

        for(let y=0;y<h;y+=55){
          ctx.beginPath();
          ctx.moveTo(0,y);
          ctx.lineTo(w,y);
          ctx.stroke();
        }

        ctx.fillStyle="#66eee0";
        ctx.font="600 14px Manrope";
        ctx.fillText(
          "3D VIEW FALLBACK · DIGITAL TWIN DATA ONLINE",
          30,45
        );

        POINTS.forEach((p,i)=>{
          const x=w*.18+(i%3)*w*.31;
          const y=h*.3+Math.floor(i/3)*h*.35;

          ctx.beginPath();
          ctx.arc(x,y,9,0,Math.PI*2);
          ctx.fillStyle=i===3?"#ff7183":"#66eee0";
          ctx.fill();

          ctx.fillStyle="#a8c7c3";
          ctx.font="11px DM Mono";
          ctx.fillText(p.id+" · "+p.name,x+15,y+4);
        });
      }

      resizeFallback();
      window.addEventListener("resize",resizeFallback);
    }

    if($("sceneState")){
      $("sceneState").textContent=
        "3D FALLBACK · INSPECTION ONLINE";
    }
  }

  function createEnvironment(){
    const ground=new THREE.Mesh(
      new THREE.PlaneGeometry(90,90),
      new THREE.MeshStandardMaterial({
        color:0x07191b,
        roughness:.9,
        metalness:.1
      })
    );

    ground.rotation.x=-Math.PI/2;
    root.add(ground);

    const grid=new THREE.GridHelper(
      90,30,0x173d3e,0x10292b
    );

    grid.position.y=.02;
    root.add(grid);
  }

  function line(points,color=0x234c4e,width=.22){
    const curve=new THREE.CatmullRomCurve3(
      points.map(p=>new THREE.Vector3(p[0],p[1],p[2]))
    );

    const geo=new THREE.TubeGeometry(
      curve,
      50,
      width,
      8,
      false
    );

    const mat=new THREE.MeshStandardMaterial({
      color,
      emissive:color,
      emissiveIntensity:.15,
      roughness:.7
    });

    const mesh=new THREE.Mesh(geo,mat);
    root.add(mesh);

    return {mesh,curve};
  }

  function createRoads(){
    const roadMat=new THREE.MeshStandardMaterial({
      color:0x0c2527,
      roughness:1
    });

    const roads=[
      [-30,0,30,0],
      [0,0,0,30],
      [-24,-16,25,15]
    ];

    roads.forEach(r=>{
      const length=Math.hypot(r[2]-r[0],r[3]-r[1]);

      const road=new THREE.Mesh(
        new THREE.BoxGeometry(length,.08,3.2),
        roadMat
      );

      road.position.set(
        (r[0]+r[2])/2,
        .08,
        (r[1]+r[3])/2
      );

      road.rotation.y=
        Math.atan2(r[3]-r[1],r[2]-r[0]);

      root.add(road);
    });
  }

  function createNetwork(){
    const paths=[
      [[-18,-.9,-13],[-6,-.9,-6],[8,-.9,-8],[19,-.9,3]],
      [[-18,-.9,-13],[-14,-.9,14],[7,-.9,13],[19,-.9,3]],
      [[-6,-.9,-6],[0,-.9,5],[7,-.9,13]]
    ];

    paths.forEach(path=>{
      const obj=line(path,0x286e70,.25);
      pipes.push(obj);

      for(let i=0;i<8;i++){
        const s=new THREE.Mesh(
          new THREE.SphereGeometry(.13,8,8),
          new THREE.MeshBasicMaterial({
            color:0x66eee0
          })
        );

        s.userData={
          curve:obj.curve,
          progress:i/8
        };

        root.add(s);
        particles.push(s);
        flowObjects.push(s);
      }
    });

    const underground=new THREE.Mesh(
      new THREE.BoxGeometry(72,.025,72),
      new THREE.MeshBasicMaterial({
        color:0x061012,
        transparent:true,
        opacity:.2
      })
    );

    underground.position.y=-1.15;
    root.add(underground);
  }

  function createBuildings(){
    const buildings=[
      [-25,-7,6,5,4],
      [-18,5,7,6,5],
      [-6,-15,5,5,3],
      [3,-17,8,5,5],
      [15,-13,6,5,4],
      [18,10,7,6,5],
      [-2,18,6,6,4],
      [-21,20,8,5,4]
    ];

    buildings.forEach(b=>{
      const mesh=new THREE.Mesh(
        new THREE.BoxGeometry(b[2],b[4],b[3]),
        new THREE.MeshStandardMaterial({
          color:0x10282a,
          roughness:.8
        })
      );

      mesh.position.set(
        b[0],
        b[4]/2,
        b[1]
      );

      root.add(mesh);

      const roof=new THREE.Mesh(
        new THREE.BoxGeometry(
          b[2]*1.05,
          .15,
          b[3]*1.05
        ),
        new THREE.MeshStandardMaterial({
          color:0x163638
        })
      );

      roof.position.set(
        b[0],
        b[4]+.08,
        b[1]
      );

      root.add(roof);
    });
  }

  function createTrees(){
    for(let i=0;i<30;i++){
      const x=(Math.sin(i*4.3)*28);
      const z=(Math.cos(i*2.7)*25);

      if(Math.abs(x)<22 && Math.abs(z)<17)continue;

      const trunk=new THREE.Mesh(
        new THREE.CylinderGeometry(.13,.18,1.4,7),
        new THREE.MeshStandardMaterial({color:0x4a3527})
      );

      trunk.position.set(x,.7,z);
      root.add(trunk);

      const crown=new THREE.Mesh(
        new THREE.IcosahedronGeometry(
          .8+Math.sin(i)*.2,1
        ),
        new THREE.MeshStandardMaterial({
          color:0x123b34,
          roughness:1
        })
      );

      crown.position.set(x,1.7,z);
      root.add(crown);
    }
  }

  function createReservoir(){
    const reservoir=new THREE.Mesh(
      new THREE.CylinderGeometry(5,5,1.2,32),
      new THREE.MeshStandardMaterial({
        color:0x0b3035,
        roughness:.25,
        metalness:.25
      })
    );

    reservoir.position.set(-14,.6,14);
    root.add(reservoir);

    const water=new THREE.Mesh(
      new THREE.CylinderGeometry(4.7,.1,32,32),
      new THREE.MeshBasicMaterial({
        color:0x3dcfe0,
        transparent:true,
        opacity:.3
      })
    );

    water.position.set(-14,1.25,14);
    root.add(water);
  }

  function createMarkers(){
    POINTS.forEach(p=>{
      const group=new THREE.Group();

      group.position.set(p.x,.7,p.z);
      group.userData.id=p.id;

      const ring=new THREE.Mesh(
        new THREE.RingGeometry(.75,.84,32),
        new THREE.MeshBasicMaterial({
          color:0x66eee0,
          transparent:true,
          opacity:.8,
          side:THREE.DoubleSide
        })
      );

      ring.rotation.x=-Math.PI/2;
      group.add(ring);

      const sphere=new THREE.Mesh(
        new THREE.SphereGeometry(.28,16,16),
        new THREE.MeshStandardMaterial({
          color:0x66eee0,
          emissive:0x66eee0,
          emissiveIntensity:1.8
        })
      );

      sphere.userData.pointId=p.id;
      group.add(sphere);

      const stem=new THREE.Mesh(
        new THREE.CylinderGeometry(.025,.025,1.7,6),
        new THREE.MeshBasicMaterial({
          color:0x66eee0,
          transparent:true,
          opacity:.55
        })
      );

      stem.position.y=.85;
      group.add(stem);

      root.add(group);

      markers[p.id]={
        group,
        ring,
        sphere
      };
    });
  }

  function createDrone(){
    const drone=new THREE.Group();

    drone.position.set(-3,10,-4);

    const body=new THREE.Mesh(
      new THREE.BoxGeometry(2.3,.35,1.2),
      new THREE.MeshStandardMaterial({
        color:0x1b393c,
        metalness:.7,
        roughness:.25
      })
    );

    drone.add(body);

    [-1,1].forEach(x=>{
      [-1,1].forEach(z=>{
        const arm=new THREE.Mesh(
          new THREE.BoxGeometry(1.2,.12,.12),
          new THREE.MeshStandardMaterial({
            color:0x66eee0,
            emissive:0x66eee0,
            emissiveIntensity:.5
          })
        );

        arm.position.set(x*.8,.05,z*.35);
        arm.rotation.y=x*z*.35;
        drone.add(arm);

        const rotor=new THREE.Mesh(
          new THREE.CylinderGeometry(.35,.35,.05,32),
          new THREE.MeshBasicMaterial({
            color:0x55a9ff,
            transparent:true,
            opacity:.55
          })
        );

        rotor.rotation.x=Math.PI/2;
        rotor.position.set(x*1.05,.15,z*.55);
        drone.add(rotor);
      });
    });

    drone.userData.drone=true;
    root.add(drone);

    thisDrone=drone;
  }

  let thisDrone=null;

  function onPointer(event){
    if(!renderer||!camera||!raycaster)return;

    const rect=renderer.domElement.getBoundingClientRect();

    mouse.x=((event.clientX-rect.left)/rect.width)*2-1;
    mouse.y=-((event.clientY-rect.top)/rect.height)*2+1;

    raycaster.setFromCamera(mouse,camera);

    const objects=Object.values(markers)
      .map(m=>m.sphere);

    const hits=raycaster.intersectObjects(objects,false);

    if(hits.length){
      const id=hits[0].object.userData.pointId;
      select(id);

      if(window.JALSHRAVAN){
        JALSHRAVAN.selectPoint(id);
      }
    }
  }

  function select(id){
    if(!markers[id])return;

    selected=id;

    Object.keys(markers).forEach(key=>{
      const m=markers[key];

      if(key===id){
        m.group.scale.setScalar(1.35);
        m.sphere.material.emissiveIntensity=3;
      }else{
        m.group.scale.setScalar(1);
        m.sphere.material.emissiveIntensity=1.3;
      }
    });
  }

  function updateScores(scores){
    if(!scores)return;

    Object.keys(markers).forEach(id=>{
      const score=scores[id]||0;
      const m=markers[id];

      if(score>=70){
        m.sphere.material.color.set(0xff7183);
        m.sphere.material.emissive.set(0xff7183);
        m.ring.material.color.set(0xff7183);
      }else if(score>=45){
        m.sphere.material.color.set(0xffd76b);
        m.sphere.material.emissive.set(0xffd76b);
        m.ring.material.color.set(0xffd76b);
      }else{
        m.sphere.material.color.set(0x66eee0);
        m.sphere.material.emissive.set(0x66eee0);
        m.ring.material.color.set(0x66eee0);
      }
    });
  }

  function setFlow(value){
    flow=value;

    flowObjects.forEach(o=>{
      o.visible=value;
    });
  }

  function setAnomaly(value){
    anomaly=value;

    anomalyObjects.forEach(o=>{
      o.visible=value;
    });

    if(markers.P04){
      markers.P04.ring.visible=value||selected==="P04";
    }
  }

  function focus(id){
    if(!markers[id]||!camera)return;

    selected=id;

    const target=markers[id].group.position.clone();

    const start=camera.position.clone();

    const destination=new THREE.Vector3(
      target.x+12,
      target.y+13,
      target.z+15
    );

    const startTime=performance.now();
    const duration=850;

    function move(now){
      const t=Math.min(1,(now-startTime)/duration);
      const ease=t<.5
        ?2*t*t
        :-1+(4-2*t)*t;

      camera.position.lerpVectors(
        start,
        destination,
        ease
      );

      camera.lookAt(target);

      if(t<1)requestAnimationFrame(move);
    }

    requestAnimationFrame(move);
  }

  function reset(){
    if(!camera)return;

    camera.position.set(32,30,38);
    camera.lookAt(0,0,0);

    select("P01");
    setFlow(true);
    setAnomaly(false);
  }

  function resize(){
    const container=$("scene");
    if(!renderer||!camera||!container)return;

    const w=container.clientWidth;
    const h=Math.max(container.clientHeight,1);

    camera.aspect=w/h;
    camera.updateProjectionMatrix();

    renderer.setSize(w,h,false);
  }

  function animate(){
    animationId=requestAnimationFrame(animate);

    const t=performance.now()*.001;

    particles.forEach(p=>{
      const d=p.userData;
      if(!d.curve)return;

      d.progress=(d.progress+.0018)%1;

      const pos=d.curve.getPointAt(d.progress);
      p.position.copy(pos);
    });

    Object.values(markers).forEach((m,i)=>{
      const pulse=1+Math.sin(t*2.5+i)*.08;

      m.ring.scale.setScalar(pulse);

      if(m.group.userData.id==="P04" && anomaly){
        m.ring.rotation.z=t*.7;
        m.ring.scale.setScalar(
          1.1+Math.sin(t*5)*.16
        );
      }
    });

    if(thisDrone){
      thisDrone.position.y=
        9.5+Math.sin(t*.8)*.8;

      thisDrone.position.x=
        Math.sin(t*.18)*17;

      thisDrone.position.z=
        Math.cos(t*.23)*13;

      thisDrone.rotation.y=
        Math.sin(t*.18)*.5;
    }

    if(renderer&&scene&&camera){
      renderer.render(scene,camera);
    }
  }

  window.JX3D={
    select,
    focus,
    reset,
    setFlow,
    setAnomaly,
    updateScores
  };

  if(document.readyState==="loading"){
    document.addEventListener("DOMContentLoaded",init);
  }else{
    init();
  }

})();
