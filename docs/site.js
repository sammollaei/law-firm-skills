(function () {
  function trackEvent(name, params) {
    if (typeof window.gtag === "function") window.gtag("event", name, params || {});
  }

  function copyMeta(button) {
    var skillName = button.getAttribute("data-skill-name") || "";
    var copyTarget = button.getAttribute("data-copy-target") || "";
    if (!skillName && button.hasAttribute("data-copy-bundle")) {
      skillName = button.getAttribute("data-copy-bundle") || "";
    }
    if (!copyTarget) {
      if (button.hasAttribute("data-copy-bundle")) copyTarget = "skill_and_example";
      else {
        var id = button.getAttribute("data-copy") || "";
        copyTarget = (id === "install-cmd" || id === "home-install") ? "install_command" : (id === "home-mcp" ? "mcp_url" : (id === "home-mcp-claude" ? "mcp_claude_code" : (id === "home-mcp-codex" ? "mcp_codex" : "prompt")));
      }
    }
    return { skill_name: skillName, copy_target: copyTarget };
  }

  function installDestination(href) {
    if (!href) return "";
    if (href.indexOf("claude.ai/plugins/") !== -1) return href;
    if (href.indexOf("chatgpt.com/plugins/") !== -1) return href;
    if (href.indexOf("github.com/sammollaei/law-firm-skills/releases") !== -1) return href;
    if (href.indexOf("mcp.lawfirmskills.com") !== -1) return "mcp_endpoint";
    if (href.indexOf("installation.md") !== -1 && href.indexOf("connect-the-read-only-mcp-catalog") !== -1) return href;
    return "";
  }

  function setStatus(id, message) {
    var status = document.getElementById(id + "-status");
    if (status) status.textContent = message;
  }

  function copyText(id, text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        setStatus(id, "Copied.");
      }, function () {
        setStatus(id, "Select the text and copy it.");
      });
    } else {
      setStatus(id, "Select the text and copy it.");
    }
  }

  document.querySelectorAll("[data-copy]").forEach(function (button) {
    button.addEventListener("click", function () {
      var id = button.getAttribute("data-copy");
      var source = document.getElementById(id);
      var text = source ? source.textContent : "";
      document.querySelectorAll(".copy-status").forEach(function (status) {
        status.textContent = "";
      });
      trackEvent("copy_skill", copyMeta(button));
      copyText(id, text);
    });
  });

  document.querySelectorAll("[data-copy-bundle]").forEach(function (button) {
    button.addEventListener("click", function () {
      var name = button.getAttribute("data-copy-bundle");
      var exampleId = button.getAttribute("data-example");
      trackEvent("copy_skill", copyMeta(button));
      var example = document.getElementById(exampleId);
      var exampleText = example ? example.textContent : "";
      document.querySelectorAll(".copy-status").forEach(function (status) {
        status.textContent = "";
      });
      fetch(".well-known/agent-skills/" + name + "/SKILL.md").then(function (response) {
        if (!response.ok) throw new Error("missing skill file");
        return response.text();
      }).then(function (skillText) {
        var text = "Follow the " + name + " skill below. Use only the fictional example. Do not paste or upload health records, Social Security numbers, card numbers or passwords.\n\n" + skillText.trim() + "\n\nFictional example:\n" + exampleText;
        copyText("skill-plus-example", text);
      }, function () {
        setStatus("skill-plus-example", "Open the skill file and paste the example below it.");
      });
    });
  });

  document.addEventListener("click", function (event) {
    var node = event.target;
    var link = node && node.closest ? node.closest("a[href]") : null;
    if (!link) return;
    var destination = installDestination(link.href || link.getAttribute("href") || "");
    if (destination) trackEvent("install_click", { destination: destination });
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
  var roleButtons = document.querySelectorAll("[data-role]");
  if (!filter && !roleButtons.length) return;
  var status = document.getElementById("filter-status");
  var role = "all";

  function applyFilter() {
    var query = filter ? filter.value.trim().toLowerCase() : "";
    var shown = 0;
    document.querySelectorAll("[data-skill]").forEach(function (row) {
      var haystack = row.getAttribute("data-skill") || "";
      var roles = (row.getAttribute("data-roles") || "").split(/\s+/);
      var textMatch = !query || haystack.indexOf(query) !== -1;
      var roleMatch = role === "all" || roles.indexOf(role) !== -1;
      var match = textMatch && roleMatch;
      row.hidden = !match;
      if (match) shown += 1;
    });
    document.querySelectorAll("[data-group], .skill-group").forEach(function (group) {
      var visible = group.querySelectorAll("[data-skill]:not([hidden])").length;
      var count = group.querySelector("[data-count]");
      if (count) count.textContent = String(visible);
      group.hidden = visible === 0;
    });
    if (status) {
      status.textContent = query || role !== "all" ? shown + " workflows match." : "";
    }
  }

  if (filter) filter.addEventListener("input", applyFilter);
  roleButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      role = button.getAttribute("data-role") || "all";
      roleButtons.forEach(function (other) {
        other.setAttribute("aria-pressed", other === button ? "true" : "false");
      });
      applyFilter();
    });
    button.addEventListener("keydown", function (event) {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      var list = Array.prototype.slice.call(roleButtons);
      var index = list.indexOf(button);
      var next = event.key === "ArrowRight" ? index + 1 : index - 1;
      if (next < 0) next = list.length - 1;
      if (next >= list.length) next = 0;
      list[next].focus();
    });
  });
})();
