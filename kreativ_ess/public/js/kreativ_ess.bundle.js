var KreativESS = (() => {
  // public/js/kreativ_ess.bundle.js
  var KreativESS = (() => {
    var KreativESS2 = (() => {
      var KreativESS22 = (() => {
        var KreativESS222 = (() => {
          var KreativESS2222 = (() => {
            var KreativESS22222 = (() => {
              var KreativESS222222 = (() => {
                var KreativESS2222222 = (() => {
                  var KreativESS22222222 = (() => {
                    var KreativESS222222222 = (() => {
                      var KreativESS2222222222 = (() => {
                        var KreativESS22222222222 = (() => {
                          var _t = (() => {
                            var tt = (() => {
                              var et = (() => {
                                var st = (() => {
                                  var at = (() => {
                                    var nt = (() => {
                                      var it = (() => {
                                        var ot = (() => {
                                          var lt = (() => {
                                            var ct = (() => {
                                              var dt = (() => {
                                                var rt = (() => {
                                                  var ut = (() => {
                                                    var mt = (() => {
                                                      var vt = (() => {
                                                        var pt = (() => {
                                                          var bt = (() => {
                                                            var ht = (() => {
                                                              var yt = (() => {
                                                                var gt = (() => {
                                                                  var wt = (() => {
                                                                    let ft = (() => {
                                                                      let N = window.location.origin + "/api/method/kreativ_attendance.attendance", m = null, y = null, g = null, f = null, A = "login";
                                                                      async function l(t, s = "POST", e = {}, a = true) {
                                                                        let n = `${N}.${t}`, i = { "Content-Type": "application/json" };
                                                                        a && m && (i.Authorization = `token ${m}`);
                                                                        let u = frappe.csrf_token;
                                                                        u && u !== "None" && (i["X-Frappe-CSRF-Token"] = u);
                                                                        let c = { method: s, headers: i, credentials: "include" };
                                                                        s !== "GET" && (c.body = JSON.stringify(e));
                                                                        let d = await (await fetch(n, c)).json();
                                                                        if (d.message && d.message.exc_type) throw new Error(d.message.exc || "API Error");
                                                                        return d.message || d;
                                                                      }
                                                                      function B() {
                                                                        let t = localStorage.getItem("ess_token"), s = localStorage.getItem("ess_employee"), e = localStorage.getItem("ess_user");
                                                                        return t && s ? (m = t, y = JSON.parse(s), g = e ? JSON.parse(e) : null, true) : false;
                                                                      }
                                                                      function O(t, s, e) {
                                                                        m = t, y = s, g = e, localStorage.setItem("ess_token", t), localStorage.setItem("ess_employee", JSON.stringify(s)), e && localStorage.setItem("ess_user", JSON.stringify(e));
                                                                      }
                                                                      function H() {
                                                                        m = null, y = null, g = null, localStorage.removeItem("ess_token"), localStorage.removeItem("ess_employee"), localStorage.removeItem("ess_user");
                                                                      }
                                                                      function v(t) {
                                                                        document.querySelectorAll(".screen").forEach((a) => a.classList.remove("active"));
                                                                        let s = document.getElementById(`screen-${t}`);
                                                                        s && s.classList.add("active"), document.querySelectorAll(".bottom-nav-item").forEach((a) => {
                                                                          a.classList.remove("active"), a.removeAttribute("aria-current");
                                                                        });
                                                                        let e = document.querySelector(`.bottom-nav-item[onclick*="${t}"]`);
                                                                        switch (e && (e.classList.add("active"), e.setAttribute("aria-current", "page")), A = t, t) {
                                                                          case "dashboard":
                                                                            M();
                                                                            break;
                                                                          case "attendance":
                                                                            _();
                                                                            break;
                                                                          case "leave":
                                                                            q();
                                                                            break;
                                                                          case "expense":
                                                                            R();
                                                                            break;
                                                                          case "salary":
                                                                            K();
                                                                            break;
                                                                          case "tasks":
                                                                            z();
                                                                            break;
                                                                          case "directory":
                                                                            Q();
                                                                            break;
                                                                        }
                                                                      }
                                                                      async function h(t) {
                                                                        t.preventDefault();
                                                                        let s = document.getElementById("login-user").value.trim(), e = document.getElementById("login-pass").value;
                                                                        if (!s || !e) {
                                                                          o("Please enter credentials", "error");
                                                                          return;
                                                                        }
                                                                        let a = t.target.querySelector('button[type="submit"]');
                                                                        a.classList.add("btn-loading"), a.disabled = true;
                                                                        try {
                                                                          let n = await l("ess_api.login", "POST", { usr: s, pwd: e }, false);
                                                                          if (n && n.session) O(n.session.sid, { name: n.employee }, { name: n.user }), document.getElementById("bottom-nav").style.display = "flex", v("dashboard"), o("Welcome back!", "success");
                                                                          else throw new Error("Invalid response from server");
                                                                        } catch (n) {
                                                                          o(n.message || "Login failed", "error");
                                                                        } finally {
                                                                          a.classList.remove("btn-loading"), a.disabled = false;
                                                                        }
                                                                      }
                                                                      async function k() {
                                                                        try {
                                                                          await l("ess_api.logout", "POST", {}, false);
                                                                        } catch (t) {
                                                                          console.error("Logout error:", t);
                                                                        }
                                                                        H(), document.getElementById("bottom-nav").style.display = "none", v("login"), o("Logged out", "info");
                                                                      }
                                                                      function o(t, s = "info", e = 4e3) {
                                                                        let a = document.getElementById("toast-container"), n = document.createElement("div");
                                                                        n.className = `toast toast-${s} animate-toast-in`, n.setAttribute("role", "alert");
                                                                        let i = { success: "\u2705", error: "\u274C", warning: "\u26A0\uFE0F", info: "\u2139\uFE0F" };
                                                                        n.innerHTML = `
      <span class="toast-icon" aria-hidden="true">${i[s] || i.info}</span>
      <span class="toast-message">${t}</span>
      <button class="toast-close" aria-label="Dismiss">&times;</button>
    `, n.querySelector(".toast-close").onclick = () => {
                                                                          n.classList.add("toast-exiting"), setTimeout(() => n.remove(), 150);
                                                                        }, a.appendChild(n), e && setTimeout(() => {
                                                                          n.classList.add("toast-exiting"), setTimeout(() => n.remove(), 150);
                                                                        }, e);
                                                                      }
                                                                      function w(t) {
                                                                        document.getElementById("offline-banner").classList.toggle("hidden", !t);
                                                                      }
                                                                      async function M() {
                                                                        try {
                                                                          f = await l("ess_api.get_dashboard", "GET"), j();
                                                                        } catch (t) {
                                                                          console.error("Dashboard error:", t), o("Failed to load dashboard", "error");
                                                                        }
                                                                      }
                                                                      function j() {
                                                                        let t = document.getElementById("dashboard-content"), s = f || {};
                                                                        t.innerHTML = `
      <div class="stack-md">
        <!-- Compact Header -->
        <header class="dash-header">
          <div class="dash-greeting">
            <h1 class="text-xl font-semibold">${s.employee_name || "Welcome back"}</h1>
            <p class="text-sm text-muted">${s.designation || ""}</p>
          </div>
          <div class="dash-avatar">
            <img src="${s.image || "/assets/kreativ_ess/images/logo.png"}" alt="" class="avatar-img" onerror="this.src=''; this.parentElement.innerHTML='\u{1F464}'; this.parentElement.classList.add('avatar-fallback')">
          </div>
        </header>

        <!-- Status Card -->
        <div class="card status-card p-4">
          <div class="status-row">
            <div class="status-item" onclick="showScreen('attendance')">
              <div class="status-icon bg-success-muted text-success">\u2705</div>
              <div class="status-info">
                <div class="status-value">${s.present || 0}</div>
                <div class="status-label">Present</div>
              </div>
            </div>
            <div class="status-divider"></div>
            <div class="status-item" onclick="showScreen('attendance')">
              <div class="status-icon bg-error-muted text-error">\u274C</div>
              <div class="status-info">
                <div class="status-value">${s.absent || 0}</div>
                <div class="status-label">Absent</div>
              </div>
            </div>
            <div class="status-divider"></div>
            <div class="status-item" onclick="showScreen('attendance')">
              <div class="status-icon bg-primary-muted text-primary-strong">\u{1F4C5}</div>
              <div class="status-info">
                <div class="status-value">${s.total_days || 0}</div>
                <div class="status-label">Total Days</div>
              </div>
            </div>
            <div class="status-divider"></div>
            <div class="status-item" onclick="showScreen('attendance')">
              <div class="status-icon bg-warning-muted text-warning">\u23F0</div>
              <div class="status-info">
                <div class="status-value">${s.late || 0}</div>
                <div class="status-label">Late</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Quick Actions - Horizontal Scroll -->
        <div class="stack-sm">
          <h3 class="text-lg font-semibold px-4">Quick Actions</h3>
          <div class="action-scroll" role="list">
            <button class="action-card" role="listitem" onclick="showScreen('attendance')">
              <span class="action-icon bg-primary-muted text-primary-strong">\u{1F4CD}</span>
              <span class="action-label">Check In/Out</span>
            </button>
            <button class="action-card" role="listitem" onclick="showScreen('leave')">
              <span class="action-icon bg-success-muted text-success">\u{1F4C5}</span>
              <span class="action-label">Apply Leave</span>
            </button>
            <button class="action-card" role="listitem" onclick="showScreen('expense')">
              <span class="action-icon bg-warning-muted text-warning">\u{1F4B0}</span>
              <span class="action-label">New Expense</span>
            </button>
            <button class="action-card" role="listitem" onclick="showScreen('salary')">
              <span class="action-icon bg-info-muted text-info">\u{1F4B0}</span>
              <span class="action-label">Salary Slips</span>
            </button>
            <button class="action-card" role="listitem" onclick="showScreen('tasks')">
              <span class="action-icon bg-purple-muted text-purple">\u2705</span>
              <span class="action-label">My Tasks</span>
            </button>
            <button class="action-card" role="listitem" onclick="showScreen('directory')">
              <span class="action-icon bg-secondary-muted text-secondary">\u{1F465}</span>
              <span class="action-label">Directory</span>
            </button>
          </div>
        </div>

        ${s.notice_board && s.notice_board.length ? `
        <div class="card stack-sm p-4 mx-4">
          <h3 class="text-lg font-semibold mb-3">Notice Board</h3>
          ${s.notice_board.map((e) => `
            <div class="list-item p-3" style="background: var(--kg-primary-muted);">
              <div class="list-item-title">${e.subject || "Notice"}</div>
              <div class="list-item-subtitle">${e.content || ""}</div>
              <div class="list-item-meta">${e.published_on || ""}</div>
            </div>
          `).join("")}
        </div>
        ` : ""}
      </div>
    `;
                                                                      }
                                                                      let p = "checkin", r = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
                                                                      async function _() {
                                                                        try {
                                                                          let t = await l("api_ui.get_attendance_details_dashboard", "POST", { date: r }), s = t && t.logs || [], e = { total_days: 0, present: 0, absent: 0, late: 0 }, a = s.length ? s[s.length - 1] : null, n = a && a.log_type === "IN";
                                                                          e.present = n ? 1 : 0, e.absent = n ? 0 : 1;
                                                                          let i = await l("ess_api.get_dashboard", "GET");
                                                                          i && (e.total_days = i.total_days || 0, e.late = i.late || 0), P({ ...t, ...e, last_log: a });
                                                                        } catch (t) {
                                                                          console.error("Attendance error:", t), o("Failed to load attendance", "error");
                                                                        }
                                                                      }
                                                                      function P(t) {
                                                                        let s = document.getElementById("attendance-content"), e = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], a = /* @__PURE__ */ new Date(), n = t && t.logs || [], i = t.last_log, u = i ? i.log_type === "IN" : "not_checked_in", c = i ? i.log_type === "IN" ? "checked_in" : "checked_out" : "not_checked_in";
                                                                        s.innerHTML = `
      <div class="card p-4">
        <div class="tabs" role="tablist">
          <button class="tab ${p === "checkin" ? "active" : ""}" role="tab" onclick="switchAttendanceView('checkin')">\u{1F4CD} Check In/Out</button>
          <button class="tab ${p === "history" ? "active" : ""}" role="tab" onclick="switchAttendanceView('history')">\u{1F4CB} History</button>
        </div>

        <div id="attendance-checkin" class="tab-panel ${p === "checkin" ? "active" : ""}">
          <div class="stack-lg">
            <h3 class="text-lg font-semibold">Check In / Out</h3>
            <div class="stack-md" style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <button class="btn btn-success btn-lg" onclick="doCheckin('IN')">
                <span class="btn-icon">\u{1F7E2}</span> CHECK IN
              </button>
              <button class="btn btn-danger btn-lg" onclick="doCheckin('OUT')">
                <span class="btn-icon">\u{1F534}</span> CHECK OUT
              </button>
            </div>

          <div class="divider my-4"></div>

          <h3 class="text-lg font-semibold">This Month: ${e[a.getMonth()]} ${a.getFullYear()}</h3>
          <div class="stats-grid mt-3">
            <div class="stat-tile">
              <div class="stat-icon bg-primary-muted text-primary-strong">\u{1F4C5}</div>
              <div class="stat-value">${t.total_days || 0}</div>
              <div class="stat-label">Total Days</div>
            </div>
            <div class="stat-tile">
              <div class="stat-icon bg-success-muted text-success">\u2705</div>
              <div class="stat-value">${t.present || 0}</div>
              <div class="stat-label">Present</div>
            </div>
            <div class="stat-tile">
              <div class="stat-icon bg-error-muted text-error">\u274C</div>
              <div class="stat-value">${t.absent || 0}</div>
              <div class="stat-label">Absent</div>
            </div>
            <div class="stat-tile">
              <div class="stat-icon bg-warning-muted text-warning">\u23F0</div>
              <div class="stat-value">${t.late || 0}</div>
              <div class="stat-label">Late</div>
            </div>
          </div>
          <div id="checkin-status" class="text-center text-muted mt-3 ${c === "checked_in" ? "text-success" : c === "checked_out" ? "text-muted" : "text-warning"}">
            ${c === "checked_in" ? "<span class='font-medium'>\u2705 Checked In</span> at " + new Date(i.time).toLocaleTimeString() : c === "checked_out" ? "<span class='font-medium'>\u2705 Checked Out</span> at " + new Date(i.time).toLocaleTimeString() : "<span class='font-medium'>\u23F0 Not Checked In</span>"}
          </div>
        </div>

        <div id="attendance-history" class="tab-panel ${p === "history" ? "active" : ""}">
          <div class="card p-4">
            <h3 class="text-lg font-semibold mb-3">Check-in History</h3>
            <div class="stack-sm" style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center;">
              <label class="form-label" style="margin: 0;">Date:</label>
              <input type="date" id="history-date" value="${r}" class="input" style="width: auto; flex: 1; max-width: 200px;" onchange="onHistoryDateChange()">
              <button class="btn btn-secondary btn-sm" onclick="setHistoryToday()">Today</button>
              <button class="btn btn-secondary btn-sm" onclick="shiftHistoryDate(-1)"><</button>
              <button class="btn btn-secondary btn-sm" onclick="shiftHistoryDate(1)">></button>
            </div>
            <div id="checkin-history-table" class="mt-3" style="overflow-x: auto;">
              <div class="text-center text-muted p-4">Loading...</div>
            </div>
          </div>
        </div>
      </div>
    `, p === "history" && b();
                                                                      }
                                                                      function x(t) {
                                                                        p = t;
                                                                        let s = document.querySelector('.tab[onclick*="checkin"]'), e = document.querySelector('.tab[onclick*="history"]'), a = document.getElementById("attendance-checkin"), n = document.getElementById("attendance-history");
                                                                        s && s.classList.toggle("active", t === "checkin"), e && e.classList.toggle("active", t === "history"), a && a.classList.toggle("active", t === "checkin"), n && n.classList.toggle("active", t === "history"), t === "history" && b();
                                                                      }
                                                                      async function $(t) {
                                                                        let s = document.getElementById("checkin-status");
                                                                        s.textContent = `${t === "IN" ? "Checking in..." : "Checking out..."}`, s.className = "text-center text-muted";
                                                                        try {
                                                                          let e = await l("api_ui.ess_checkin", "POST", { log_type: t });
                                                                          s.textContent = `${t === "IN" ? "\u2705 Checked In" : "\u2705 Checked Out"} at ${(/* @__PURE__ */ new Date()).toLocaleTimeString()}`, s.className = "text-center text-success font-medium", _();
                                                                        } catch (e) {
                                                                          s.textContent = `\u274C Failed: ${e.message}`, s.className = "text-center text-error";
                                                                        }
                                                                      }
                                                                      function S() {
                                                                        r = document.getElementById("history-date").value, b();
                                                                      }
                                                                      function E() {
                                                                        r = (/* @__PURE__ */ new Date()).toISOString().split("T")[0], document.getElementById("history-date").value = r, b();
                                                                      }
                                                                      function T(t) {
                                                                        let s = new Date(r);
                                                                        s.setDate(s.getDate() + t), r = s.toISOString().split("T")[0], document.getElementById("history-date").value = r, b();
                                                                      }
                                                                      async function b() {
                                                                        let t = document.getElementById("checkin-history-table");
                                                                        t.innerHTML = '<div class="text-center text-muted p-4">Loading...</div>';
                                                                        try {
                                                                          let s = await l("api_ui.get_attendance_details_dashboard", "POST", { date: r });
                                                                          G(s);
                                                                        } catch (s) {
                                                                          console.error("History error:", s), t.innerHTML = `<div class="text-center text-error p-4">Failed to load: ${s.message}</div>`;
                                                                        }
                                                                      }
                                                                      function G(t) {
                                                                        let s = document.getElementById("checkin-history-table"), e = t && t.logs || t || [];
                                                                        if (!e.length) {
                                                                          s.innerHTML = `<div class="text-center text-muted p-4">No check-ins for ${r}</div>`;
                                                                          return;
                                                                        }
                                                                        s.innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>Time</th>
            <th>Type</th>
            <th>Device</th>
            <th>Location</th>
          </tr>
        </thead>
        <tbody>
          ${e.map((a) => {
                                                                          let n = a.time ? new Date(a.time).toLocaleTimeString() : "\u2014", i = a.log_type === "IN" ? '<span class="badge badge-success">IN</span>' : '<span class="badge badge-error">OUT</span>', u = a.device_id || "\u2014", c = a.latitude && a.longitude ? `<small>\u{1F4CD} ${parseFloat(a.latitude).toFixed(4)}, ${parseFloat(a.longitude).toFixed(4)}</small>` : "\u2014";
                                                                          return `
              <tr>
                <td>${n}</td>
                <td style="text-align: center;">${i}</td>
                <td>${u}</td>
                <td>${c}</td>
              </tr>
            `;
                                                                        }).join("")}
        </tbody>
      </table>
    `;
                                                                      }
                                                                      async function q() {
                                                                        try {
                                                                          let [t, s] = await Promise.all([l("ess_api.get_leave_balance_dashboard", "GET"), l("ess_api.get_leave_application_list", "GET")]);
                                                                          J(t, s);
                                                                        } catch (t) {
                                                                          console.error("Leave error:", t), o("Failed to load leave", "error");
                                                                        }
                                                                      }
                                                                      function J(t, s) {
                                                                        let e = document.getElementById("leave-content");
                                                                        e.innerHTML = `
      <div class="card p-4">
        <div class="flex justify-between items-center mb-4">
          <h3 class="text-lg font-semibold">Leave Balance</h3>
          <button class="btn btn-primary btn-sm" onclick="showApplyLeave()">+ Apply Leave</button>
        </div>

        ${t && t.length ? `
        <div class="table-wrapper">
          <table class="table">
            <thead>
              <tr>
                <th>Leave Type</th>
                <th class="text-center">Allocated</th>
                <th class="text-center">Taken</th>
                <th class="text-center">Remaining</th>
              </tr>
            </thead>
            <tbody>
              ${t.map((a) => `
                <tr>
                  <td>${a.leave_type || a.name}</td>
                  <td class="text-center">${a.total_allocated || 0}</td>
                  <td class="text-center">${a.leaves_taken || 0}</td>
                  <td class="text-center font-semibold text-success">${a.remaining || 0}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
        ` : '<div class="text-center text-muted p-4">No leave balance data</div>'}
      </div>

      <div class="card p-4 mt-4">
        <h3 class="text-lg font-semibold mb-3">My Applications</h3>
        ${s && s.length ? `
        <div class="table-wrapper">
          <table class="table">
            <thead>
              <tr>
                <th>Type</th>
                <th>From</th>
                <th>To</th>
                <th>Days</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${s.map((a) => `
                <tr>
                  <td>${a.leave_type}</td>
                  <td>${a.from_date}</td>
                  <td>${a.to_date}</td>
                  <td>${a.total_leave_days || 0}</td>
                  <td>
                    <span class="badge badge-${a.status === "Approved" ? "success" : a.status === "Rejected" ? "error" : "warning"}">
                      ${a.status}
                    </span>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
        ` : '<div class="text-center text-muted p-4">No applications yet</div>'}
      </div>
    `;
                                                                      }
                                                                      function L() {
                                                                        o("Leave application form - to be implemented", "info");
                                                                      }
                                                                      async function R() {
                                                                        try {
                                                                          let t = await l("ess_api.get_expense_list", "GET");
                                                                          U(t);
                                                                        } catch (t) {
                                                                          console.error("Expense error:", t), o("Failed to load expenses", "error");
                                                                        }
                                                                      }
                                                                      function U(t) {
                                                                        let s = document.getElementById("expense-content");
                                                                        s.innerHTML = `
      <div class="card p-4">
        <div class="flex justify-between items-center mb-4">
          <h3 class="text-lg font-semibold">Expense Claims</h3>
          <button class="btn btn-primary btn-sm" onclick="showApplyExpense()">+ New Expense</button>
        </div>

        ${t && t.length ? `
        <div class="table-wrapper">
          <table class="table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              ${t.map((e) => `
                <tr>
                  <td>${e.expense_type || e.name}</td>
                  <td>\u20B9${e.total_amount || e.sanctioned_amount || 0}</td>
                  <td>
                    <span class="badge badge-${e.status === "Approved" ? "success" : e.status === "Rejected" ? "error" : "warning"}">
                      ${e.status}
                    </span>
                  </td>
                  <td>${e.posting_date || ""}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
        ` : '<div class="text-center text-muted p-4">No expense claims yet</div>'}
      </div>
    `;
                                                                      }
                                                                      function I() {
                                                                        o("Expense application form - to be implemented", "info");
                                                                      }
                                                                      async function K() {
                                                                        try {
                                                                          let t = await l("ess_api.get_salary_sllip", "GET");
                                                                          V(t);
                                                                        } catch (t) {
                                                                          console.error("Salary error:", t), o("Failed to load salary slips", "error");
                                                                        }
                                                                      }
                                                                      function V(t) {
                                                                        let s = document.getElementById("salary-content");
                                                                        s.innerHTML = `
      <div class="card p-4">
        <h3 class="text-lg font-semibold mb-3">Salary Slips</h3>

        ${t && t.length ? `
        <div class="table-wrapper">
          <table class="table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Net Pay</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${t.map((e) => `
                <tr>
                  <td>${e.month || e.name}</td>
                  <td>\u20B9${e.net_pay || e.total_deduction || 0}</td>
                  <td>
                    <button class="btn btn-ghost btn-sm" onclick="downloadSlip('${e.name}')">
                      \u{1F4E5} Download
                    </button>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
        ` : '<div class="text-center text-muted p-4">No salary slips available</div>'}
      </div>
    `;
                                                                      }
                                                                      function C(t) {
                                                                        o(`Downloading salary slip ${t}...`, "info");
                                                                      }
                                                                      async function z() {
                                                                        try {
                                                                          let t = await l("ess_api.get_task_list", "GET");
                                                                          X(t);
                                                                        } catch (t) {
                                                                          console.error("Tasks error:", t), o("Failed to load tasks", "error");
                                                                        }
                                                                      }
                                                                      function X(t) {
                                                                        let s = document.getElementById("tasks-content");
                                                                        s.innerHTML = `
      <div class="card p-4">
        <h3 class="text-lg font-semibold mb-3">My Tasks</h3>

        ${t && t.length ? `
        <div class="stack-md">
          ${t.map((e) => `
            <div class="list-item" style="padding: 16px;">
              <div class="list-item-content">
                <div class="list-item-title">${e.subject || e.name}</div>
                <div class="list-item-subtitle">${e.description || ""}</div>
                <div class="list-item-meta">Due: ${e.exp_end_date || "Not set"}</div>
              </div>
              <div class="list-item-actions">
                <span class="badge badge-${e.status === "Completed" ? "success" : "warning"}">
                  ${e.status}
                </span>
              </div>
            </div>
          `).join("")}
        </div>
        ` : '<div class="text-center text-muted p-4">No tasks assigned</div>'}
      </div>
    `;
                                                                      }
                                                                      async function Q() {
                                                                        try {
                                                                          let t = await l("api_ui.employee_directory");
                                                                          W(t);
                                                                        } catch (t) {
                                                                          console.error("Directory error:", t), o("Failed to load directory", "error");
                                                                        }
                                                                      }
                                                                      function W(t) {
                                                                        let s = document.getElementById("directory-content");
                                                                        s.innerHTML = `
      <div class="card p-4">
        <h3 class="text-lg font-semibold mb-3">Employee Directory</h3>

        ${t && t.length ? `
        <div class="stack-md">
          ${t.map((e) => `
            <a href="tel:${e.cell_number || ""}" class="list-item" style="padding: 12px 16px; text-decoration: none; color: inherit;">
              <div class="list-item-avatar">
                <div class="avatar avatar-lg bg-primary-muted text-primary-strong">
                  ${(e.employee_name || e.name || "?").charAt(0).toUpperCase()}
                </div>
              </div>
              <div class="list-item-content">
                <div class="list-item-title">${e.employee_name || e.name}</div>
                <div class="list-item-subtitle">${e.designation || ""}</div>
                <div class="list-item-meta">${e.department || ""} \u2022 ${e.cell_number || ""}</div>
              </div>
            </a>
          `).join("")}
        </div>
        ` : '<div class="text-center text-muted p-4">No employees found</div>'}
      </div>
    `;
                                                                      }
                                                                      function open_sidebar() {
                                                                        document.getElementById("sidebar-overlay").setAttribute("aria-hidden", "false");
                                                                        document.getElementById("sidebar").classList.add("open");
                                                                        document.body.style.overflow = "hidden";
                                                                      }
                                                                      function close_sidebar() {
                                                                        document.getElementById("sidebar-overlay").setAttribute("aria-hidden", "true");
                                                                        document.getElementById("sidebar").classList.remove("open");
                                                                        document.body.style.overflow = "";
                                                                      }
                                                                      window.show_screen = v, window.showScreen = v, window.do_logout = k, window.doLogout = k, window.do_login = h, window.doLogin = h, window.switch_attendance_view = x, window.switchAttendanceView = x, window.do_checkin = $, window.doCheckin = $, window.on_history_date_change = S, window.onHistoryDateChange = S, window.set_history_today = E, window.setHistoryToday = E, window.shift_history_date = T, window.shiftHistoryDate = T, window.show_apply_leave = L, window.showApplyLeave = L, window.show_apply_expense = I, window.showApplyExpense = I, window.download_slip = C, window.downloadSlip = C, window.open_sidebar = open_sidebar, window.openSidebar = open_sidebar, window.close_sidebar = close_sidebar, window.closeSidebar = close_sidebar, document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", F) : F();
                                                                      function F() {
                                                                        document.querySelectorAll(".input-password-toggle").forEach((e) => {
                                                                          e.addEventListener("click", function() {
                                                                            let a = this.parentElement.querySelector("input"), n = a.type === "password" ? "text" : "password";
                                                                            a.type = n, this.textContent = n === "password" ? "\u{1F441}" : "\u{1F648}";
                                                                          });
                                                                        });
                                                                        let t = document.getElementById("login-form");
                                                                        t && t.addEventListener("submit", h);
                                                                        let s = document.getElementById("login-pass");
                                                                        s && s.addEventListener("keypress", (e) => {
                                                                          e.key === "Enter" && h(e);
                                                                        }), window.addEventListener("online", () => w(false)), window.addEventListener("offline", () => w(true)), w(!navigator.onLine), document.body.classList.add("ess-page");
                                                                        B() ? (document.getElementById("bottom-nav").style.display = "flex", v("dashboard")) : (document.getElementById("bottom-nav").style.display = "none", v("login"));
                                                                      }
                                                                    })();
                                                                  })();
                                                                })();
                                                              })();
                                                            })();
                                                          })();
                                                        })();
                                                      })();
                                                    })();
                                                  })();
                                                })();
                                              })();
                                            })();
                                          })();
                                        })();
                                      })();
                                    })();
                                  })();
                                })();
                              })();
                            })();
                          })();
                        })();
                      })();
                    })();
                  })();
                })();
              })();
            })();
          })();
        })();
      })();
    })();
  })();
})();
//# sourceMappingURL=kreativ_ess.bundle.js.map
