import assert from "node:assert/strict";
import test from "node:test";
import { openGame as openPage } from "./support/browser.mjs";

const site = new URL("../classic.html", import.meta.url);
const openGame = options => openPage(site, options);

test("pemain memulai Ronde Tangkap Bintang selama 60 detik", () => {
  const game = openGame();

  game.node("play").click();

  assert.equal(game.node("time").textContent, "60 dtk");
  assert.equal(game.node("score").textContent, "0");
  assert.equal(game.node("record").textContent, "0");
  assert.equal(game.node("overlay").hidden, true);
  assert.equal(game.node("enemy").hidden, false);
  assert.equal(game.node("enemy-two").hidden, true);
  game.step(1_001);
  assert.equal(game.node("time").textContent, "59 dtk");
});

function collectStar(game) {
  const axes = [
    ["ArrowLeft", "ArrowRight"],
    ["ArrowUp", "ArrowDown"],
  ];
  const target = game.position("star");
  const score = game.node("score").textContent;

  for (const [axis, [negative, positive]] of axes.entries()) {
    const difference = () => target[axis] - game.position("character")[axis];
    const key = difference() < 0 ? negative : positive;
    game.key("keydown", key);
    for (let step = 0; step < 160 && Math.abs(difference()) > 8 && game.node("score").textContent === score; step++) {
      game.step();
    }
    game.key("keyup", key);
  }
}

test("gerak diagonal setara dengan gerak lurus, dan karakter berhenti saat fokus lepas", () => {
  const straight = openGame();
  const diagonal = openGame();
  for (const game of [straight, diagonal]) game.node("play").click();

  straight.key("keydown", "ArrowRight");
  diagonal.key("keydown", "ArrowRight");
  diagonal.key("keydown", "ArrowUp");
  const origin = straight.position("character");
  straight.step();
  diagonal.step();

  const length = (game) => Math.hypot(...game.position("character").map((value, axis) => value - origin[axis]));
  assert.ok(Math.abs(length(straight) - length(diagonal)) < 0.0001);
  assert.ok(diagonal.position("character")[1] < origin[1]);
  diagonal.blur();
  const stopped = diagonal.position("character");
  diagonal.step();
  assert.deepEqual(diagonal.position("character"), stopped);
});

test("tiga Bintang menetap di tempat, lalu tangkapan menambah Skor dan Ekor", () => {
  const game = openGame();
  game.node("play").click();
  const originalStar = game.position("star");
  const otherStars = ["star-two", "star-three"];
  const otherPositions = otherStars.map(id => game.position(id));
  assert.equal(new Set([originalStar, ...otherPositions].map(String)).size, 3);
  game.step(250);

  assert.deepEqual(game.position("star"), originalStar);
  assert.equal(game.node("score").textContent, "0");
  collectStar(game);

  assert.equal(game.node("score").textContent, "1");
  assert.equal(game.node("tail").children.filter((segment) => !segment.hidden).length, 1);
  assert.equal(game.node("star").hidden, true);
  assert.deepEqual(otherStars.map(id => game.position(id)), otherPositions);
  game.step(999);
  assert.equal(game.node("star").hidden, true);
  game.step(1);
  assert.equal(game.node("star").hidden, false);
  const gap = Math.hypot(...game.position("star").map((position, axis) => position - game.position("character")[axis]));
  assert.ok(gap >= 100);
});

test("musuh kedua muncul sesudah peringatan dan bergerak ke kepala karakter", () => {
  const game = openGame({ width: 1320, height: 704 });
  game.node("play").click();
  assert.deepEqual(game.position("character"), [660, 352]);

  game.step(27_999);
  assert.equal(game.node("arrival").hidden, true);
  game.step(1);
  assert.equal(game.node("arrival").hidden, false);
  assert.equal(game.node("wave-message").textContent, "Musuh kedua segera muncul");
  const arrival = game.position("arrival");
  game.step(1_999);
  assert.equal(game.node("enemy-two").hidden, true);
  game.step(1);
  assert.equal(game.node("enemy-two").hidden, false);
  assert.deepEqual(game.position("enemy-two"), arrival);
  assert.equal(game.node("arrival").hidden, true);

  game.step(16);
  assert.ok(game.position("enemy-two")[0] < arrival[0]);
  assert.ok(game.position("enemy-two")[1] > arrival[1]);
  assert.ok(game.node("arena").classList.contains("second-wave"));
  game.resize(800, 600);
  assert.deepEqual(game.position("character"), [400, 300]);
});

