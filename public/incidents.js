const incidentForm = document.getElementById("incidentForm");

if (incidentForm) {
    incidentForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const user = JSON.parse(localStorage.getItem("currentUser"));
        const message = document.getElementById("incidentMessage");

        if (!user) {
            window.location.href = "index.html";
            return;
        }

        const record = {
            type: "incident",
            participantId: Number(document.getElementById("participantId").value),
            title: document.getElementById("title").value,
            description: document.getElementById("description").value,
            followUpRequired: document.getElementById("followUpRequired").value,
            createdBy: user.email
        };

        if (!navigator.onLine) {
            await saveOfflineRecord(record);
            message.textContent = "Incident saved offline. It will sync when internet returns.";
            message.className = "success";
            incidentForm.reset();
            return;
        }

        try {
            const response = await fetch("/api/incidents", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(record)
            });

            if (response.ok) {
                message.textContent = "Incident saved online.";
                message.className = "success";
                incidentForm.reset();
            } else {
                message.textContent = "Could not save incident.";
                message.className = "error";
            }
        } catch (error) {
            await saveOfflineRecord(record);
            message.textContent = "Connection failed. Incident saved offline instead.";
            message.className = "success";
            incidentForm.reset();
        }
    });
}