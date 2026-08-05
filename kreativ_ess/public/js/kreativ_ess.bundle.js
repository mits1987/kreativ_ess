// Kreativ ESS — Progressive Web App
// Calls existing employee_self_service API endpoints

const API_BASE = window.location.origin + "/api/method/employee_self_service.mobile.v1";
let AUTH_TOKEN = null;
let EMPLOYEE_ID = null;
let USER_ID = null;
let DASHBOARD = null;

// ============================================================================
// API HELPERS
// ============================================================================

async function api_call(method, args = {}, allow_guest = false) {
    const url = `${API_BASE}.${method}`;
    const opts = {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "X-Frappe-CSRF-Token": frappe.csrf_token || "",
        },
    };
    if (!allow_guest && AUTH_TOKEN) {
        opts.headers["Authorization"] = `token ${AUTH_TOKEN}`;
    }
    opts.body = JSON.stringify(args);
    const res = await fetch(url, opts);
    const data = await res.json();
    if (data.message && data.message.exc_type) {
        throw new Error(data.message.exc || "API Error");
    }
    return data.message || data;
}

// ============================================================================
// AUTH
// ============================================================================

async function do_login(username, password) {
    const data = await api_call("login", { usr: username, pwd: password }, true);
    AUTH_TOKEN = data.key_details;
    EMPLOYEE_ID = data.employee_id;
    USER_ID = data.user;
    localStorage.setItem("ess_token", AUTH_TOKEN);
    localStorage.setItem("ess_employee", EMPLOYEE_ID);
    localStorage.setItem("ess_user", USER_ID);
    return data;
}

function do_logout() {
    AUTH_TOKEN = null;
    EMPLOYEE_ID = null;
    USER_ID = null;
    localStorage.removeItem("ess_token");
    localStorage.removeItem("ess_employee");
    localStorage.removeItem("ess_user");
    show_screen("login");
}

function check_session() {
    const token = localStorage.getItem("ess_token");
    const emp = localStorage.getItem("ess_employee");
    const user = localStorage.getItem("ess_user");
    if (token && emp) {
        AUTH_TOKEN = token;
        EMPLOYEE_ID = emp;
        USER_ID = user;
        return true;
    }
    return false;
}

// ============================================================================
// SCREENS
// ============================================================================

function show_screen(name) {
    document.querySelectorAll(".ess-screen").forEach(s => s.style.display = "none");
    const screen = document.getElementById(`screen-${name}`);
    if (screen) screen.style.display = "block";

    if (name === "dashboard") load_dashboard();
    if (name === "attendance") load_attendance();
    if (name === "leave") load_leave();
    if (name === "expense") load_expense();
    if (name === "salary") load_salary();
    if (name === "tasks") load_tasks();
}

// ============================================================================
// DASHBOARD
// ============================================================================

async function load_dashboard() {
    try {
        DASHBOARD = await api_call("get_dashboard");
        render_dashboard(DASHBOARD);
    } catch (e) {
        console.error("Dashboard error:", e);
    }
}

function render_dashboard(d) {
    const el = document.getElementById("dashboard-content");
    el.innerHTML = `
        <div class="ess-welcome">
            <h2>Welcome, ${d.company || "Employee"}</h2>
            <p>Last punch: ${d.last_log_type || "None"} ${d.last_log_time ? "at " + d.last_log_time : ""}</p>
        </div>
        <div class="ess-cards">
            <div class="ess-card ess-card-green" onclick="show_screen('attendance')">
                <div class="ess-card-icon">📍</div>
                <div class="ess-card-title">Attendance</div>
                <div class="ess-card-sub">Check In / Out</div>
            </div>
            <div class="ess-card ess-card-blue" onclick="show_screen('leave')">
                <div class="ess-card-icon">📅</div>
                <div class="ess-card-title">Leave</div>
                <div class="ess-card-sub">Apply & Status</div>
            </div>
            <div class="ess-card ess-card-orange" onclick="show_screen('expense')">
                <div class="ess-card-icon">💰</div>
                <div class="ess-card-title">Expense</div>
                <div class="ess-card-sub">Claims & Advances</div>
            </div>
            <div class="ess-card ess-card-purple" onclick="show_screen('salary')">
                <div class="ess-card-icon">📄</div>
                <div class="ess-card-title">Salary Slip</div>
                <div class="ess-card-sub">View & Download</div>
            </div>
            <div class="ess-card ess-card-teal" onclick="show_screen('tasks')">
                <div class="ess-card-icon">✅</div>
                <div class="ess-card-title">Tasks</div>
                <div class="ess-card-sub">My Tasks</div>
            </div>
            <div class="ess-card ess-card-red" onclick="show_screen('directory')">
                <div class="ess-card-icon">👥</div>
                <div class="ess-card-title">Directory</div>
                <div class="ess-card-sub">Colleagues</div>
            </div>
        </div>
        ${d.notice_board && d.notice_board.length ? `
        <div class="ess-section">
            <h3>Notice Board</h3>
            ${d.notice_board.map(n => `
                <div class="ess-notice">
                    <strong>${n.subject || "Notice"}</strong>
                    <p>${n.content || ""}</p>
                    <small>${n.published_on || ""}</small>
                </div>
            `).join("")}
        </div>
        ` : ""}
    `;
}

