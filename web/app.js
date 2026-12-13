(function () {
  var cfg = window.SUDHA_CONFIG || {};
  var apiUrl = (cfg.apiUrl || "").replace(/\/$/, "");
  var token = cfg.token || "";
  var bootstrap = null;

  function $(id) {
    return document.getElementById(id);
  }

  function inr(n) {
    var num = Number(n) || 0;
    return "₹" + num.toLocaleString("en-IN", { maximumFractionDigits: 0 });
  }

  function toast(msg) {
    var el = $("toast");
    el.textContent = msg || "Copied";
    el.classList.add("show");
    setTimeout(function () {
      el.classList.remove("show");
    }, 1800);
  }

  function showScreen(name) {
    document.querySelectorAll(".screen").forEach(function (s) {
      s.classList.toggle("active", s.id === "screen-" + name);
    });
    if (name === "payment") resetPayment();
    if (name === "expense") resetExpense();
    if (name === "summary") loadSummary();
    if (name === "home") loadDashboard();
    window.scrollTo(0, 0);
  }

  function showErr(id, msg) {
    var el = $(id);
    if (!msg) {
      el.classList.remove("show");
      el.textContent = "";
      return;
    }
    el.textContent = msg;
    el.classList.add("show");
  }

  /**
   * Call Apps Script Web App.
   * Uses text/plain body to avoid CORS preflight on POST.
   */
  function api(action, payload) {
    payload = payload || {};
    payload.action = action;
    payload.token = token;

    // Prefer POST; GET fallback for simple reads if needed
    return fetch(apiUrl, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
    })
      .then(function (res) {
        return res.text();
      })
      .then(function (text) {
        var json;
        try {
          json = JSON.parse(text);
        } catch (e) {
          throw new Error("Bad API response. Check Web App deploy URL / access = Anyone.");
        }
        if (!json.ok) throw new Error(json.error || "Request failed");
        return json.data;
      });
  }

  function ensureBootstrap() {
    if (bootstrap) return Promise.resolve(bootstrap);
    return api("bootstrap").then(function (data) {
      bootstrap = data;
      $("pay-flat").innerHTML = "";
      data.owners.forEach(function (o) {
        var opt = document.createElement("option");
        opt.value = o.flat;
        opt.textContent = o.flat + " — " + o.name;
        $("pay-flat").appendChild(opt);
      });
      function fillMonths(sel) {
        sel.innerHTML = "";
        data.months.forEach(function (m) {
          var opt = document.createElement("option");
          opt.value = m.id;
          opt.textContent = m.label;
          if (m.id === data.summaryMonth) opt.selected = true;
          sel.appendChild(opt);
        });
      }
      fillMonths($("pay-month"));
      fillMonths($("exp-month"));
      $("pay-amount").value = data.defaultDue || "";
      $("pay-date").value = data.today;
      $("exp-date").value = data.today;
      if (data.billsFolderUrl) {
        $("bills-hint").innerHTML =
          'Upload bill first: <a href="' +
          data.billsFolderUrl +
          '" target="_blank" rel="noopener">open Bills folder</a>';
      }
      return data;
    });
  }

  function loadDashboard() {
    if (!apiUrl || !token) {
      $("setup").classList.add("show");
      $("home-status").textContent = "Not configured";
      return;
    }
    $("setup").classList.remove("show");
    $("home-status").textContent = "Refreshing…";
    api("dashboard")
      .then(function (d) {
        $("kpi-bank").textContent = inr(d.bankBalance);
        $("kpi-in").textContent = inr(d.monthCollections);
        $("kpi-out").textContent = inr(d.monthExpenses);
        $("kpi-owed").textContent = inr(d.totalOutstanding);
        var list = $("owe-list");
        if (!d.whoOwes || !d.whoOwes.length) {
          list.innerHTML = '<p class="muted">None — all clear ✓</p>';
        } else {
          list.innerHTML = d.whoOwes
            .slice(0, 12)
            .map(function (w) {
              return (
                '<div class="owe-row"><span><strong>' +
                w.flat +
                "</strong> · " +
                (w.name || "") +
                '</span><span class="amt">' +
                inr(w.outstanding) +
                "</span></div>"
              );
            })
            .join("");
        }
        $("home-status").textContent = d.summaryMonthLabel
          ? "Month: " + d.summaryMonthLabel
          : "";
      })
      .catch(function (err) {
        $("home-status").textContent = err.message || String(err);
        $("owe-list").innerHTML = '<p class="muted">Could not load dues.</p>';
      });
  }

  function resetPayment() {
    $("payment-form").classList.remove("hide");
    $("payment-ok").classList.remove("show");
    showErr("pay-err");
    $("pay-utr").value = "";
    $("pay-note").value = "";
    $("pay-save").disabled = false;
    ensureBootstrap().catch(function (err) {
      showErr("pay-err", err.message || String(err));
    });
  }

  function resetExpense() {
    $("expense-form").classList.remove("hide");
    $("expense-ok").classList.remove("show");
    showErr("exp-err");
    $("exp-category").value = "";
    $("exp-amount").value = "";
    $("exp-bill").value = "";
    $("exp-note").value = "";
    $("exp-save").disabled = false;
    ensureBootstrap().catch(function (err) {
      showErr("exp-err", err.message || String(err));
    });
  }

  function loadSummary() {
    $("summary-loading").style.display = "block";
    $("summary-text").style.display = "none";
    $("summary-copy").style.display = "none";
    showErr("summary-err");
    api("summary")
      .then(function (d) {
        $("summary-loading").style.display = "none";
        $("summary-text").style.display = "block";
        $("summary-copy").style.display = "block";
        $("summary-text").value = d.text || "";
      })
      .catch(function (err) {
        $("summary-loading").style.display = "none";
        showErr("summary-err", err.message || String(err));
      });
  }

  function copyId(id) {
    var el = $(id);
    el.focus();
    el.select();
    el.setSelectionRange(0, el.value.length);
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {}
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(el.value).then(
        function () {
          toast("Copied — paste in WhatsApp");
        },
        function () {
          if (ok) toast("Copied — paste in WhatsApp");
          else toast("Select text and copy manually");
        }
      );
    } else if (ok) {
      toast("Copied — paste in WhatsApp");
    } else {
      toast("Select text and copy manually");
    }
  }

  // Events
  document.querySelectorAll("[data-go]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      showScreen(btn.getAttribute("data-go"));
    });
  });

  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      copyId(btn.getAttribute("data-copy"));
    });
  });

  $("btn-refresh").addEventListener("click", loadDashboard);

  $("pay-save").addEventListener("click", function () {
    showErr("pay-err");
    var btn = $("pay-save");
    btn.disabled = true;
    api("payment", {
      flat: $("pay-flat").value,
      amount: $("pay-amount").value,
      forMonth: $("pay-month").value,
      utr: $("pay-utr").value.trim(),
      date: $("pay-date").value,
      note: $("pay-note").value.trim(),
    })
      .then(function (res) {
        $("payment-form").classList.add("hide");
        $("payment-ok").classList.add("show");
        $("pay-receipt").value = res.receipt || "";
      })
      .catch(function (err) {
        btn.disabled = false;
        showErr("pay-err", err.message || String(err));
      });
  });

  $("exp-save").addEventListener("click", function () {
    showErr("exp-err");
    var btn = $("exp-save");
    btn.disabled = true;
    api("expense", {
      category: $("exp-category").value.trim(),
      amount: $("exp-amount").value,
      forMonth: $("exp-month").value,
      billLink: $("exp-bill").value.trim(),
      date: $("exp-date").value,
      note: $("exp-note").value.trim(),
    })
      .then(function (res) {
        $("expense-form").classList.add("hide");
        $("expense-ok").classList.add("show");
        $("exp-msg").value = res.message || "";
      })
      .catch(function (err) {
        btn.disabled = false;
        showErr("exp-err", err.message || String(err));
      });
  });

  // Boot
  if (!apiUrl || !token || apiUrl.indexOf("PASTE_") === 0 || token.indexOf("PASTE_") === 0) {
    $("setup").classList.add("show");
  } else {
    loadDashboard();
  }
})();
