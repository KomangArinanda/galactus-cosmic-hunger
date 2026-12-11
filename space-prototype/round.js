"use strict";

/** @typedef {{x: number, y: number}} Position */
/** @typedef {{width: number, height: number}} Court */
/** @typedef {{at: number, contact: Position}} EnemyHit */
/** @typedef {Position & {speed: number, startsAt: number, inward: Position | null, touching: boolean, hit: EnemyHit | null}} Enemy */
/** @typedef {{at: number, edge: string, along: number}} DroneArrival */
/** @typedef {{enemy: Enemy | null, arrival: DroneArrival | null}} DroneSlot */
/** @typedef {{center: Position, destroyed: Position[]}} CosmicWave */
/** @typedef {Position & {expiresAt: number}} Item */
/** @typedef {{item: Item | null, spawnAt: number}} ItemSlot */
/** @typedef {{name: string, radius: number, points: number}} PlanetType */
/** @typedef {ItemSlot & {type: PlanetType}} PlanetSlot */
/** @typedef {{planetIndex: number, item: Item}} Absorption */
/** @typedef {ItemSlot & {activeUntil: number}} PowerUp */
/**
 * @typedef {object} Round
 * @property {Court} court
 * @property {Position[]} spawnPoints
 * @property {Position} character
 * @property {Position[]} tail
 * @property {DroneSlot[]} drones
 * @property {PlanetSlot[]} planets
 * @property {Absorption[]} absorptions
 * @property {PowerUp} booster
 * @property {PowerUp} immunity
 * @property {number} score
 * @property {number} startedAt
 * @property {number} endsAt
 * @property {number} waveReadyAt
 * @property {CosmicWave | null} wave
 * @property {{at: number, penalty: number} | null} lastCollision
 * @property {"playing" | "finished"} status
 */

