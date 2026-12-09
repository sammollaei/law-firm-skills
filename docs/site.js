(function () {
  function setStatus(id, message) {
    var status = document.getElementById(id + "-status");
    if (status) status.textContent = message;
  }

  document.querySelectorAll("[data-copy]").forEach(function (button) {
    button.addEventListener("click", function () {
      var id = button.getAttribute("data-copy");
      var source = document.getElementById(id);
      var text = source ? source.textContent : "";
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          setStatus(id, "Copied.");
        }, function () {
          setStatus(id, "Select the text and copy it.");
        });
      } else {
        setStatus(id, "Select the text and copy it.");
      }
    });
  });

  var menu = document.querySelector("details.menu");
  if (menu) {
    document.addEventListener("click", function (event) {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && menu.open) {
        menu.open = false;
        menu.querySelector("summary").focus();
      }
    });
  }

  var filter = document.getElementById("skill-filter");
  if (!filter) return;
  var status = document.getElementById("filter-status");
  filter.addEventListener("input", function () {
    var query = filter.value.trim().toLowerCase();
    var shown = 0;
    document.querySelectorAll("[data-skill]").forEach(function (row) {
      var haystack = row.getAttribute("data-skill") || "";
      var match = !query || haystack.indexOf(query) !== -1;
      row.hidden = !match;
      if (match) shown += 1;
    });
    document.querySelectorAll("[data-group]").forEach(function (group) {
      var visible = group.querySelectorAll("[data-skill]:not([hidden])").length;
      var count = group.querySelector("[data-count]");
      if (count) count.textContent = String(visible);
      group.hidden = visible === 0;
    });
    if (status) {
      status.textContent = query ? shown + " workflows match." : "";
    }
  });
})();
