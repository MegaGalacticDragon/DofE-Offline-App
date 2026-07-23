async function loadReadiness() {
    const container = document.getElementById("readinessList");
    if (!container) return;

    try {
        const response = await fetch("/api/readiness");
        const readinessRecords = await response.json();

        container.innerHTML = readinessRecords.map(record => `
        <div class="card">
          <h3>${record.participantName} - ${record.level}</h3>
  
          <form class="readinessForm" data-id="${record.id}">
            <label>Kit check</label>
            <select name="kitCheck">
              ${statusOptions(record.kitCheck)}
            </select>
  
            <label>Navigation training</label>
            <select name="navigationTraining">
              ${statusOptions(record.navigationTraining)}
            </select>
  
            <label>Route planning</label>
            <select name="routePlanning">
              ${statusOptions(record.routePlanning)}
            </select>
  
            <label>Emergency contact check</label>
            <select name="emergencyContactCheck">
              ${statusOptions(record.emergencyContactCheck)}
            </select>
  
            <label>Consent status</label>
            <select name="consentStatus">
              ${statusOptions(record.consentStatus)}
            </select>
  
            <label>Residential</label>
            <select name="residential">
              ${residentialOptions(record.residential)}
            </select>
  
            <button type="submit">Update Readiness</button>
            <p class="readinessMessage"></p>
          </form>
        </div>
      `).join("");

        attachReadinessFormEvents();
    } catch (error) {
        container.innerHTML = "<p>Could not load readiness records.</p>";
    }
}

function statusOptions(selected) {
    const options = ["Not started", "In progress", "Complete"];

    return options.map(option => `
      <option value="${option}" ${option === selected ? "selected" : ""}>
        ${option}
      </option>
    `).join("");
}

function residentialOptions(selected) {
    const options = ["Not applicable", "Not started", "In progress", "Complete"];

    return options.map(option => `
      <option value="${option}" ${option === selected ? "selected" : ""}>
        ${option}
      </option>
    `).join("");
}

function attachReadinessFormEvents() {
    const forms = document.querySelectorAll(".readinessForm");

    forms.forEach(form => {
        form.addEventListener("submit", async (e) => {
            e.preventDefault();

            const user = JSON.parse(localStorage.getItem("currentUser"));
            const id = form.dataset.id;
            const message = form.querySelector(".readinessMessage");

            if (!navigator.onLine) {
                message.textContent = "Readiness updates currently require internet in this prototype.";
                message.className = "readinessMessage error";
                return;
            }

            const data = {
                kitCheck: form.kitCheck.value,
                navigationTraining: form.navigationTraining.value,
                routePlanning: form.routePlanning.value,
                emergencyContactCheck: form.emergencyContactCheck.value,
                consentStatus: form.consentStatus.value,
                residential: form.residential.value,
                updatedBy: user ? user.email : "unknown"
            };

            try {
                const response = await fetch(`/api/readiness/${id}`, {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(data)
                });

                if (response.ok) {
                    message.textContent = "Readiness updated.";
                    message.className = "readinessMessage success";
                } else {
                    message.textContent = "Could not update readiness.";
                    message.className = "readinessMessage error";
                }
            } catch (error) {
                message.textContent = "Connection failed.";
                message.className = "readinessMessage error";
            }
        });
    });
}

loadReadiness();