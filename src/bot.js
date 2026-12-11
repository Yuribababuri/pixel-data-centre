// Spark: the little helper bot that pads around your building. Pat it, give it a name, and feed it
// computer chips: a well-fed Spark zips about and follows you; a hungry one slows down and asks for a snack.
// Where it is and how it moves lives in render.js (R.bot); this file is its care and its menu.
(function (G) {
  const B = (G.bot = {});
  B.PACK = 5; // chips in a bag
  B.price = () => 25;
  B.ensure = (s) => { if (!s.bot) s.bot = { name: 'Spark', chips: 3, energy: 0.7 }; return s.bot; };
  const pos = () => G.render && G.render.bot;
  const say = (text) => { const p = pos(); if (p && G.render.sayAt) G.render.sayAt(p.x, p.y - 26, text); };

  // is the pointer (or the spot in front of you) on Spark?
  B.at = function (s, px, py) {
    const p = pos(); if (!p || !p.placed || s.demo) return null;
    return Math.abs(px - p.x) < 11 && py > p.y - 22 && py < p.y + 3 ? p : null;
  };
  B.menu = function (s) {
    const b = B.ensure(s);
    const out = [['', `<b>${G.esc(b.name)}</b> <small>helper bot · ${B.mood(b)}</small>`], ['pat', '🤚 Pat']];
    out.push(b.chips > 0 ? ['feed', `💾 Feed a chip (${b.chips} left)`] : ['', '<small>No chips left</small>']);
    out.push(['buy', `🛒 Buy ${B.PACK} chips (${G.money(B.price(s))})`]);
    out.push(['rename', '✏️ Rename']);
    return out;
  };
  B.mood = (b) => (b.energy > 0.75 ? 'buzzing' : b.energy > 0.45 ? 'happy' : b.energy > 0.2 ? 'peckish' : 'running low');
  B.pat = function (s) {
    const p = pos(); if (!p) return;
    p.happy = 1.6; p.fx = { kind: 'heart', t: 1.6 };
    G.audio.sfx('beep');
    if (Math.random() < 0.35) say(G.pick(Math.random, ['Bzzt! ♥', 'Happy to help!', 'Beep boop :)', 'Thank you!']));
  };
  B.feed = function (s) {
    const b = B.ensure(s), p = pos();
    if (!(b.chips > 0)) { say('Out of chips...'); return false; }
    b.chips--; b.energy = Math.min(1, b.energy + 0.35); b.fedAt = s.gameTime;
    if (p) { p.happy = 2.2; p.fx = { kind: 'chip', t: 2.2 }; p.wait = 0; }
    G.audio.sfx('crunch');
    say(G.pick(Math.random, ['Crunch! Delicious silicon.', 'Mmm, fresh transistors!', 'Nom nom nom ⚡', 'Fully charged!']));
    return true;
  };
  B.buy = function (s) {
    const b = B.ensure(s), price = B.price(s);
    if (s.money < price) { G.toast(`A bag of chips costs ${G.money(price)}.`, 'bad'); return false; }
    s.money -= price; b.chips += B.PACK;
    G.toast(`${G.esc(b.name)} has ${b.chips} chips to snack on. 💾`, 'good');
    return true;
  };
  B.action = function (s, a) {
    if (a === 'pat') B.pat(s);
    else if (a === 'feed') B.feed(s);
    else if (a === 'buy') B.buy(s);
    else if (a === 'rename') {
      const b = B.ensure(s);
      G.modal(`<h2>Rename ${G.esc(b.name)}</h2><input id="botName" maxlength="16" value="${G.esc(b.name)}"><div class="row end"><button class="btn ghost" data-act="mclose">Cancel</button><button class="btn" data-act="botname">Save</button></div>`);
      setTimeout(() => { const i = document.getElementById('botName'); if (i) { i.focus(); i.select(); } }, 30);
    }
    G.ui.dirty = true;
  };
  // E: a snack if it's hungry and you have one, otherwise a pat
  B.interact = (s) => { const b = B.ensure(s); if (b.energy < 0.5 && b.chips > 0) B.feed(s); else B.pat(s); };
  B.onAct = function (s, ui, d) {
    if (d.act !== 'botname') return false;
    const v = (document.getElementById('botName') || {}).value;
    if (v && v.trim()) B.ensure(s).name = v.trim().slice(0, 16);
    document.getElementById('modal').classList.add('hidden');
    return true;
  };
  // energy runs down slowly: a full Spark lasts about half an hour of play
  B.tick = function (s, dt) {
    if (s.demo) return;
    const b = B.ensure(s), p = pos();
    b.energy = Math.max(0, b.energy - dt / 1800);
    if (p && b.energy < 0.2 && (p.askT = (p.askT || 0) - dt) <= 0) { p.askT = 45; say(b.chips > 0 ? 'Chip, please? 💾' : 'Low battery... chips?'); }
  };
})(window.G);
