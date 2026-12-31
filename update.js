(() => {
  "use strict";

  const $=id=>document.getElementById(id);

  function revealOnScroll(){
    const elements=document.querySelectorAll(
      ".panel,.step,.section-head,.hero > div"
    );

    const observer=new IntersectionObserver(
      entries=>{
        entries.forEach(entry=>{
          if(entry.isIntersecting){
            entry.target.style.opacity="1";
            entry.target.style.transform="translateY(0)";
            observer.unobserve(entry.target);
          }
        });
      },
      {threshold:.08}
    );

    elements.forEach(el=>{
      el.style.opacity="0";
      el.style.transform="translateY(18px)";
      el.style.transition=
        "opacity .7s ease, transform .7s ease";

      observer.observe(el);
    });
  }

  function buttonEffects(){
    document.querySelectorAll(".btn").forEach(button=>{
      button.addEventListener("pointermove",e=>{
        const r=button.getBoundingClientRect();

        button.style.setProperty(
          "--mx",
          ((e.clientX-r.left)/r.width*100)+"%"
        );

        button.style.setProperty(
          "--my",
          ((e.clientY-r.top)/r.height*100)+"%"
        );
      });

      button.addEventListener("pointerleave",()=>{
        button.style.removeProperty("--mx");
        button.style.removeProperty("--my");
      });
    });
  }

  function keyboardHint(){
    const hint=document.createElement("div");

    hint.textContent=
      "S scan · Ctrl/Cmd + E export · Esc close";

    hint.style.position="fixed";
    hint.style.left="18px";
    hint.style.bottom="34px";
    hint.style.zIndex="80";
    hint.style.color="#55736f";
    hint.style.font='9px "DM Mono",monospace';
    hint.style.opacity=".75";

    document.body.appendChild(hint);

    setTimeout(()=>{
      hint.style.transition="opacity 1s";
      hint.style.opacity="0";

      setTimeout(()=>hint.remove(),1100);
    },5000);
  }

  function sessionClock(){
    const status=document.querySelector(".status-pill");

    if(!status)return;

    const clock=document.createElement("span");

    clock.style.marginLeft="7px";
    clock.style.opacity=".7";

    status.appendChild(clock);

    function update(){
      const d=new Date();

      clock.textContent=
        d.toLocaleTimeString([],{
          hour:"2-digit",
          minute:"2-digit",
          second:"2-digit"
        });
    }

    update();
    setInterval(update,1000);
  }

  function pulseSelected(){
    setInterval(()=>{
      const active=document.querySelector(".point.active");

      if(active){
        active.style.boxShadow=
          "0 0 0 1px rgba(102,238,224,.08), 0 0 25px rgba(102,238,224,.04)";

        setTimeout(()=>{
          active.style.boxShadow="";
        },400);
      }
    },1800);
  }

  function startup(){
    const hero=document.querySelector(".hero");

    if(hero){
      hero.animate(
        [
          {opacity:0,transform:"translateY(20px)"},
          {opacity:1,transform:"translateY(0)"}
        ],
        {
          duration:850,
          easing:"cubic-bezier(.2,.8,.2,1)",
          fill:"both"
        }
      );
    }

    if(window.JALSHRAVAN){
      setTimeout(()=>{
        JALSHRAVAN.toast(
          "JalShravan X digital twin ready"
        );
      },1000);
    }
  }

  function addExportShortcut(){
    document.addEventListener("keydown",e=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="e"){
        const app=window.JALSHRAVAN;

        if(app&&app.exportReport){
          e.preventDefault();
          app.exportReport();
        }
      }
    });
  }

  function init(){
    revealOnScroll();
    buttonEffects();
    keyboardHint();
    sessionClock();
    pulseSelected();
    startup();
    addExportShortcut();

    window.JALSHRAVAN_UI={
      ready:true
    };
  }

  if(document.readyState==="loading"){
    document.addEventListener("DOMContentLoaded",init);
  }else{
    init();
  }

})();
