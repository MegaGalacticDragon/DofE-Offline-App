const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const email = document.getElementById("email").value;
        const password = document.getElementById("password").value;
        const message = document.getElementById("message");

        try {
            const response = await fetch("/api/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ email, password })
            });

            if (!response.ok) {
                message.textContent = "Login failed. Check your email and password.";
                message.className = "error";
                return;
            }

            const user = await response.json();
            localStorage.setItem("currentUser", JSON.stringify(user));

            window.location.href = "dashboard.html";
        } catch (error) {
            message.textContent = "Server connection failed.";
            message.className = "error";
        }
    });
}

function renderParticipants(participants, container, offlineMode = false) {
    const notice = offlineMode
        ? `<p class="offline-warning" style="display:block;">
          Showing cached participant records because you are offline.
        </p>`
        : "";

    container.innerHTML = notice + participants.map(p => `
      <div class="card">
        <h3>${p.name}</h3>
        <p><strong>Level:</strong> ${p.level}</p>
        <p><strong>Volunteering:</strong> ${p.volunteering}</p>
        <p><strong>Physical:</strong> ${p.physical}</p>
        <p><strong>Skills:</strong> ${p.skills}</p>
        <p><strong>Expedition:</strong> ${p.expedition}</p>
        <p><strong>Residential:</strong> ${p.residential}</p>
      </div>
    `).join("");
}

async function loadParticipants() {
    const container = document.getElementById("participants");
    if (!container) return;

    const cachedParticipants = localStorage.getItem("participantsCache");

    try {
        const response = await fetch("/api/participants");

        if (!response.ok) {
            throw new Error("Could not fetch participants");
        }

        const participants = await response.json();

        localStorage.setItem("participantsCache", JSON.stringify({
            savedAt: new Date().toISOString(),
            data: participants
        }));

        renderParticipants(participants, container, false);
    } catch (error) {
        if (cachedParticipants) {
            const cached = JSON.parse(cachedParticipants);
            renderParticipants(cached.data, container, true);
        } else {
            container.innerHTML = `
          <p class="error">
            Could not load participants. Open this page once while online so participant records can be cached.
          </p>
        `;
        }
    }
}


function showCurrentUser() {
    const userInfo = document.getElementById("userInfo");
    if (!userInfo) return;

    const user = JSON.parse(localStorage.getItem("currentUser"));

    if (!user) {
        window.location.href = "index.html";
        return;
    }

    userInfo.textContent = `${user.name} (${user.role})`;
}

function logout() {
    localStorage.removeItem("currentUser");
}

function showOfflineMessage() {
    const msg = document.getElementById("offlineMessage");
    if (!msg) return;

    msg.style.display = navigator.onLine ? "none" : "block";
}

async function loadAuditLogs() {
    const container = document.getElementById("auditLogs");
    if (!container) return;

    try {
        const response = await fetch("/api/audit-logs", {
            headers: getAuthHeaders()
        });
        const logs = await response.json();

        if (logs.length === 0) {
            container.innerHTML = "<p>No audit logs yet.</p>";
            return;
        }

        const latestLogs = logs.slice(-10).reverse();

        container.innerHTML = latestLogs.map(log => `
            <div class="card">
                <p><strong>Action:</strong> ${log.action}</p>
                <p><strong>User:</strong> ${log.user}</p>
                <p><strong>Time:</strong> ${new Date(log.timestamp).toLocaleString()}</p>
            </div>
        `).join("");
    } catch (error) {
        container.innerHTML = "<p>Audit logs are only available to managers/admins.</p>";
    }
}

window.addEventListener("online", showOfflineMessage);
window.addEventListener("offline", showOfflineMessage);

showCurrentUser();
loadParticipants();
loadAuditLogs();
showOfflineMessage();

if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/service-worker.js")
        .then(() => console.log("Service worker registered"))
        .catch(error => console.log("Service worker failed", error));
}

function getAuthHeaders() {
    const user = JSON.parse(localStorage.getItem("currentUser"));

    return {
        "Content-Type": "application/json",
        "Authorization": user && user.token ? `Bearer ${user.token}` : ""
    };
}


function applyRoleBasedNavigation() {
    const user = JSON.parse(localStorage.getItem("currentUser"));

    const managerLinks = document.querySelectorAll(".manager-only");
    const adminLinks = document.querySelectorAll(".admin-only");

    if (!user) return;

    if (user.role !== "manager" && user.role !== "admin") {
        managerLinks.forEach(link => {
            link.style.display = "none";
        });
    }

    if (user.role !== "admin") {
        adminLinks.forEach(link => {
            link.style.display = "none";
        });
    }
}

applyRoleBasedNavigation();

