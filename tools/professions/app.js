(() => {
  "use strict";

  const professions = window.IMPRO_PROFESSIONS;
  const name = document.querySelector("#profession-name");
  const counter = document.querySelector("#counter");
  const announcement = document.querySelector("#announcement");
  const nextButton = document.querySelector("#next-button");
  const nextLabel = document.querySelector("#next-label");
  const soundButton = document.querySelector("#sound-button");
  const listButton = document.querySelector("#list-button");
  const dialog = document.querySelector("#professions-dialog");
  const search = document.querySelector("#profession-search");
  const list = document.querySelector("#professions-list");
  const listTotal = document.querySelector("#list-total");
  const searchStatus = document.querySelector("#search-status");
  const emptySearch = document.querySelector("#empty-search");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const measureContext = document.createElement("canvas").getContext("2d");
  const AudioContext = window.AudioContext || window.webkitAudioContext;

  let deck = [];
  let shown = 0;
  let current = "";
  let soundEnabled = Boolean(AudioContext);
  let audioContext;
  let clickBuffer;
  let nameAnimation;
  let counterAnimation;
  const seen = new Set();
  const listItems = new Map();

  function shuffleDeck() {
    deck = [...professions];
    for (let index = deck.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.floor(Math.random() * (index + 1));
      [deck[index], deck[randomIndex]] = [deck[randomIndex], deck[index]];
    }
    // A new round begins with a different profession from the previous one.
    if (deck[0] === current) {
      [deck[0], deck[1]] = [deck[1], deck[0]];
    }
    shown = 0;
    seen.clear();
  }

  function fitName() {
    name.style.fontSize = "";
    if (!measureContext) return;

    const style = window.getComputedStyle(name);
    const baseSize = Number.parseFloat(style.fontSize);
    measureContext.font = `${style.fontWeight} ${baseSize}px ${style.fontFamily}`;
    const widestWord = Math.max(...current.split(/\s+/).map((word) => measureContext.measureText(word).width));
    const scale = Math.min(1, (name.clientWidth - 4) / widestWord);
    name.style.fontSize = `${baseSize * scale}px`;
  }

  async function playSound(action = "next") {
    if (!soundEnabled) return;

    try {
      audioContext ??= new AudioContext();
      if (audioContext.state === "suspended") await audioContext.resume();
      if (!soundEnabled || audioContext.state !== "running") return;

      // A soft, dry typewriter tap with a short pitched tail.
      if (!clickBuffer) {
        clickBuffer = audioContext.createBuffer(1, audioContext.sampleRate * 0.045, audioContext.sampleRate);
        const samples = clickBuffer.getChannelData(0);
        for (let index = 0; index < samples.length; index += 1) {
          samples[index] = (Math.random() * 2 - 1) * Math.exp(-index / (samples.length * 0.13));
        }
      }

      const now = audioContext.currentTime;
      const noise = audioContext.createBufferSource();
      const filter = audioContext.createBiquadFilter();
      const volume = audioContext.createGain();
      noise.buffer = clickBuffer;
      filter.type = "bandpass";
      filter.frequency.value = action === "next" ? 1400 : 2100;
      filter.Q.value = 0.7;
      volume.gain.setValueAtTime(0.32, now);
      volume.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      noise.connect(filter).connect(volume).connect(audioContext.destination);
      noise.start(now);
      noise.onended = () => {
        noise.disconnect();
        filter.disconnect();
        volume.disconnect();
      };

      const tone = audioContext.createOscillator();
      const envelope = audioContext.createGain();
      tone.frequency.setValueAtTime(action === "next" ? 330 : 440, now);
      tone.frequency.exponentialRampToValueAtTime(140, now + 0.08);
      envelope.gain.setValueAtTime(0.045, now);
      envelope.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      tone.connect(envelope).connect(audioContext.destination);
      tone.start(now);
      tone.stop(now + 0.1);
      tone.onended = () => {
        tone.disconnect();
        envelope.disconnect();
      };
    } catch {
      soundEnabled = false;
      updateSoundButton();
    }
  }

  function updateSoundButton() {
    soundButton.setAttribute("aria-pressed", String(soundEnabled));
    const label = soundEnabled ? "Выключить звук" : "Включить звук";
    soundButton.setAttribute("aria-label", label);
    soundButton.title = label;
    if (!AudioContext) {
      soundButton.disabled = true;
      soundButton.setAttribute("aria-label", "Звук недоступен в этом браузере");
      soundButton.title = "Звук недоступен в этом браузере";
    }
  }

  function updateList() {
    for (const [profession, item] of listItems) {
      const wasSeen = seen.has(profession);
      item.classList.toggle("is-seen", wasSeen);
      item.classList.toggle("is-current", profession === current);
      item.setAttribute("aria-label", `${profession}${wasSeen ? ", уже показана" : ""}`);
    }
  }

  function showNext({ animate = true } = {}) {
    if (shown === professions.length) shuffleDeck();
    current = deck[shown];
    shown += 1;
    seen.add(current);

    name.textContent = current;
    counter.replaceChildren(document.createTextNode(`${String(shown).padStart(2, "0")} `));
    const total = document.createElement("span");
    total.textContent = `/ ${professions.length}`;
    counter.append(total);
    counter.setAttribute("aria-label", `Показано ${shown} из ${professions.length}`);
    announcement.textContent = `${current}. ${shown} из ${professions.length}.`;
    const complete = shown === professions.length;
    nextLabel.textContent = complete ? "Новый круг" : "Следующая";
    nextButton.setAttribute("aria-label", complete ? "Перемешать профессии и начать новый круг" : "Следующая профессия");
    fitName();

    if (dialog.open) updateList();
    nameAnimation?.cancel();
    counterAnimation?.cancel();
    if (animate && !reducedMotion.matches) {
      nameAnimation = name.animate([
        { opacity: 0, transform: "translateY(22px) scale(0.97)", filter: "blur(6px)" },
        { opacity: 1, transform: "translateY(0) scale(1)", filter: "blur(0)" },
      ], { duration: 380, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
      counterAnimation = counter.animate([
        { transform: "translateY(4px)", opacity: 0.4 },
        { transform: "translateY(0)", opacity: 1 },
      ], { duration: 260, easing: "ease-out" });
    }
  }

  function advance() {
    showNext();
    void playSound();
  }

  function filterList() {
    const query = search.value.trim().toLocaleLowerCase("ru").replaceAll("ё", "е");
    let matches = 0;
    for (const [profession, item] of listItems) {
      item.hidden = !profession.toLocaleLowerCase("ru").replaceAll("ё", "е").includes(query);
      if (!item.hidden) matches += 1;
    }
    emptySearch.hidden = matches > 0;
    listTotal.textContent = String(matches);
    searchStatus.textContent = `Найдено ${matches} из ${professions.length}`;
  }

  for (const profession of [...professions].sort((a, b) => a.localeCompare(b, "ru"))) {
    const item = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = profession;
    const mark = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    mark.setAttribute("viewBox", "0 0 24 24");
    mark.setAttribute("class", "seen-mark");
    mark.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "m5 12 4 4 10-10");
    mark.append(path);
    item.append(label, mark);
    list.append(item);
    listItems.set(profession, item);
  }

  nextButton.addEventListener("click", advance);
  soundButton.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    updateSoundButton();
    void playSound("toggle");
  });

  listButton.addEventListener("click", () => {
    search.value = "";
    filterList();
    updateList();
    dialog.showModal();
    dialog.querySelector(".list-scroll").scrollTop = 0;
    void playSound("open");
  });

  document.querySelector("#close-list").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
      dialog.close();
    }
  });
  dialog.addEventListener("close", () => {
    listButton.focus({ preventScroll: true });
    void playSound("close");
  });
  search.addEventListener("input", filterList);

  document.addEventListener("keydown", (event) => {
    if (event.code !== "Space" || event.repeat || event.altKey || event.ctrlKey || event.metaKey || dialog.open) return;
    if (event.target.closest("button, a, input, textarea, select, [contenteditable]")) return;
    event.preventDefault();
    advance();
  });

  window.addEventListener("resize", fitName);
  reducedMotion.addEventListener("change", () => {
    nameAnimation?.cancel();
    counterAnimation?.cancel();
  });
  updateSoundButton();
  shuffleDeck();
  showNext({ animate: false });
  document.fonts.ready.then(fitName);
})();