test("Benturan pada Ekor mengurangi Skor dan menghentikan Musuh selama 1 detik", () => {
  const game = openGame({
    arrangeRound(round) {
      round.score = 1;
      round.tail = [{ x: 361, y: 220 }];
      Object.assign(round.enemies[0], { x: 330, y: 220 });
      return round;
    },
  });
  game.node("play").click();
  const enemy = game.node("enemy");
  game.step();

  assert.ok(enemy.classList.contains("stunned"));
  assert.equal(game.node("score").textContent, "0");
  assert.equal(game.node("hit-feedback").textContent, "Skor −1");
  assert.equal(game.node("impact").animations.length, 1);
  const impactOffset = game.position("character")[0] - game.position("impact")[0];
  assert.ok(impactOffset > 15, "tanda Benturan berada di Ekor");
  assert.equal(game.node("tail").children.filter((segment) => !segment.hidden).length, 0);
  const contact = game.position("enemy");

  game.step(999);
  assert.ok(enemy.classList.contains("stunned"));
  assert.deepEqual(game.position("enemy"), contact);
  game.step(1);
  assert.equal(enemy.classList.contains("stunned"), false);
  game.step();
  assert.notDeepEqual(game.position("enemy"), contact);
  assert.equal(game.node("impact").animations.length, 1);
});

test("Karakter melewati keempat tepi dan tetap searah", () => {
  for (const [key, axis, sign, size] of [
    ["ArrowLeft", 0, -1, 760], ["ArrowRight", 0, 1, 760],
    ["ArrowUp", 1, -1, 440], ["ArrowDown", 1, 1, 440],
  ]) {
    const game = openGame();
    game.node("play").click();
    game.key("keydown", key);
    const frames = Math.ceil(size / 2 / 5.12) + 1;
    for (let frame = 0; frame < frames; frame++) game.step();
    const expected = (size / 2 + sign * frames * 5.12 + size) % size;
    assert.ok(Math.abs(game.position("character")[axis] - expected) < 0.001, key);
  }
});

test("Ekor melintas mengikuti kepala dan Musuh mengejar lewat tepi terdekat", () => {
  const game = openGame({
    arrangeRound(round) {
      round.character = { x: 758, y: 220 };
      round.tail = [{ x: 739, y: 220 }];
      round.score = 1;
      Object.assign(round.enemies[0], { x: 0.1, y: 290 });
      return round;
    },
  });
  game.node("play").click();
  game.step();
  game.step();
  assert.ok(game.position("enemy")[0] > 750);
  game.key("keydown", "ArrowRight");
  game.step();
  const segment = game.node("tail").children.find(element => !element.hidden);
  assert.ok(game.position("character")[0] < 5);
  assert.ok(parseFloat(segment.style.left) > 740);
});

test("Bintang kedaluwarsa, lalu Booster dan Imun bisa tampil bersama", () => {
  const game = openGame();
  game.node("play").click();
  game.step(7_999);
  for (const id of ["star", "star-two", "star-three"]) assert.equal(game.node(id).hidden, false);
  game.step(1);
  for (const id of ["star", "star-two", "star-three"]) assert.equal(game.node(id).hidden, true);
  assert.equal(game.node("booster").hidden, false);
  assert.equal(game.node("immunity").hidden, true);
  game.step(999);
  assert.equal(game.node("star").hidden, true);
  game.step(1);
  assert.equal(game.node("star").hidden, false);
  game.step(2_000);
  assert.equal(game.node("booster").hidden, false);
  assert.equal(game.node("immunity").hidden, false);
  game.step(3_000);
  assert.equal(game.node("booster").hidden, true);
  assert.equal(game.node("immunity").hidden, false);
  game.step(3_000);
  assert.equal(game.node("immunity").hidden, true);
  game.step(5_000);
  assert.equal(game.node("booster").hidden, false);
});

