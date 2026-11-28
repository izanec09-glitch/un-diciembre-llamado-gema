const START_DATE = new Date("2026-08-13T21:22:00+02:00");
const FIRST_DATE = new Date("2026-09-18T20:00:00+02:00");
const PREVIEW = new URLSearchParams(location.search).has("preview");
const EDIT_MODE = new URLSearchParams(location.search).has("edit");

const doors = [
 {n:1,title:"Nuestra primera foto",kind:"photo",intro:"Nuestra primera foto juntos, un pequeño recuerdo de cómo empezó todo esto. Quería guardarla aquí porque es la primera de muchas, y que quede claro que todavía nos quedan muchísimas fotos, momentos y recuerdos por crear.",label:"Sube aquí nuestra primera foto."},
 {n:2,title:"¿Quién nos conoce más?",kind:"quiz"},
 {n:3,title:"Una confesión",kind:"confession"},
 {n:4,title:"Así empezó todo",kind:"firstchat"},
 {n:5,title:"Nuestro fotomatón",kind:"booth"},
 {n:6,title:"El tiempo contigo",kind:"timer"},
 {n:7,title:"Un detalle para ti",kind:"photo",intro:"Quería dejarte por aquí una foto nuestra y recordarte que me gusta mucho todo lo que estamos compartiendo. Todavía nos quedan un montón de momentos por vivir.",label:"Elige la foto para este recuerdo."},
 {n:8,title:"Evaluación de nuestros servicios",kind:"survey"},
 {n:9,title:"Los premios Gema",kind:"awards"},
 {n:10,title:"Una canción pendiente",kind:"music"},
 {n:11,title:"Vale por una cena",kind:"dinner"},
 {n:12,title:"Hoy nos vemos",kind:"today"},
 {n:13,title:"Tres meses",kind:"months"},
 {n:14,title:"Nuestro cielo",kind:"sky"},
 {n:15,title:"Tú eliges el plan",kind:"plans"},
 {n:16,title:"Un puzle sorpresa",kind:"puzzle"},
 {n:17,title:"El detector de amor",kind:"detector"},
 {n:18,title:"Día de cine",kind:"cinema"},
 {n:19,title:"El mono que siempre quise",kind:"monkey"},
 {n:20,title:"Declaración de Hacienda",kind:"tax"},
 {n:21,title:"La multa de tráfico",kind:"fine"},
 {n:22,title:"Nuestras llamadas",kind:"calls"},
 {n:23,title:"Planes pendientes",kind:"pending"},
 {n:24,title:"Feliz Navidad",kind:"christmas"}
];

let doorOverrides = {};
let editorPhotos = [];
let supabaseClient = null;
let selectedPuzzle = null;
let toastTimer;
let boothPhotos = {};

const cfg = window.SUPABASE_CONFIG || {};

if (
 window.supabase &&
 cfg.url &&
 cfg.anonKey &&
 !cfg.anonKey.includes("PEGA_AQUI")
) {
 supabaseClient = window.supabase.createClient(cfg.url, cfg.anonKey);
}

const calendar = document.getElementById("calendar");
const backdrop = document.getElementById("modal-backdrop");
const modalTitle = document.getElementById("modal-title");
const modalContent = document.getElementById("modal-content");

function escapeHtml(value){
 return String(value ?? "").replace(/[&<>"']/g,c=>({
  "&":"&amp;",
  "<":"&lt;",
  ">":"&gt;",
  '"':"&quot;",
  "'":"&#39;"
 }[c]));
}

function todayMadrid(){
 const parts = new Intl.DateTimeFormat("en-CA",{
  timeZone:"Europe/Madrid",
  year:"numeric",
  month:"2-digit",
  day:"2-digit"
 }).formatToParts(new Date());

 const o={};
 parts.forEach(p=>o[p.type]=p.value);

 return `${o.year}-${o.month}-${o.day}`;
}

function unlockedCount(){
 if(PREVIEW) return 24;

 const d=todayMadrid();

 if(d<"2026-12-01") return 0;
 if(d>="2026-12-25") return 24;

 return Math.max(0,Math.min(24,Number(d.slice(8,10))));
}

