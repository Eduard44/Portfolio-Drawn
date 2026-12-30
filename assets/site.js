const root = document.documentElement;
const themeButton = document.querySelector(".theme");
const menuButton = document.querySelector(".menu");
const nav = document.querySelector("#nav");

function labelTheme() {
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  themeButton.textContent = next[0].toUpperCase() + next.slice(1);
  themeButton.setAttribute("aria-label", `Switch to ${next} paper`);
}
labelTheme();

themeButton.addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  try { localStorage.setItem("paper", root.dataset.theme); } catch {}
  labelTheme();
});

menuButton.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", open);
  menuButton.textContent = open ? "Close" : "Menu";
});

// Load the YouTube player only after a click, one video at a time.
// On a phone it plays in place; on a computer it opens large in the middle of the screen.
const desktop = matchMedia("(min-width: 64rem)");
const player = document.querySelector(".player");
const stage = player.querySelector(".frame");
let playing = null;

function makePlayer(button) {
  const frame = document.createElement("iframe");
  const id = button.dataset.video;
  const loop = "loop" in button.dataset ? `&loop=1&playlist=${id}` : "";
  frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1${loop}`;
  frame.title = button.getAttribute("aria-label").replace("Play ", "");
  frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
  frame.allowFullscreen = true;
  frame.referrerPolicy = "strict-origin-when-cross-origin";
  return frame;
}

document.querySelectorAll(".video").forEach((button) => {
  button.addEventListener("click", () => {
    if (playing) playing.frame.replaceWith(playing.button);
    playing = null;
    const frame = makePlayer(button);
    if (desktop.matches) {
      stage.className = `frame ${button.dataset.shape}`;
      stage.querySelector(".media").replaceChildren(frame);
      player.showModal();
      draw(stage);
      play(stage);
    } else {
      button.replaceWith(frame);
      playing = { frame, button };
    }
    frame.focus();
  });
});
player.querySelector(".close").addEventListener("click", () => player.close());
player.addEventListener("click", (e) => { if (e.target === player) player.close(); });
player.addEventListener("close", () => stage.querySelector(".media").replaceChildren());

// On a computer without an email app, a plain email link only shows an error.
// So there we offer a choice. Phones always have an email app: the link opens it.
const mail = document.querySelector(".mail");
const copy = mail.querySelector(".copy");
const copyLabel = copy.querySelector("span");
document.querySelectorAll('a[href^="mailto:"]:not([data-app])').forEach((link) => {
  link.addEventListener("click", (e) => {
    if (matchMedia("(pointer: coarse)").matches) return;
    e.preventDefault();
    copyLabel.textContent = "Copy email address";
    mail.showModal();
  });
});
copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(copy.dataset.email);
    copyLabel.textContent = "Copied!";
  } catch {
    getSelection().selectAllChildren(mail.querySelector(".mail-address"));
    copyLabel.textContent = "Press Ctrl + C to copy";
  }
});
mail.querySelector(".close").addEventListener("click", () => mail.close());
mail.addEventListener("click", (e) => { if (e.target === mail) mail.close(); });
