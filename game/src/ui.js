// TUMBLEWORKS — the DOM interface: title screen, toolbar, top bar, result
// panel and pause overlay. The canvas draws the world; this module draws
// everything a player reads.

import { CHALLENGES, TOOLS } from './config.js';

export class Ui {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('ui');
    this._build();
  }

  _build() {
    this.root.innerHTML = `
      <div id="topbar">
        <div class="brand">TUMBLEWORKS</div>
        <div class="challenges" id="challenges"></div>
        <div class="scorebox" id="scorebox">Score 0</div>
        <button class="topbtn" id="btnRun">▶ Run</button>
        <button class="topbtn" id="btnPause">⏸ Pause</button>
        <button class="topbtn" id="btnRestart">↻ Restart</button>
        <button class="topbtn" id="btnSound">🔊 Sound</button>
      </div>
      <div id="hintbar"><span id="hint"></span><span id="status"></span></div>
      <div id="toolbar"></div>
      <div id="title" class="overlay">
        <div class="card">
          <h1>TUMBLEWORKS</h1>
          <p class="tag">Build it. Break it. Bounce it.</p>
          <p>A physics sandbox with beams, balls, wheels, ropes and TNT.
          Build a tower that survives the quake, bridge the gap for the cart,
          or knock the castle flat.</p>
          <p class="keys">Mouse builds &amp; drags · Keys 1–8 pick tools · Space pauses · R restarts · M mutes</p>
          <button class="bigbtn" id="btnStart">▶ Start building</button>
        </div>
      </div>
      <div id="result" class="overlay hidden">
        <div class="card">
          <h2 id="resultTitle">Result</h2>
          <p id="resultText"></p>
          <button class="bigbtn" id="btnAgain">↻ Build again</button>
          <button class="bigbtn ghost" id="btnKeep">Keep playing</button>
        </div>
      </div>
      <div id="paused" class="overlay hidden">
        <div class="card"><h2>Paused</h2><p>Space or Esc to carry on. R restarts the challenge.</p></div>
      </div>`;
    const challenges = document.getElementById('challenges');
    for (const key of Object.keys(CHALLENGES)) {
      const c = CHALLENGES[key];
      const btn = document.createElement('button');
      btn.className = 'chalbtn';
      btn.textContent = c.name;
      btn.dataset.id = key;
      btn.addEventListener('click', () => this.game.pickChallenge(key));
      challenges.appendChild(btn);
    }
    const toolbar = document.getElementById('toolbar');
    for (const t of TOOLS) {
      const btn = document.createElement('button');
      btn.className = 'toolbtn';
      btn.dataset.id = t.id;
      btn.innerHTML = `<b>${t.label}</b><i>${t.key}</i>`;
      btn.title = t.hint;
      btn.addEventListener('click', () => this.game.input.setTool(t.id));
      toolbar.appendChild(btn);
    }
    document.getElementById('btnStart').addEventListener('click', () => this.game.startGame());
    document.getElementById('btnAgain').addEventListener('click', () => this.game.restart());
    document.getElementById('btnKeep').addEventListener('click', () => this.hideResult());
    document.getElementById('btnRun').addEventListener('click', () => this.game.runChallenge());
    document.getElementById('btnPause').addEventListener('click', () => this.game.togglePause());
    document.getElementById('btnRestart').addEventListener('click', () => this.game.restart());
    document.getElementById('btnSound').addEventListener('click', () => this.game.toggleMute());
    this.refreshToolbar();
    this.refreshChallenges();
  }

  refreshToolbar() {
    const active = this.game.input.tool;
    for (const btn of document.querySelectorAll('.toolbtn')) {
      btn.classList.toggle('active', btn.dataset.id === active);
    }
    const tool = TOOLS.find((t) => t.id === active);
    document.getElementById('hint').textContent = tool ? `${tool.label}: ${tool.hint}` : '';
  }

  refreshChallenges() {
    const active = this.game.challenge.id;
    for (const btn of document.querySelectorAll('.chalbtn')) {
      btn.classList.toggle('active', btn.dataset.id === active);
    }
    const c = CHALLENGES[active];
    document.getElementById('status').textContent = `${c.name} — ${c.goal}`;
  }

  setScore(text) {
    document.getElementById('scorebox').textContent = text;
  }

  setStatus(text) {
    document.getElementById('status').textContent = text;
  }

  showTitle() {
    document.getElementById('title').classList.remove('hidden');
  }

  hideTitle() {
    document.getElementById('title').classList.add('hidden');
  }

  showResult(title, text) {
    document.getElementById('resultTitle').textContent = title;
    document.getElementById('resultText').textContent = text;
    document.getElementById('result').classList.remove('hidden');
  }

  hideResult() {
    document.getElementById('result').classList.add('hidden');
  }

  showPaused(show) {
    document.getElementById('paused').classList.toggle('hidden', !show);
  }

  setSoundLabel(muted) {
    document.getElementById('btnSound').textContent = muted ? '🔇 Muted' : '🔊 Sound';
  }
}