function renderCalendar(){
 const count=unlockedCount();

 calendar.innerHTML="";

 doors.forEach(door=>{
  const opened=door.n<=count;

  const b=document.createElement("button");

  b.className=`door ${opened?"opened":"locked"}`;
  b.disabled=!opened;

  const shownTitle=doorOverrides[door.n]?.title || door.title;

  b.setAttribute(
   "aria-label",
   opened
    ? `Abrir día ${door.n}: ${shownTitle}`
    : `Día ${door.n}, todavía cerrado`
  );

  b.innerHTML=`
   <span class="door-ribbon"></span>
   <span class="door-number">${String(door.n).padStart(2,"0")}</span>
   <span class="door-title">${escapeHtml(shownTitle)}</span>
  `;

  if(opened){
   b.addEventListener("click",()=>openDoor(door));
  }

  calendar.appendChild(b);
 });

 document.getElementById("progress-label").textContent=
  `${count} de 24 sorpresas desbloqueadas`;

 document.getElementById("progress-percent").textContent=
  `${Math.round(count/24*100)}%`;

 document.getElementById("progress-bar").style.width=
  `${count/24*100}%`;
}

function showToast(msg){
 const t=document.getElementById("toast");

 t.textContent=msg;
 t.classList.add("show");

 clearTimeout(toastTimer);

 toastTimer=setTimeout(()=>{
  t.classList.remove("show");
 },3000);
}

function openDoor(door){
 if(door.n>unlockedCount()&&!PREVIEW){
  showToast("Esta sorpresa todavía está esperando su día.");
  return;
 }

 selectedPuzzle=null;

 document.getElementById("modal-day").textContent=
  `DÍA ${String(door.n).padStart(2,"0")}`;

 modalTitle.textContent=doorOverrides[door.n]?.title || door.title;

 modalContent.innerHTML=contentFor(door);

 backdrop.classList.add("show");
 backdrop.setAttribute("aria-hidden","false");

 document.body.style.overflow="hidden";

 attachHandlers(door);
}

function closeModal(){
 backdrop.classList.remove("show");
 backdrop.setAttribute("aria-hidden","true");
 document.body.style.overflow="";
}

document.getElementById("modal-close").addEventListener("click",closeModal);

backdrop.addEventListener("click",e=>{
 if(e.target===backdrop)closeModal();
});

document.addEventListener("keydown",e=>{
 if(e.key==="Escape")closeModal();
});

function uploadMarkup(id,txt="Subir una foto"){
 return `
  <label class="upload-label">
   ${txt}
   <input type="file" id="${id}" accept="image/*">
  </label>
 `;
}

