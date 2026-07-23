require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const path = require("path");
const db = require("./config/db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(helmet());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

async function addAuditLog(action, userEmail, details) {
    await db.execute(
        `INSERT INTO audit_logs (action, user_email, details)
     VALUES (?, ?, ?)`,
        [action, userEmail, JSON.stringify(details)]
    );
}

function authenticateUser(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return res.status(401).json({ message: "No authentication token provided" });
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({ message: "Invalid or expired token" });
    }
}

function requireRole(allowedRoles) {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ message: "Access denied" });
        }

        next();
    };
}

// LOGIN
app.post("/api/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        const [users] = await db.execute(
            "SELECT * FROM users WHERE email = ?",
            [email]
        );

        if (users.length === 0) {
            return res.status(401).json({ message: "Invalid login details" });
        }

        const user = users[0];
        const passwordMatches = await bcrypt.compare(password, user.password_hash);

        if (!passwordMatches) {
            return res.status(401).json({ message: "Invalid login details" });
        }

        const token = jwt.sign(
            {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: "2h" }
        );

        res.json({
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            token
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Login failed" });
    }
});

// PARTICIPANTS
app.get("/api/participants", async (req, res) => {
    try {
        const [participants] = await db.execute(`
      SELECT 
        id,
        name,
        level,
        volunteering,
        physical,
        skills,
        expedition,
        residential
      FROM participants
      ORDER BY id ASC
    `);

        res.json(participants);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Could not load participants" });
    }
});

// AUDIT LOGS
app.get(
    "/api/audit-logs",
    authenticateUser,
    requireRole(["admin", "manager"]),
    async (req, res) => {
        try {
            const [logs] = await db.execute(`
      SELECT 
        id,
        action,
        user_email AS user,
        details,
        created_at AS timestamp
      FROM audit_logs
      ORDER BY created_at ASC
    `);

            res.json(logs);
        } catch (error) {
            console.error(error);
            res.status(500).json({ message: "Could not load audit logs" });
        }
    }
);

// CREATE ATTENDANCE ONLINE
app.post("/api/attendance", async (req, res) => {
    try {
        const { participantId, sessionName, status, createdBy } = req.body;

        const [existing] = await db.execute(
            `SELECT * FROM attendance
       WHERE participant_id = ?
       AND LOWER(session_name) = LOWER(?)`,
            [participantId, sessionName]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                message: "Attendance record already exists for this participant and session"
            });
        }

        const [result] = await db.execute(
            `INSERT INTO attendance 
       (participant_id, session_name, status, created_by)
       VALUES (?, ?, ?, ?)`,
            [participantId, sessionName, status, createdBy]
        );

        const record = {
            id: result.insertId,
            participantId,
            sessionName,
            status,
            createdBy
        };

        await addAuditLog("CREATE_ATTENDANCE", createdBy, record);

        res.json(record);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Could not save attendance" });
    }
});

// CREATE INCIDENT ONLINE
app.post("/api/incidents", async (req, res) => {
    try {
        const {
            participantId,
            title,
            description,
            followUpRequired,
            createdBy
        } = req.body;

        const [result] = await db.execute(
            `INSERT INTO incidents
       (participant_id, title, description, follow_up_required, created_by)
       VALUES (?, ?, ?, ?, ?)`,
            [participantId, title, description, followUpRequired, createdBy]
        );

        const incident = {
            id: result.insertId,
            participantId,
            title,
            description,
            followUpRequired,
            createdBy
        };

        await addAuditLog("CREATE_INCIDENT", createdBy, incident);

        res.json(incident);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Could not save incident" });
    }
});

// READINESS RECORDS
app.get("/api/readiness", async (req, res) => {
    try {
        const [records] = await db.execute(`
      SELECT 
        r.id,
        r.participant_id AS participantId,
        p.name AS participantName,
        p.level,
        r.kit_check AS kitCheck,
        r.navigation_training AS navigationTraining,
        r.route_planning AS routePlanning,
        r.emergency_contact_check AS emergencyContactCheck,
        r.consent_status AS consentStatus,
        r.residential,
        r.updated_at AS updatedAt
      FROM readiness r
      JOIN participants p ON r.participant_id = p.id
      ORDER BY r.id ASC
    `);

        res.json(records);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Could not load readiness records" });
    }
});

