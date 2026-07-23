require("dotenv").config();
const bcrypt = require("bcrypt");
const mysql = require("mysql2/promise");

async function seed() {
  const db = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  const passwordHash = await bcrypt.hash("password", 10);

  await db.execute(`
      INSERT IGNORE INTO users (id, name, email, password_hash, role)
      VALUES
      (1, 'DofE Manager', 'manager@example.com', ?, 'manager'),
      (2, 'DofE Volunteer', 'volunteer@example.com', ?, 'volunteer'),
      (3, 'System Admin', 'admin@example.com', ?, 'admin')
    `, [passwordHash, passwordHash, passwordHash]);

  await db.execute(`
    INSERT IGNORE INTO participants 
    (id, name, level, volunteering, physical, skills, expedition, residential)
    VALUES
    (1, 'Alex Morgan', 'Silver', 'In progress', 'Complete', 'In progress', 'Not ready', 'Not applicable'),
    (2, 'Sam Taylor', 'Gold', 'Complete', 'In progress', 'Complete', 'In progress', 'Not started')
  `);

  await db.execute(`
    INSERT IGNORE INTO readiness
    (id, participant_id, kit_check, navigation_training, route_planning, emergency_contact_check, consent_status, residential)
    VALUES
    (1, 1, 'Complete', 'Not started', 'Not started', 'Complete', 'Complete', 'Not applicable'),
    (2, 2, 'In progress', 'Complete', 'In progress', 'Complete', 'Complete', 'Not started')
  `);

  console.log("Database seeded successfully.");
  await db.end();
}

seed().catch(console.error);