import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Exercise the browser entry points and persisted state without a browser dependency.
function table(storage = new Map()) {
  const nodes = new Map();
  const element = () => ({
    style: {}, dataset: {}, value: "",
    classList: { add() {}, remove() {}, contains() { return false; } },
    addEventListener(type, handler) { this[type] = handler; },
    appendChild() {}, pause() {},
    showModal() { this.open = true; }, close() { this.open = false; },
  });
  const get = id => {
    if (!nodes.has(id)) nodes.set(id, element());
    return nodes.get(id);
  };
  const listeners = new Map();
  const context = vm.createContext({
    addEventListener(type, handler) { listeners.set(type, handler); },
    removeEventListener(type, handler) {
      if (listeners.get(type) === handler) listeners.delete(type);
    },
    document: {
      readyState: "loading", getElementById: get, createElement: element,
      addEventListener() {}, querySelectorAll: () => [],
    },
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key),
    },
    setTimeout() {},
    Math: Object.assign(Object.create(Math), { random: () => 0 }),
  });
  context.window = context;
  storage.set("sabacc-music", "off");
  storage.set("sabacc-sfx", "off");
  for (const file of ["i18n/loader", "i18n/en", "i18n/ru", "rules", "game"]) {
    vm.runInContext(readFileSync(new URL(`../src/${file}.js`, import.meta.url), "utf8"), context);
  }
  return {
    app: context, get, storage, listeners,
    saved: () => JSON.parse(storage.get("sabacc-save")),
    restore(state) {
      storage.set("sabacc-save", JSON.stringify(state));
      context.continueGame();
    },
    protect(slot) {
      get("playerFieldDrop").drop({ preventDefault() {}, dataTransfer: { getData: () => String(slot) } });
    },
  };
}

test("deal scores CPUs before their first decision and generator replaces a dealt card", () => {
  const { app, saved, get } = table();
  app.startWithDifficulty("youngling");
  assert.equal(saved().players[1].score, 2);
  assert.equal(saved().players[0].cardFiles[0], "1c.jpg");
  app.turn();
  const { players, deck } = saved();
  assert.equal(players[1].cards[2], 2);
  assert.equal(players[0].cardFiles[0], "2p.jpg");
  assert.equal(players[0].score, 5);
  assert.ok(!deck.includes("2p.jpg"));
  assert.match(get("eventLog").value, /replaced/);
});

test("protection blocks the generator, persists across reload and can be reversed", () => {
  const t = table();
  t.app.startWithDifficulty("youngling");
  t.protect(0);
  t.app.turn();
  assert.equal(t.saved().players[0].score, 4);
  assert.doesNotMatch(t.get("eventLog").value, /replaced/);
  const next = table(t.storage);
  next.app.continueGame();
  assert.equal(next.app.Sabacc.WIN_THRESHOLD, 100);
  assert.equal(next.get("playerField").src, "assets/cards/1c.jpg");
  assert.equal(next.get("cpu1Card2").src, "assets/cards/2f.jpg");
  assert.equal(next.get("cpu1Field").src, "assets/cards/1p.jpg");
  next.get("playerField").click();
  const p = next.saved().players[0];
  assert.equal(p.fieldValue, next.app.Sabacc.EMPTY);
  assert.equal(p.cardFiles[0], "1c.jpg");
  assert.equal(p.score, 4);
});

test("legacy save with protected card restores a retrievable slot", () => {
  const t = table();
  t.app.startWithDifficulty("youngling");
  const state = t.saved();
  const p = state.players[0];
  p.fieldValue = 1;
  p.cards[0] = 0;
  p.cardFiles[0] = "jpg";
  delete p.fieldFile;
  t.restore(state);
  t.get("playerField").click();
  assert.equal(t.saved().players[0].cardFiles[0], "1c.jpg");
});

