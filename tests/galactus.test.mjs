import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { openGame } from "./support/browser.mjs";

const site = new URL("../index.html", import.meta.url);

test("the home page opens Galactus: Cosmic Hunger in English", () => {
  const html = readFileSync(site, "utf8");

  assert.match(html, /<html lang="en">/);
  assert.match(html, /<title>Galactus: Cosmic Hunger<\/title>/);
  assert.match(html, /<button id="play" type="button">Start<\/button>/);
  for (const [, stylesheet] of html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)) {
    assert.ok(readFileSync(new URL(stylesheet, site), "utf8").length);
  }
});

test("Galactus keeps moving after a turn and pauses the round and Cosmic Wave recharge", () => {
  const game = openGame(site);
  game.node("play").click();
  assert.equal(game.node("time").textContent, "60 s");
  assert.equal(game.node("wave-status").textContent, "Ready");

  const [startX, startY] = game.position("character");
  game.step(16);
  assert.ok(game.position("character")[0] > startX);
  game.key("keydown", "ArrowUp");
  game.key("keyup", "ArrowUp");
  game.step(16);
  assert.ok(game.position("character")[1] < startY);

  game.key("keydown", " ");
  game.step(16);
  assert.equal(game.node("wave-status").textContent, "6 s");
  game.step(1_000);
  assert.equal(game.node("wave-status").textContent, "5 s");
  const positionBeforePause = game.position("character");
  const phaseBeforePause = game.node("planet").style["--phase-width"];
  game.key("keydown", "Escape");
  game.waitWhilePaused(10_000);
  assert.equal(game.node("pause-overlay").hidden, false);
  assert.equal(game.node("time").textContent, "59 s");
  assert.equal(game.node("wave-status").textContent, "5 s");
  assert.deepEqual(game.position("character"), positionBeforePause);
  assert.equal(game.node("planet").style["--phase-width"], phaseBeforePause);

  game.node("resume").click();
  game.step(5_000);
  assert.equal(game.node("pause-overlay").hidden, true);
  assert.equal(game.node("wave-status").textContent, "Ready");
  assert.equal(game.node("time").textContent, "54 s");
});