function contentFor(d){
 const override=doorOverrides[d.n]||{};

 if(override.text || override.photos?.length){
  return `
   ${override.text ? `<p>${escapeHtml(override.text).replace(/\n/g,"<br>")}</p>` : ""}
   ${(override.photos||[]).map(url=>`
    <img class="preview-img" src="${escapeHtml(url)}" alt="Foto del recuerdo">
   `).join("")}
  `;
 }

 switch(d.kind){

  case "photo":
   return `
    <p>${d.intro}</p>
    ${uploadMarkup("single-photo",d.label)}
    <div id="single-preview"></div>
   `;

  case "quiz":
   return `
    <p>Vamos a comprobar cuánto nos conocemos. Responde sin mirar las respuestas del otro.</p>
    <div id="quiz-area"></div>
    <button class="action-btn" id="quiz-submit">Comprobar resultado</button>
    <div id="quiz-result"></div>
   `;

  case "confession":
   return `
    <p>La primera vez que quedamos tenía curiosidad por saber cómo sería estar contigo en persona. Me acuerdo de los nervios del principio y de que, sin darme cuenta, aquella tarde terminó convirtiéndose en el comienzo de un montón de recuerdos.</p>
    <p>Y mira todo lo que ha venido después.</p>
   `;

  case "firstchat":
   return `
    <p>Así empezó todo y no esperaba que llegase a ser así.</p>
    ${uploadMarkup("chat-photo","Subir captura de nuestra primera conversación")}
    <div id="chat-preview"></div>
    <div class="polaroid" id="chat-polaroid" hidden>
     <div id="chat-polaroid-img"></div>
     <p>Así empezó todo ♡</p>
    </div>
   `;

  case "booth":
   return `
    <p>Cuatro fotos para una tira de fotomatón. Puedes elegirlas desde tu móvil y guardar el resultado.</p>
    <div class="photo-grid" id="booth-grid">
     <div class="photo-slot">Foto 1</div>
     <div class="photo-slot">Foto 2</div>
     <div class="photo-slot">Foto 3</div>
     <div class="photo-slot">Foto 4</div>
    </div>
    <div class="booth-inputs">
     ${[1,2,3,4].map(i=>uploadMarkup("booth-"+i,"Elegir foto "+i)).join("")}
    </div>
    <button class="action-btn" id="make-booth">Crear fotomatón</button>
    <div id="booth-result"></div>
    <p class="small-muted">Todavía nos quedan muchas fotos por hacernos.</p>
   `;

  case "timer":
   return `
    <p>Desde aquel 13 de agosto a las 21:22, cuando empezamos a hablar.</p>
    <div class="timer-grid" id="timer-grid"></div>
    <div class="result-card">
     <div class="big-number">∞</div>
     <b>Tiempo restante</b>
     <p>No sé cuánto tiempo nos queda por compartir, pero sí sé que quiero seguir sumando momentos contigo.</p>
    </div>
   `;

  case "survey":
   return `
    <p>Queremos conocer tu opinión sobre nuestros servicios. La sinceridad será valorada… más o menos.</p>
    <form id="survey-form">
     ${[
      ["¿Qué tal estuvo nuestro primer beso?",["1","2","3","4","5"]],
      ["¿Qué nota le pones a nuestra primera cita?",["1","2","3","4","5"]],
      ["¿Qué tal han sido estos tres meses hablando?",["1","2","3","4","5"]],
      ["¿Repetirías nuestra primera quedada?",["Sí, sin duda","Obvio","¿Hay otra opción?"]],
      ["¿Qué nota le das a mis habilidades para ligar?",["Necesitan mejora","Van mejorando","Increíbles","No comment JAJA"]],
      ["¿Recomendarías esta experiencia a otra persona?",["Sí","Solo si tiene suerte","Me lo pensaría"]]
     ].map((q,i)=>`
      <div class="question">
       <strong>${i+1}. ${q[0]}</strong>
       <div class="rating">
        ${q[1].map(a=>`
         <label>
          <input type="radio" name="q${i+1}" value="${a}" required>
          ${a}
         </label>
        `).join("")}
       </div>
      </div>
     `).join("")}
     <button class="action-btn" type="submit">Enviar evaluación</button>
    </form>
    <div id="survey-result"></div>
   `;

  case "awards":
   return `
    <p>Bienvenida a la primera edición de los Premios Gema. Una gala de prestigio dudoso, pero con una ganadora clarísima.</p>
    <div class="result-card">
     <div class="big-number">★</div>
     <b>Premio a la mejor compañía</b>
     <p>Gema. Por unanimidad y sin posibilidad de reclamación.</p>
    </div>
    <div class="result-card">
     <b>Premio a la persona más dormilona</b>
     <p>Gema, aunque puede presentar alegaciones.</p>
    </div>
    <div class="result-card">
     <b>Premio a las mejores sonrisas</b>
     <p>También Gema. No hacía falta ni votar.</p>
    </div>
   `;

  case "music":
   return `
    <p>Me contaste que no pudiste ir al concierto de Lucho RK. Así que he decidido empezar a escuchar sus canciones para que, cuando vuelva, podamos ir juntos.</p>
    <p><b>Queda pendiente:</b> cantar las canciones aunque al principio no me sepa ni una.</p>
   `;

  case "dinner":
   return `
    <p>Este vale te da derecho a elegir qué cenamos y a cocinarlo juntos. Tú eliges el menú y yo pongo de mi parte.</p>
    <div class="result-card">
     <div class="big-number">1</div>
     <b>Cena a elegir por Gema</b>
     <p>Canjeable cualquier día que nos venga bien.</p>
    </div>
    <p>Eso sí, no vale elegir y dejarme todo el trabajo.</p>
   `;

  case "today":
   return `
    <p>Como hoy nos vemos, hay una misión obligatoria: hacernos una foto para guardar aquí el recuerdo de este día.</p>
    ${uploadMarkup("today-photo","Subir nuestra foto de hoy")}
    <div id="today-preview"></div>
   `;

  case "months":
   return `
    <p>Ya llevamos tres meses hablando y me alegro de haber empezado aquella conversación contigo. Me gusta cómo han ido saliendo las cosas, las conversaciones, las risas y todos esos momentos que se han ido quedando.</p>
    <p>No sé qué nos espera más adelante, pero me apetece seguir descubriéndolo contigo. Gracias por estos tres meses.</p>
    ${uploadMarkup("months-photo","Añadir una foto nuestra")}
    <div id="months-preview"></div>
   `;

  case "sky":
   return `
    <p>18 de septiembre de 2026 · 20:00 · Valencia centro.</p>
    <p>Este es nuestro pequeño cielo de aquella noche. Es una recreación artística de un cielo estrellado, no un mapa astronómico exacto.</p>
    <canvas class="star-canvas" id="star-canvas" width="700" height="360"></canvas>
    <p class="small-muted">Una noche que ya forma parte de nuestros recuerdos.</p>
   `;

  case "plans":
   return `
    <p>Hoy te toca elegir el siguiente plan. Marca el que más te apetezca y lo dejamos apuntado.</p>
    <div class="choices" id="plan-choices">
     ${["Una tarde de cine","Ir a merendar","Pasear por algún sitio bonito","Una tarde de juegos","Probar un sitio nuevo para cenar","Un plan sorpresa"].map(x=>`
      <button class="choice">${x}</button>
     `).join("")}
    </div>
    <p id="plan-result"></p>
   `;

  case "puzzle":
   return `
    <p>Sube una foto nuestra y conviértela en un pequeño puzle. Toca dos piezas para intercambiarlas hasta ordenar la imagen.</p>
    ${uploadMarkup("puzzle-photo","Elegir foto para el puzle")}
    <div id="puzzle-area"></div>
   `;

  case "detector":
   return `
    <p>La máquina va a analizar vuestra conexión. El resultado puede estar ligeramente manipulado por motivos sentimentales.</p>
    <button class="action-btn" id="run-detector">Analizar compatibilidad</button>
    <div id="detector-result"></div>
   `;

  case "cinema":
   return `
    <p>18 de diciembre: plan de cine en el centro para ver <b>Avengers: Doomsday</b>. Una tarde de película y otro recuerdo para guardar.</p>
    ${uploadMarkup("ticket-photo","Subir foto de las entradas")}
    <div id="ticket-preview"></div>
   `;

  case "monkey":
   return `
    <p>Tanto tiempo diciéndote que quería un mono y al final me lo han regalado. Muchas gracias por cumplir mi sueño, no lo olvidaré nunca JAJAJAJA.</p>
    <p>Sube una foto y añade el toque de mono para el recuerdo.</p>
    ${uploadMarkup("monkey-photo","Elegir foto")}
    <div id="monkey-preview"></div>
   `;

  case "tax":
   return `
    <p><b>Agencia Tributaria · Departamento de besos pendientes</b></p>
    <div class="result-card">
     <div class="big-number">∞</div>
     <b>Declaración de besos</b>
     <p>Concepto: besos que Gema debe a Izan.<br>Importe pendiente: MUCHÍSIMOS BESOS.</p>
    </div>
    <p>Se recuerda a la contribuyente que deberá regularizar su situación en persona.</p>
   `;

  case "fine":
   return `
    <p><b>NOTIFICACIÓN DE SANCIÓN</b></p>
    <div class="result-card">
     <div class="big-number">01</div>
     <b>Motivo de la multa</b>
     <p>Exceso de velocidad al ganarse la confianza de Izan.</p>
     <b>Importe</b>
     <p>Muchos besos.</p>
    </div>
    <button class="action-btn" id="accept-fine">Aceptar sanción</button>
    <div id="fine-result"></div>
   `;

  case "calls":
   return `
    <p>Hay llamadas que se alargan tanto que se nos pasa el tiempo sin darnos cuenta. Y la verdad, espero que sigan siendo así durante muchísimo tiempo.</p>
    <p>Ojalá que nos queden muchas más llamadas largas, conversaciones sin prisa y noches en las que siempre haya algo más que contar.</p>
    ${uploadMarkup("calls-photo","Añadir captura de nuestras llamadas")}
    <div id="calls-preview"></div>
   `;

  case "pending":
   return `
    <p>Una pequeña lista de cosas que todavía tenemos pendientes. La idea es ir tachándolas poco a poco.</p>
    <div class="choices" id="pending-list">
     ${["Hacernos muchas más fotos","Ir juntos a un concierto","Ver más películas en el cine","Probar una cena nueva","Hacer una escapada","Crear recuerdos que todavía no sabemos"].map(x=>`
      <label class="choice">
       <input type="checkbox"> ${x}
      </label>
     `).join("")}
    </div>
   `;

  case "christmas":
   return `
    <p>Feliz Navidad, Gema.</p>
    <p>Espero que hoy tengas un día muy bonito y que disfrutes muchísimo. Quería terminar este calendario con algo sencillo: gracias por formar parte de estos meses y por todos los momentos que hemos compartido.</p>
    <p>Este calendario se acaba aquí, pero todavía nos quedan un montón de días, planes, fotos y recuerdos por delante.</p>
    <p><b>Feliz Navidad. ♡</b></p>
   `;
 }

 return "";
}

