/* Kreativ ESS — Employee Self Service PWA
 * ---------------------------------------------------------------------------
 * Source file. Frappe's bundler compiles this to
 * sites/assets/kreativ_ess/dist/js/kreativ_ess.bundle.<hash>.js and the page
 * loads it via include_script().
 *
 * DO NOT copy the built output back over this file. Doing that repeatedly is
 * what wrapped the previous version in 25 nested IIFEs and destroyed it.
 * There is no separate build.js; `bench build` is the only build step.
 * ---------------------------------------------------------------------------
 */

const API = "/api/method/kreativ_ess.api";

// ---------------------------------------------------------------------------
// Feature gate
//
// Only these screens are reachable. Everything else — Leave, Salary slips,
// Directory — stays built and tested but hidden until check-in/out has been
// through a full month including a night shift and a month boundary.
//
// TO RE-ENABLE: add the name back to this array. Nothing else changes.
// The screens, their loaders, their endpoints and their markup are all still
// here; wire() hides every control pointing at a screen not listed, and
// showScreen() refuses to navigate to one, so a stale link cannot open a
// half-tested screen.
//
// The server endpoints stay whitelisted on purpose. Hiding a button is a UI
// decision, not a security boundary — every endpoint is scoped to the caller's
// own Employee regardless of what the client shows.
// ---------------------------------------------------------------------------
const ENABLED_SCREENS = ["login", "dashboard", "attendance"];

const state = {
	csrf: null,
	employee: null,
	screen: "login",
	historyDate: null,
	attendanceTab: "today",
};

// ---------------------------------------------------------------------------
// Escaping
//
// Every value that reaches innerHTML goes through esc(). Employee names, leave
// types, notice text, device ids and — most sharply — server error strings are
// all attacker-influenceable, and the session cookie is httpOnly precisely so
// that an XSS here cannot become a session takeover. Do not interpolate a raw
// value into a template literal, however safe it looks.
// ---------------------------------------------------------------------------