test("protected Idiot counts once and earns 46 points across the round boundary", () => {
  const t = table();
  t.app.startWithDifficulty("youngling");
  const state = t.saved();
  const p = state.players[0];
  p.cards = [0, 2, 3, 20, 20];
  p.cardFiles = ["i1.jpg", "2c.jpg", "3c.jpg", "jpg", "jpg"];
  state.players[1].passed = 1;
  t.restore(state);
  t.protect(0);
  assert.equal(t.saved().players[0].fieldValue, 0);
  t.app.pass();
  assert.equal(t.get("roundSummary").open, true);
  assert.match(t.get("roundSummaryTable").innerHTML, /round-human round-pure/);
  assert.match(t.get("roundSummaryTable").innerHTML, /Idiot/);
  t.app.continueNextRound();
  assert.equal(t.get("roundSummary").open, false);
  assert.equal(t.saved().players[0].points, 46);
  assert.equal(t.saved().roundCount, 2);
  assert.equal(t.saved().pureSabaccCount, 1);
});

test("protected drawn card reserves its slot and repeated pass cannot score twice", () => {
  const t = table();
  t.app.startWithDifficulty("youngling");
  t.app.turn();
  t.protect(2);
  t.app.turn();
  assert.equal(t.saved().players[0].cardFiles[2], "field.gif");
  assert.notEqual(t.saved().players[0].cards[3], 20);
  t.app.pass();
  const before = t.saved();
  t.app.turn();
  t.app.pass();
  assert.deepEqual(t.saved(), before);
  t.app.continueNextRound();
  t.app.continueNextRound();
  assert.equal(t.saved().roundCount, 2);
});

test("new tournament after an unfinished one resets deck, opponents and points", () => {
  const t = table();
  t.app.startWithDifficulty("knight");
  t.app.pass();
  t.app.continueNextRound();
  t.app.startWithDifficulty("grandmaster");
  const state = t.saved();
  assert.equal(state.winThreshold, 5000);
  assert.equal(state.roundCount, 1);
  assert.equal(state.deck.filter(c => c !== "0").length, 66);
  assert.ok(state.players.every(p => p.points === 0));
  assert.ok(state.players.slice(1).every(p => p.name && p.personality === "risktaker"));
});

test("table updates the hand total and restores the same opponent after switching language", () => {
  const t = table();
  t.app.startWithDifficulty("youngling");
  assert.equal(t.get("handTotal").textContent, 2);
  t.app.turn();
  assert.equal(t.get("handTotal").textContent, 5);
  const avatar = t.get("cpu1Avatar").src;
  const next = table(t.storage);
  next.app.i18n.set("RU");
  next.app.continueGame();
  assert.equal(next.get("cpu1Avatar").src, avatar);
  assert.equal(next.get("scoreNameCpu1").textContent, "Человек");
  assert.equal(next.get("handTotal").textContent, 5);
  assert.equal(next.get("tableRound").textContent, "Раунд 1");
  assert.match(next.get("tableTarget").textContent, /^100 /);
  assert.equal(next.app.Sabacc.compile("1c.jpg"), "Монеты 1");
});

test("leaving the table requires confirmation and unload protection follows the active game", () => {
  const { app, get, saved, listeners } = table();
  assert.ok(!listeners.has("beforeunload"));
  app.startWithDifficulty("youngling");
  app.turn();
  const before = saved();
  const event = { preventDefault() { this.prevented = true; } };
  listeners.get("beforeunload")(event);
  assert.equal(event.prevented, true);
  app.requestLeaveGame();
  assert.equal(get("leaveGame").open, true);
  get("leaveGame").close();
  assert.ok(listeners.has("beforeunload"));
  assert.deepEqual(saved(), before);
  app.requestLeaveGame();
  app.confirmLeaveGame();
  assert.equal(get("leaveGame").open, false);
  assert.equal(get("startPanel").style.display, "flex");
  assert.ok(!listeners.has("beforeunload"));
  assert.deepEqual(saved(), before);
  app.continueGame();
  assert.ok(listeners.has("beforeunload"));
  app.pass();
  app.requestLeaveGame();
  assert.equal(get("leaveGame").open, false);
});