test("Booster menambah laju 50 persen selama empat detik", () => {
  const game = openGame({
    arrangeRound(round) {
      round.booster.item = { ...round.character, expiresAt: 6_000 };
      return round;
    },
  });
  game.node("play").click();
  game.step();
  assert.equal(game.node("booster").hidden, true);
  assert.equal(game.node("boost-status").textContent, "Booster 4 dtk");
  const origin = game.position("character")[0];
  game.key("keydown", "ArrowRight");
  game.step();
  assert.ok(Math.abs(game.position("character")[0] - origin - 7.68) < 0.001);
  game.key("keyup", "ArrowRight");
  game.step(3_984);
  assert.equal(game.node("boost-status").hidden, true);
  const afterBoost = game.position("character")[0];
  game.key("keydown", "ArrowRight");
  game.step();
  assert.ok(Math.abs(game.position("character")[0] - afterBoost - 5.12) < 0.001);
});

test("Imun melindungi saat langsung diambil dan Benturan lintas tepi berlaku kembali saat habis", () => {
  const game = openGame({
    arrangeRound(round) {
      round.character = { x: 20, y: 220 };
      round.tail = [{ x: 1, y: 220 }];
      round.score = 1;
      Object.assign(round.enemies[0], { x: 735, y: 220 });
      round.immunity.item = { ...round.character, expiresAt: 6_000 };
      return round;
    },
  });
  game.node("play").click();
  game.step();
  assert.equal(game.node("immune-status").textContent, "Imun 5 dtk");
  assert.equal(game.node("enemy").classList.contains("stunned"), false);
  assert.equal(game.node("score").textContent, "1");
  game.step(4_999);
  assert.equal(game.node("score").textContent, "1");
  assert.equal(game.node("impact").hidden, true);
  game.step(1);
  assert.equal(game.node("immune-status").hidden, true);
  assert.equal(game.node("enemy").classList.contains("stunned"), true);
  assert.equal(game.node("score").textContent, "0");
});

test("preferensi kurangi gerakan tetap menampilkan tanda benturan", () => {
  const game = openGame({ reducedMotion: true });
  game.node("play").click();
  const enemy = game.node("enemy");
  for (let step = 0; step < 200 && !enemy.classList.contains("stunned"); step++) game.step();

  assert.equal(game.node("hit-feedback").textContent, "Benturan!");
  assert.equal(game.node("impact").hidden, false);
  assert.equal(game.node("impact").animations.length, 0);
  assert.equal(game.node("score").textContent, "0");
  const contact = game.position("impact");
  assert.deepEqual(contact, game.position("character"));
  game.step(1_001);
  assert.equal(enemy.classList.contains("stunned"), false);
  game.step();
  assert.equal(enemy.classList.contains("stunned"), false, "kontak kepala yang berlanjut tidak memicu jeda baru");
});

test("Skor akhir memperbarui Rekor Pribadi hanya ketika lebih tinggi", () => {
  const storage = new Map();
  const game = openGame({ storage });

  game.node("play").click();
  collectStar(game);
  assert.equal(game.node("score").textContent, "1");
  assert.equal(game.node("record").textContent, "0");
  game.step(59_999 - game.elapsed());
  assert.equal(game.node("overlay").hidden, true);
  game.step(1);
  assert.equal(game.node("time").textContent, "0 dtk");
  assert.equal(game.node("record").textContent, "1");
  assert.equal(game.node("message").textContent, "Rekor baru!");
  assert.equal(game.node("play").textContent, "Main Lagi");

  game.node("play").click();
  assert.equal(game.node("score").textContent, "0");
  assert.equal(game.node("record").textContent, "1");
  assert.equal(game.node("enemy-two").hidden, true);
  assert.equal(game.node("tail").children.filter((segment) => !segment.hidden).length, 0);
  game.step(60_000);
  assert.equal(game.node("record").textContent, "1");
  assert.equal(game.node("message").textContent, "Waktu habis");
  assert.equal(openGame({ storage }).node("record").textContent, "1");

  const tied = openGame({ storage });
  tied.node("play").click();
  collectStar(tied);
  tied.step(60_000 - tied.elapsed());
  assert.equal(tied.node("score").textContent, "1");
  assert.equal(tied.node("record").textContent, "1");
  assert.equal(tied.node("message").textContent, "Waktu habis");
});

test("Rekor Pribadi tetap tersedia dalam sesi saat penyimpanan browser ditolak", () => {
  const denied = () => { throw new Error("Storage disabled"); };
  const game = openGame({ storage: { get: denied, set: denied } });
  game.node("play").click();
  collectStar(game);
  game.step(60_000 - game.elapsed());
  assert.equal(game.node("record").textContent, "1");

  game.node("play").click();
  assert.equal(game.node("score").textContent, "0");
  assert.equal(game.node("record").textContent, "1");
});