function esc(value) {
	if (value === null || value === undefined) return "";
	return String(value)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

// ---------------------------------------------------------------------------
// Dates
//
// Never toISOString().split("T")[0]. That is UTC, so in IST (UTC+5:30) any
// moment between 00:00 and 05:30 local returns YESTERDAY — which silently
// shifts a night-shift worker's entire view by a day.
// ---------------------------------------------------------------------------

function localDate(d) {
	const dt = d ? new Date(d) : new Date();
	const pad = (n) => String(n).padStart(2, "0");
	return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

function shiftDate(iso, days) {
	const dt = new Date(`${iso}T12:00:00`); // midday avoids DST edges entirely
	dt.setDate(dt.getDate() + days);
	return localDate(dt);
}

function money(n) {
	return "\u20B9" + Number(n || 0).toLocaleString("en-IN", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	});
}

// ---------------------------------------------------------------------------
// Transport
// ---------------------------------------------------------------------------

async function call(path, { method = "GET", args = null } = {}) {
	const opts = {
		method,
		credentials: "include", // the httpOnly sid cookie is the whole session
		headers: { Accept: "application/json" },
	};

	if (method !== "GET") {
		opts.headers["Content-Type"] = "application/json";
		if (state.csrf) opts.headers["X-Frappe-CSRF-Token"] = state.csrf;
		opts.body = JSON.stringify(args || {});
	}

	let url = `${API}.${path}`;
	if (method === "GET" && args) {
		const qs = new URLSearchParams(
			Object.entries(args).filter(([, v]) => v !== null && v !== undefined)
		);
		if (qs.toString()) url += `?${qs}`;
	}

	const res = await fetch(url, opts);

	// res.ok FIRST. The previous client checked `data.message.exc_type`, which
	// never matches: Frappe puts exc_type at the top level, a 404 has no such
	// key at all, and an HTML error page makes .json() throw. Every failure was
	// therefore returned as if it were data, and screens rendered blank.
	if (!res.ok) {
		if (res.status === 401 || res.status === 403) {
			signedOut();
			throw new Error("Your session ended. Sign in again.");
		}
		let detail = "";
		try {
			const body = await res.json();
			detail = serverMessage(body);
		} catch (e) {
			detail = res.status === 404 ? "That feature is not available yet." : "";
		}
		throw new Error(detail || `Something went wrong (${res.status}).`);
	}

	const body = await res.json();
	return body.message;
}

function serverMessage(body) {
	// frappe.throw() text arrives in _server_messages as a JSON array of JSON
	// strings. Unwrap it so the user reads "Period closed" rather than a stack
	// trace or a raw blob.
	try {
		const msgs = JSON.parse(body._server_messages || "[]");
		if (msgs.length) {
			const first = JSON.parse(msgs[0]);
			return stripTags(first.message || first);
		}
	} catch (e) {
		/* fall through */
	}
	if (typeof body.exception === "string" && body.exception) {
		return body.exception.split(":").slice(1).join(":").trim();
	}
	return "";
}

function stripTags(html) {
	const d = document.createElement("div");
	d.innerHTML = html;
	return d.textContent || "";
}

// ---------------------------------------------------------------------------
// Chrome: toasts, offline banner, screens
// ---------------------------------------------------------------------------

function toast(message, kind = "info", ms = 4500) {
	const host = document.getElementById("toast-host");
	if (!host) return;

	const el = document.createElement("div");
	el.className = `toast toast--${kind}`;
	el.setAttribute("role", kind === "error" ? "alert" : "status");

	const text = document.createElement("span");
	text.className = "toast__text";
	// textContent, not innerHTML: `message` is often a server string.
	text.textContent = message;

	const close = document.createElement("button");
	close.className = "toast__close";
	close.setAttribute("aria-label", "Dismiss");
	close.textContent = "\u00D7";
	close.addEventListener("click", () => el.remove());

	el.append(text, close);
	host.appendChild(el);
	if (ms) setTimeout(() => el.remove(), ms);
}

function setOffline(isOffline) {
	const el = document.getElementById("offline-banner");
	if (el) el.hidden = !isOffline;
}

function showScreen(name) {
	if (!ENABLED_SCREENS.includes(name)) {
		// Not an error the user should see — a disabled screen means we chose
		// not to ship it yet, so fall back rather than showing a dead end.
		name = state.employee ? "dashboard" : "login";
	}
	state.screen = name;

	document.querySelectorAll(".screen").forEach((s) => {
		s.classList.toggle("is-active", s.id === `screen-${name}`);
	});
	document.querySelectorAll("[data-screen]").forEach((b) => {
		const on = b.dataset.screen === name;
		b.classList.toggle("is-active", on);
		if (on) b.setAttribute("aria-current", "page");
		else b.removeAttribute("aria-current");
	});

	const nav = document.getElementById("bottom-nav");
	if (nav) nav.hidden = name === "login";

	const loaders = {
		dashboard: loadDashboard,
		attendance: loadAttendance,
		leave: loadLeave,
		salary: loadSalary,
		directory: loadDirectory,
	};
	if (loaders[name]) loaders[name]();
}

function setBusy(id, label = "Loading\u2026") {
	const el = document.getElementById(id);
	if (el) el.innerHTML = `<p class="state state--busy">${esc(label)}</p>`;
}

function setFailed(id, err, retry) {
	const el = document.getElementById(id);
	if (!el) return;
	el.innerHTML = `
		<div class="state state--failed">
			<p>${esc(err.message || "Could not load this.")}</p>
			<button class="btn btn--quiet" data-retry="${esc(retry)}">Try again</button>
		</div>`;
}

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------

function signedOut() {
	state.employee = null;
	showScreen("login");
}

async function handleLogin(event) {
	event.preventDefault();
	const usr = document.getElementById("login-user").value.trim();
	const pwd = document.getElementById("login-pass").value;
	const errEl = document.getElementById("login-error");
	const btn = event.target.querySelector('button[type="submit"]');

	errEl.textContent = "";
	if (!usr || !pwd) {
		errEl.textContent = "Enter your user ID and password.";
		return;
	}

	btn.classList.add("is-busy");
	btn.disabled = true;
	try {
		const data = await call("auth.login", { method: "POST", args: { usr, pwd } });
		state.csrf = data.csrf_token; // session changed, so the old token is stale
		state.employee = data;
		document.getElementById("login-pass").value = "";
		showScreen("dashboard");
	} catch (err) {
		errEl.textContent = err.message;
	} finally {
		btn.classList.remove("is-busy");
		btn.disabled = false;
	}
}

async function handleLogout() {
	try {
		await call("auth.logout", { method: "POST" });
	} catch (err) {
		// Server-side logout failing shouldn't strand the user on a screen they
		// think is signed out.
		console.warn("Logout call failed:", err);
	}
	signedOut();
	toast("Signed out", "info");
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

async function loadDashboard() {
	setBusy("dashboard-body");
	try {
		const d = await call("dashboard.summary");
		state.employee = Object.assign({}, state.employee, d.employee);
		renderDashboard(d);
	} catch (err) {
		setFailed("dashboard-body", err, "dashboard");
	}
}

function renderDashboard(d) {
	const emp = d.employee || {};
	const m = d.month || {};
	const c = d.checkin || {};

	const punchLine = c.last_log_type
		? `${c.last_log_type === "IN" ? "Checked in" : "Checked out"} at ${esc(c.last_time_display)}`
		: "No punches recorded yet";

	document.getElementById("dashboard-body").innerHTML = `
		<section class="hero">
			<p class="hero__eyebrow">${esc(emp.designation || "Employee")}</p>
			<h2 class="hero__name">${esc(emp.name || "")}</h2>
			<p class="hero__status">${punchLine}</p>
		</section>

		<section class="panel">
			<h3 class="panel__title">${esc(m.label || "This month")}</h3>
			<dl class="figures">
				<div class="figure"><dt>Days worked</dt><dd>${esc(m.days_worked || 0)}</dd></div>
				<div class="figure"><dt>Hours</dt><dd>${esc(m.total_hours || "0:00")}</dd></div>
				<div class="figure"><dt>Overtime</dt><dd>${esc(m.overtime_hours || "0:00")}</dd></div>
			</dl>
			${
				m.anomalies
					? `<p class="notice notice--warn">${esc(m.anomalies)} punch${
							m.anomalies === 1 ? "" : "es"
					  } need${m.anomalies === 1 ? "s" : ""} review by HR. These hours are not counted yet.</p>`
					: ""
			}
		</section>

		<nav class="tiles" aria-label="Sections">
			${[
				["attendance", "Attendance"],
				["salary", "Salary slips"],
				["leave", "Leave"],
				["directory", "Directory"],
			]
				.filter(([id]) => ENABLED_SCREENS.includes(id))
				.map(([id, label]) => `<button class="tile" data-screen="${esc(id)}">${esc(label)}</button>`)
				.join("")}
		</nav>

		${
			(d.notices || []).length
				? `<section class="panel">
					<h3 class="panel__title">Notices</h3>
					${d.notices
						.map(
							(n) => `<article class="notice-item">
								<h4>${esc(n.title)}</h4>
								<p>${esc(n.message)}</p>
								<time>${esc(n.date)}</time>
							</article>`
						)
						.join("")}
				</section>`
				: ""
		}`;

	applyFeatureGate();
}

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------

async function loadAttendance() {
	setBusy("attendance-body");
	try {
		const [status, month] = await Promise.all([
			call("attendance.checkin_status"),
			call("attendance.month_shifts"),
		]);
		renderAttendance(status, month);
		if (state.attendanceTab === "history") loadHistory();
	} catch (err) {
		setFailed("attendance-body", err, "attendance");
	}
}

function renderAttendance(status, month) {
	if (!state.historyDate) state.historyDate = localDate();
	const isHistory = state.attendanceTab === "history";
	const next = status.next_action === "IN" ? "Check in" : "Check out";

	document.getElementById("attendance-body").innerHTML = `
		<div class="tabs" role="tablist">
			<button class="tab" role="tab" data-tab="today"
				aria-selected="${!isHistory}">Today</button>
			<button class="tab" role="tab" data-tab="history"
				aria-selected="${isHistory}">History</button>
		</div>

		<section class="tabpanel ${isHistory ? "" : "is-active"}" data-panel="today">
			${
				status.enabled
					? `<button class="btn btn--punch btn--${status.next_action === "IN" ? "in" : "out"}"
							data-action="punch">${esc(next)}</button>
						<p id="punch-result" class="punch-result" role="status"></p>`
					: `<p class="notice">App check-in is not enabled for you. Use the
						biometric terminal at your site.</p>`
			}
			<dl class="figures figures--wide">
				<div class="figure"><dt>Days worked</dt><dd>${esc(month.days_worked)}</dd></div>
				<div class="figure"><dt>Hours</dt><dd>${esc(month.total_hours)}</dd></div>
				<div class="figure"><dt>Overtime</dt><dd>${esc(month.overtime_hours)}</dd></div>
			</dl>
			<p class="figures__caption">${esc(month.label)}</p>
		</section>

		<section class="tabpanel ${isHistory ? "is-active" : ""}" data-panel="history">
			<div class="daybar">
				<button class="btn btn--quiet" data-day="-1" aria-label="Previous day">\u2039</button>
				<input type="date" id="history-date" class="field" value="${esc(state.historyDate)}">
				<button class="btn btn--quiet" data-day="1" aria-label="Next day">\u203A</button>
			</div>
			<div id="history-body"></div>
		</section>`;
}

function switchTab(tab) {
	state.attendanceTab = tab;
	document.querySelectorAll("[data-tab]").forEach((b) =>
		b.setAttribute("aria-selected", String(b.dataset.tab === tab))
	);
	document.querySelectorAll("[data-panel]").forEach((p) =>
		p.classList.toggle("is-active", p.dataset.panel === tab)
	);
	if (tab === "history") loadHistory();
}

async function doPunch() {
	const out = document.getElementById("punch-result");
	const btn = document.querySelector('[data-action="punch"]');
	out.textContent = "Recording\u2026";
	btn.disabled = true;

	try {
		// Location is best-effort here but validated server-side. If the branch
		// has a geofence configured and no location arrives, the server refuses
		// — the client is not trusted to decide that.
		const pos = await currentPosition();
		const args = pos
			? { latitude: pos.coords.latitude, longitude: pos.coords.longitude }
			: {};
		const r = await call("attendance.checkin", { method: "POST", args });
		out.textContent = `${r.log_type === "IN" ? "Checked in" : "Checked out"} at ${r.time_display}`;
		out.className = "punch-result punch-result--ok";
		loadAttendance();
	} catch (err) {
		out.textContent = err.message;
		out.className = "punch-result punch-result--failed";
	} finally {
		btn.disabled = false;
	}
}

function currentPosition() {
	// Requires a secure context. Over plain http:// on the LAN this never
	// resolves with a position, so the server's geofence check is what actually
	// protects the punch.
	if (!navigator.geolocation) return Promise.resolve(null);
	return new Promise((resolve) => {
		navigator.geolocation.getCurrentPosition(
			(pos) => resolve(pos),
			() => resolve(null),
			{ timeout: 8000, maximumAge: 60000, enableHighAccuracy: true }
		);
	});
}

async function loadHistory() {
	setBusy("history-body");
	try {
		const d = await call("attendance.day_punches", {
			args: { date: state.historyDate },
		});
		renderHistory(d);
	} catch (err) {
		setFailed("history-body", err, "history");
	}
}

function renderHistory(d) {
	const el = document.getElementById("history-body");
	if (!el) return;

	if (!d.punches.length) {
		el.innerHTML = `<p class="state">No punches on ${esc(d.date)}.</p>`;
		return;
	}

	el.innerHTML = `
		<table class="table">
			<thead><tr><th>Time</th><th>Type</th><th>Source</th></tr></thead>
			<tbody>
				${d.punches
					.map(
						(p) => `<tr>
							<td class="table__time">${esc(p.time_display)}</td>
							<td><span class="pill pill--${p.log_type === "IN" ? "in" : "out"}">${esc(p.log_type)}</span></td>
							<td class="table__muted">${esc(p.source)}</td>
						</tr>`
					)
					.join("")}
			</tbody>
		</table>`;
}

// ---------------------------------------------------------------------------
// Leave
// ---------------------------------------------------------------------------

async function loadLeave() {
	setBusy("leave-body");
	try {
		const [summary, apps] = await Promise.all([
			call("dashboard.summary"),
			call("dashboard.leave_applications"),
		]);
		renderLeave(summary.leave || [], apps || []);
	} catch (err) {
		setFailed("leave-body", err, "leave");
	}
}

function renderLeave(balances, applications) {
	document.getElementById("leave-body").innerHTML = `
		<section class="panel">
			<h3 class="panel__title">Balance</h3>
			${
				balances.length
					? `<table class="table">
						<thead><tr><th>Type</th><th>Allocated</th><th>Taken</th><th>Left</th></tr></thead>
						<tbody>${balances
							.map(
								(b) => `<tr>
									<td>${esc(b.leave_type)}</td>
									<td>${esc(b.allocated)}</td>
									<td>${esc(b.taken)}</td>
									<td class="table__strong">${esc(b.remaining)}</td>
								</tr>`
							)
							.join("")}</tbody>
					</table>`
					: `<p class="state">No leave allocated for this period.</p>`
			}
		</section>

		<section class="panel">
			<h3 class="panel__title">Your applications</h3>
			${
				applications.length
					? applications
							.map(
								(a) => `<article class="row">
									<div>
										<h4>${esc(a.leave_type)}</h4>
										<p class="row__meta">${esc(a.from_date)} \u2192 ${esc(a.to_date)} \u00B7 ${esc(a.days)} day${a.days === 1 ? "" : "s"}</p>
									</div>
									<span class="pill pill--${statusKind(a.status)}">${esc(a.status)}</span>
								</article>`
							)
							.join("")
					: `<p class="state">No leave applications yet.</p>`
			}
			<p class="footnote">Apply for leave through your supervisor or the ERPNext desk.
				Applying from this app is not available yet.</p>
		</section>`;
}

function statusKind(status) {
	if (status === "Approved") return "ok";
	if (status === "Rejected") return "bad";
	return "wait";
}

// ---------------------------------------------------------------------------
// Salary
// ---------------------------------------------------------------------------

async function loadSalary() {
	setBusy("salary-body");
	try {
		renderSalary(await call("payroll.salary_slips"));
	} catch (err) {
		setFailed("salary-body", err, "salary");
	}
}

function renderSalary(slips) {
	const el = document.getElementById("salary-body");
	if (!slips || !slips.length) {
		el.innerHTML = `<p class="state">No salary slips yet.</p>`;
		return;
	}
	el.innerHTML = slips
		.map(
			(s) => `<article class="row">
				<div>
					<h4>${esc(s.period)}</h4>
					<p class="row__meta">${esc(s.payment_days)} of ${esc(s.total_working_days)} days paid</p>
				</div>
				<div class="row__right">
					<span class="amount">${esc(money(s.net_pay))}</span>
					<a class="btn btn--quiet btn--sm"
						href="/api/method/kreativ_ess.api.payroll.download_salary_slip?name=${encodeURIComponent(s.name)}">
						Download
					</a>
				</div>
			</article>`
		)
		.join("");
}

// ---------------------------------------------------------------------------
// Directory
// ---------------------------------------------------------------------------

async function loadDirectory() {
	setBusy("directory-body");
	try {
		renderDirectory(await call("dashboard.directory"));
	} catch (err) {
		setFailed("directory-body", err, "directory");
	}
}

function renderDirectory(people) {
	const el = document.getElementById("directory-body");
	if (!people || !people.length) {
		el.innerHTML = `<p class="state">No colleagues found.</p>`;
		return;
	}
	el.innerHTML = people
		.map(
			(p) => `<article class="row">
				<div class="avatar" aria-hidden="true">${esc((p.name || "?").charAt(0).toUpperCase())}</div>
				<div>
					<h4>${esc(p.name)}</h4>
					<p class="row__meta">${esc([p.designation, p.department].filter(Boolean).join(" \u00B7 "))}</p>
				</div>
			</article>`
		)
		.join("");
}

// ---------------------------------------------------------------------------
// Wiring
//
// Event delegation, not inline onclick. Inline handlers required every function
// to be hung on window, and the previous nav highlight selected elements by
// substring-matching their onclick attribute — so [onclick*="checkin"] also
// matched the doCheckin buttons.
// ---------------------------------------------------------------------------

function applyFeatureGate() {
	// Hides the bottom-nav items for screens that aren't shipped yet. Runs once
	// on boot, and again after any render that emits [data-screen] controls.
	document.querySelectorAll("[data-screen]").forEach((el) => {
		el.hidden = !ENABLED_SCREENS.includes(el.dataset.screen);
	});
}

function wire() {
	document.getElementById("login-form").addEventListener("submit", handleLogin);

	document.body.addEventListener("click", (e) => {
		const t = e.target.closest("[data-screen], [data-tab], [data-action], [data-day], [data-retry]");
		if (!t) return;

		if (t.dataset.screen) return showScreen(t.dataset.screen);
		if (t.dataset.tab) return switchTab(t.dataset.tab);
		if (t.dataset.action === "punch") return doPunch();
		if (t.dataset.action === "logout") return handleLogout();
		if (t.dataset.action === "reveal-password") {
			const input = document.getElementById("login-pass");
			input.type = input.type === "password" ? "text" : "password";
			t.setAttribute("aria-pressed", String(input.type === "text"));
			return;
		}
		if (t.dataset.day) {
			state.historyDate = shiftDate(state.historyDate, Number(t.dataset.day));
			document.getElementById("history-date").value = state.historyDate;
			return loadHistory();
		}
		if (t.dataset.retry) {
			const retries = {
				dashboard: loadDashboard,
				attendance: loadAttendance,
				history: loadHistory,
				leave: loadLeave,
				salary: loadSalary,
				directory: loadDirectory,
			};
			return (retries[t.dataset.retry] || (() => {}))();
		}
	});

	document.body.addEventListener("change", (e) => {
		if (e.target.id === "history-date") {
			state.historyDate = e.target.value;
			loadHistory();
		}
	});

	applyFeatureGate();

	window.addEventListener("online", () => setOffline(false));
	window.addEventListener("offline", () => setOffline(true));
	setOffline(!navigator.onLine);
}

async function boot() {
	wire();
	state.csrf = window.ess_csrf_token || null;

	// Validate the session instead of trusting stored state. The old client
	// read localStorage and jumped straight to the dashboard, so an expired
	// session produced a wall of empty panels with no way back to login.
	try {
		const me = await call("auth.whoami");
		state.csrf = me.csrf_token;
		state.employee = me;
		showScreen("dashboard");
	} catch (err) {
		showScreen("login");
	}

	registerServiceWorker();
}

function registerServiceWorker() {
	// HTTPS only. Over plain http:// the registration is rejected, and so is
	// geolocation — both silently.
	if (!("serviceWorker" in navigator)) return;
	if (location.protocol !== "https:" && location.hostname !== "localhost") return;

	navigator.serviceWorker
		.register("/assets/kreativ_ess/sw.js", { scope: "/ess/" })
		.catch((e) => console.warn("[ESS] service worker not registered:", e));
}

if (document.readyState === "loading") {
	document.addEventListener("DOMContentLoaded", boot);
} else {
	boot();
}