const TangkapPlanet = (() => {
  const baseCourt = { width: 760, height: 440 };
  const roundLength = 60_000;
  const arrivalTime = 30_000;
  const warningTime = 1_000;
  const replacementDelay = 3_000;
  const waveCooldown = 6_000;
  const waveRadius = 114;
  const entryTime = 250;
  const hitPause = 1_000;
  const speed = 320;
  const droneSpeedRatios = [0.45, 0.6];
  const edges = ["left", "right", "top", "bottom"];
  const inwardDirections = {
    left: { x: 1, y: 0 }, right: { x: -1, y: 0 },
    top: { x: 0, y: 1 }, bottom: { x: 0, y: -1 },
  };
  const characterRadius = 19;
  const catchDistance = 33;
  const enemyContactDistance = 38;
  const tailContactDistance = 29;
  const tailSpacing = 19;
  const maxTailLength = 10;
  const planetTypes = [
    { name: "large", radius: 26, points: 1 },
    { name: "medium", radius: 18, points: 2 },
    { name: "small", radius: 11, points: 3 },
  ];
  const planetLifetime = 8_000;
  const planetRefillDelay = 1_000;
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

  function paceLevel(elapsed) {
    return Math.min(3, Math.floor(Math.max(0, elapsed) / 20_000) + 1);
  }

  function pacedElapsed(time, startedAt) {
    const elapsed = Math.max(0, time - startedAt);
    return elapsed * 0.7 + Math.max(0, elapsed - 20_000) * 0.15 + Math.max(0, elapsed - 40_000) * 0.15;
  }

  function createArrival(at, random, slotIndex) {
    const roll = random * edges.length;
    return { at, edge: edges[(Math.floor(roll) + slotIndex) % edges.length], along: 0.15 + (roll % 1) * 0.7 };
  }

  function arrivalPosition(arrival, court, inset = 1) {
    const { edge, along } = arrival;
    switch (edge) {
      case "left": return { x: inset, y: court.height * along };
      case "right": return { x: court.width - inset, y: court.height * along };
      case "top": return { x: court.width * along, y: inset };
      default: return { x: court.width * along, y: court.height - inset };
    }
  }

  function createEnemy(position, slotIndex, startsAt, inward = null) {
    return { ...position, speed: speed * droneSpeedRatios[slotIndex], startsAt, inward, touching: false, hit: null };
  }

  function moveDrone(slot, index, character, court, now, stepStart, startedAt) {
    const { arrival } = slot;
    if (!slot.enemy && now < arrival.at) return slot;
    const enemy = slot.enemy ?? createEnemy(arrivalPosition(arrival, court), index, arrival.at, inwardDirections[arrival.edge]);
    const resumeAt = enemy.hit ? enemy.hit.at + hitPause : enemy.startsAt;
    const from = Math.min(now, Math.max(stepStart, resumeAt));
    const travel = (pacedElapsed(now, startedAt) - pacedElapsed(from, startedAt)) * enemy.speed / 1000;
    const entering = enemy.inward && now < enemy.startsAt + entryTime;
    const { x, y } = entering ? enemy.inward : offsetBetween(enemy, character, court);
    const distance = Math.hypot(x, y);
    const fraction = entering ? travel : Math.min(1, travel / (distance || 1));
    const moved = move(enemy, { x: x * fraction, y: y * fraction }, court);
    return { enemy: { ...enemy, ...moved }, arrival: null };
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

  function preparePlanet(slot, now) {
    if (!slot.item || now < slot.item.expiresAt) return slot;
    return { ...slot, item: null, spawnAt: slot.item.expiresAt + planetRefillDelay };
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

  function placePlanets(planets, now, placeItem) {
    return planets.map(slot => {
      if (slot.item || now < slot.spawnAt) return slot;
      return { ...slot, item: placeItem(now + planetLifetime) };
    });
  }

  /** @returns {Round} */
  function startRound(now, random, court = baseCourt) {
    const character = { x: court.width / 2, y: court.height / 2 };
    const firstDrone = createEnemy({ x: 55, y: court.height * 0.636 }, 0, now);
    const secondArrival = createArrival(now + arrivalTime, random, 1);
    /** @type {Round} */
    const round = {
      court,
      spawnPoints: createSpawnPoints(court),
      character,
      tail: [],
      drones: [{ enemy: firstDrone, arrival: null }, { enemy: null, arrival: secondArrival }],
      planets: planetTypes.map(type => ({ type, item: null, spawnAt: now })),
      absorptions: [],
      booster: { item: null, spawnAt: now + 8_000, activeUntil: now },
      immunity: { item: null, spawnAt: now + 11_000, activeUntil: now },
      score: 0,
      startedAt: now,
      endsAt: now + roundLength,
      waveReadyAt: now,
      wave: null,
      lastCollision: null,
      status: "playing",
    };
    const items = [];
    round.planets = placePlanets(round.planets, now, expiresAt => {
      const item = spawnItem(round, character, [firstDrone, arrivalPosition(secondArrival, court)], items, random, expiresAt);
      if (item) items.push(item);
      return item;
    });
    return round;
  }

  /** @param {Round} round @returns {Round} */
  function advanceRound(round, now, stepMs, direction, random, waveRequested = false) {
    if (now >= round.endsAt) return { ...round, status: "finished", absorptions: [], wave: null };
    const { court, startedAt } = round;
    const stepStart = now - stepMs;
    const pacedStart = pacedElapsed(stepStart, startedAt);
    const pacedStep = pacedElapsed(now, startedAt) - pacedStart;
    const boostedUntil = Math.max(stepStart, Math.min(now, round.booster.activeUntil));
    const pacedBoost = pacedElapsed(boostedUntil, startedAt) - pacedStart;
    const distance = speed * (pacedStep + pacedBoost * 0.5) / 1000;
    const length = Math.hypot(direction.x, direction.y) || 1;
    const character = move(round.character, {
      x: distance * direction.x / length,
      y: distance * direction.y / length,
    }, court);
    const tail = followCharacter(round.tail, character, court);

    const wave = waveRequested && now >= round.waveReadyAt ? { center: character, destroyed: [] } : null;
    const chasing = round.drones.map((slot, index) => {
      const moved = moveDrone(slot, index, character, court, now, stepStart, startedAt);
      const { enemy } = moved;
      if (!wave || !enemy || distanceBetween(character, enemy, court) > waveRadius) return moved;
      wave.destroyed.push(enemy);
      return { enemy: null, arrival: createArrival(now + replacementDelay, random, index) };
    });

    const isPresent = item => item && now < item.expiresAt;
    const isCaught = (item, range = catchDistance) =>
      isPresent(item) && distanceBetween(character, item, court) <= range;
    const gotBooster = isCaught(round.booster.item);
    const gotImmunity = isCaught(round.immunity.item);
    let earnedScore = round.score;
    const absorptions = [];
    const planets = round.planets.map((slot, planetIndex) => {
      if (!isCaught(slot.item, characterRadius + slot.type.radius)) return preparePlanet(slot, now);
      earnedScore += slot.type.points;
      absorptions.push({ planetIndex, item: slot.item });
      return { ...slot, item: null, spawnAt: now + planetRefillDelay };
    });

    const items = [
      ...planets.map(slot => slot.item),
      gotBooster ? null : round.booster.item,
      gotImmunity ? null : round.immunity.item,
    ].filter(isPresent);
    const hazards = chasing.map(slot => slot.enemy ?? arrivalPosition(slot.arrival, court));
    const placeItem = expiresAt => {
      const item = spawnItem(round, character, hazards, items, random, expiresAt);
      if (item) items.push(item);
      return item;
    };
    const booster = updatePowerUp(round.booster, now, 4_000, gotBooster, placeItem);
    const immunity = updatePowerUp(round.immunity, now, 5_000, gotImmunity, placeItem);
    const immune = now < immunity.activeUntil;
    let newHits = 0;
    const drones = chasing.map(slot => {
      if (!slot.enemy) return slot;
      const enemy = checkContact(slot.enemy, character, tail, court, now, immune);
      if (enemy.hit !== slot.enemy.hit) newHits++;
      return { ...slot, enemy };
    });
    const penalty = Math.min(earnedScore, newHits);
    const score = earnedScore - penalty;
    const tailLength = Math.max(0, Math.min(maxTailLength, tail.length + absorptions.length - penalty));
    while (tail.length < tailLength) tail.push(tail.at(-1) ?? round.character);

    return {
      ...round,
      character,
      tail: tail.slice(0, tailLength),
      drones,
      planets: placePlanets(planets, now, placeItem),
      absorptions,
      booster,
      immunity,
      score,
      waveReadyAt: wave ? now + waveCooldown : round.waveReadyAt,
      wave,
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
      character: scalePosition(round.character),
      tail: round.tail.map(scalePosition),
      drones: round.drones.map(slot => slot.enemy ? {
        ...slot,
        enemy: { ...scalePosition(slot.enemy), hit: slot.enemy.hit ? {
          ...slot.enemy.hit, contact: scalePosition(slot.enemy.hit.contact),
        } : null },
      } : slot),
      planets: round.planets.map(scaleSlot),
      booster: scaleSlot(round.booster),
      immunity: scaleSlot(round.immunity),
    };
  }

  return { baseCourt, arrivalTime, warningTime, waveRadius, waveCooldown, hitPause, maxTailLength, planetLifetime, powerLifetime,
    arrivalPosition, paceLevel, offsetBetween, startRound, advanceRound, resizeRound };
})();
