const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 3000;
const DB_PATH = path.join(__dirname, "data", "database.json");

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, "public")));

function readDb() {
    return JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
}

function writeDb(data) {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

function addAuditLog(db, action, user, details) {
    db.auditLogs.push({
        id: Date.now(),
        action,
        user,
        details,
        timestamp: new Date().toISOString()
    });
}

app.post("/api/login", (req, res) => {
    const db = readDb();
    const { email, password } = req.body;

    const user = db.users.find(
        u => u.email === email && u.password === password
    );

    if (!user) {
        return res.status(401).json({ message: "Invalid login details" });
    }

    res.json({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
    });
});

app.get("/api/participants", (req, res) => {
    const db = readDb();
    res.json(db.participants);
});

app.get("/api/audit-logs", (req, res) => {
    const db = readDb();

    const limit = Number(req.query.limit) || 10;

    const latestLogs = db.auditLogs
        .slice(-limit)
        .reverse();

    res.json(latestLogs);
});

app.post("/api/attendance", (req, res) => {
    const db = readDb();

    const record = {
        id: Date.now(),
        participantId: req.body.participantId,
        sessionName: req.body.sessionName,
        status: req.body.status,
        createdBy: req.body.createdBy,
        updatedAt: new Date().toISOString()
    };

    db.attendance.push(record);
    addAuditLog(db, "CREATE_ATTENDANCE", req.body.createdBy, record);

    writeDb(db);
    res.json(record);
});

app.post("/api/incidents", (req, res) => {
    const db = readDb();

    const incident = {
        id: Date.now(),
        participantId: req.body.participantId,
        title: req.body.title,
        description: req.body.description,
        followUpRequired: req.body.followUpRequired,
        createdBy: req.body.createdBy,
        updatedAt: new Date().toISOString()
    };

    db.incidents.push(incident);
    addAuditLog(db, "CREATE_INCIDENT", req.body.createdBy, incident);

    writeDb(db);
    res.json(incident);
});

app.post("/api/sync", (req, res) => {
    const db = readDb();
    const synced = [];
    const conflicts = [];

    if (!db.conflicts) {
        db.conflicts = [];
    }

    req.body.records.forEach(record => {
        if (record.type === "attendance") {
            const existingAttendance = db.attendance.find(a =>
                a.participantId === record.participantId &&
                a.sessionName.toLowerCase() === record.sessionName.toLowerCase()
            );

            if (existingAttendance) {
                const conflictAlreadyExists = db.conflicts.some(
                    conflict => conflict.localId === record.localId
                );

                if (!conflictAlreadyExists) {
                    const conflict = {
                        id: Date.now() + Math.floor(Math.random() * 1000),
                        localId: record.localId,
                        type: "attendance",
                        participantId: record.participantId,
                        sessionName: record.sessionName,
                        offlineStatus: record.status,
                        serverStatus: existingAttendance.status,
                        createdBy: record.createdBy,
                        detectedAt: new Date().toISOString()
                    };

                    db.conflicts.push(conflict);
                    conflicts.push(conflict);

                    addAuditLog(db, "CONFLICT_DETECTED", record.createdBy, conflict);
                }

                return;
            }

            const newRecord = {
                id: Date.now() + Math.floor(Math.random() * 1000),
                participantId: record.participantId,
                sessionName: record.sessionName,
                status: record.status,
                createdBy: record.createdBy,
                updatedAt: new Date().toISOString()
            };

            db.attendance.push(newRecord);
            addAuditLog(db, "SYNC_ATTENDANCE", record.createdBy, newRecord);
            synced.push(record.localId);
        }

        if (record.type === "incident") {
            const newIncident = {
                id: Date.now() + Math.floor(Math.random() * 1000),
                participantId: record.participantId,
                title: record.title,
                description: record.description,
                followUpRequired: record.followUpRequired,
                createdBy: record.createdBy,
                updatedAt: new Date().toISOString()
            };

            db.incidents.push(newIncident);
            addAuditLog(db, "SYNC_INCIDENT", record.createdBy, newIncident);
            synced.push(record.localId);
        }
    });

    writeDb(db);

    res.json({
        synced,
        conflicts
    });
});

function ensureReadinessRecords(db) {
    if (!db.readiness) {
        db.readiness = [
            {
                id: 1,
                participantId: 1,
                kitCheck: "Complete",
                navigationTraining: "In progress",
                routePlanning: "Not started",
                emergencyContactCheck: "Complete",
                consentStatus: "Complete",
                residential: "Not applicable",
                updatedAt: new Date().toISOString()
            },
            {
                id: 2,
                participantId: 2,
                kitCheck: "In progress",
                navigationTraining: "Complete",
                routePlanning: "In progress",
                emergencyContactCheck: "Complete",
                consentStatus: "Complete",
                residential: "Not started",
                updatedAt: new Date().toISOString()
            }
        ];

        writeDb(db);
    }
}

app.get("/api/readiness", (req, res) => {
    const db = readDb();
    ensureReadinessRecords(db);

    const readinessWithParticipants = db.readiness.map(item => {
        const participant = db.participants.find(p => p.id === item.participantId);

        return {
            ...item,
            participantName: participant ? participant.name : "Unknown participant",
            level: participant ? participant.level : "Unknown level"
        };
    });

    res.json(readinessWithParticipants);
});

app.put("/api/readiness/:id", (req, res) => {
    const db = readDb();
    ensureReadinessRecords(db);

    const id = Number(req.params.id);
    const index = db.readiness.findIndex(item => item.id === id);

    if (index === -1) {
        return res.status(404).json({ message: "Readiness record not found" });
    }

    db.readiness[index] = {
        ...db.readiness[index],
        kitCheck: req.body.kitCheck,
        navigationTraining: req.body.navigationTraining,
        routePlanning: req.body.routePlanning,
        emergencyContactCheck: req.body.emergencyContactCheck,
        consentStatus: req.body.consentStatus,
        residential: req.body.residential,
        updatedAt: new Date().toISOString()
    };

    addAuditLog(
        db,
        "UPDATE_READINESS",
        req.body.updatedBy || "unknown",
        db.readiness[index]
    );

    writeDb(db);
    res.json(db.readiness[index]);
});

app.get("/api/conflicts", (req, res) => {
    const db = readDb();

    if (!db.conflicts) {
        db.conflicts = [];
        writeDb(db);
    }

    res.json(db.conflicts);
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});