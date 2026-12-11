"use strict";

/** @typedef {{element: HTMLElement, impact: HTMLElement, shownHit?: EnemyHit, animation?: Animation}} EnemyView */

(() => {
  const {
    baseCourt, arrivalTime, warningTime, hitPause, maxTailLength, starLifetime, powerLifetime,
    startRound, advanceRound, resizeRound,
  } = TangkapBintang;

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
  const character = getElement("character");
  /** @type {EnemyView[]} */
  const enemyViews = [
    { element: getElement("enemy"), impact: getElement("impact") },
    { element: getElement("enemy-two"), impact: getElement("impact-two") },
  ];
  const arrivalMarker = getElement("arrival");
  const waveMessage = getElement("wave-message");
  const starElements = ["star", "star-two", "star-three"].map(getElement);
  const booster = getElement("booster");
  const immunity = getElement("immunity");
  const boostStatus = getElement("boost-status");
  const immuneStatus = getElement("immune-status");
  const hitFeedback = getElement("hit-feedback");
  const time = getElement("time");
  const score = getElement("score");
  const record = getElement("record");
  const sky = getElement("sky");
  const tailContainer = getElement("tail");
  const tailElements = Array.from({ length: maxTailLength }, () => {
    const element = document.createElement("span");
    element.className = "entity tail-segment";
    element.hidden = true;
    tailContainer.prepend(element);
    return element;
  });
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const storageKey = "tangkap-bintang.rekor";
  const arrows = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
  const pressed = new Set();
  /** @type {Round} */
  let round;
  let previousFrame = 0;
  let scale = 1;
  let personalBest = readRecord();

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
    if (!reducedMotion.matches) {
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
    enemyViews.forEach((view, index) => {
      const enemy = round.enemies[index];
      const hit = playing ? enemy?.hit : null;
      view.element.hidden = !enemy;
      if (enemy) showEntity(view.element, enemy);
      view.element.classList.toggle("stunned", Boolean(hit && now - hit.at < hitPause));
      showImpact(view, hit, now);
    });

    const elapsed = now - round.startedAt;
    const warning = playing && elapsed >= arrivalTime - warningTime && elapsed < arrivalTime;
    const arrived = playing && elapsed >= arrivalTime && elapsed < arrivalTime + 1_500;
    arena.classList.toggle("second-wave", round.enemies.length === 2);
    arrivalMarker.hidden = !warning;
    if (warning) showEntity(arrivalMarker, round.arrival);
    waveMessage.hidden = !warning && !arrived;
    showValue(waveMessage, warning ? "Musuh kedua segera muncul" : arrived ? "Musuh kedua masuk!" : "");
  }

  /** @param {number} now */
  function showRound(now) {
    const playing = round.status === "playing";
    const remaining = Math.max(0, Math.ceil((round.endsAt - now) / 1000));
    showValue(time, remaining + " dtk");
    time.classList.toggle("urgent", remaining <= 5);
    showValue(score, String(round.score));
    showEntity(character, round.character);
    showEnemies(now);
    starElements.forEach((element, index) => showItem(element, playing ? round.stars[index].item : null, now, starLifetime));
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
    showValue(hitFeedback, feedback ? (collision.penalty ? "Skor −" + collision.penalty : "Benturan!") : "");
  }

  function endRound() {
    pressed.clear();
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
    getElement("details").textContent = "Skor akhir " + round.score + " · Rekor pribadi " + personalBest;
    play.textContent = "Main Lagi";
    overlay.hidden = false;
    play.focus({ preventScroll: true });
  }

  function frame() {
    const now = performance.now();
    const stepMs = Math.min(now - previousFrame, 40);
    const direction = {
      x: Number(pressed.has("ArrowRight")) - Number(pressed.has("ArrowLeft")),
      y: Number(pressed.has("ArrowDown")) - Number(pressed.has("ArrowUp")),
    };
    previousFrame = now;
    round = advanceRound(round, now, stepMs, direction, Math.random());
    showRound(now);
    if (round.status === "finished") endRound();
    else requestAnimationFrame(frame);
  }

  play.addEventListener("click", () => {
    const court = measureCourt();
    if (!court) return;
    previousFrame = performance.now();
    round = startRound(previousFrame, Math.random(), court);
    pressed.clear();
    showRound(previousFrame);
    overlay.hidden = true;
    character.hidden = false;
    arena.focus({ preventScroll: true });
    requestAnimationFrame(frame);
  });

  window.addEventListener("keydown", event => {
    if (round?.status !== "playing" || !arrows.includes(event.key)) return;
    event.preventDefault();
    pressed.add(event.key);
  });
  window.addEventListener("keyup", event => { pressed.delete(event.key); });
  window.addEventListener("blur", () => pressed.clear());
  window.addEventListener("resize", () => {
    if (!round) return;
    const court = measureCourt();
    if (!court) return;
    round = resizeRound(round, court);
    showRound(performance.now());
  });

  // Keep the decorative stars dimmer than the items players can collect.
  for (let index = 0; index < 76; index++) {
    const point = document.createElement("i");
    point.style.left = (index * 73.791 + 4) % 100 + "%";
    point.style.top = (index * 31.197 + 5) % 92 + "%";
    point.style.width = point.style.height = (index % 9 === 0 ? 2 : 1) + "px";
    point.style.opacity = String((index % 7 + 2) / 10);
    sky.append(point);
  }

  showValue(record, String(personalBest));
})();