function attachHandlers(d){

 const file=(id,preview,after)=>{
  const el=document.getElementById(id);
  if(!el)return;

  el.addEventListener("change",()=>{
   const f=el.files[0];
   if(!f)return;

   const r=new FileReader();

   r.onload=()=>{
    const box=document.getElementById(preview);

    if(box){
     box.innerHTML=`<img class="preview-img" src="${r.result}" alt="Vista previa">`;
    }

    if(after)after(r.result);
   };

   r.readAsDataURL(f);
  });
 };

 if(d.kind==="photo")file("single-photo","single-preview");

 if(d.kind==="firstchat"){
  file("chat-photo","chat-preview",src=>{
   document.getElementById("chat-polaroid").hidden=false;
   document.getElementById("chat-polaroid-img").innerHTML=
    `<img class="preview-img" src="${src}">`;
  });
 }

 if(d.kind==="today")file("today-photo","today-preview");
 if(d.kind==="months")file("months-photo","months-preview");
 if(d.kind==="cinema")file("ticket-photo","ticket-preview");
 if(d.kind==="calls")file("calls-photo","calls-preview");

 if(d.kind==="monkey"){
  file("monkey-photo","monkey-preview",src=>{
   document.getElementById("monkey-preview").innerHTML=`
    <div class="result-card">
     <img class="preview-img" src="${src}">
     <div style="font-size:42px">🐒</div>
     <p>Tu nuevo mono favorito JAJAJA</p>
    </div>
   `;
  });
 }

 if(d.kind==="sky")drawSky();
 if(d.kind==="timer")startTimer();
 if(d.kind==="booth")setupBooth();
 if(d.kind==="quiz")setupQuiz();
 if(d.kind==="survey")setupSurvey();

 if(d.kind==="plans"){
  document.querySelectorAll("#plan-choices .choice").forEach(b=>{
   b.onclick=()=>{
    document.querySelectorAll("#plan-choices .choice").forEach(x=>x.classList.remove("selected"));
    b.classList.add("selected");
    document.getElementById("plan-result").textContent=
     `Plan elegido: ${b.textContent}. ¡Queda apuntado!`;
   };
  });
 }

 if(d.kind==="puzzle"){
  file("puzzle-photo","puzzle-area",src=>makePuzzle(src));
 }

 if(d.kind==="detector"){
  document.getElementById("run-detector").onclick=()=>{
   document.getElementById("detector-result").innerHTML=`
    <div class="result-card">
     <div class="big-number">1000%</div>
     <b>Compatibilidad fuera de los límites</b>
     <p>La máquina no ha podido calcular un resultado más alto. Se recomienda seguir acumulando momentos juntos.</p>
    </div>
   `;
  };
 }

 if(d.kind==="fine"){
  document.getElementById("accept-fine").onclick=()=>{
   document.getElementById("fine-result").innerHTML=`
    <p class="result-card">
     <b>Sanción aceptada.</b><br>
     No se admiten reclamaciones. El pago deberá realizarse en persona.
    </p>
   `;
  };
 }
}