// ============================================================================
// ATTENDANCE
// ============================================================================

async function load_attendance() {
    try {
        const data = await api_call("get_attendance_details_dashboard");
        render_attendance(data);
    } catch (e) {
        console.error("Attendance error:", e);
    }
}

function render_attendance(data) {
    const el = document.getElementById("attendance-content");
    const monthNames = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const now = new Date();

    el.innerHTML = `
        <div class="ess-section">
            <h3>Check In / Out</h3>
            <div class="ess-checkin-area">
                <button class="ess-btn ess-btn-large ess-btn-green" onclick="do_checkin('IN')">
                    🟢 CHECK IN
                </button>
                <button class="ess-btn ess-btn-large ess-btn-red" onclick="do_checkin('OUT')">
                    🔴 CHECK OUT
                </button>
            </div>
            <div id="checkin-status"></div>
        </div>
        <div class="ess-section">
            <h3>This Month: ${monthNames[now.getMonth()]} ${now.getFullYear()}</h3>
            <div class="ess-stats">
                <div class="ess-stat"><span class="ess-stat-num">${data.total_days || 0}</span><span>Total Days</span></div>
                <div class="ess-stat"><span class="ess-stat-num">${data.present || 0}</span><span>Present</span></div>
                <div class="ess-stat"><span class="ess-stat-num">${data.absent || 0}</span><span>Absent</span></div>
                <div class="ess-stat"><span class="ess-stat-num">${data.late || 0}</span><span>Late</span></div>
            </div>
        </div>
    `;
}

async function do_checkin(log_type) {
    const status_el = document.getElementById("checkin-status");
    status_el.innerHTML = '<div class="ess-loading">Processing...</div>';

    try {
        // Get location if available
        let location = null;
        if (navigator.geolocation) {
            try {
                const pos = await new Promise((resolve, reject) => {
                    navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
                });
                location = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
            } catch (e) {
                console.log("Location not available");
            }
        }

        // Get image if camera available
        let image = null;
        // Skip image for now — will add camera capture later

        const args = {
            log_type: log_type,
            time: new Date().toISOString().replace("T", " ").slice(0, 19),
        };
        if (location) {
            args.latitude = location.latitude;
            args.longitude = location.longitude;
        }

        const result = await api_call("create_employee_log", args);
        status_el.innerHTML = `<div class="ess-success">✅ ${log_type} recorded at ${new Date().toLocaleTimeString()}</div>`;
    } catch (e) {
        status_el.innerHTML = `<div class="ess-error">❌ ${e.message}</div>`;
    }
}

// ============================================================================
// LEAVE
// ============================================================================

async function load_leave() {
    try {
        const [balance, applications] = await Promise.all([
            api_call("get_leave_balance_dashboard"),
            api_call("get_leave_application_list"),
        ]);
        render_leave(balance, applications);
    } catch (e) {
        console.error("Leave error:", e);
    }
}

