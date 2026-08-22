/* Kreativ ESS — Employee Self Service PWA (Full Module Version)
 * ---------------------------------------------------------------------------
 * All screens enabled. Access controlled by ESS Page Permission DocType.
 * Admin/System Manager sees everything by default.
 * Other users see only pages assigned by admin.
 * ---------------------------------------------------------------------------
 */

const API = "/api/method/kreativ_ess.api";

const ALL_PAGES = [
	"dashboard", "attendance", "leave", "salary", "holidays", "directory",
	"quotations", "orders", "payments", "expenses",
	"tasks", "issues", "todos", "profile",
];

const PAGE_TITLES = {
	dashboard: "Dashboard",
	attendance: "Attendance",
	leave: "Leave",
	salary: "Salary Slips",
	holidays: "Holidays",
	directory: "Directory",
	quotations: "Quotations",
	orders: "Sales Orders",
	payments: "Payment Entries",
	expenses: "Expense Claims",
	tasks: "Tasks",
	issues: "Issues",
	todos: "To-Dos",
	profile: "Profile",
};

const state = {
	csrf: null,
	employee: null,
	screen: "login",
	historyDate: null,
	attendanceTab: "today",
	allowedPages: ALL_PAGES,
	isAdmin: false,
};

function esc(value) {
	if (value === null || value === undefined) return "";
	return String(value)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

function localDate(d) {
	const dt = d ? new Date(d) : new Date();
	const pad = (n) => String(n).padStart(2, "0");
	return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

function shiftDate(iso, days) {
	const dt = new Date(`${iso}T12:00:00`);
	dt.setDate(dt.getDate() + days);
	return localDate(dt);
}

function money(n) {
	return "\u20B9" + Number(n || 0).toLocaleString("en-IN", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	});
}

function canSee(page) {
	return state.allowedPages.includes(page);
}

// ---------------------------------------------------------------------------
// Transport
// ---------------------------------------------------------------------------

async function call(path, { method = "GET", args = null } = {}) {
	const opts = {
		method,
		credentials: "include",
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
	if (!res.ok) {
		const isLoginAttempt = path === "auth.login";
		if (!isLoginAttempt && (res.status === 401 || res.status === 403)) {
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
	try {
		const msgs = JSON.parse(body._server_messages || "[]");
		if (msgs.length) {
			const first = JSON.parse(msgs[0]);
			return stripTags(first.message || first);
		}
	} catch (e) { /* fall through */ }
	if (typeof body.message === "string" && body.message) {
		return stripTags(body.message);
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
// Chrome
// ---------------------------------------------------------------------------

function toast(message, kind = "info", ms = 4500) {
	const host = document.getElementById("toast-host");
	if (!host) return;
	const el = document.createElement("div");
	el.className = `toast toast--${kind}`;
	el.setAttribute("role", kind === "error" ? "alert" : "status");
	const text = document.createElement("span");
	text.className = "toast__text";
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
	if (!canSee(name)) {
		name = state.employee ? "dashboard" : "login";
	}
	state.screen = name;

	document.querySelectorAll(".screen").forEach((s) => {
		s.classList.toggle("is-active", s.id === `screen-${name}`);
	});

	// Update sidebar active state
	document.querySelectorAll(".sidebar__item").forEach((el) => {
		const on = el.dataset.screen === name;
		el.classList.toggle("is-active", on);
	});

	// Update topbar title
	const titleEl = document.getElementById("topbar-title");
	if (titleEl) titleEl.textContent = PAGE_TITLES[name] || "Kreativ ESS";

	// Show/hide sidebar based on login state
	const sidebar = document.getElementById("sidebar");
	const topbar = document.querySelector(".topbar");
	if (sidebar) sidebar.hidden = (name === "login");
	if (topbar) topbar.hidden = (name === "login");

	// Close sidebar on mobile after navigation
	closeSidebar();

	const loaders = {
		dashboard: loadDashboard,
		attendance: loadAttendance,
		leave: loadLeave,
		salary: loadSalary,
		holidays: loadHolidays,
		directory: loadDirectory,
		quotations: loadQuotations,
		orders: loadOrders,
		payments: loadPayments,
		expenses: loadExpenses,
		tasks: loadTasks,
		issues: loadIssues,
		todos: loadTodos,
		profile: loadProfile,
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
		state.csrf = data.csrf_token;
		state.employee = data;
		state.allowedPages = data.allowed_pages || ALL_PAGES;
		state.isAdmin = data.is_admin || false;
		document.getElementById("login-pass").value = "";
		applyPageAccess();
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
		console.warn("Logout call failed:", err);
	}
	signedOut();
	toast("Signed out", "info");
}

// ---------------------------------------------------------------------------
// Page access control
// ---------------------------------------------------------------------------

function applyPageAccess() {
	// Hide sidebar items for pages the user can't access
	document.querySelectorAll(".sidebar__item").forEach((el) => {
		const page = el.dataset.screen;
		if (page && !canSee(page)) {
			el.hidden = true;
		}
	});
	// Hide section labels if all items in their group are hidden
	document.querySelectorAll(".sidebar__section-label").forEach((label) => {
		let next = label.nextElementSibling;
		let hasVisible = false;
		while (next && !next.classList.contains("sidebar__divider") && !next.classList.contains("sidebar__section-label")) {
			if (!next.hidden) hasVisible = true;
			next = next.nextElementSibling;
		}
		if (!hasVisible) label.hidden = true;
	});
	// Hide empty dividers
	document.querySelectorAll(".sidebar__divider").forEach((div) => {
		const prev = div.previousElementSibling;
		const next = div.nextElementSibling;
		if (next && (next.classList.contains("sidebar__divider") || next.classList.contains("sidebar__section-label"))) {
			div.hidden = true;
		}
	});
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

	const allTiles = [
		["attendance", "Attendance"],
		["leave", "Leave"],
		["salary", "Salary"],
		["holidays", "Holidays"],
		["directory", "Directory"],
		["quotations", "Quotations"],
		["orders", "Orders"],
		["payments", "Payments"],
		["expenses", "Expenses"],
		["tasks", "Tasks"],
		["issues", "Issues"],
		["todos", "To-Dos"],
		["profile", "Profile"],
	];

	const tiles = allTiles.filter(([id]) => canSee(id));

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
			${m.anomalies
				? `<p class="notice notice--warn">${esc(m.anomalies)} punch${m.anomalies === 1 ? "" : "es"} need${m.anomalies === 1 ? "s" : ""} review by HR. These hours are not counted yet.</p>`
				: ""}
		</section>

		<nav class="tiles" aria-label="Sections">
			${tiles.map(([id, label]) => `<button class="tile" data-screen="${esc(id)}">${esc(label)}</button>`).join("")}
		</nav>

		${(d.notices || []).length
			? `<section class="panel">
				<h3 class="panel__title">Notices</h3>
				${d.notices.map((n) => `<article class="notice-item"><h4>${esc(n.title)}</h4><p>${esc(n.message)}</p><time>${esc(n.date)}</time></article>`).join("")}
			</section>`
			: ""}`;

	applyPageAccess();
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
			<button class="tab" role="tab" data-tab="today" aria-selected="${!isHistory}">Today</button>
			<button class="tab" role="tab" data-tab="history" aria-selected="${isHistory}">History</button>
		</div>
		<section class="tabpanel ${isHistory ? "" : "is-active"}" data-panel="today">
			${status.enabled
				? `<button class="btn btn--punch btn--${status.next_action === "IN" ? "in" : "out"}" data-action="punch">${esc(next)}</button>
					<p id="punch-result" class="punch-result" role="status"></p>`
				: `<p class="notice">App check-in is not enabled for you. Use the biometric terminal at your site.</p>`}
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
		const pos = await currentPosition();
		const args = pos ? { latitude: pos.coords.latitude, longitude: pos.coords.longitude } : {};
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
	if (!navigator.geolocation) return Promise.resolve(null);
	return new Promise((resolve) => {
		navigator.geolocation.getCurrentPosition(
			(pos) => resolve(pos), () => resolve(null),
			{ timeout: 8000, maximumAge: 60000, enableHighAccuracy: true }
		);
	});
}

async function loadHistory() {
	setBusy("history-body");
	try {
		const d = await call("attendance.day_punches", { args: { date: state.historyDate } });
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
	el.innerHTML = `<table class="table"><thead><tr><th>Time</th><th>Type</th><th>Source</th></tr></thead><tbody>${d.punches.map((p) => `<tr><td class="table__time">${esc(p.time_display)}</td><td><span class="pill pill--${p.log_type === "IN" ? "in" : "out"}">${esc(p.log_type)}</span></td><td class="table__muted">${esc(p.source)}</td></tr>`).join("")}</tbody></table>`;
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
			${balances.length
				? `<table class="table"><thead><tr><th>Type</th><th>Allocated</th><th>Taken</th><th>Left</th></tr></thead><tbody>${balances.map((b) => `<tr><td>${esc(b.leave_type)}</td><td>${esc(b.allocated)}</td><td>${esc(b.taken)}</td><td class="table__strong">${esc(b.remaining)}</td></tr>`).join("")}</tbody></table>`
				: `<p class="state">No leave allocated for this period.</p>`}
		</section>
		<section class="panel">
			<h3 class="panel__title">Your applications</h3>
			${applications.length
				? applications.map((a) => `<article class="row"><div><h4>${esc(a.leave_type)}</h4><p class="row__meta">${esc(a.from_date)} \u2192 ${esc(a.to_date)} \u00B7 ${esc(a.days)} day${a.days === 1 ? "" : "s"}</p></div><span class="pill pill--${statusKind(a.status)}">${esc(a.status)}</span></article>`).join("")
				: `<p class="state">No leave applications yet.</p>`}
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
	el.innerHTML = slips.map((s) => `<article class="row"><div><h4>${esc(s.period)}</h4><p class="row__meta">${esc(s.payment_days)} of ${esc(s.total_working_days)} days paid</p></div><div class="row__right"><span class="amount">${esc(money(s.net_pay))}</span><a class="btn btn--quiet btn--sm" href="/api/method/kreativ_ess.api.payroll.download_salary_slip?name=${encodeURIComponent(s.name)}">Download</a></div></article>`).join("");
}

// ---------------------------------------------------------------------------
// Holidays
// ---------------------------------------------------------------------------

async function loadHolidays() {
	setBusy("holidays-body");
	try {
		const year = new Date().getFullYear();
		renderHolidays(await call("hr_extra.holiday_list", { args: { year } }), year);
	} catch (err) {
		setFailed("holidays-body", err, "holidays");
	}
}

function renderHolidays(holidays, year) {
	const el = document.getElementById("holidays-body");
	if (!holidays || !holidays.length) {
		el.innerHTML = `<p class="state">No holidays configured for ${year}.</p>`;
		return;
	}
	const upcoming = holidays.filter((h) => new Date(h.date) >= new Date());
	const past = holidays.filter((h) => new Date(h.date) < new Date());
	el.innerHTML = `
		${upcoming.length ? `<section class="panel"><h3 class="panel__title">Upcoming</h3>${upcoming.map((h) => `<article class="row"><div><h4>${esc(h.description || "Holiday")}</h4><p class="row__meta">${esc(h.date)}</p></div><span class="pill pill--${h.is_off ? 'out' : 'in'}">${h.is_off ? "Weekly Off" : "Holiday"}</span></article>`).join("")}</section>` : ""}
		${past.length ? `<section class="panel"><h3 class="panel__title">Past</h3>${past.map((h) => `<article class="row row--muted"><div><h4>${esc(h.description || "Holiday")}</h4><p class="row__meta">${esc(h.date)}</p></div></article>`).join("")}</section>` : ""}`;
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
	el.innerHTML = people.map((p) => `<article class="row"><div class="avatar" aria-hidden="true">${esc((p.name || "?").charAt(0).toUpperCase())}</div><div><h4>${esc(p.name)}</h4><p class="row__meta">${esc([p.designation, p.department].filter(Boolean).join(" \u00B7 "))}</p></div></article>`).join("");
}

// ---------------------------------------------------------------------------
// Quotations
// ---------------------------------------------------------------------------

async function loadQuotations() {
	setBusy("quotations-body");
	try {
		renderList("quotations-body", await call("sales.quotation_list"), {
			title: (r) => r.party,
			meta: (r) => `${r.date} \u00B7 ${r.status}`,
			right: (r) => money(r.amount),
			link: "quotations",
			empty: "No quotations found.",
			module: "quotations",
			moduleLabel: "Quotation",
			createEndpoint: "sales.quotation_create",
			updateEndpoint: "sales.quotation_update",
			detailEndpoint: "sales.quotation_detail",
			formFields: [
				{ name: "party_name", label: "Party Name", type: "text", required: true },
				{ name: "transaction_date", label: "Date", type: "date", required: true },
				{ name: "valid_till", label: "Valid Till", type: "date" },
				{ name: "terms", label: "Terms", type: "textarea" },
			],
		});
	} catch (err) {
		setFailed("quotations-body", err, "quotations");
	}
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

async function loadOrders() {
	setBusy("orders-body");
	try {
		renderList("orders-body", await call("sales.order_list"), {
			title: (r) => r.customer,
			meta: (r) => `${r.date} \u00B7 Delivery: ${r.delivery || "TBD"}`,
			right: (r) => money(r.amount),
			link: "orders",
			empty: "No sales orders found.",
		});
	} catch (err) {
		setFailed("orders-body", err, "orders");
	}
}

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

async function loadPayments() {
	setBusy("payments-body");
	try {
		renderList("payments-body", await call("accounting.payment_list"), {
			title: (r) => r.party,
			meta: (r) => `${r.date} \u00B7 ${r.type}`,
			right: (r) => money(r.amount),
			link: "payments",
			empty: "No payment entries found.",
		});
	} catch (err) {
		setFailed("payments-body", err, "payments");
	}
}

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------

async function loadExpenses() {
	setBusy("expenses-body");
	try {
		renderList("expenses-body", await call("accounting.expense_list"), {
			title: (r) => r.type,
			meta: (r) => `${r.date} \u00B7 ${r.status}`,
			right: (r) => money(r.claimed),
			link: "expenses",
			empty: "No expense claims found.",
		});
	} catch (err) {
		setFailed("expenses-body", err, "expenses");
	}
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

async function loadTasks() {
	setBusy("tasks-body");
	try {
		renderList("tasks-body", await call("projects.task_list"), {
			title: (r) => r.subject,
			meta: (r) => `${r.priority} \u00B7 ${r.project || "No project"}`,
			right: (r) => `<span class="pill pill--${r.status === "Completed" ? "ok" : r.status === "Cancelled" ? "bad" : "wait"}">${esc(r.status)}</span>`,
			link: "tasks",
			empty: "No tasks assigned to you.",
		});
	} catch (err) {
		setFailed("tasks-body", err, "tasks");
	}
}

// ---------------------------------------------------------------------------
// Issues
// ---------------------------------------------------------------------------

async function loadIssues() {
	setBusy("issues-body");
	try {
		renderList("issues-body", await call("projects.issue_list"), {
			title: (r) => r.subject,
			meta: (r) => `${r.priority} \u00B7 ${r.date}`,
			right: (r) => `<span class="pill pill--${r.status === "Closed" ? "ok" : "wait"}">${esc(r.status)}</span>`,
			link: "issues",
			empty: "No issues found.",
		});
	} catch (err) {
		setFailed("issues-body", err, "issues");
	}
}

// ---------------------------------------------------------------------------
// To-Dos
// ---------------------------------------------------------------------------

async function loadTodos() {
	setBusy("todos-body");
	try {
		renderList("todos-body", await call("projects.todo_list"), {
			title: (r) => r.description,
			meta: (r) => `${r.priority} \u00B7 Due: ${r.date || "None"}`,
			right: (r) => `<span class="pill pill--${r.status === "Closed" ? "ok" : "wait"}">${esc(r.status)}</span>`,
			link: "todos",
			empty: "No to-dos found.",
		});
	} catch (err) {
		setFailed("todos-body", err, "todos");
	}
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

async function loadProfile() {
	setBusy("profile-body");
	try {
		renderProfile(await call("hr_extra.profile"));
	} catch (err) {
		setFailed("profile-body", err, "profile");
	}
}

function renderProfile(p) {
	const el = document.getElementById("profile-body");
	el.innerHTML = `
		<section class="hero hero--profile">
			<div class="avatar avatar--lg">${esc((p.employee_name || "?").charAt(0).toUpperCase())}</div>
			<h2 class="hero__name">${esc(p.employee_name)}</h2>
			<p class="hero__status">${esc(p.designation || "")} \u00B7 ${esc(p.department || "")}</p>
		</section>
		<section class="panel">
			<h3 class="panel__title">Personal Information</h3>
			${profileRow("Email", p.email)}
			${profileRow("Phone", p.cell_number)}
			${profileRow("Date of Birth", p.date_of_birth)}
			${profileRow("Gender", p.gender)}
			${profileRow("Blood Group", p.blood_group)}
			${profileRow("Marital Status", p.marital_status)}
		</section>
		<section class="panel">
			<h3 class="panel__title">Employment</h3>
			${profileRow("Employee ID", p.name)}
			${profileRow("Company", p.company)}
			${profileRow("Branch", p.branch)}
			${profileRow("Date of Joining", p.date_of_joining)}
		</section>
		${p.permanent_address ? `<section class="panel"><h3 class="panel__title">Address</h3><p>${esc(p.permanent_address)}</p></section>` : ""}`;
}

function profileRow(label, value) {
	if (!value) return "";
	return `<div class="profile-row"><span class="profile-label">${esc(label)}</span><span class="profile-value">${esc(value)}</span></div>`;
}

// ---------------------------------------------------------------------------
// Generic list renderer
// ---------------------------------------------------------------------------

function renderList(id, items, opts) {
	const el = document.getElementById(id);
	if (!items || !items.length) {
		el.innerHTML = `<p class="state">${esc(opts.empty || "No data found.")}</p>`;
		return;
	}
	
	// Add floating action button for create if module supports it
	let fabHtml = "";
	if (opts.createEndpoint) {
		fabHtml = `<button class="fab" data-action="create-${opts.module}" aria-label="Add new ${opts.moduleLabel}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></button>`;
	}
	
	el.innerHTML = `
		${fabHtml}
		${items.map((r) => `<article class="row" data-detail="${esc(r.name)}"><div style="flex:1;min-width:0"><h4>${esc(typeof opts.title === "function" ? opts.title(r) : r.name)}</h4><p class="row__meta">${typeof opts.meta === "function" ? opts.meta(r) : ""}</p></div><div class="row__right"><span class="amount">${typeof opts.right === "function" ? opts.right(r) : ""}</span><button class="btn btn--icon btn--sm" data-action="edit-${opts.module}" data-name="${esc(r.name)}" aria-label="Edit"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg></button></div></article>`).join("")}`;
	
	// Wire up FAB and edit buttons
	if (opts.createEndpoint) {
		const fab = el.querySelector(`[data-action="create-${opts.module}"]`);
		if (fab) fab.addEventListener("click", () => openCreateModal(opts));
	}
	
	el.querySelectorAll(`[data-action="edit-${opts.module}"]`).forEach(btn => {
		btn.addEventListener("click", (e) => {
			e.stopPropagation();
			openEditModal(opts, btn.dataset.name);
		});
	});
}

// Modal management
function openCreateModal(opts) {
	const modalHtml = buildModal(opts, null);
	document.body.insertAdjacentHTML("beforeend", modalHtml);
	const modal = document.getElementById(`modal-${opts.module}`);
	modal.classList.add("is-open");
	modal.querySelector("form").addEventListener("submit", (e) => handleCreate(opts, e));
}

function openEditModal(opts, name) {
	// Load existing data first
	call(opts.detailEndpoint, { args: { name } }).then(data => {
		const modalHtml = buildModal(opts, data);
		document.body.insertAdjacentHTML("beforeend", modalHtml);
		const modal = document.getElementById(`modal-${opts.module}`);
		modal.classList.add("is-open");
		modal.querySelector("form").addEventListener("submit", (e) => handleEdit(opts, e, name));
	}).catch(err => toast(err.message, "error"));
}

function buildModal(opts, data) {
	const isEdit = data !== null;
	const fields = opts.formFields || [];
	
	const fieldsHtml = fields.map(field => {
		const value = isEdit ? esc(data[field.name] || "") : "";
		const required = field.required ? "required" : "";
		
		if (field.type === "select") {
			const optionsHtml = field.options.map(opt => 
				`<option value="${esc(opt.value)}" ${value === opt.value ? "selected" : ""}>${esc(opt.label)}</option>`
			).join("");
			return `<div class="form-field"><label class="label" for="${field.name}">${esc(field.label)}</label><select id="${field.name}" name="${field.name}" class="field" ${required}>${optionsHtml}</select></div>`;
		}
		
		if (field.type === "textarea") {
			return `<div class="form-field"><label class="label" for="${field.name}">${esc(field.label)}</label><textarea id="${field.name}" name="${field.name}" class="field" rows="${field.rows || 3}" ${required}>${value}</textarea></div>`;
		}
		
		if (field.type === "date") {
			return `<div class="form-field"><label class="label" for="${field.name}">${esc(field.label)}</label><input type="date" id="${field.name}" name="${field.name}" class="field" value="${value}" ${required}></div>`;
		}
		
		if (field.type === "number") {
			return `<div class="form-field"><label class="label" for="${field.name}">${esc(field.label)}</label><input type="number" id="${field.name}" name="${field.name}" class="field" value="${value}" ${field.step ? `step="${field.step}"` : ""} ${required}></div>`;
		}
		
		// Default text input
		return `<div class="form-field"><label class="label" for="${field.name}">${esc(field.label)}</label><input type="text" id="${field.name}" name="${field.name}" class="field" value="${value}" ${required}></div>`;
	}).join("");
	
	return `
		<div class="modal-overlay" id="modal-${opts.module}" data-module="${opts.module}">
			<div class="modal">
				<div class="modal-header">
					<h3>${isEdit ? "Edit" : "Create"} ${opts.moduleLabel}</h3>
					<button class="modal-close" data-action="close-modal" aria-label="Close">&times;</button>
				</div>
				<form class="modal-form" data-name="${isEdit ? esc(data.name) : ""}">
					${fieldsHtml}
					<div class="modal-actions">
						<button type="button" class="btn btn--secondary" data-action="close-modal">Cancel</button>
						<button type="submit" class="btn btn--primary">${isEdit ? "Update" : "Create"}</button>
					</div>
				</form>
			</div>
		</div>
	`;
}

async function handleCreate(opts, e) {
	e.preventDefault();
	const form = e.target;
	const formData = new FormData(form);
	const args = {};
	
	for (const [key, value] of formData.entries()) {
		args[key] = value;
	}
	
	const submitBtn = form.querySelector('button[type="submit"]');
	submitBtn.classList.add("is-busy");
	submitBtn.disabled = true;
	
	try {
		const result = await call(opts.createEndpoint, { method: "POST", args });
		closeModal(opts.module);
		toast(`${opts.moduleLabel} created successfully`, "success");
		// Refresh the list
		const loadFn = window[`load${opts.module.charAt(0).toUpperCase() + opts.module.slice(1)}s`];
		if (loadFn) loadFn();
	} catch (err) {
		toast(err.message, "error");
	} finally {
		submitBtn.classList.remove("is-busy");
		submitBtn.disabled = false;
	}
}

async function handleEdit(opts, e, name) {
	e.preventDefault();
	const form = e.target;
	const formData = new FormData(form);
	const args = { name };
	
	for (const [key, value] of formData.entries()) {
		args[key] = value;
	}
	
	const submitBtn = form.querySelector('button[type="submit"]');
	submitBtn.classList.add("is-busy");
	submitBtn.disabled = true;
	
	try {
		const result = await call(opts.updateEndpoint, { method: "PUT", args });
		closeModal(opts.module);
		toast(`${opts.moduleLabel} updated successfully`, "success");
		const loadFn = window[`load${opts.module.charAt(0).toUpperCase() + opts.module.slice(1)}s`];
		if (loadFn) loadFn();
	} catch (err) {
		toast(err.message, "error");
	} finally {
		submitBtn.classList.remove("is-busy");
		submitBtn.disabled = false;
	}
}

function closeModal(module) {
	const modal = document.getElementById(`modal-${module}`);
	if (modal) {
		modal.classList.remove("is-open");
		setTimeout(() => modal.remove(), 200);
	}
}

// Close modal on overlay click
document.body.addEventListener("click", (e) => {
	if (e.target.classList.contains("modal-overlay")) {
		const module = e.target.dataset.module;
		if (module) closeModal(module);
	}
	if (e.target.classList.contains("modal-close") || e.target.dataset.action === "close-modal") {
		const modal = e.target.closest(".modal-overlay");
		if (modal) closeModal(modal.dataset.module);
	}
});

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------

function openSidebar() {
	const sidebar = document.getElementById("sidebar");
	const overlay = document.getElementById("sidebar-overlay");
	if (sidebar) sidebar.classList.add("is-open");
	if (overlay) overlay.classList.add("is-visible");
}

function closeSidebar() {
	const sidebar = document.getElementById("sidebar");
	const overlay = document.getElementById("sidebar-overlay");
	if (sidebar) sidebar.classList.remove("is-open");
	if (overlay) overlay.classList.remove("is-visible");
}

function wire() {
	document.getElementById("login-form").addEventListener("submit", handleLogin);

	// Sidebar toggle (mobile)
	const toggle = document.getElementById("sidebar-toggle");
	if (toggle) toggle.addEventListener("click", openSidebar);
	const overlay = document.getElementById("sidebar-overlay");
	if (overlay) overlay.addEventListener("click", closeSidebar);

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
				holidays: loadHolidays,
				directory: loadDirectory,
				quotations: loadQuotations,
				orders: loadOrders,
				payments: loadPayments,
				expenses: loadExpenses,
				tasks: loadTasks,
				issues: loadIssues,
				todos: loadTodos,
				profile: loadProfile,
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

	window.addEventListener("online", () => setOffline(false));
	window.addEventListener("offline", () => setOffline(true));
	setOffline(!navigator.onLine);
}

async function boot() {
	wire();
	state.csrf = window.ess_csrf_token || null;
	try {
		const me = await call("auth.whoami");
		state.csrf = me.csrf_token;
		state.employee = me;
		state.allowedPages = me.allowed_pages || ALL_PAGES;
		state.isAdmin = me.is_admin || false;
		applyPageAccess();
		showScreen("dashboard");
	} catch (err) {
		showScreen("login");
	}
	registerServiceWorker();
}

function registerServiceWorker() {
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