function startTimer(){
 const el=document.getElementById("timer-grid");

 function tick(){
  const ms=Math.max(0,Date.now()-START_DATE.getTime());
  const s=Math.floor(ms/1000);

  const vals=[
   Math.floor(s/86400),
   Math.floor(s%86400/3600),
   Math.floor(s%3600/60),
   s%60
  ];

  const labels=["días","horas","minutos","segundos"];

  el.innerHTML=vals.map((v,i)=>`
   <div class="timer-cell">
    <b>${String(v).padStart(2,"0")}</b>
    <span>${labels[i]}</span>
   </div>
  `).join("");
 }

 tick();

 const id=setInterval(()=>{
  if(!document.getElementById("timer-grid")){
   clearInterval(id);
  }else{
   tick();
  }
 },1000);
}

function drawSky(){
 const c=document.getElementById("star-canvas");
 if(!c)return;

 const x=c.getContext("2d");
 let seed=18092026;

 const rand=()=>{
  seed=(seed*1664525+1013904223)>>>0;
  return seed/4294967296;
 };

 x.clearRect(0,0,c.width,c.height);

 for(let i=0;i<190;i++){
  const px=rand()*c.width;
  const py=rand()*c.height;
  const r=.5+rand()*1.7;
  const a=.3+rand()*.7;

  x.fillStyle=`rgba(255,239,205,${a})`;
  x.beginPath();
  x.arc(px,py,r,0,Math.PI*2);
  x.fill();
 }

 const points=[
  [95,80],[190,140],[300,70],[420,125],
  [520,60],[610,180],[350,250],[160,280]
 ];

 x.strokeStyle="rgba(215,187,145,.45)";
 x.lineWidth=1;

 for(let i=0;i<points.length-1;i++){
  x.beginPath();
  x.moveTo(...points[i]);
  x.lineTo(...points[i+1]);
  x.stroke();
 }

 points.forEach(([px,py])=>{
  x.fillStyle="#ffe5ae";
  x.beginPath();
  x.arc(px,py,3,0,7);
  x.fill();
 });

 x.fillStyle="rgba(255,238,215,.7)";
 x.font="14px Georgia";
 x.fillText("VALENCIA · 18 SEPTIEMBRE · 20:00",22,332);
}

