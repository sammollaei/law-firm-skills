(function () {
  function fallback(text) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
    document.body.removeChild(area);
    return ok;
  }
  function statusFor(button, message) {
    var status = button.nextElementSibling;
    if (!status || !status.classList.contains("copy-status")) {
      status = document.createElement("span");
      status.className = "copy-status";
      button.insertAdjacentElement("afterend", status);
    }
    status.textContent = message;
  }
  var buttons = document.querySelectorAll("button[data-copy-target]");
  Array.prototype.forEach.call(buttons, function (button) {
    button.addEventListener("click", function () {
      var node = document.getElementById(button.getAttribute("data-copy-target"));
      if (!node) return;
      var text = node.textContent;
      var done = function () { statusFor(button, "Copied"); };
      var fail = function () { statusFor(button, "Select the text in the box."); };
      var after = function (ok) { if (ok) done(); else if (fallback(text)) done(); else fail(); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(); }, function () { after(false); });
      } else {
        after(false);
      }
    });
  });
})();
