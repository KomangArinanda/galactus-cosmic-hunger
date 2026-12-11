"use strict";

/** @typedef {{element: HTMLElement, impact: HTMLElement, arrival: HTMLElement, shownHit?: EnemyHit, animation?: Animation}} EnemyView */

(() => {
  const {
    baseCourt, arrivalTime, warningTime, waveRadius, waveCooldown, hitPause, maxTailLength, planetLifetime, powerLifetime,
    arrivalPosition, paceLevel, offsetBetween, startRound, advanceRound, resizeRound,
  } = TangkapPlanet;

  /** @param {string} id */
  function getElement(id) {
    const element = document.getElementById(id);
    if (!element) throw new Error("Elemen permainan tidak ditemukan: " + id);
    return element;
  }

  const arena = getElement("arena");
  const field = getElement("field");
  const overlay = getElement("overlay");
  const play = getElement("play");
  const pauseOverlay = getElement("pause-overlay");
  const resume = getElement("resume");
  const character = getElement("character");
  const arenaEffects = getElement("arena-effects");
  /** @type {EnemyView[]} */
  const enemyViews = [
    { element: getElement("enemy"), impact: getElement("impact"), arrival: getElement("arrival-one") },
    { element: getElement("enemy-two"), impact: getElement("impact-two"), arrival: getElement("arrival-two") },
  ];
  const waveMessage = getElement("wave-message");
  const planetElements = ["planet", "planet-two", "planet-three"].map(getElement);
  const booster = getElement("booster");
  const immunity = getElement("immunity");
  const boostStatus = getElement("boost-status");
  const immuneStatus = getElement("immune-status");
  const hitFeedback = getElement("hit-feedback");
  const time = getElement("time");
  const pace = getElement("pace");
  const waveStatus = getElement("wave-status");
  const waveRing = getElement("wave-ring");
  const score = getElement("score");
  const record = getElement("record");
  const tailContainer = getElement("tail");
  const tailElements = Array.from({ length: maxTailLength }, () => {
    const element = document.createElement("span");
    element.className = "entity tail-segment";
    element.hidden = true;
    tailContainer.prepend(element);
    return element;
  });
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const storageKey = "tangkap-planet.prototipe.rekor";
  const edgeLabels = { left: "kiri", right: "kanan", top: "atas", bottom: "bawah" };
  const arrows = new Map([
    ["ArrowUp", { x: 0, y: -1 }],
    ["ArrowDown", { x: 0, y: 1 }],
    ["ArrowLeft", { x: -1, y: 0 }],
    ["ArrowRight", { x: 1, y: 0 }],
  ]);
  const pressed = new Set();
  /** @type {Round} */
  let round;
  let direction = arrows.get("ArrowRight");
  let waveRequested = false;
  let frameId = 0;
  let pausedAt = null;
  let pausedTime = 0;
  let pausedAnimations = [];
  let previousFrame = 0;
  let scale = 1;
  let personalBest = readRecord();

  function roundClock() {
    return (pausedAt ?? performance.now()) - pausedTime;
  }

  /**
   * @param {EnemyView} view
   * @param {EnemyHit | null | undefined} hit
   * @param {number} now
   */
  function showImpact(view, hit, now) {
    if (!hit || now - hit.at >= 440) {
      view.impact.hidden = true;
      return;
    }
    view.impact.hidden = false;
    showEntity(view.impact, hit.contact);
    if (view.shownHit === hit) return;

    view.shownHit = hit;
    view.animation?.cancel();
    if (!reducedMotion.matches && pausedAt === null) {
      view.animation = view.impact.animate([
        { scale: 0.65, opacity: 1 },
        { scale: 2.8, opacity: 0 },
      ], { duration: 440, easing: "ease-out" });
    }
  }

  /** @param {HTMLElement} element @param {string} value */
  function showValue(element, value) {
    if (element.textContent !== value) element.textContent = value;
  }

  function readRecord() {
    try {
      const value = Number(localStorage.getItem(storageKey));
      return Number.isSafeInteger(value) && value >= 0 ? value : 0;
    } catch {
      return 0;
    }
  }

  /** @param {HTMLElement} element @param {Position} position */
  function showEntity(element, position) {
    element.style.left = position.x * scale + "px";
    element.style.top = position.y * scale + "px";
  }

  /** @param {HTMLElement} element @param {Item | null} item @param {number} now @param {number} lifetime */
  function showItem(element, item, now, lifetime) {
    element.hidden = !item;
    if (!item) return;
    showEntity(element, item);
    element.style.setProperty("--life", String(Math.max(0, (item.expiresAt - now) / lifetime)));
  }

  /** @param {HTMLElement} element @param {Item | null} item @param {number} now */
  function showPlanet(element, item, now) {
    element.hidden = !item || now >= item.expiresAt;
    if (element.hidden) return;
    showEntity(element, item);
    const remaining = Math.min(planetLifetime, item.expiresAt - now);
    const phase = 1 - remaining / planetLifetime;
    // A sphere's day-night boundary projects to half an ellipse as its phase changes.
    const terminator = Math.cos(phase * Math.PI);
    element.style.setProperty("--phase-width", Math.max(0.01, Math.abs(terminator) * 50) + "%");
    element.dataset.phase = terminator >= 0 ? "day" : "night";
  }

  /** @param {HTMLElement} effect */
  function playEffect(effect) {
    effect.addEventListener("animationend", () => effect.remove(), { once: true });
    arenaEffects.append(effect);
  }

  function showAbsorptions(now) {
    for (const { planetIndex, item } of round.absorptions) {
      const fadingPlanet = planetElements[planetIndex].cloneNode(true);
      fadingPlanet.removeAttribute("id");
      fadingPlanet.classList.add("absorbed-planet");
      showPlanet(fadingPlanet, item, now);
      playEffect(fadingPlanet);
      if (reducedMotion.matches) continue;

      const { x, y } = offsetBetween(item, round.character, round.court);
      const length = Math.hypot(x, y);
      if (length === 0) continue;
      // Draw a second copy across each seam the energy crosses.
      const wrapX = Math.round((round.character.x - item.x - x) / round.court.width) * round.court.width;
      const wrapY = Math.round((round.character.y - item.y - y) / round.court.height) * round.court.height;
      for (const dx of wrapX ? [0, wrapX] : [0]) {
        for (const dy of wrapY ? [0, wrapY] : [0]) {
          const beam = document.createElement("span");
          beam.className = "absorption-beam";
          showEntity(beam, { x: item.x + dx, y: item.y + dy });
          beam.style.width = length * scale + "px";
          beam.style.rotate = Math.atan2(y, x) + "rad";
          playEffect(beam);
        }
      }
    }
  }

  /** @param {CosmicWave | null} wave */
  function showCosmicWave(wave) {
    if (!wave) return;
    const { center, destroyed } = wave;
    const { width, height } = round.court;
    // Duplicate the ring across each edge it reaches so it matches Lintas Tepi.
    for (const dx of [-width, 0, width]) {
      for (const dy of [-height, 0, height]) {
        const x = center.x + dx;
        const y = center.y + dy;
        if (x < -waveRadius || x > width + waveRadius || y < -waveRadius || y > height + waveRadius) continue;
        const ring = document.createElement("span");
        ring.className = "entity cosmic-wave";
        ring.style.width = waveRadius * 2 * scale + "px";
        showEntity(ring, { x, y });
        playEffect(ring);
      }
    }
    for (const drone of destroyed) {
      const burst = document.createElement("span");
      burst.className = "entity drone-burst";
      showEntity(burst, drone);
      playEffect(burst);
    }
  }

  function measureCourt() {
    const { clientWidth: width, clientHeight: height } = field;
    if (!width || !height) return null;
    scale = Math.min(width / baseCourt.width, height / baseCourt.height);
    field.style.setProperty("--unit", scale + "px");
    return { width: width / scale, height: height / scale };
  }

  /** @param {number} now */
  function showEnemies(now) {
    const playing = round.status === "playing";
    const incoming = [];
    enemyViews.forEach((view, index) => {
      const { enemy, arrival } = round.drones[index];
      const hit = playing ? enemy?.hit : null;
      view.element.hidden = !enemy;
      if (enemy) showEntity(view.element, enemy);
      view.element.classList.toggle("stunned", Boolean(hit && now - hit.at < hitPause));
      showImpact(view, hit, now);
      const warning = playing && arrival && now >= arrival.at - warningTime && now < arrival.at;
      view.arrival.hidden = !warning;
      if (warning) {
        incoming.push(edgeLabels[arrival.edge]);
        view.arrival.dataset.edge = arrival.edge;
        showEntity(view.arrival, arrivalPosition(arrival, round.court, 23));
      }
    });

    const elapsed = now - round.startedAt;
    arena.classList.toggle("second-wave", elapsed >= arrivalTime);
    waveMessage.hidden = incoming.length === 0;
    const sideNames = [...new Set(incoming)].join(" dan ");
    showValue(waveMessage, sideNames ? (incoming.length > 1 ? "Dua drone dari " : "Drone dari ") + sideNames : "");
  }

  /** @param {number} now */
  function showRound(now) {
    const playing = round.status === "playing";
    const remaining = Math.max(0, Math.ceil((round.endsAt - now) / 1000));
    showValue(time, remaining + " dtk");
    time.classList.toggle("urgent", remaining <= 5);
    showValue(pace, "Laju " + paceLevel(now - round.startedAt) + "/3");
    const remainingCharge = Math.max(0, round.waveReadyAt - now);
    const cooldown = Math.ceil(remainingCharge / 1000);
    showValue(waveStatus, playing ? (cooldown ? cooldown + " dtk" : "Siap") : "—");
    waveStatus.classList.toggle("ready", playing && cooldown === 0);
    waveRing.hidden = !playing;
    waveRing.style.setProperty("--charge", (1 - remainingCharge / waveCooldown) * 100 + "%");
    waveRing.classList.toggle("ready", playing && cooldown === 0);
    showValue(score, String(round.score));
    showEntity(character, round.character);
    showEnemies(now);
    planetElements.forEach((element, index) => {
      showPlanet(element, playing ? round.planets[index].item : null, now);
    });
    showItem(booster, playing ? round.booster.item : null, now, powerLifetime);
    showItem(immunity, playing ? round.immunity.item : null, now, powerLifetime);
    const boosted = playing && now < round.booster.activeUntil;
    const immune = playing && now < round.immunity.activeUntil;
    character.classList.toggle("boosted", boosted);
    character.classList.toggle("immune", immune);
    boostStatus.hidden = !boosted;
    immuneStatus.hidden = !immune;
    if (boosted) showValue(boostStatus, "Booster " + Math.ceil((round.booster.activeUntil - now) / 1000) + " dtk");
    if (immune) showValue(immuneStatus, "Imun " + Math.ceil((round.immunity.activeUntil - now) / 1000) + " dtk");
    tailElements.forEach((element, index) => {
      const segment = round.tail[index];
      element.hidden = !segment;
      if (segment) showEntity(element, segment);
    });
    const collision = round.lastCollision;
    const feedback = playing && collision !== null && now - collision.at < 900;
    character.classList.toggle("hit", Boolean(feedback));
    hitFeedback.hidden = !feedback;
    showValue(hitFeedback, feedback ? (collision.penalty ? "Energi −" + collision.penalty : "Benturan!") : "");
  }

  function endRound() {
    pressed.clear();
    arenaEffects.replaceChildren();
    personalBest = Math.max(personalBest, readRecord());
    const newRecord = round.score > personalBest;
    if (newRecord) {
      personalBest = round.score;
      try {
        localStorage.setItem(storageKey, String(personalBest));
      } catch {
        // The record remains available for the current page.
      }
    }

    showValue(record, String(personalBest));
    getElement("message").textContent = newRecord ? "Rekor baru!" : "Waktu habis";
    getElement("details").textContent = "Energi akhir " + round.score + " · Rekor pribadi " + personalBest;
    play.textContent = "Main Lagi";
    overlay.hidden = false;
    play.focus({ preventScroll: true });
  }

  function frame() {
    const now = roundClock();
    const stepMs = Math.min(now - previousFrame, 40);
    previousFrame = now;
    round = advanceRound(round, now, stepMs, direction, Math.random(), waveRequested);
    waveRequested = false;
    showRound(now);
    showAbsorptions(now);
    showCosmicWave(round.wave);
    if (round.status === "finished") endRound();
    else frameId = requestAnimationFrame(frame);
  }

  function pauseRound() {
    pausedAt = performance.now();
    cancelAnimationFrame(frameId);
    pressed.clear();
    waveRequested = false;
    pausedAnimations = arena.getAnimations({ subtree: true }).filter(animation => animation.playState === "running");
    for (const animation of pausedAnimations) animation.pause();
    pauseOverlay.hidden = false;
    resume.focus({ preventScroll: true });
  }

  function resumeRound() {
    if (pausedAt === null) return;
    pausedTime += performance.now() - pausedAt;
    pausedAt = null;
    for (const animation of pausedAnimations) {
      if (animation.playState === "paused") animation.play();
    }
    pausedAnimations = [];
    pauseOverlay.hidden = true;
    arena.focus({ preventScroll: true });
    frameId = requestAnimationFrame(frame);
  }

  resume.addEventListener("click", resumeRound);
  play.addEventListener("click", () => {
    const court = measureCourt();
    if (!court) return;
    pausedTime = 0;
    previousFrame = roundClock();
    round = startRound(previousFrame, Math.random(), court);
    planetElements.forEach((element, index) => {
      const { name, radius } = round.planets[index].type;
      element.querySelector(".planet-surface").dataset.planet = name;
      element.style.setProperty("--diameter", String(radius * 2));
    });
    pressed.clear();
    waveRequested = false;
    direction = arrows.get("ArrowRight");
    showRound(previousFrame);
    overlay.hidden = true;
    character.hidden = false;
    arena.focus({ preventScroll: true });
    frameId = requestAnimationFrame(frame);
  });

  window.addEventListener("keydown", event => {
    if (round?.status !== "playing") return;
    if (event.key === "Escape") {
      event.preventDefault();
      if (event.repeat) return;
      if (pausedAt === null) pauseRound();
      else resumeRound();
      return;
    }
    if (pausedAt !== null) return;
    if (event.code === "Space" || event.key === " ") {
      event.preventDefault();
      if (!event.repeat) waveRequested = true;
      return;
    }
    const arrow = arrows.get(event.key);
    if (!arrow) return;
    event.preventDefault();
    if (event.repeat) return;
    pressed.add(event.key);
    direction = {
      x: arrow.x || Number(pressed.has("ArrowRight")) - Number(pressed.has("ArrowLeft")),
      y: arrow.y || Number(pressed.has("ArrowDown")) - Number(pressed.has("ArrowUp")),
    };
  });
  window.addEventListener("keyup", event => { pressed.delete(event.key); });
  window.addEventListener("blur", () => {
    pressed.clear();
    waveRequested = false;
  });
  window.addEventListener("resize", () => {
    if (!round) return;
    const court = measureCourt();
    if (!court) return;
    round = resizeRound(round, court);
    arenaEffects.replaceChildren();
    showRound(pausedAt === null ? roundClock() : previousFrame);
  });

  function populateSky(sky, count, size, brightness) {
    for (let index = 0; index < count; index++) {
      const point = document.createElement("i");
      point.style.left = Math.random() * 100 + "%";
      point.style.top = Math.random() * 100 + "%";
      point.style.width = point.style.height = (index % 7 === 0 ? size + 1 : size) + "px";
      point.style.opacity = String((0.35 + Math.random() * 0.65) * brightness);
      sky.append(point);
    }
  }

  populateSky(getElement("sky"), 160, 1, 0.6);
  populateSky(getElement("sky-near"), 42, 2, 0.85);
  showValue(record, String(personalBest));
})();
