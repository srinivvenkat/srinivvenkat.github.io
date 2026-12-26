/* Music tracks page: lays the tracks in the embedded SoundCloud player out as a
   shelf of records, and uses that player to play them.

   The player is the source of the list, so nothing here needs updating when a
   track is added. If SoundCloud can't be reached or its list comes back empty,
   the player simply stays as it is, with its own track list. */
(function () {
  "use strict";

  var PROFILE = "https://soundcloud.com/sriniv_venkat";
  var OEMBED = "https://soundcloud.com/oembed?format=json&url=";
  // Plain sleeves for tracks without artwork, in the colors of the page's cover.
  var SLEEVES = ["#c8452d", "#1f7a7a", "#a8641a", "#3d4f86", "#7a3b5e"];
  var frame = document.getElementById("sc-player");
  var shelf = document.getElementById("shelf");
  if (!frame || !shelf || !window.SC || !window.SC.Widget) return;

  var widget = window.SC.Widget(frame);
  var events = window.SC.Widget.Events;
  var records = [];
  var ready = false;

  function oembed(url) {
    return fetch(OEMBED + encodeURIComponent(url)).then(function (r) {
      if (!r.ok) throw new Error("oEmbed " + r.status);
      return r.json();
    });
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function clock(ms) {
    var s = Math.round(ms / 1000);
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }

  function setArt(record, url) {
    if (!/^https:\/\//.test(url || "")) return;
    var img = new Image();
    // Only swap the plain sleeve for artwork that really loads.
    img.onload = function () {
      record.sleeve.style.backgroundImage = 'url("' + encodeURI(img.src) + '")';
      record.sleeve.textContent = "";
    };
    img.src = url.replace("-large.", "-t500x500.");
  }

  function setTitle(record, title) {
    record.title.textContent = title;
    record.sleeve.textContent = title.trim().charAt(0).toUpperCase();
  }

  function addRecord(sound, index) {
    var button = el("button", "record");
    button.type = "button";
    var art = el("span", "record-art");
    art.setAttribute("aria-hidden", "true");
    var record = {
      button: button,
      sleeve: el("span", "record-sleeve"),
      title: el("span", "record-title")
    };
    record.sleeve.style.backgroundColor = SLEEVES[index % SLEEVES.length];
    art.append(el("span", "record-disc"), record.sleeve);
    button.append(art, record.title);
    setTitle(record, sound.title || "Track " + (index + 1));

    var meta = [];
    if (sound.genre) meta.push(sound.genre);
    var year = /^\d{4}/.exec(sound.created_at || "");
    if (year) meta.push(year[0]);
    if (sound.duration) meta.push(clock(sound.duration));
    if (meta.length) button.append(el("span", "record-meta", meta.join(" · ")));

    if (sound.title) {
      setArt(record, sound.artwork_url || (sound.user && sound.user.avatar_url));
    } else if (sound.id) {
      // The player fills in only the first few tracks up front and gives bare
      // ids for the rest, so look those up.
      oembed("https://api.soundcloud.com/tracks/" + sound.id).then(function (d) {
        var by = " by " + d.author_name;
        var title = d.title || "";
        if (title.endsWith(by)) title = title.slice(0, -by.length);
        if (title) setTitle(record, title);
        setArt(record, d.thumbnail_url);
      }).catch(function () {});
    }

    button.addEventListener("click", function () {
      if (button.classList.contains("is-current")) {
        widget.toggle();
      } else {
        mark(index, false);
        widget.skip(index);
      }
    });

    var item = document.createElement("li");
    item.append(button);
    shelf.append(item);
    records.push(record);
  }

  function mark(current, playing) {
    records.forEach(function (r, i) {
      r.button.classList.toggle("is-current", i === current);
      r.button.classList.toggle("is-playing", i === current && playing);
      if (i === current) r.button.setAttribute("aria-current", "true");
      else r.button.removeAttribute("aria-current");
    });
  }

  function sync(playing) {
    widget.getCurrentSoundIndex(function (i) { mark(i, playing); });
  }

  widget.bind(events.READY, function () {
    if (ready) return;
    ready = true;
    widget.getSounds(function (sounds) {
      if (!sounds || !sounds.length) return;
      sounds.forEach(addRecord);
      shelf.hidden = false;
      // The shelf replaces the player's own list, so shrink it to the controls.
      frame.height = 166;
      widget.bind(events.PLAY, function () { sync(true); });
      widget.bind(events.PAUSE, function () { sync(false); });
      widget.bind(events.FINISH, function () { sync(false); });
    });
  });

  // If the player hasn't come up from the profile address, ask SoundCloud for
  // the exact address it wants embedded.
  setTimeout(function () {
    if (ready) return;
    oembed(PROFILE).then(function (d) {
      var src = /src="([^"]+)"/.exec(d.html || "");
      if (!ready && src && src[1].indexOf("https://w.soundcloud.com/player/") === 0) {
        frame.src = src[1].replace(/&amp;/g, "&");
      }
    }).catch(function () {});
  }, 8000);
})();
