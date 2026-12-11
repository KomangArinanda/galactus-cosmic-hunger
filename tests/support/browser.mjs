import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createContext, Script } from "node:vm";

export function openGame(site, { width = 760, height = 440, storage = new Map(), reducedMotion = false, arrangeRound } = {}) {
  const html = readFileSync(site, "utf8");
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map((match) => match[1]));
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g)];
  const nodes = new Map();
  const listeners = new Map();
  const frames = new Map();
  let frameId = 0;
  let time = 0;

  function element() {
    const classes = new Set();
    const events = new Map();
    const descendants = new Map();
    return {
      style: { setProperty(name, value) { this[name] = value; } },
      dataset: {},
      classList: {
        add(name) { classes.add(name); },
        toggle(name, enabled) {
          if (enabled) classes.add(name);
          else classes.delete(name);
        },
        contains(name) { return classes.has(name); },
      },
      animations: [],
      children: [],
      hidden: false,
      textContent: "",
      addEventListener(name, callback) { events.set(name, callback); },
      getAnimations() { return []; },
      animate(keyframes) {
        this.animations.push(keyframes);
        return { cancel() {} };
      },
      append(child) { this.children.push(child); },
      prepend(child) { this.children.unshift(child); },
      replaceChildren() { this.children.length = 0; },
      cloneNode() { return element(); },
      removeAttribute() {},
      querySelector(selector) {
        if (!descendants.has(selector)) descendants.set(selector, element());
        return descendants.get(selector);
      },
      focus() {},
      click() { events.get("click")(); },
    };
  }

  function node(id) {
    assert.ok(ids.has(id), `Elemen halaman #${id} tersedia`);
    if (!nodes.has(id)) nodes.set(id, element());
    return nodes.get(id);
  }

  const field = node("field");
  field.clientWidth = width;
  field.clientHeight = height;

  const randomValues = [0.4, 0.75, 0.1];
  const math = Object.create(Math);
  math.random = () => randomValues.shift() ?? 0.3;

  const context = createContext({
    document: {
      getElementById: node,
      createElement: element,
    },
    window: {
      matchMedia: () => ({ matches: reducedMotion }),
      addEventListener(name, callback) { listeners.set(name, callback); },
    },
    performance: { now: () => time },
    requestAnimationFrame(callback) {
      frames.set(++frameId, callback);
      return frameId;
    },
    cancelAnimationFrame: (id) => frames.delete(id),
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
    Math: math,
    arrangeRound,
  });

  assert.ok(scripts.length, "The game page loads its scripts.");
  for (const [, source] of scripts) {
    const script = new Script(readFileSync(new URL(source, site), "utf8"), { filename: source });
    script.runInContext(context);
    if (source === "round.js" && arrangeRound) {
      new Script(`{
        const startRound = TangkapBintang.startRound;
        TangkapBintang.startRound = (...args) => arrangeRound(startRound(...args));
      }`).runInContext(context);
    }
  }

  return {
    node,
    step(ms = 16) {
      time += ms;
      assert.equal(frames.size, 1, "One game frame is scheduled.");
      const [[id, callback]] = frames;
      frames.delete(id);
      callback(time);
    },
    waitWhilePaused(ms) {
      assert.equal(frames.size, 0, "The paused game has no pending frame.");
      time += ms;
    },
    elapsed: () => time,
    key(name, key) { listeners.get(name)({ key, preventDefault() {} }); },
    blur() { listeners.get("blur")(); },
    resize(width, height) {
      field.clientWidth = width;
      field.clientHeight = height;
      listeners.get("resize")();
    },
    position(id) {
      const { left, top } = node(id).style;
      return [parseFloat(left), parseFloat(top)];
    },
  };
}
