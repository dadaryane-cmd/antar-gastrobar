// Antar Gastrobar: live open/closed status and the WhatsApp booking form.
(function () {
  "use strict";
  var TZ = "Asia/Yerevan";

  function yerevanNow() {
    var parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hour12: false
    }).formatToParts(new Date());
    var p = {};
    parts.forEach(function (x) { p[x.type] = x.value; });
    return { date: p.year + "-" + p.month + "-" + p.day, minutes: (Number(p.hour) % 24) * 60 + Number(p.minute) };
  }
  function toMinutes(hhmm) {
    var a = hhmm.split(":");
    var m = Number(a[0]) * 60 + Number(a[1]);
    return m === 0 ? 1440 : m; // 00:00 closing means midnight
  }
  function fill(s, vars) {
    return s.replace(/\{(\w+)\}/g, function (_, k) { return k in vars ? vars[k] : "{" + k + "}"; });
  }

  // Open / closed now, in Yerevan time.
  document.querySelectorAll("[data-status]").forEach(function (el) {
    var open = el.getAttribute("data-open"), close = el.getAttribute("data-close");
    var now = yerevanNow().minutes;
    var isOpen = now >= toMinutes(open) && now < toMinutes(close);
    el.setAttribute("data-state", isOpen ? "open" : "closed");
    el.querySelector(".status__text").textContent = fill(
      el.getAttribute(isOpen ? "data-text-open" : "data-text-closed"), { open: open, close: close }
    );
  });

  // Booking: build a WhatsApp message from the form.
  var form = document.getElementById("book-form");
  if (!form) return;
  var copy = JSON.parse(document.getElementById("booking-i18n").textContent);
  var status = form.querySelector(".form-status");
  var date = form.elements.date;
  var today = yerevanNow().date;
  date.min = today;
  if (!date.value) date.value = today;

  document.querySelectorAll("[data-group-link]").forEach(function (a) {
    a.addEventListener("click", function () {
      if (form.elements.guests.value < 6) form.elements.guests.value = "8";
    });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var required = ["name", "phone", "date", "time"];
    var missing = required.filter(function (n) { return !form.elements[n].value.trim(); });
    required.forEach(function (n) {
      form.elements[n].setAttribute("aria-invalid", missing.indexOf(n) > -1 ? "true" : "false");
    });
    if (missing.length) {
      status.dataset.kind = "error";
      status.textContent = copy.errorRequired;
      form.elements[missing[0]].focus();
      return;
    }
    var v = function (n) { return form.elements[n].value.trim(); };
    var d = v("date").split("-");
    var comment = v("comment");
    var text = fill(copy.message, {
      name: v("name"), phone: v("phone"), date: d[2] + "." + d[1] + "." + d[0],
      time: v("time"), guests: v("guests"),
      comment: comment ? fill(copy.messageComment, { comment: comment }) : ""
    });
    window.open("https://wa.me/" + copy.whatsapp + "?text=" + encodeURIComponent(text), "_blank", "noopener");
    status.dataset.kind = "ok";
    status.textContent = copy.sent;
  });
})();
