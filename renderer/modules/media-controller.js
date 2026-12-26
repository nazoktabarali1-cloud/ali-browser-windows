window.AliModMediaController = {
  render(container, ctx = {}) {
    const exec = (js) => {
      if (typeof ctx.onExecInTab === "function") return ctx.onExecInTab(js);
      return Promise.resolve(null);
    };

    let speed = 1;
    let volume = 100;
    let muted = false;

    container.innerHTML = `
      <div class="card">
        <div class="card-title">کنترل پیشرفته رسانه و ویدیو</div>
        <div class="card-sub">مدیریت سریع پخش، سرعت، صدا و حالت تصویر در تصویر (PiP)</div>
        <div class="row">
          <button id="mc-back" class="btn" style="flex:1">⏪ 10s-</button>
          <button id="mc-play" class="btn" style="flex:1">⏯ پخش/توقف</button>
          <button id="mc-fwd" class="btn" style="flex:1">10s+ ⏩</button>
        </div>
        <div class="row">
          <button id="mc-pip" class="btn" style="flex:1">🖼 Picture-in-Picture</button>
          <button id="mc-loop" class="btn">🔁 تکرار</button>
        </div>
      </div>

      <div class="card">
        <div class="card-title">سرعت پخش (<span id="mc-speed-val" style="color:var(--accent)">${speed}x</span>)</div>
        <div class="row" style="flex-wrap:wrap">
          ${[0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3].map((r) => `<button class="btn mc-spd" data-r="${r}">${r}x</button>`).join("")}
        </div>
      </div>

      <div class="card">
        <div class="row" style="justify-content:space-between">
          <div class="card-title">صدا (<span id="mc-vol-val" style="color:var(--accent)">${volume}%</span>)</div>
          <button id="mc-mute" class="mini-btn" title="بی‌صدا">🔊</button>
        </div>
        <input id="mc-vol" type="range" min="0" max="100" value="${volume}" style="width:100%" />
      </div>
    `;

    container.querySelector("#mc-back").onclick = () => {
      exec("document.querySelectorAll('video,audio').forEach(m=>{try{m.currentTime=Math.max(0,m.currentTime-10);}catch(e){}});");
    };
    container.querySelector("#mc-fwd").onclick = () => {
      exec("document.querySelectorAll('video,audio').forEach(m=>{try{m.currentTime+=10;}catch(e){}});");
    };
    container.querySelector("#mc-play").onclick = () => {
      exec("document.querySelectorAll('video,audio').forEach(m=>{if(m.paused)m.play().catch(()=>{});else m.pause();});");
    };
    container.querySelector("#mc-pip").onclick = () => {
      exec("(async()=>{const v=document.querySelector('video');if(!v)return;if(document.pictureInPictureElement)await document.exitPictureInPicture();else await v.requestPictureInPicture();})().catch(()=>{});");
    };
    container.querySelector("#mc-loop").onclick = () => {
      exec("document.querySelectorAll('video,audio').forEach(m=>{m.loop=!m.loop;});");
    };

    container.querySelectorAll(".mc-spd").forEach((b) => {
      b.onclick = () => {
        speed = parseFloat(b.dataset.r) || 1;
        container.querySelector("#mc-speed-val").textContent = `${speed}x`;
        exec(`document.querySelectorAll('video,audio').forEach(m=>{m.playbackRate=${speed};});`);
      };
    });

    container.querySelector("#mc-vol").oninput = (e) => {
      volume = parseInt(e.target.value, 10) || 0;
      container.querySelector("#mc-vol-val").textContent = `${volume}%`;
      exec(`document.querySelectorAll('video,audio').forEach(m=>{m.volume=${(volume / 100).toFixed(2)};});`);
    };

    container.querySelector("#mc-mute").onclick = (e) => {
      muted = !muted;
      e.target.textContent = muted ? "🔇" : "🔊";
      exec(`document.querySelectorAll('video,audio').forEach(m=>{m.muted=${muted};});`);
    };
  }
};