function setupBooth(){

 [1,2,3,4].forEach(i=>{
  const el=document.getElementById("booth-"+i);

  el.addEventListener("change",()=>{
   const f=el.files[0];
   if(!f)return;

   const r=new FileReader();

   r.onload=()=>{
    boothPhotos[i]=r.result;

    document.querySelector("#booth-grid").children[i-1].outerHTML=
     `<img src="${r.result}" alt="Foto ${i}">`;
   };

   r.readAsDataURL(f);
  });
 });

 document.getElementById("make-booth").onclick=()=>{
  if(Object.keys(boothPhotos).length!==4){
   showToast("Elige las cuatro fotos para crear la tira.");
   return;
  }

  const canvas=document.createElement("canvas");
  canvas.width=600;
  canvas.height=1500;

  const ctx=canvas.getContext("2d");

  ctx.fillStyle="#f5eadd";
  ctx.fillRect(0,0,600,1500);

  let loaded=0;

  const imgs=[1,2,3,4].map(i=>{
   const im=new Image();

   im.onload=()=>{
    loaded++;

    if(loaded===4){
     imgs.forEach((img,j)=>{
      ctx.drawImage(img,45,35+j*360,510,320);
      ctx.fillStyle="#c6a889";
      ctx.fillRect(45,355+j*360,510,2);
     });

     ctx.fillStyle="#6a3942";
     ctx.font="24px Georgia";
     ctx.textAlign="center";
     ctx.fillText("nuestros momentos ♡",300,1470);

     const url=canvas.toDataURL("image/jpeg",.9);

     document.getElementById("booth-result").innerHTML=`
      <img class="preview-img" src="${url}">
      <a class="action-btn" download="nuestro-fotomaton.jpg" href="${url}">
       Guardar fotomatón
      </a>
     `;
    }
   };

   im.src=boothPhotos[i];
   return im;
  });
 };
}

function setupQuiz(){

 const qs=[
  ["¿Cuál fue el día que empezamos a hablar?",["13 de agosto","18 de septiembre","1 de diciembre"],0],
  ["¿Dónde fue nuestra primera quedada?",["En el cine","Valencia centro","En casa"],1],
  ["¿A qué hora empezamos a hablar?",["19:00","21:22","23:00"],1],
  ["¿Qué plan tenemos el 18 de diciembre?",["Concierto","Cine","Cena"],1]
 ];

 const area=document.getElementById("quiz-area");

 area.innerHTML=qs.map((q,i)=>`
  <div class="question">
   <strong>${i+1}. ${q[0]}</strong>
   <div class="choices">
    ${q[1].map((a,j)=>`
     <button class="choice" data-q="${i}" data-a="${j}">${a}</button>
    `).join("")}
   </div>
  </div>
 `).join("");

 const answers={};

 area.querySelectorAll(".choice").forEach(b=>{
  b.onclick=()=>{
   const i=b.dataset.q;
   answers[i]=Number(b.dataset.a);

   area.querySelectorAll(`[data-q="${i}"]`).forEach(x=>{
    x.classList.remove("selected");
   });

   b.classList.add("selected");
  };
 });

 document.getElementById("quiz-submit").onclick=()=>{
  if(Object.keys(answers).length!==qs.length){
   showToast("Responde todas las preguntas primero.");
   return;
  }

  const score=qs.reduce((s,q,i)=>s+(answers[i]===q[2]?1:0),0);

  document.getElementById("quiz-result").innerHTML=`
   <div class="result-card">
    <div class="big-number">${score}/${qs.length}</div>
    <b>${score===4?"¡Nos conocemos muy bien!":"Hay que repasar nuestros recuerdos JAJAJA"}</b>
   </div>
  `;
 };
}

