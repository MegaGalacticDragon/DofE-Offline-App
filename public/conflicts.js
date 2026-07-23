function getAuthHeaders() {
    const user = JSON.parse(localStorage.getItem("currentUser"));

    return {
        "Content-Type": "application/json",
        "Authorization": user && user.token ? `Bearer ${user.token}` : ""
    };
}

function checkManagerAccess() {
    const user = JSON.parse(localStorage.getItem("currentUser"));

    if (!user) {
        window.location.href = "index.html";
        return false;
    }

    if (user.role !== "manager" && user.role !== "admin") {
        document.getElementById("conflictList").innerHTML =
            "<p class='error'>Access denied. Only managers and admins can view conflicts.</p>";
        return false;
    }

    return true;
}

async function loadConflicts() {
    const container = document.getElementById("conflictList");
    if (!container) return;

    try {
        const response = await fetch("/api/conflicts", {
            headers: getAuthHeaders()
        });
        if (!response.ok) {
            container.innerHTML = "<p class='error'>Access denied or unable to load conflicts.</p>";
            return;
        }
        const conflicts = await response.json();

        if (conflicts.length === 0) {
            container.innerHTML = "<p>No conflicts detected.</p>";
            return;
        }

        container.innerHTML = conflicts.map(conflict => `
        <div class="card">
          <h3>${conflict.type.toUpperCase()} Conflict</h3>
          <p><strong>Participant ID:</strong> ${conflict.participantId}</p>
          <p><strong>Session:</strong> ${conflict.sessionName}</p>
          <p><strong>Offline value:</strong> ${conflict.offlineStatus}</p>
          <p><strong>Server value:</strong> ${conflict.serverStatus}</p>
          <p><strong>Status:</strong> ${conflict.status || "Open"}</p>
          <p><strong>Resolution:</strong> ${conflict.resolution || "Not resolved yet"}</p>
          <p><strong>Created by:</strong> ${conflict.createdBy}</p>
          <p><strong>Detected at:</strong> ${new Date(conflict.detectedAt).toLocaleString()}</p>
  
          ${(conflict.status || "Open") === "Open" ? `
            <button 
              type="button"
              class="resolve-conflict-btn"
              data-id="${conflict.id}"
              data-resolution="Keep server value">
              Keep Server Value
            </button>
  
            <button 
              type="button"
              class="resolve-conflict-btn"
              data-id="${conflict.id}"
              data-resolution="Accept offline value">
              Accept Offline Value
            </button>
          ` : `
            <p class="success">This conflict has been resolved.</p>
          `}
        </div>
      `).join("");

        attachConflictButtonEvents();

    } catch (error) {
        container.innerHTML = "<p>Could not load conflicts.</p>";
    }
}

function attachConflictButtonEvents() {
    const buttons = document.querySelectorAll(".resolve-conflict-btn");

    buttons.forEach(button => {
        button.addEventListener("click", async () => {
            const id = button.dataset.id;
            const resolution = button.dataset.resolution;

            await resolveConflict(id, resolution);
        });
    });
}

async function resolveConflict(id, resolution) {
    const user = JSON.parse(localStorage.getItem("currentUser"));

    if (!user) {
        window.location.href = "index.html";
        return;
    }

    const confirmed = confirm(`Resolve this conflict as: ${resolution}?`);

    if (!confirmed) return;

    try {
        const response = await fetch(`/api/conflicts/${id}/resolve`, {
            method: "PUT",
            headers: getAuthHeaders(),
            body: JSON.stringify({
                resolution,
                resolvedBy: user.email
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            alert(errorData.message || "Could not resolve conflict.");
            return;
        }

        alert("Conflict resolved.");
        await loadConflicts();

    } catch (error) {
        alert("Connection failed. Conflict was not resolved.");
    }
}

if (checkManagerAccess()) {
    loadConflicts();
}