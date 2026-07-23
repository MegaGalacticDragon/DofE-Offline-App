async function syncPendingRecords() {
    if (!navigator.onLine) return;

    const pendingRecords = await getPendingRecords();

    if (pendingRecords.length === 0) {
        return;
    }

    try {
        const response = await fetch("/api/sync", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                records: pendingRecords
            })
        });

        const result = await response.json();

        for (const localId of result.synced) {
            await deleteSyncedRecord(localId);
        }

        if (result.conflicts.length > 0) {
            for (const conflict of result.conflicts) {
                await deleteSyncedRecord(conflict.localId);
            }

            alert("Some records have conflicts and need manager review.");
        }

        console.log("Sync complete", result);
    } catch (error) {
        console.log("Sync failed", error);
    }
}

window.addEventListener("online", syncPendingRecords);

setInterval(() => {
    syncPendingRecords();
}, 10000);