// UPDATE READINESS
app.put("/api/readiness/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        const {
            kitCheck,
            navigationTraining,
            routePlanning,
            emergencyContactCheck,
            consentStatus,
            residential,
            updatedBy
        } = req.body;

        await db.execute(
            `UPDATE readiness
       SET kit_check = ?,
           navigation_training = ?,
           route_planning = ?,
           emergency_contact_check = ?,
           consent_status = ?,
           residential = ?
       WHERE id = ?`,
            [
                kitCheck,
                navigationTraining,
                routePlanning,
                emergencyContactCheck,
                consentStatus,
                residential,
                id
            ]
        );

        const updateDetails = {
            id,
            kitCheck,
            navigationTraining,
            routePlanning,
            emergencyContactCheck,
            consentStatus,
            residential
        };

        await addAuditLog("UPDATE_READINESS", updatedBy || "unknown", updateDetails);

        res.json(updateDetails);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Could not update readiness" });
    }
});

// SYNC OFFLINE RECORDS
app.post("/api/sync", async (req, res) => {
    try {
        const synced = [];
        const conflicts = [];
        const records = req.body.records || [];

        for (const record of records) {
            if (record.type === "attendance") {
                const [existingAttendance] = await db.execute(
                    `SELECT * FROM attendance
           WHERE participant_id = ?
           AND LOWER(session_name) = LOWER(?)`,
                    [record.participantId, record.sessionName]
                );

                if (existingAttendance.length > 0) {
                    const serverRecord = existingAttendance[0];

                    if (serverRecord.status !== record.status) {
                        const [existingConflict] = await db.execute(
                            `SELECT * FROM conflicts WHERE local_id = ?`,
                            [record.localId]
                        );

                        if (existingConflict.length === 0) {
                            const [conflictResult] = await db.execute(
                                `INSERT INTO conflicts
                 (local_id, type, participant_id, session_name, offline_status, server_status, created_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                                [
                                    record.localId,
                                    "attendance",
                                    record.participantId,
                                    record.sessionName,
                                    record.status,
                                    serverRecord.status,
                                    record.createdBy
                                ]
                            );

                            const conflict = {
                                id: conflictResult.insertId,
                                localId: record.localId,
                                type: "attendance",
                                participantId: record.participantId,
                                sessionName: record.sessionName,
                                offlineStatus: record.status,
                                serverStatus: serverRecord.status,
                                createdBy: record.createdBy
                            };

                            conflicts.push(conflict);
                            await addAuditLog("CONFLICT_DETECTED", record.createdBy, conflict);
                        }
                    } else {
                        synced.push(record.localId);
                        await addAuditLog("DUPLICATE_ATTENDANCE_IGNORED", record.createdBy, {
                            localId: record.localId,
                            participantId: record.participantId,
                            sessionName: record.sessionName,
                            status: record.status
                        });
                    }

                    continue;
                }

                const [attendanceResult] = await db.execute(
                    `INSERT INTO attendance 
           (participant_id, session_name, status, created_by)
           VALUES (?, ?, ?, ?)`,
                    [
                        record.participantId,
                        record.sessionName,
                        record.status,
                        record.createdBy
                    ]
                );

                const newAttendance = {
                    id: attendanceResult.insertId,
                    participantId: record.participantId,
                    sessionName: record.sessionName,
                    status: record.status,
                    createdBy: record.createdBy
                };

                synced.push(record.localId);
                await addAuditLog("SYNC_ATTENDANCE", record.createdBy, newAttendance);
            }

            if (record.type === "incident") {
                const [incidentResult] = await db.execute(
                    `INSERT INTO incidents
           (participant_id, title, description, follow_up_required, created_by)
           VALUES (?, ?, ?, ?, ?)`,
                    [
                        record.participantId,
                        record.title,
                        record.description,
                        record.followUpRequired,
                        record.createdBy
                    ]
                );

                const newIncident = {
                    id: incidentResult.insertId,
                    participantId: record.participantId,
                    title: record.title,
                    description: record.description,
                    followUpRequired: record.followUpRequired,
                    createdBy: record.createdBy
                };

                synced.push(record.localId);
                await addAuditLog("SYNC_INCIDENT", record.createdBy, newIncident);
            }
        }

        res.json({
            synced,
            conflicts
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Sync failed" });
    }
});

// GET CONFLICTS
app.get(
    "/api/conflicts",
    authenticateUser,
    requireRole(["admin", "manager"]),
    async (req, res) => {
        try {
            const [conflicts] = await db.execute(`
      SELECT 
        id,
        local_id AS localId,
        type,
        participant_id AS participantId,
        session_name AS sessionName,
        offline_status AS offlineStatus,
        server_status AS serverStatus,
        created_by AS createdBy,
        status,
        resolution,
        detected_at AS detectedAt,
        resolved_at AS resolvedAt
      FROM conflicts
      ORDER BY detected_at DESC
    `);

            res.json(conflicts);
        } catch (error) {
            console.error(error);
            res.status(500).json({ message: "Could not load conflicts" });
        }
    }
);

// RESOLVE CONFLICT
app.put(
    "/api/conflicts/:id/resolve",
    authenticateUser,
    requireRole(["admin", "manager"]),
    async (req, res) => {
        try {
            const id = Number(req.params.id);
            const { resolution, resolvedBy } = req.body;

            const [conflicts] = await db.execute(
                "SELECT * FROM conflicts WHERE id = ?",
                [id]
            );

            if (conflicts.length === 0) {
                return res.status(404).json({ message: "Conflict not found" });
            }

            const conflict = conflicts[0];

            if (resolution === "Accept offline value") {
                await db.execute(
                    `UPDATE attendance
         SET status = ?
         WHERE participant_id = ?
         AND LOWER(session_name) = LOWER(?)`,
                    [
                        conflict.offline_status,
                        conflict.participant_id,
                        conflict.session_name
                    ]
                );
            }

            await db.execute(
                `UPDATE conflicts
       SET status = 'Resolved',
           resolution = ?,
           resolved_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
                [resolution, id]
            );

            await addAuditLog("CONFLICT_RESOLVED", resolvedBy || "unknown", {
                conflictId: id,
                resolution
            });

            res.json({
                id,
                status: "Resolved",
                resolution
            });
        } catch (error) {
            console.error(error);
            res.status(500).json({ message: "Could not resolve conflict" });
        }
    }
);

app.post(
    "/api/users",
    authenticateUser,
    requireRole(["admin"]),
    async (req, res) => {
        try {
            const { name, email, password, role } = req.body;

            if (!name || !email || !password || !role) {
                return res.status(400).json({ message: "All fields are required" });
            }

            if (!["admin", "manager", "volunteer"].includes(role)) {
                return res.status(400).json({ message: "Invalid role selected" });
            }

            const [existingUsers] = await db.execute(
                "SELECT id FROM users WHERE email = ?",
                [email]
            );

            if (existingUsers.length > 0) {
                return res.status(409).json({ message: "A user with this email already exists" });
            }

            const passwordHash = await bcrypt.hash(password, 10);

            const [result] = await db.execute(
                `INSERT INTO users (name, email, password_hash, role)
           VALUES (?, ?, ?, ?)`,
                [name, email, passwordHash, role]
            );

            const newUser = {
                id: result.insertId,
                name,
                email,
                role
            };

            await addAuditLog("CREATE_USER", req.user.email, newUser);

            res.status(201).json(newUser);
        } catch (error) {
            console.error(error);
            res.status(500).json({ message: "Could not create user" });
        }
    }
);

app.get(
    "/api/users",
    authenticateUser,
    requireRole(["admin"]),
    async (req, res) => {
        try {
            const [users] = await db.execute(`
          SELECT id, name, email, role, created_at AS createdAt
          FROM users
          ORDER BY created_at DESC
        `);

            res.json(users);
        } catch (error) {
            console.error(error);
            res.status(500).json({ message: "Could not load users" });
        }
    }
);

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});