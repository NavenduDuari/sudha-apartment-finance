(function () {
  var cfg = window.SUDHA_CONFIG || {};
  var apiUrl = (cfg.apiUrl || "").replace(/\/$/, "");
  var token = cfg.token || "";
  var googleClientId = cfg.googleClientId || "";
  var bootstrap = null;
  var payImage = null;
  var expImage = null;
  var googleIdToken = sessionStorage.getItem("sudha_google_id_token") || "";
  var signedInUser = null;
  var isAdmin = false;
  var currentView = sessionStorage.getItem("sudha_view") || "member";
  var currentTab = "home";
  var homeMonth = sessionStorage.getItem("sudha_home_month") || "";
  var monthsCache = [];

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

  function parseJwtPayload(jwt) {
    try {
      var part = String(jwt).split(".")[1];
      var b64 = part.replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4) b64 += "=";
      return JSON.parse(atob(b64));
    } catch (e) {
      return null;
    }
  }

  function tokenExpired(jwt) {
    var p = parseJwtPayload(jwt);
    if (!p || !p.exp) return true;
    return Date.now() >= p.exp * 1000 - 60 * 1000;
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function isPublicAction(action) {
    return (
      action === "dashboard" ||
      action === "notices" ||
      action === "ledger" ||
      action === "vote"
    );
  }

  var noticeFlatsCache = [];
  var noticesById = {};

  function hasValidGoogleSession() {
    return !!(googleIdToken && !tokenExpired(googleIdToken));
  }

  function updateSettingsAuthUi() {
    var signedIn = hasValidGoogleSession() && !!signedInUser;
    $("settings-signed-out").hidden = signedIn;
    $("settings-signed-in").hidden = !signedIn;
    if (signedIn) {
      $("user-label").textContent = signedInUser.email || signedInUser.name || "Signed in";
      $("view-switch").hidden = !isAdmin;
      updateViewSwitcherUi();
    } else {
      $("view-switch").hidden = true;
      $("user-label").textContent = "";
    }
  }

  function applyUserFromApi(user) {
    if (!user) return;
    isAdmin = !!user.isAdmin;
    signedInUser = user;
    if (!isAdmin) {
      currentView = "member";
      sessionStorage.setItem("sudha_view", "member");
    } else if (sessionStorage.getItem("sudha_view") === "admin") {
      currentView = "admin";
    }
    updateSettingsAuthUi();
    updateViewSwitcherUi();
  }

  function setSignedInUi(payload) {
    signedInUser = payload || null;
    if (!payload) {
      isAdmin = false;
      currentView = "member";
      sessionStorage.setItem("sudha_view", "member");
    }
    $("auth-gate").hidden = true;
    $("bottom-nav").hidden = false;
    updateSettingsAuthUi();
  }

  function clearGoogleSession() {
    googleIdToken = "";
    sessionStorage.removeItem("sudha_google_id_token");
    bootstrap = null;
    setSignedInUi(null);
  }

  function requireAdminSignIn(message) {
    $("auth-status").textContent = message || "Sign in to use Admin tools";
    showErr("auth-err");
    $("auth-gate").hidden = false;
    renderGoogleButton();
  }

  function updateViewSwitcherUi() {
    $("view-member").classList.toggle("active", currentView === "member");
    $("view-admin").classList.toggle("active", currentView === "admin");
  }

  function updateBottomNav(tab) {
    currentTab = tab;
    $("nav-home").classList.toggle("active", tab === "home");
    $("nav-ledger").classList.toggle("active", tab === "ledger");
    $("nav-settings").classList.toggle("active", tab === "settings");
  }

  function homeScreenId() {
    return currentView === "admin" ? "home-admin" : "home-member";
  }

  function setView(view) {
    if (view === "admin") {
      if (!hasValidGoogleSession()) {
        requireAdminSignIn("Sign in to open Admin view");
        return;
      }
      if (!isAdmin) {
        toast("This account is not an admin");
        view = "member";
      }
    }
    currentView = view;
    sessionStorage.setItem("sudha_view", view);
    updateViewSwitcherUi();
    showScreen("home");
  }

  function showScreen(name) {
    if (name === "home") name = homeScreenId();

    if (
      name === "home-admin" ||
      name === "payment" ||
      name === "expense" ||
      name === "summary" ||
      name === "notice"
    ) {
      if (!hasValidGoogleSession()) {
        requireAdminSignIn("Sign in to use Admin tools");
        return;
      }
      if (!isAdmin) {
        currentView = "member";
        sessionStorage.setItem("sudha_view", "member");
        updateViewSwitcherUi();
        name = "home-member";
        toast("Admin access required");
      }
    }

    var sub =
      name === "payment" ||
      name === "expense" ||
      name === "summary" ||
      name === "notice";
    $("bottom-nav").hidden = sub;
    if (!sub) $("auth-gate").hidden = true;

    document.querySelectorAll(".screen").forEach(function (s) {
      s.classList.toggle("active", s.id === "screen-" + name);
    });

    if (name === "home-admin" || name === "home-member") {
      updateBottomNav("home");
      if (name === "home-admin") loadAdminHome();
      else loadMemberHome();
    } else if (name === "ledger") {
      updateBottomNav("ledger");
      loadLedger();
    } else if (name === "settings") {
      updateBottomNav("settings");
      updateSettingsAuthUi();
      if (!hasValidGoogleSession()) renderGoogleButton();
    } else if (name === "payment") resetPayment();
    else if (name === "expense") resetExpense();
    else if (name === "summary") loadSummary();
    else if (name === "notice") resetNoticeForm();

    window.scrollTo(0, 0);
  }

  function acceptGoogleCredential(credential) {
    googleIdToken = credential;
    sessionStorage.setItem("sudha_google_id_token", credential);
    var payload = parseJwtPayload(credential) || {};
    setSignedInUi({
      email: payload.email || "",
      name: payload.name || payload.given_name || "",
    });
    showErr("auth-err");
    showErr("settings-auth-err");
    $("auth-status").textContent = "Signed in";
    $("settings-auth-status").textContent = "Signed in";
    api("me")
      .then(function () {
        $("auth-gate").hidden = true;
        if (isAdmin) {
          currentView = "admin";
          sessionStorage.setItem("sudha_view", "admin");
        }
        showScreen("home");
      })
      .catch(function (err) {
        clearGoogleSession();
        showErr("auth-err", err.message || String(err));
        showErr("settings-auth-err", err.message || String(err));
        requireAdminSignIn(err.message || "Sign in failed");
      });
  }

  /**
   * Call Apps Script Web App.
   * Uses text/plain body to avoid CORS preflight on POST.
   * Public actions need only ApiToken; admin actions need Google ID token.
   */
  function api(action, payload) {
    payload = payload || {};
    payload.action = action;
    payload.token = token;

    if (!isPublicAction(action)) {
      if (!hasValidGoogleSession()) {
        return Promise.reject(new Error("Sign in with Google first."));
      }
      payload.googleIdToken = googleIdToken;
    } else if (hasValidGoogleSession()) {
      payload.googleIdToken = googleIdToken;
    }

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
        if (!json.ok) {
          var err = json.error || "Request failed";
          if (!isPublicAction(action) && /sign in|expired|allowed|audience|Google|Admin access/i.test(err)) {
            clearGoogleSession();
            $("auth-status").textContent = err;
            showErr("auth-err", err);
            showErr("settings-auth-err", err);
          }
          throw new Error(err);
        }
        if (json.user) applyUserFromApi(json.user);
        return json.data;
      });
  }

  function formatBytes(n) {
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(0) + " KB";
    return (n / (1024 * 1024)).toFixed(1) + " MB";
  }

  function compressImageFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file) {
        resolve(null);
        return;
      }
      if (!file.type || file.type.indexOf("image/") !== 0) {
        reject(new Error("Please choose an image (JPG/PNG)."));
        return;
      }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var maxSide = 1280;
        var w = img.naturalWidth || img.width;
        var h = img.naturalHeight || img.height;
        var scale = Math.min(1, maxSide / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * scale));
        var ch = Math.max(1, Math.round(h * scale));
        var canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        var ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, cw, ch);
        var quality = 0.72;
        var dataUrl = canvas.toDataURL("image/jpeg", quality);
        while (dataUrl.length > 5500000 && quality > 0.45) {
          quality -= 0.08;
          dataUrl = canvas.toDataURL("image/jpeg", quality);
        }
        if (dataUrl.length > 7000000) {
          reject(new Error("Photo is still too large after compression. Try a clearer, closer shot."));
          return;
        }
        resolve({
          imageBase64: dataUrl,
          imageMimeType: "image/jpeg",
          imageName: (file.name || "photo").replace(/\.[^.]+$/, "") + ".jpg",
          previewUrl: dataUrl,
          bytes: Math.round((dataUrl.length * 3) / 4),
        });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("Could not read that image."));
      };
      img.src = url;
    });
  }

  function clearPhoto(kind) {
    if (kind === "pay") {
      payImage = null;
      $("pay-photo").value = "";
      $("pay-photo-preview").hidden = true;
      $("pay-photo-clear").hidden = true;
      $("pay-photo-img").removeAttribute("src");
      $("pay-photo-meta").textContent = "";
    } else {
      expImage = null;
      $("exp-photo").value = "";
      $("exp-photo-preview").hidden = true;
      $("exp-photo-clear").hidden = true;
      $("exp-photo-img").removeAttribute("src");
      $("exp-photo-meta").textContent = "";
    }
  }

  function bindPhotoInput(inputId, kind, errId) {
    $(inputId).addEventListener("change", function () {
      var file = $(inputId).files && $(inputId).files[0];
      showErr(errId);
      if (!file) {
        clearPhoto(kind);
        return;
      }
      compressImageFile(file)
        .then(function (img) {
          if (kind === "pay") payImage = img;
          else expImage = img;
          var preview = $(kind === "pay" ? "pay-photo-preview" : "exp-photo-preview");
          var imageEl = $(kind === "pay" ? "pay-photo-img" : "exp-photo-img");
          var meta = $(kind === "pay" ? "pay-photo-meta" : "exp-photo-meta");
          var clearBtn = $(kind === "pay" ? "pay-photo-clear" : "exp-photo-clear");
          imageEl.src = img.previewUrl;
          meta.textContent = "Ready · " + formatBytes(img.bytes) + " (compressed)";
          preview.hidden = false;
          clearBtn.hidden = false;
        })
        .catch(function (err) {
          clearPhoto(kind);
          showErr(errId, err.message || String(err));
        });
    });
  }

  function renderOweList(el, whoOwes) {
    if (!whoOwes || !whoOwes.length) {
      el.innerHTML = '<p class="muted">None — all clear ✓</p>';
      return;
    }
    el.innerHTML = whoOwes
      .slice(0, 20)
      .map(function (w) {
        return (
          '<div class="owe-row"><span><strong>' +
          escapeHtml(w.flat) +
          "</strong> · " +
          escapeHtml(w.name || "") +
          '</span><span class="amt">' +
          inr(w.outstanding) +
          "</span></div>"
        );
      })
      .join("");
  }

  function fillKpis(prefix, d) {
    $(prefix + "bank").textContent = inr(d.bankBalance);
    $(prefix + "in").textContent = inr(d.monthCollections);
    $(prefix + "out").textContent = inr(d.monthExpenses);
    $(prefix + "owed").textContent = inr(d.totalOutstanding);
  }

  function fillMonthSelect(sel, months, selectedId) {
    if (!sel) return;
    var prev = selectedId || sel.value || homeMonth;
    sel.innerHTML = "";
    (months || []).forEach(function (m) {
      var opt = document.createElement("option");
      opt.value = m.id;
      opt.textContent = m.label;
      sel.appendChild(opt);
    });
    if (prev && Array.prototype.some.call(sel.options, function (o) { return o.value === prev; })) {
      sel.value = prev;
    } else if (sel.options.length) {
      sel.value = sel.options[sel.options.length - 1].value;
    }
  }

  function syncHomeMonthSelects(months, selectedId) {
    monthsCache = months || monthsCache || [];
    fillMonthSelect($("admin-month"), monthsCache, selectedId);
    fillMonthSelect($("mem-month"), monthsCache, selectedId);
    // Keep summary picker independent; only seed options / default once empty
    var sumSel = $("summary-month");
    var sumKeep = sumSel && sumSel.value ? sumSel.value : selectedId;
    fillMonthSelect(sumSel, monthsCache, sumKeep);
    if ($("admin-month") && $("admin-month").value) {
      homeMonth = $("admin-month").value;
      sessionStorage.setItem("sudha_home_month", homeMonth);
    } else if ($("mem-month") && $("mem-month").value) {
      homeMonth = $("mem-month").value;
      sessionStorage.setItem("sudha_home_month", homeMonth);
    }
  }

  function ensureBootstrap() {
    if (bootstrap) return Promise.resolve(bootstrap);
    return api("bootstrap").then(function (data) {
      bootstrap = data;
      monthsCache = data.months || [];
      $("pay-flat").innerHTML = "";
      data.owners.forEach(function (o) {
        var opt = document.createElement("option");
        opt.value = o.flat;
        opt.textContent = o.flat + " — " + o.name;
        $("pay-flat").appendChild(opt);
      });
      fillMonthSelect($("pay-month"), monthsCache, data.summaryMonth);
      fillMonthSelect($("exp-month"), monthsCache, data.summaryMonth);
      syncHomeMonthSelects(monthsCache, homeMonth || data.summaryMonth);
      $("pay-amount").value = data.defaultDue || "";
      $("pay-date").value = data.today;
      $("exp-date").value = data.today;
      if (data.billsFolderUrl) {
        $("bills-hint").innerHTML =
          'Photos go to <a href="' +
          data.billsFolderUrl +
          '" target="_blank" rel="noopener">Drive Bills</a> and the link is saved on the ledger.';
      }
      return data;
    });
  }

  function flatSelectHtml(flats, selectClass) {
    var opts =
      '<option value="">Select flat…</option>' +
      (flats || [])
        .map(function (f) {
          return (
            '<option value="' +
            escapeHtml(f.flat) +
            '">' +
            escapeHtml(f.flat + (f.name ? " — " + f.name : "")) +
            "</option>"
          );
        })
        .join("");
    return (
      '<label>Your flat</label><select class="' +
      (selectClass || "vote-flat") +
      '">' +
      opts +
      "</select>"
    );
  }

  function renderNoticeArticle(n, opts) {
    opts = opts || {};
    var allowVote = !!opts.allowVote;
    var allowShare = !!opts.allowShare;
    var isPoll = n.kind === "poll";
    var html =
      '<article class="notice-item" data-notice-id="' +
      escapeHtml(n.id || "") +
      '">' +
      (isPoll ? '<div class="poll-badge">Poll</div>' : "") +
      (n.date ? '<div class="notice-date">' + escapeHtml(n.date) + "</div>" : "") +
      '<div class="notice-title">' +
      escapeHtml(n.title || "Notice") +
      "</div>" +
      (n.body ? '<p class="notice-body">' + escapeHtml(n.body) + "</p>" : "");

    if (isPoll && n.options && n.options.length) {
      html +=
        '<ul class="poll-options">' +
        n.options
          .map(function (o) {
            return (
              "<li><span>" +
              escapeHtml(o.label) +
              '</span><span class="poll-count">' +
              (o.count || 0) +
              "</span></li>"
            );
          })
          .join("") +
        "</ul>" +
        '<p class="poll-voters">' +
        (n.totalVotes || 0) +
        " vote" +
        ((n.totalVotes || 0) === 1 ? "" : "s") +
        (n.voters && n.voters.length
          ? " · " +
            n.voters
              .map(function (v) {
                return escapeHtml(v.flat + "→" + v.choice);
              })
              .join(", ")
          : "") +
        "</p>";

      if (allowVote) {
        html +=
          '<div class="poll-vote">' +
          flatSelectHtml(noticeFlatsCache) +
          '<div class="poll-choice-row">' +
          n.options
            .map(function (o, i) {
              var id = "vote-" + escapeHtml(n.id) + "-" + i;
              return (
                '<label for="' +
                id +
                '"><input type="radio" name="vote-' +
                escapeHtml(n.id) +
                '" id="' +
                id +
                '" value="' +
                escapeHtml(o.label) +
                '" /> ' +
                escapeHtml(o.label) +
                "</label>"
              );
            })
            .join("") +
          "</div>" +
          '<button type="button" class="btn btn-secondary vote-btn" data-vote-id="' +
          escapeHtml(n.id) +
          '">Vote</button>' +
          '<p class="err vote-err" hidden></p>' +
          "</div>";
      }
    }

    if (allowShare && n.id) {
      html +=
        '<button type="button" class="btn btn-ghost notice-share" data-share-id="' +
        escapeHtml(n.id) +
        '">Share on WhatsApp</button>';
    }

    html += "</article>";
    return html;
  }

  function renderNoticeBoard(el, notices, opts) {
    if (!el) return;
    (notices || []).forEach(function (n) {
      if (n && n.id) noticesById[n.id] = n;
    });
    if (!notices || !notices.length) {
      el.innerHTML = '<p class="muted">No notices yet.</p>';
      return;
    }
    el.innerHTML = notices
      .map(function (n) {
        return renderNoticeArticle(n, opts);
      })
      .join("");
  }

  function openWhatsAppText(text) {
    text = String(text || "").trim();
    if (!text) {
      toast("Nothing to send");
      return;
    }
    var phone = String(cfg.whatsappPhone || "").replace(/\D/g, "");
    var url =
      (phone
        ? "https://wa.me/" + phone + "?text="
        : "https://wa.me/?text=") + encodeURIComponent(text);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function loadAdminHome() {
    if (!apiUrl || !token) {
      $("setup").classList.add("show");
      $("home-status").textContent = "Not configured";
      return;
    }
    $("setup").classList.remove("show");
    $("home-status").textContent = "Refreshing…";
    $("admin-notice-list").innerHTML = '<p class="muted">Loading…</p>';
    var month = ($("admin-month") && $("admin-month").value) || homeMonth || "";
    Promise.all([api("dashboard", month ? { month: month } : {}), api("notices")])
      .then(function (pair) {
        var d = pair[0];
        var noticeData = pair[1] || {};
        noticeFlatsCache = noticeData.flats || noticeFlatsCache || [];
        syncHomeMonthSelects(d.months || monthsCache, d.summaryMonth);
        fillKpis("kpi-", d);
        renderOweList($("owe-list"), d.whoOwes);
        renderNoticeBoard($("admin-notice-list"), noticeData.notices || [], {
          allowShare: true,
          allowVote: false,
        });
        $("home-status").textContent = d.summaryMonthLabel
          ? "Showing in/out for " + d.summaryMonthLabel
          : "";
      })
      .catch(function (err) {
        $("home-status").textContent = err.message || String(err);
        $("owe-list").innerHTML = '<p class="muted">Could not load dues.</p>';
        $("admin-notice-list").innerHTML = '<p class="muted">Could not load notices.</p>';
      });
  }

  function loadMemberHome() {
    if (!apiUrl || !token) {
      $("setup").classList.add("show");
      return;
    }
    $("setup").classList.remove("show");
    $("mem-home-status").textContent = "Refreshing…";
    $("notice-list").innerHTML = '<p class="muted">Loading…</p>';
    var month = ($("mem-month") && $("mem-month").value) || homeMonth || "";
    Promise.all([api("dashboard", month ? { month: month } : {}), api("notices")])
      .then(function (pair) {
        var d = pair[0];
        var noticeData = pair[1] || {};
        var notices = noticeData.notices || [];
        noticeFlatsCache = noticeData.flats || [];
        syncHomeMonthSelects(d.months || monthsCache, d.summaryMonth);
        fillKpis("mem-kpi-", d);
        renderOweList($("mem-owe-list"), d.whoOwes);
        $("mem-home-status").textContent = d.summaryMonthLabel
          ? "Showing in/out for " + d.summaryMonthLabel
          : "";
        renderNoticeBoard($("notice-list"), notices, {
          allowVote: true,
          allowShare: false,
        });
      })
      .catch(function (err) {
        $("mem-home-status").textContent = err.message || String(err);
        $("notice-list").innerHTML = '<p class="muted">Could not load notices.</p>';
        $("mem-owe-list").innerHTML = '<p class="muted">Could not load dues.</p>';
      });
  }

  function resetNoticeForm() {
    $("notice-form").classList.remove("hide");
    $("notice-ok").classList.remove("show");
    showErr("notice-err");
    $("notice-title").value = "";
    $("notice-body").value = "";
    $("poll-opt-1").value = "";
    $("poll-opt-2").value = "";
    $("poll-opt-3").value = "";
    $("poll-opt-4").value = "";
    $("notice-wa-text").value = "";
  }

  function loadLedger() {
    $("ledger-status").textContent = "Refreshing…";
    api("ledger", { limit: 50 })
      .then(function (data) {
        var rows = (data && data.rows) || [];
        $("ledger-status").textContent = rows.length ? rows.length + " recent rows" : "No rows yet";
        var body = $("ledger-body");
        if (!rows.length) {
          body.innerHTML = '<tr><td colspan="5" class="muted">No ledger entries yet.</td></tr>';
          return;
        }
        body.innerHTML = rows
          .map(function (r) {
            var detail =
              r.type === "CREDIT"
                ? escapeHtml(r.flat || "") + (r.forMonthLabel ? " · " + escapeHtml(r.forMonthLabel) : "")
                : escapeHtml(r.category || "Expense") +
                  (r.forMonthLabel ? " · " + escapeHtml(r.forMonthLabel) : "");
            var typeClass = r.type === "DEBIT" ? "type-debit" : "type-credit";
            var link = r.billLink
              ? '<a href="' + escapeHtml(r.billLink) + '" target="_blank" rel="noopener">📎</a>'
              : "";
            return (
              "<tr>" +
              "<td>" +
              escapeHtml(r.date) +
              "</td>" +
              '<td class="' +
              typeClass +
              '">' +
              escapeHtml(r.type === "DEBIT" ? "OUT" : "IN") +
              "</td>" +
              "<td>" +
              detail +
              "</td>" +
              '<td class="amt">' +
              inr(r.amount) +
              "</td>" +
              "<td>" +
              link +
              "</td>" +
              "</tr>"
            );
          })
          .join("");
      })
      .catch(function (err) {
        $("ledger-status").textContent = err.message || String(err);
        $("ledger-body").innerHTML = '<tr><td colspan="5" class="muted">Could not load ledger.</td></tr>';
      });
  }

  function resetPayment() {
    $("payment-form").classList.remove("hide");
    $("payment-ok").classList.remove("show");
    showErr("pay-err");
    $("pay-utr").value = "";
    $("pay-note").value = "";
    $("pay-save").disabled = false;
    $("pay-save").textContent = "Save payment";
    clearPhoto("pay");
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
    $("exp-save").textContent = "Save expense";
    clearPhoto("exp");
    ensureBootstrap().catch(function (err) {
      showErr("exp-err", err.message || String(err));
    });
  }

  function loadSummary() {
    $("summary-loading").style.display = "block";
    $("summary-text").style.display = "none";
    $("summary-wa").style.display = "none";
    $("summary-copy").style.display = "none";
    showErr("summary-err");
    ensureBootstrap()
      .then(function () {
        var month = ($("summary-month") && $("summary-month").value) || homeMonth || "";
        return api("summary", month ? { month: month } : {});
      })
      .then(function (d) {
        $("summary-loading").style.display = "none";
        $("summary-text").style.display = "block";
        $("summary-wa").style.display = "block";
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
          toast("Copied");
        },
        function () {
          if (ok) toast("Copied");
          else toast("Select text and copy manually");
        }
      );
    } else if (ok) {
      toast("Copied");
    } else {
      toast("Select text and copy manually");
    }
  }

  /** Open WhatsApp with prefilled text (pick chat / group, then Send). */
  function openWhatsApp(id) {
    var el = $(id);
    var text = (el && el.value ? el.value : "").trim();
    if (!text) {
      toast("Nothing to send");
      return;
    }
    // Optional: config.whatsappPhone = "9198xxxxxxxx" (country code, no +)
    var phone = String(cfg.whatsappPhone || "").replace(/\D/g, "");
    var url =
      (phone
        ? "https://wa.me/" + phone + "?text="
        : "https://wa.me/?text=") + encodeURIComponent(text);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function renderGoogleButtonInto(el, statusEl) {
    if (!el) return;
    el.innerHTML = "";
    google.accounts.id.renderButton(el, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: "signin_with",
      shape: "pill",
      width: 280,
    });
    if (statusEl) statusEl.textContent = "Use your Google account";
  }

  function renderGoogleButton() {
    if (!window.google || !google.accounts || !google.accounts.id) return;
    if (!googleClientId || googleClientId.indexOf("PASTE_") === 0) {
      $("auth-status").textContent = "Add googleClientId to config.js";
      $("settings-auth-status").textContent = "Add googleClientId to config.js";
      return;
    }
    google.accounts.id.initialize({
      client_id: googleClientId,
      callback: function (response) {
        if (!response || !response.credential) {
          showErr("auth-err", "Google sign-in failed.");
          showErr("settings-auth-err", "Google sign-in failed.");
          return;
        }
        acceptGoogleCredential(response.credential);
      },
      auto_select: false,
      cancel_on_tap_outside: true,
    });
    renderGoogleButtonInto($("google-btn"), $("auth-status"));
    renderGoogleButtonInto($("google-btn-settings"), $("settings-auth-status"));
  }

  function waitForGis(attempt) {
    attempt = attempt || 0;
    if (window.google && google.accounts && google.accounts.id) {
      renderGoogleButton();
      return;
    }
    if (attempt > 40) {
      $("auth-status").textContent = "Could not load Google sign-in. Check network / adblock.";
      $("settings-auth-status").textContent =
        "Could not load Google sign-in. Check network / adblock.";
      return;
    }
    setTimeout(function () {
      waitForGis(attempt + 1);
    }, 150);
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

  document.querySelectorAll("[data-wa]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      openWhatsApp(btn.getAttribute("data-wa"));
    });
  });

  document.querySelectorAll("[data-view]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setView(btn.getAttribute("data-view"));
    });
  });

  document.querySelectorAll("[data-nav]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      showScreen(btn.getAttribute("data-nav"));
    });
  });

  $("btn-refresh-admin").addEventListener("click", loadAdminHome);
  $("btn-refresh-member").addEventListener("click", loadMemberHome);
  $("btn-refresh-ledger").addEventListener("click", loadLedger);

  function onHomeMonthChange(sel) {
    homeMonth = sel.value;
    sessionStorage.setItem("sudha_home_month", homeMonth);
    syncHomeMonthSelects(monthsCache, homeMonth);
    if (currentView === "admin") loadAdminHome();
    else loadMemberHome();
  }
  $("admin-month").addEventListener("change", function () {
    onHomeMonthChange($("admin-month"));
  });
  $("mem-month").addEventListener("change", function () {
    onHomeMonthChange($("mem-month"));
  });
  $("summary-month").addEventListener("change", function () {
    loadSummary();
  });

  $("btn-signout").addEventListener("click", function () {
    clearGoogleSession();
    if (window.google && google.accounts && google.accounts.id) {
      google.accounts.id.disableAutoSelect();
    }
    $("auth-status").textContent = "Signed out";
    $("settings-auth-status").textContent = "Signed out";
    renderGoogleButton();
    showScreen("home");
  });

  $("auth-cancel").addEventListener("click", function () {
    $("auth-gate").hidden = true;
    currentView = "member";
    sessionStorage.setItem("sudha_view", "member");
    updateViewSwitcherUi();
    showScreen("home");
  });

  bindPhotoInput("pay-photo", "pay", "pay-err");
  bindPhotoInput("exp-photo", "exp", "exp-err");
  $("pay-photo-clear").addEventListener("click", function () {
    clearPhoto("pay");
  });
  $("exp-photo-clear").addEventListener("click", function () {
    clearPhoto("exp");
  });

  $("pay-save").addEventListener("click", function () {
    showErr("pay-err");
    var btn = $("pay-save");
    btn.disabled = true;
    btn.textContent = payImage ? "Uploading & saving…" : "Saving…";
    var payload = {
      flat: $("pay-flat").value,
      amount: $("pay-amount").value,
      forMonth: $("pay-month").value,
      utr: $("pay-utr").value.trim(),
      date: $("pay-date").value,
      note: $("pay-note").value.trim(),
    };
    if (payImage) {
      payload.imageBase64 = payImage.imageBase64;
      payload.imageMimeType = payImage.imageMimeType;
      payload.imageName = payImage.imageName;
    }
    api("payment", payload)
      .then(function (res) {
        $("payment-form").classList.add("hide");
        $("payment-ok").classList.add("show");
        $("pay-receipt").value = res.receipt || "";
      })
      .catch(function (err) {
        btn.disabled = false;
        btn.textContent = "Save payment";
        showErr("pay-err", err.message || String(err));
      });
  });

  $("exp-save").addEventListener("click", function () {
    showErr("exp-err");
    var btn = $("exp-save");
    var billLink = $("exp-bill").value.trim();
    if (!expImage && !billLink) {
      showErr("exp-err", "Add a bill photo (or paste a Drive link).");
      return;
    }
    btn.disabled = true;
    btn.textContent = expImage ? "Uploading & saving…" : "Saving…";
    var payload = {
      category: $("exp-category").value.trim(),
      amount: $("exp-amount").value,
      forMonth: $("exp-month").value,
      billLink: billLink,
      date: $("exp-date").value,
      note: $("exp-note").value.trim(),
    };
    if (expImage) {
      payload.imageBase64 = expImage.imageBase64;
      payload.imageMimeType = expImage.imageMimeType;
      payload.imageName = expImage.imageName;
    }
    api("expense", payload)
      .then(function (res) {
        $("expense-form").classList.add("hide");
        $("expense-ok").classList.add("show");
        $("exp-msg").value = res.message || "";
      })
      .catch(function (err) {
        btn.disabled = false;
        btn.textContent = "Save expense";
        showErr("exp-err", err.message || String(err));
      });
  });

  $("notice-save").addEventListener("click", function () {
    showErr("notice-err");
    var title = $("notice-title").value.trim();
    if (!title) {
      showErr("notice-err", "Title is required.");
      return;
    }
    var options = [$("poll-opt-1"), $("poll-opt-2"), $("poll-opt-3"), $("poll-opt-4")]
      .map(function (el) {
        return el.value.trim();
      })
      .filter(function (s) {
        return !!s;
      });
    if (options.length === 1) {
      showErr("notice-err", "Add at least 2 poll options, or leave all blank for a plain notice.");
      return;
    }
    var btn = $("notice-save");
    btn.disabled = true;
    btn.textContent = "Posting…";
    api("notice", {
      title: title,
      body: $("notice-body").value.trim(),
      options: options,
    })
      .then(function (res) {
        var notice = (res && res.notice) || {};
        if (notice.id) noticesById[notice.id] = notice;
        $("notice-form").classList.add("hide");
        $("notice-ok").classList.add("show");
        $("notice-wa-text").value = notice.waText || notice.waAnnounceText || "";
        btn.disabled = false;
        btn.textContent = "Post";
      })
      .catch(function (err) {
        btn.disabled = false;
        btn.textContent = "Post";
        showErr("notice-err", err.message || String(err));
      });
  });

  document.addEventListener("click", function (ev) {
    var shareBtn = ev.target.closest && ev.target.closest("[data-share-id]");
    if (shareBtn) {
      var sid = shareBtn.getAttribute("data-share-id");
      var sn = noticesById[sid];
      openWhatsAppText(sn && sn.waText);
      return;
    }
    var voteBtn = ev.target.closest && ev.target.closest(".vote-btn");
    if (!voteBtn) return;
    var article = voteBtn.closest(".notice-item");
    if (!article) return;
    var noticeId = voteBtn.getAttribute("data-vote-id");
    var flatSel = article.querySelector(".vote-flat");
    var choiceEl = article.querySelector('input[type="radio"]:checked');
    var errEl = article.querySelector(".vote-err");
    if (errEl) {
      errEl.hidden = true;
      errEl.textContent = "";
    }
    var flat = flatSel ? flatSel.value : "";
    var choice = choiceEl ? choiceEl.value : "";
    if (!flat || !choice) {
      if (errEl) {
        errEl.hidden = false;
        errEl.textContent = "Pick your flat and an option.";
      }
      return;
    }
    voteBtn.disabled = true;
    voteBtn.textContent = "Saving…";
    api("vote", { noticeId: noticeId, flat: flat, choice: choice })
      .then(function (res) {
        var updated = (res && res.notice) || null;
        if (updated && updated.id) {
          noticesById[updated.id] = updated;
          var parent = article.parentNode;
          var allowVote = parent && parent.id === "notice-list";
          var allowShare = parent && parent.id === "admin-notice-list";
          article.outerHTML = renderNoticeArticle(updated, {
            allowVote: allowVote,
            allowShare: allowShare,
          });
        }
        toast("Vote saved");
      })
      .catch(function (err) {
        voteBtn.disabled = false;
        voteBtn.textContent = "Vote";
        if (errEl) {
          errEl.hidden = false;
          errEl.textContent = err.message || String(err);
        }
      });
  });

  // Boot — Member view needs only apiUrl + token
  var configMissing =
    !apiUrl || !token || apiUrl.indexOf("PASTE_") === 0 || token.indexOf("PASTE_") === 0;

  if (configMissing) {
    $("setup").classList.add("show");
  } else {
    $("setup").classList.remove("show");
    $("bottom-nav").hidden = false;
    $("auth-gate").hidden = true;
    currentView = "member";
    sessionStorage.setItem("sudha_view", "member");
  }

  waitForGis();

  if (!configMissing && hasValidGoogleSession()) {
    var existing = parseJwtPayload(googleIdToken) || {};
    setSignedInUi({
      email: existing.email || "",
      name: existing.name || existing.given_name || "",
    });
    api("me")
      .then(function () {
        if (isAdmin && sessionStorage.getItem("sudha_view") === "admin") {
          currentView = "admin";
        } else {
          currentView = "member";
        }
        showScreen("home");
      })
      .catch(function () {
        clearGoogleSession();
        showScreen("home");
      });
  } else {
    if (googleIdToken && tokenExpired(googleIdToken)) clearGoogleSession();
    if (!configMissing) showScreen("home");
  }
})();
