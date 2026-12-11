"use strict";

/** @typedef {{x: number, y: number}} Position */
/** @typedef {{width: number, height: number}} Court */
/** @typedef {{at: number, contact: Position}} EnemyHit */
/** @typedef {Position & {speed: number, startsAt: number, touching: boolean, hit: EnemyHit | null}} Enemy */
/** @typedef {Position & {expiresAt: number}} Item */
/** @typedef {{item: Item | null, spawnAt: number}} ItemSlot */
/** @typedef {ItemSlot & {activeUntil: number}} PowerUp */
/**
 * @typedef {object} Round
 * @property {Court} court
 * @property {Position[]} spawnPoints
 * @property {Position} arrival
 * @property {Position} character
 * @property {Position[]} tail
 * @property {Enemy[]} enemies
 * @property {ItemSlot[]} stars
 * @property {PowerUp} booster
 * @property {PowerUp} immunity
 * @property {number} score
 * @property {number} startedAt
 * @property {number} endsAt
 * @property {{at: number, penalty: number} | null} lastCollision
 * @property {"playing" | "finished"} status
 */

const TangkapBintang = (() => {
  const baseCourt = { width: 760, height: 440 };
  const roundLength = 60_000;
  const arrivalTime = 30_000;
  const warningTime = 2_000;
  const hitPause = 1_000;
  const speed = 320;
  const catchDistance = 33;
  const enemyContactDistance = 38;
  const tailContactDistance = 29;
  const tailSpacing = 19;
  const maxTailLength = 10;
  const starCount = 3;
  const starLifetime = 8_000;
  const starRefillDelay = 1_000;
  const powerLifetime = 6_000;
  const powerInterval = 14_000;

  function wrap(value, size) {
    const remainder = value % size;
    return remainder < 0 ? remainder + size : remainder;
  }

  function shortestOffset(from, to, size) {
    const offset = to - from;
    if (offset > size / 2) return offset - size;
    if (offset < -size / 2) return offset + size;
    return offset;
  }

  function offsetBetween(from, to, court) {
    return {
      x: shortestOffset(from.x, to.x, court.width),
      y: shortestOffset(from.y, to.y, court.height),
    };
  }

  function distanceBetween(from, to, court) {
    const { x, y } = offsetBetween(from, to, court);
    return Math.hypot(x, y);
  }

  function move(position, offset, court) {
    return {
      x: wrap(position.x + offset.x, court.width),
      y: wrap(position.y + offset.y, court.height),
    };
  }

  function createSpawnPoints(court) {
    const points = [];
    for (let y = 40; y <= court.height - 40; y += 40) {
      for (let x = 40; x <= court.width - 40; x += 40) {
        points.push({ x, y });
      }
    }
    return points;
  }

  function createEnemy(position, speedRatio, startsAt) {
    return { ...position, speed: speed * speedRatio, startsAt, touching: false, hit: null };
  }

  function chaseCharacter(enemy, character, court, now, stepMs) {
    const resumeAt = enemy.hit ? enemy.hit.at + hitPause : enemy.startsAt;
    const moveMs = Math.min(stepMs, Math.max(0, now - resumeAt));
    const { x, y } = offsetBetween(enemy, character, court);
    const distance = Math.hypot(x, y);
    const fraction = Math.min(1, enemy.speed * moveMs / 1000 / (distance || 1));
    return { ...enemy, ...move(enemy, { x: x * fraction, y: y * fraction }, court) };
  }

  function checkContact(enemy, character, tail, court, now, immune) {
    if (immune) return { ...enemy, touching: false };
    const headHit = distanceBetween(enemy, character, court) <= enemyContactDistance;
    const contact = headHit ? character : tail.find(segment =>
      distanceBetween(enemy, segment, court) <= tailContactDistance
    );
    return {
      ...enemy,
      touching: Boolean(contact),
      hit: contact && !enemy.touching ? { at: now, contact } : enemy.hit,
    };
  }

  function spawnItem(round, character, hazards, items, random, expiresAt) {
    const { court } = round;
    const eligible = round.spawnPoints.filter(point =>
      distanceBetween(character, point, court) >= 100 &&
      hazards.every(hazard => distanceBetween(hazard, point, court) >= enemyContactDistance) &&
      items.every(item => distanceBetween(item, point, court) >= catchDistance * 2)
    );
    const point = eligible[Math.floor(random * eligible.length)];
    return point ? { ...point, expiresAt } : null;
  }

  function followCharacter(tail, character, court) {
    let leader = character;
    return tail.map(segment => {
      const { x, y } = offsetBetween(leader, segment, court);
      const distance = Math.hypot(x, y);
      if (distance > tailSpacing) {
        const fraction = tailSpacing / distance;
        leader = move(leader, { x: x * fraction, y: y * fraction }, court);
      } else {
        leader = segment;
      }
      return leader;
    });
  }

  function prepareStar(slot, now) {
    if (!slot.item || now < slot.item.expiresAt) return slot;
    return { item: null, spawnAt: slot.item.expiresAt + starRefillDelay };
  }

  function updatePowerUp(power, now, duration, caught, placeItem) {
    let { item, spawnAt, activeUntil } = power;
    if (caught) {
      item = null;
      activeUntil = now + duration;
    } else if (item && now >= item.expiresAt) {
      item = null;
    }

    if (now >= spawnAt) {
      const latestSpawn = spawnAt + Math.floor((now - spawnAt) / powerInterval) * powerInterval;
      const expiresAt = latestSpawn + powerLifetime;
      if (now >= expiresAt) {
        spawnAt = latestSpawn + powerInterval;
      } else {
        item = placeItem(expiresAt);
        spawnAt = item ? latestSpawn + powerInterval : latestSpawn;
      }
    }
    return { item, spawnAt, activeUntil };
  }

  function placeStars(stars, now, placeItem) {
    return stars.map(slot => {
      if (slot.item || now < slot.spawnAt) return slot;
      return { ...slot, item: placeItem(now + starLifetime) };
    });
  }

  /** @returns {Round} */
  function startRound(now, random, court = baseCourt) {
    const character = { x: court.width / 2, y: court.height / 2 };
    const arrival = { x: court.width * 0.72, y: 45 };
    const enemies = [createEnemy({ x: 55, y: court.height * 0.636 }, 0.6, now)];
    /** @type {Round} */
    const round = {
      court,
      spawnPoints: createSpawnPoints(court),
      arrival,
      character,
      tail: [],
      enemies,
      stars: Array.from({ length: starCount }, () => ({ item: null, spawnAt: now })),
      booster: { item: null, spawnAt: now + 8_000, activeUntil: now },
      immunity: { item: null, spawnAt: now + 11_000, activeUntil: now },
      score: 0,
      startedAt: now,
      endsAt: now + roundLength,
      lastCollision: null,
      status: "playing",
    };
    const items = [];
    round.stars = placeStars(round.stars, now, expiresAt => {
      const item = spawnItem(round, character, [...enemies, arrival], items, random, expiresAt);
      if (item) items.push(item);
      return item;
    });
    return round;
  }

  /** @param {Round} round @returns {Round} */
  function advanceRound(round, now, stepMs, direction, random) {
    if (now >= round.endsAt) return { ...round, status: "finished" };
    const { court } = round;
    const boostedMs = Math.max(0, Math.min(stepMs, round.booster.activeUntil - (now - stepMs)));
    const distance = speed * (stepMs + boostedMs * 0.5) / 1000;
    const length = Math.hypot(direction.x, direction.y) || 1;
    const character = move(round.character, {
      x: distance * direction.x / length,
      y: distance * direction.y / length,
    }, court);
    const tail = followCharacter(round.tail, character, court);

    const activeEnemies = [...round.enemies];
    const arrivalAt = round.startedAt + arrivalTime;
    if (activeEnemies.length === 1 && now >= arrivalAt) {
      activeEnemies.push(createEnemy(round.arrival, 0.75, arrivalAt));
    }
    const chasing = activeEnemies.map(enemy => chaseCharacter(enemy, character, court, now, stepMs));

    const isPresent = item => item && now < item.expiresAt;
    const isCaught = item => isPresent(item) && distanceBetween(character, item, court) <= catchDistance;
    const gotBooster = isCaught(round.booster.item);
    const gotImmunity = isCaught(round.immunity.item);
    let earnedScore = round.score;
    const stars = round.stars.map(slot => {
      if (!isCaught(slot.item)) return prepareStar(slot, now);
      earnedScore++;
      return { item: null, spawnAt: now + starRefillDelay };
    });

    const items = [
      ...stars.map(slot => slot.item),
      gotBooster ? null : round.booster.item,
      gotImmunity ? null : round.immunity.item,
    ].filter(isPresent);
    const hazards = [...chasing, round.arrival];
    const placeItem = expiresAt => {
      const item = spawnItem(round, character, hazards, items, random, expiresAt);
      if (item) items.push(item);
      return item;
    };
    const booster = updatePowerUp(round.booster, now, 4_000, gotBooster, placeItem);
    const immunity = updatePowerUp(round.immunity, now, 5_000, gotImmunity, placeItem);
    const immune = now < immunity.activeUntil;
    const enemies = chasing.map(enemy => checkContact(enemy, character, tail, court, now, immune));
    const newHits = enemies.filter((enemy, index) => enemy.hit !== activeEnemies[index].hit).length;
    const penalty = Math.min(earnedScore, newHits);
    const score = earnedScore - penalty;
    const tailLength = Math.min(score, maxTailLength);
    while (tail.length < tailLength) tail.push(tail.at(-1) ?? round.character);

    return {
      ...round,
      character,
      tail: tail.slice(0, tailLength),
      enemies,
      stars: placeStars(stars, now, placeItem),
      booster,
      immunity,
      score,
      lastCollision: newHits ? { at: now, penalty } : round.lastCollision,
    };
  }

  /** @param {Round} round @param {Court} court @returns {Round} */
  function resizeRound(round, court) {
    const scalePosition = position => ({
      ...position,
      x: position.x * court.width / round.court.width,
      y: position.y * court.height / round.court.height,
    });
    const scaleSlot = slot => ({ ...slot, item: slot.item ? scalePosition(slot.item) : null });
    return {
      ...round,
      court,
      spawnPoints: createSpawnPoints(court),
      arrival: scalePosition(round.arrival),
      character: scalePosition(round.character),
      tail: round.tail.map(scalePosition),
      enemies: round.enemies.map(enemy => ({
        ...scalePosition(enemy),
        hit: enemy.hit ? { ...enemy.hit, contact: scalePosition(enemy.hit.contact) } : null,
      })),
      stars: round.stars.map(scaleSlot),
      booster: scaleSlot(round.booster),
      immunity: scaleSlot(round.immunity),
    };
  }

  return { baseCourt, arrivalTime, warningTime, hitPause, maxTailLength, starLifetime, powerLifetime, startRound, advanceRound, resizeRound };
})();