async function setupSurvey(){

 const form=document.getElementById("survey-form");

 form.addEventListener("submit",async e=>{
  e.preventDefault();

  const fd=new FormData(form);
  const answers={};

  for(let i=1;i<=6;i++){
   answers["q"+i]=fd.get("q"+i);
  }

  const payload={
   answers,
   created_at:new Date().toISOString()
  };

  const cfg=window.SUPABASE_CONFIG||{};

  const configured=
   cfg.url&&cfg.anonKey&&!cfg.anonKey.includes("PEGA_AQUI");

  const result=document.getElementById("survey-result");

  if(!configured){
   try{
    localStorage.setItem("gema_survey_backup",JSON.stringify(payload));

    result.innerHTML=`
     <div class="result-card">
      <b>¡Evaluación recibida!</b>
      <p>La web todavía no está conectada a Supabase. Las respuestas se han guardado en este navegador.</p>
     </div>
    `;
   }catch{
    result.textContent="No se pudieron guardar las respuestas en este navegador.";
   }

   return;
  }

  try{
   const res=await fetch(
    cfg.url.replace(/\/$/,"")+"/rest/v1/evaluaciones",
    {
     method:"POST",
     headers:{
      "Content-Type":"application/json",
      "apikey":cfg.anonKey,
      "Authorization":"Bearer "+cfg.anonKey,
      "Prefer":"return=minimal"
     },
     body:JSON.stringify(payload)
    }
   );

   if(!res.ok)throw new Error(await res.text());

   form.hidden=true;

   result.innerHTML=`
    <div class="result-card">
     <b>¡Evaluación enviada!</b>
     <p>Gracias por completar nuestra encuesta. Tu opinión ha sido registrada.</p>
    </div>
   `;

  }catch(err){
   console.error(err);

   result.innerHTML=`
    <div class="result-card">
     <b>No se ha podido enviar.</b>
     <p>Comprueba la conexión e inténtalo otra vez.</p>
    </div>
   `;
  }
 });
}

function makePuzzle(src){

 const area=document.getElementById("puzzle-area");

 let order=[0,1,2,3,4,5,6,7,8];

 for(let i=8;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [order[i],order[j]]=[order[j],order[i]];
 }

 area.innerHTML=`
  <div class="puzzle">
   ${order.map((v,i)=>`
    <button
     data-index="${i}"
     style="background-image:url('${src}');background-position:${(v%3)*50}% ${Math.floor(v/3)*50}%">
    </button>
   `).join("")}
  </div>
  <p class="small-muted">Toca una pieza y después otra para intercambiarlas.</p>
  <div id="puzzle-status"></div>
 `;

 const btns=[...area.querySelectorAll(".puzzle button")];

 btns.forEach(b=>{
  b.onclick=()=>{
   if(selectedPuzzle===null){
    selectedPuzzle=Number(b.dataset.index);
    b.classList.add("selected");
   }else{
    const a=selectedPuzzle;
    const z=Number(b.dataset.index);

    [order[a],order[z]]=[order[z],order[a]];

    btns.forEach((el,i)=>{
     el.style.backgroundPosition=
      `${(order[i]%3)*50}% ${Math.floor(order[i]/3)*50}%`;

     el.classList.remove("selected");
    });

    selectedPuzzle=null;

    if(order.every((v,i)=>v===i)){
     document.getElementById("puzzle-status").innerHTML=`
      <div class="result-card">
       <b>¡Puzle completado!</b>
       <p>Has descubierto nuestro recuerdo.</p>
      </div>
     `;
    }
   }
  };
 });
}

// INICIO DEL CALENDARIO

renderCalendar();
loadPublicOverrides();
setupEditor();

if(PREVIEW){
 const tag=document.createElement("div");

 tag.textContent="VISTA PREVIA · todas las puertas abiertas";

 tag.style.cssText=
  "position:fixed;z-index:5;bottom:8px;right:8px;background:#f2e4d3;color:#311622;padding:6px 9px;border-radius:5px;font-size:9px";

 document.body.appendChild(tag);
}

// EDITOR

function editorMessage(message,bad=false){
 const el=document.getElementById("editor-message");
 if(!el)return;

 el.textContent=message;
 el.style.color=bad?"#ffb2b2":"#e6d2a7";
}