function render_leave(balance, applications) {
    const el = document.getElementById("leave-content");
    let balance_html = "";
    if (balance && balance.length) {
        balance_html = balance.map(b => `
            <div class="ess-leave-balance">
                <span>${b.leave_type || b.name}</span>
                <span class="ess-badge ess-badge-green">${b.total_allocated || 0}</span>
                <span class="ess-badge ess-badge-red">${b.leaves_taken || 0}</span>
                <span class="ess-badge ess-badge-blue">${b.remaining || 0}</span>
            </div>
        `).join("");
    }

    let apps_html = "";
    if (applications && applications.length) {
        apps_html = applications.map(a => `
            <div class="ess-leave-item">
                <strong>${a.leave_type}</strong> — ${a.from_date} to ${a.to_date}
                <span class="ess-badge ess-badge-${a.status === 'Approved' ? 'green' : a.status === 'Rejected' ? 'red' : 'orange'}">${a.status}</span>
            </div>
        `).join("");
    }

    el.innerHTML = `
        <div class="ess-section">
            <h3>Leave Balance</h3>
            <div class="ess-leave-header">
                <span>Type</span><span>Allocated</span><span>Taken</span><span>Remaining</span>
            </div>
            ${balance_html || "<p>No leave data</p>"}
        </div>
        <div class="ess-section">
            <h3>My Applications</h3>
            ${apps_html || "<p>No applications</p>"}
            <button class="ess-btn ess-btn-blue" onclick="show_apply_leave()">+ Apply Leave</button>
        </div>
    `;
}

// ============================================================================
// EXPENSE
// ============================================================================

async function load_expense() {
    try {
        const data = await api_call("get_expense_list");
        render_expense(data);
    } catch (e) {
        console.error("Expense error:", e);
    }
}

function render_expense(data) {
    const el = document.getElementById("expense-content");
    let html = "";
    if (data && data.length) {
        html = data.map(e => `
            <div class="ess-expense-item">
                <strong>${e.expense_type || e.name}</strong>
                <span>${e.total_amount || e.sanctioned_amount || 0}</span>
                <span class="ess-badge ess-badge-${e.status === 'Approved' ? 'green' : e.status === 'Rejected' ? 'red' : 'orange'}">${e.status}</span>
                <small>${e.posting_date || ""}</small>
            </div>
        `).join("");
    }

    el.innerHTML = `
        <div class="ess-section">
            <h3>Expense Claims</h3>
            ${html || "<p>No expenses</p>"}
            <button class="ess-btn ess-btn-blue" onclick="show_apply_expense()">+ New Expense</button>
        </div>
    `;
}

// ============================================================================
// SALARY SLIP
// ============================================================================

async function load_salary() {
    try {
        const data = await api_call("get_salary_sllip");
        render_salary(data);
    } catch (e) {
        console.error("Salary error:", e);
    }
}

function render_salary(data) {
    const el = document.getElementById("salary-content");
    let html = "";
    if (data && data.length) {
        html = data.map(s => `
            <div class="ess-salary-item">
                <strong>${s.month || s.name}</strong>
                <span>₹${s.net_pay || s.total_deduction || 0}</span>
                <button class="ess-btn ess-btn-sm" onclick="download_slip('${s.name}')">📥 Download</button>
            </div>
        `).join("");
    }

    el.innerHTML = `
        <div class="ess-section">
            <h3>Salary Slips</h3>
            ${html || "<p>No salary slips</p>"}
        </div>
    `;
}

async function download_slip(ss_id) {
    try {
        const data = await api_call("download_salary_slip", { ss_id });
        if (data && data.file_url) {
            window.open(data.file_url, "_blank");
        }
    } catch (e) {
        alert("Download failed: " + e.message);
    }
}

// ============================================================================
// TASKS
// ============================================================================

async function load_tasks() {
    try {
        const data = await api_call("get_task_list");
        render_tasks(data);
    } catch (e) {
        console.error("Tasks error:", e);
    }
}

function render_tasks(data) {
    const el = document.getElementById("tasks-content");
    let html = "";
    if (data && data.length) {
        html = data.map(t => `
            <div class="ess-task-item">
                <strong>${t.subject || t.name}</strong>
                <span class="ess-badge ess-badge-${t.status === 'Completed' ? 'green' : 'orange'}">${t.status}</span>
                <small>${t.exp_end_date || ""}</small>
            </div>
        `).join("");
    }

    el.innerHTML = `
        <div class="ess-section">
            <h3>My Tasks</h3>
            ${html || "<p>No tasks</p>"}
        </div>
    `;
}

// ============================================================================
// INIT
// ============================================================================

document.addEventListener("DOMContentLoaded", function() {
    if (check_session()) {
        show_screen("dashboard");
    } else {
        show_screen("login");
    }
});
