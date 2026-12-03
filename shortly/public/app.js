(function () {
  var $ = function (id) { return document.getElementById(id); };
  var KEY = "shortly:recent";
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, 20))); } catch (e) {} }
  function say(t, c) { var m = $("msg"); m.textContent = t; m.className = c || ""; }
  function copy(text, btn) {
    var done = function () { var o = btn.textContent; btn.textContent = "Copied ✓"; setTimeout(function () { btn.textContent = o; }, 1200); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done);
  }
  async function refreshClicks(items) {
    await Promise.all(items.map(async function (it) {
      try { var r = await fetch("/api/stats/" + encodeURIComponent(it.code)); if (r.ok) it.clicks = (await r.json()).clicks; } catch (e) {}
    }));
  }
  function row(it) {
    var d = document.createElement("div"); d.className = "item";
    var l = document.createElement("div"); l.className = "l";
    var s = document.createElement("div"); s.className = "s"; s.textContent = it.shortUrl;
    var o = document.createElement("div"); o.className = "o"; o.textContent = it.url;
    var c = document.createElement("div"); c.className = "c"; c.textContent = (it.clicks || 0) + " clicks";
    l.append(s, o, c);
    var b = document.createElement("button"); b.className = "ghost"; b.textContent = "Copy";
    b.onclick = function () { copy(it.shortUrl, b); };
    d.append(l, b); return d;
  }
  async function render() {
    var items = load(), box = $("list"); box.textContent = "";
    if (!items.length) { var p = document.createElement("p"); p.className = "empty"; p.textContent = "Abhi koi link nahi bana."; box.appendChild(p); return; }
    items.forEach(function (it) { box.appendChild(row(it)); });
    await refreshClicks(items); save(items);
    box.textContent = ""; items.forEach(function (it) { box.appendChild(row(it)); });
  }
  $("form").addEventListener("submit", async function (e) {
    e.preventDefault();
    var btn = $("go"); btn.disabled = true; say("Bana raha hoon…"); $("result").style.display = "none";
    try {
      var r = await fetch("/api/shorten", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: $("url").value, alias: $("alias").value }) });
      var d = await r.json();
      if (!r.ok) { say(d.error || "Kuch gadbad ho gayi.", "err"); }
      else {
        var a = $("shortLink"); a.href = d.shortUrl; a.textContent = d.shortUrl;
        $("result").style.display = "flex"; say("Link ready hai ✓", "ok");
        $("copyNew").onclick = function () { copy(d.shortUrl, $("copyNew")); };
        var items = load(); items.unshift({ code: d.code, url: d.url, shortUrl: d.shortUrl, clicks: 0 }); save(items);
        $("url").value = ""; $("alias").value = ""; render();
      }
    } catch (err) { say("Network error. Dobara try karo.", "err"); }
    btn.disabled = false;
  });
  render();
})();