async function loadPublicOverrides(){

 if(!supabaseClient)return;

 const {data,error}=await supabaseClient
  .from("calendar_content")
  .select("content")
  .eq("id",1)
  .maybeSingle();

 if(!error&&data?.content&&typeof data.content==="object"){
  doorOverrides=data.content;
  renderCalendar();
 }
}

function refreshPhotoList(){

 const box=document.getElementById("edit-photo-list");

 box.innerHTML=editorPhotos.map((url,i)=>`
  <div class="editor-photo">
   <img src="${url}" alt="Foto ${i+1}">
   <button type="button" data-remove-photo="${i}" class="secondary-btn">Quitar</button>
  </div>
 `).join("");

 box.querySelectorAll("[data-remove-photo]").forEach(b=>{
  b.onclick=()=>{
   editorPhotos.splice(Number(b.dataset.removePhoto),1);
   refreshPhotoList();
  };
 });
}

function selectedDoor(){
 return doors.find(d=>
  d.n===Number(document.getElementById("edit-door").value)
 )||doors[0];
}

function loadDoorIntoEditor(){

 const d=selectedDoor();
 const o=doorOverrides[d.n]||{};

 document.getElementById("edit-title").value=o.title??d.title;
 document.getElementById("edit-text").value=o.text??"";

 editorPhotos=[...(o.photos||[])];

 refreshPhotoList();
}

async function uploadEditorPhotos(files,doorNo){

 if(!supabaseClient){
  throw new Error("Supabase no está conectado.");
 }

 for(const file of files){

  if(!file.type.startsWith("image/"))continue;

  if(file.size>8*1024*1024){
   editorMessage("Cada foto debe ocupar menos de 8 MB.",true);
   continue;
  }

  const ext=(file.name.split(".").pop()||"jpg")
   .replace(/[^a-z0-9]/gi,"")
   .toLowerCase()||"jpg";

  const path=
   `public/${doorNo}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const {error}=await supabaseClient
   .storage
   .from("calendar-photos")
   .upload(path,file,{
    upsert:false,
    contentType:file.type
   });

  if(error)throw error;

  const {data}=supabaseClient
   .storage
   .from("calendar-photos")
   .getPublicUrl(path);

  editorPhotos.push(data.publicUrl);
 }

 refreshPhotoList();
}

async function setupEditor(){

 const entry=document.getElementById("editor-entry");
 const panel=document.getElementById("editor-panel");

 if(!EDIT_MODE)return;

 entry.hidden=false;

 document.getElementById("show-editor").onclick=()=>{
  panel.hidden=false;
 };

 document.getElementById("hide-editor").onclick=()=>{
  panel.hidden=true;
 };

 const select=document.getElementById("edit-door");

 select.innerHTML=doors.map(d=>`
  <option value="${d.n}">
   Puerta ${String(d.n).padStart(2,"0")} · ${escapeHtml(d.title)}
  </option>
 `).join("");

 select.onchange=loadDoorIntoEditor;

 document.getElementById("edit-photos").onchange=async e=>{

  const files=[...e.target.files];

  if(!files.length)return;

  try{
   await uploadEditorPhotos(files,selectedDoor().n);

   editorMessage("Fotos subidas. Pulsa «Guardar cambios» para publicarlas.");

  }catch(err){
   editorMessage("No se pudieron subir las fotos: "+err.message,true);
  }

  e.target.value="";
 };

 document.getElementById("save-door").onclick=async()=>{

  if(!supabaseClient){
   editorMessage("No hay conexión con Supabase.",true);
   return;
  }

  const d=selectedDoor();

  doorOverrides[d.n]={
   title:document.getElementById("edit-title").value.trim()||d.title,
   text:document.getElementById("edit-text").value.trim(),
   photos:editorPhotos
  };

  const {error}=await supabaseClient
   .from("calendar_content")
   .upsert({
    id:1,
    owner_id:null,
    content:doorOverrides,
    updated_at:new Date().toISOString()
   },{onConflict:"id"});

  if(error){
   editorMessage("No se pudo guardar: "+error.message,true);
   return;
  }

  renderCalendar();

  editorMessage("¡Cambios guardados! Ya se muestran en el calendario público.");
 };

 if(supabaseClient){
  await loadPublicOverrides();
 }

 loadDoorIntoEditor();

 if(!supabaseClient){
  editorMessage("Falta configurar la URL y la clave publishable de Supabase en config.js.",true);
 }
}
