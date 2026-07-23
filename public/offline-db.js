let offlineDatabase;

function openOfflineDb() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open("dofeOfflineDb", 1);

        request.onupgradeneeded = function (event) {
            offlineDatabase = event.target.result;

            if (!offlineDatabase.objectStoreNames.contains("syncQueue")) {
                offlineDatabase.createObjectStore("syncQueue", {
                    keyPath: "localId"
                });
            }
        };

        request.onsuccess = function (event) {
            offlineDatabase = event.target.result;
            resolve(offlineDatabase);
        };

        request.onerror = function () {
            reject("IndexedDB failed to open");
        };
    });
}

async function saveOfflineRecord(record) {
    const database = await openOfflineDb();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction("syncQueue", "readwrite");
        const store = transaction.objectStore("syncQueue");

        store.add({
            ...record,
            localId: Date.now(),
            syncStatus: "pending",
            createdOfflineAt: new Date().toISOString()
        });

        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject("Failed to save offline record");
    });
}

async function getPendingRecords() {
    const database = await openOfflineDb();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction("syncQueue", "readonly");
        const store = transaction.objectStore("syncQueue");
        const request = store.getAll();

        request.onsuccess = () => {
            const pendingOnly = request.result.filter(
                record => record.syncStatus === "pending"
            );

            resolve(pendingOnly);
        };

        request.onerror = () => reject("Failed to get pending records");
    });
}

async function deleteSyncedRecord(localId) {
    const database = await openOfflineDb();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction("syncQueue", "readwrite");
        const store = transaction.objectStore("syncQueue");

        store.delete(localId);

        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject("Failed to delete synced record");
    });
}

async function markRecordAsConflict(localId) {
    const database = await openOfflineDb();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction("syncQueue", "readwrite");
        const store = transaction.objectStore("syncQueue");
        const request = store.get(localId);

        request.onsuccess = function () {
            const record = request.result;

            if (!record) {
                resolve();
                return;
            }

            record.syncStatus = "conflict";
            record.conflictDetectedAt = new Date().toISOString();

            store.put(record);
        };

        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject("Failed to mark record as conflict");
    });
}