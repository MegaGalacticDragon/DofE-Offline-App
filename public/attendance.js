const attendanceForm = document.getElementById("attendanceForm");

if (attendanceForm) {
    attendanceForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const user = JSON.parse(localStorage.getItem("currentUser"));
        const message = document.getElementById("attendanceMessage");

        if (!user) {
            window.location.href = "index.html";
            return;
        }

        const record = {
            type: "attendance",
            participantId: Number(document.getElementById("participantId").value),
            sessionName: document.getElementById("sessionName").value,
            status: document.getElementById("status").value,
            createdBy: user.email,
            lastKnownServerUpdate: null
        };

        if (!navigator.onLine) {
            await saveOfflineRecord(record);
            message.textContent = "Attendance saved offline. It will sync when internet returns.";
            message.className = "success";
            attendanceForm.reset();
            return;
        }

        try {
            const response = await fetch("/api/attendance", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(record)
            });

            if (response.ok) {
                message.textContent = "Attendance saved online.";
                message.className = "success";
                attendanceForm.reset();
            } else {
                message.textContent = "Could not save attendance.";
                message.className = "error";
            }
        } catch (error) {
            await saveOfflineRecord(record);
            message.textContent = "Connection failed. Attendance saved offline instead.";
            message.className = "success";
            attendanceForm.reset();
        }
    });
}