async function updateDashboardCounts() {
    const participantCount = document.getElementById("participantCount");
    const pendingSyncCount = document.getElementById("pendingSyncCount");
    const conflictCount = document.getElementById("conflictCount");

    // Only run on dashboard page
    if (!participantCount && !pendingSyncCount && !conflictCount) return;

    // 1. Total participants
    try {
        const response = await fetch("/api/participants");
        const participants = await response.json();

        if (participantCount) {
            participantCount.textContent = participants.length;
        }
    } catch (error) {
        const cachedParticipants = localStorage.getItem("participantsCache");

        if (cachedParticipants && participantCount) {
            const cached = JSON.parse(cachedParticipants);
            participantCount.textContent = cached.data.length;
        }
    }

    // 2. Pending offline records from IndexedDB
    try {
        if (typeof getPendingRecords === "function" && pendingSyncCount) {
            const pendingRecords = await getPendingRecords();
            pendingSyncCount.textContent = pendingRecords.length;
        }
    } catch (error) {
        if (pendingSyncCount) {
            pendingSyncCount.textContent = "0";
        }
    }

    // 3. Open conflicts, manager/admin only
    try {
        const user = JSON.parse(localStorage.getItem("currentUser"));

        if (!user || !user.token || (user.role !== "manager" && user.role !== "admin")) {
            if (conflictCount) {
                conflictCount.textContent = "Manager only";
            }
            return;
        }

        const response = await fetch("/api/conflicts", {
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${user.token}`
            }
        });

        if (!response.ok) {
            if (conflictCount) {
                conflictCount.textContent = "Manager only";
            }
            return;
        }

        const conflicts = await response.json();
        const openConflicts = conflicts.filter(conflict => conflict.status === "Open");

        if (conflictCount) {
            conflictCount.textContent = openConflicts.length;
        }
    } catch (error) {
        if (conflictCount) {
            conflictCount.textContent = "0";
        }
    }
}

updateDashboardCounts();


async function updateConnectionStatusBadge() {
    const badge = document.getElementById("connectionStatusBadge");
    if (!badge) return;

    let pendingCount = 0;

    try {
        if (typeof getPendingRecords === "function") {
            const pendingRecords = await getPendingRecords();
            pendingCount = pendingRecords.length;
        }
    } catch (error) {
        pendingCount = 0;
    }

    if (!navigator.onLine) {
        badge.textContent = "Offline";
        badge.className = "status-badge status-offline";
        return;
    }

    if (pendingCount > 0) {
        badge.textContent = `Online - ${pendingCount} pending sync`;
        badge.className = "status-badge status-pending";
        return;
    }

    badge.textContent = "Online";
    badge.className = "status-badge status-online";
}

function applyDashboardRoleRules() {
    const user = JSON.parse(localStorage.getItem("currentUser"));
    const auditSection = document.getElementById("auditSection");

    if (!auditSection || !user) return;

    if (user.role !== "manager" && user.role !== "admin") {
        auditSection.classList.add("manager-only-section-hidden");
    }
}

async function loadReadinessRiskSummary() {
    const container = document.getElementById("readinessRiskSummary");
    if (!container) return;

    try {
        const response = await fetch("/api/readiness");
        const records = await response.json();

        const riskItems = records.map(record => {
            const missingTasks = [];

            if (record.kitCheck !== "Complete") {
                missingTasks.push("Kit check");
            }

            if (record.navigationTraining !== "Complete") {
                missingTasks.push("Navigation training");
            }

            if (record.routePlanning !== "Complete") {
                missingTasks.push("Route planning");
            }

            if (record.emergencyContactCheck !== "Complete") {
                missingTasks.push("Emergency contact check");
            }

            if (record.consentStatus !== "Complete") {
                missingTasks.push("Consent status");
            }

            if (record.level === "Gold" && record.residential !== "Complete") {
                missingTasks.push("Gold Residential");
            }

            return {
                participantName: record.participantName,
                level: record.level,
                missingTasks
            };
        }).filter(item => item.missingTasks.length > 0);

        if (riskItems.length === 0) {
            container.innerHTML = "<p class='success'>All participants are currently marked as ready.</p>";
            return;
        }

        container.innerHTML = riskItems.map(item => `
            <div class="risk-item">
                <h3>${item.participantName} - ${item.level}</h3>
                <p><strong>Incomplete tasks:</strong> ${item.missingTasks.join(", ")}</p>
            </div>
        `).join("");

    } catch (error) {
        container.innerHTML = "<p>Could not load readiness risk summary.</p>";
    }
}

window.addEventListener("online", updateConnectionStatusBadge);
window.addEventListener("offline", updateConnectionStatusBadge);

updateConnectionStatusBadge();
applyDashboardRoleRules();
loadReadinessRiskSummary();

setInterval(() => {
    updateConnectionStatusBadge();
    updateDashboardCounts();
}, 5000);