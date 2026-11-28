// Las puertas se desbloquean según la fecha de España (Europe/Madrid).
// Los días anteriores permanecen abiertos; los futuros siguen cerrados.

const surprises = [
  { title: "Un comienzo especial", message: "Empieza diciembre y quería prepararte algo diferente. Espero que te guste. ♡" },
  { title: "Una sonrisa", message: "Ojalá hoy encuentres muchos motivos para sonreír. Te mereces un día bonito." },
  { title: "Un recuerdo", message: "Hoy toca guardar un recuerdo de esos momentos que merece la pena repetir." },
  { title: "Un pequeño detalle", message: "No hace falta que sea una fecha especial para recordarte que eres importante." },
  { title: "Para ti", message: "Hay personas que hacen que los días normales tengan algo especial. ♡" },
  { title: "Un día bonito", message: "Esta sorpresa viene con un deseo: que hoy te pase algo que te haga feliz." },
  { title: "Unas palabras", message: "Quería dedicarte un ratito de este diciembre. Gracias por formar parte de él." },
  { title: "Nuestro momento", message: "Piensa en uno de nuestros momentos favoritos. Yo guardaré el mío también." },
  { title: "Una sorpresa más", message: "Ya llevamos nueve días de diciembre. Espero que cada pequeña sorpresa te saque una sonrisa." },
  { title: "Diez días", message: "Diez días, diez pequeñas razones para hacer este mes un poquito más especial." },
  { title: "Un detalle", message: "A veces los detalles más sencillos son los que más ilusión hacen." },
  { title: "Una foto", message: "Aquí podremos añadir una fotografía nuestra y guardar ese recuerdo para siempre." },
  { title: "Mitad de camino", message: "Ya hemos llegado a la mitad del calendario. Todavía quedan sorpresas por descubrir." },
  { title: "Algo especial", message: "Hoy quería recordarte que este calendario está hecho pensando en ti." },
  { title: "Un mensaje", message: "Espero que nunca te falten motivos para sentirte querida y valorada." },
  { title: "Un recuerdo bonito", message: "Los momentos bonitos merecen quedarse un poquito más. ♡" },
  { title: "Una sorpresa", message: "Cada día queda un poquito menos para Navidad y todavía tengo detalles para ti." },
  { title: "Para guardar", message: "Guarda este día como una pequeña parte de nuestro diciembre." },
  { title: "Un deseo", message: "Ojalá se te cumplan muchas de esas cosas que te hacen ilusión." },
  { title: "Veinte días", message: "Ya hemos llegado al día veinte. Gracias por descubrir este calendario." },
  { title: "Una carta especial", message: "Hoy podemos dejar aquí una carta más personal, escrita especialmente para ti." },
  { title: "Casi Navidad", message: "La Navidad está cada vez más cerca. Espero que este mes te esté dejando recuerdos bonitos." },
  { title: "La penúltima", message: "Mañana llega la última puerta. Espero que hayas disfrutado de estas pequeñas sorpresas." },
  { title: "Feliz Navidad", message: "Esta última sorpresa es para desearte una Navidad preciosa. Gracias por formar parte de este diciembre. ♡" }
];

const grid = document.getElementById("calendar-grid");
const statusText = document.getElementById("calendar-status");
const footnote = document.getElementById("calendar-footnote");
const modal = document.getElementById("surprise-modal");
const modalTitle = document.getElementById("modal-title");
const modalMessage = document.getElementById("modal-message");
const modalDay = document.getElementById("modal-day");
const modalExtra = document.getElementById("modal-extra");

function getMadridDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());

  const values = {};
  for (const part of parts) {
    if (part.type !== "literal") values[part.type] = Number(part.value);
  }
  return values;
}

function getUnlockedDay() {
  const date = getMadridDate();
  if (date.year < 2026 || (date.year === 2026 && date.month < 12)) return 0;
  if (date.year > 2026 || date.month > 12) return 24;
  return Math.min(24, date.day);
}

function renderCalendar() {
  const unlockedDay = getUnlockedDay();
  grid.innerHTML = "";

  for (let day = 1; day <= 24; day++) {
    const isUnlocked = day <= unlockedDay;
    const door = document.createElement("button");
    door.className = `door ${isUnlocked ? "unlocked" : "locked"}`;
    door.type = "button";
    door.textContent = String(day);
    door.setAttribute("aria-label", isUnlocked ? `Abrir sorpresa del día ${day}` : `Día ${day}, todavía cerrado`);
    door.disabled = !isUnlocked;

    if (!isUnlocked) {
      const lock = document.createElement("span");
      lock.className = "lock-mark";
      lock.setAttribute("aria-hidden", "true");
      door.appendChild(lock);
    } else {
      door.addEventListener("click", () => openSurprise(day));
    }

    grid.appendChild(door);
  }

  if (unlockedDay === 0) {
    statusText.textContent = "La primera puerta se abrirá el 1 de diciembre.";
    footnote.textContent = "Vuelve el 1 de diciembre para descubrir la primera sorpresa ♡";
  } else if (unlockedDay >= 24) {
    statusText.textContent = "¡Ya puedes descubrir las 24 sorpresas!";
    footnote.textContent = "Todas las puertas están abiertas. ♡";
  } else {
    statusText.textContent = `Ya puedes abrir ${unlockedDay} de 24 puertas.`;
    footnote.textContent = `La puerta ${unlockedDay + 1} se abrirá mañana. ♡`;
  }
}

function openSurprise(day) {
  const item = surprises[day - 1];
  if (!item || day > getUnlockedDay()) return;

  modalDay.textContent = `DICIEMBRE · DÍA ${day}`;
  modalTitle.textContent = item.title;
  modalMessage.textContent = item.message;
  modalExtra.replaceChildren();
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  document.getElementById("modal-close").focus();
}

function closeModal() {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

document.getElementById("enter-calendar").addEventListener("click", () => {
  document.getElementById("calendario").scrollIntoView({ behavior: "smooth" });
});

document.getElementById("modal-close").addEventListener("click", closeModal);
document.getElementById("modal-back").addEventListener("click", closeModal);
modal.addEventListener("click", (event) => {
  if (event.target.dataset.close === "true") closeModal();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeModal();
});

renderCalendar();
