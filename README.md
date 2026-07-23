# DofE Offline App

An offline-first web application designed to support the management of Duke of Edinburgh's Award activities.

This project was developed as an MSc Software Engineering final project. It demonstrates how a web application can continue recording important information when an internet connection is unavailable and synchronise the stored information when connectivity returns.

## Project Overview

DofE activities can take place in locations where internet access is weak or unavailable. This application allows authorised users to continue working offline by storing records locally in the browser.

When the device reconnects, pending records are synchronised with the server. Where an offline record conflicts with information already stored on the server, the application creates a conflict for a manager or administrator to review.

## Main Features

- Secure login using JSON Web Tokens
- Role-based access control
- Participant information management
- Attendance recording
- Expedition readiness tracking
- Incident reporting
- Offline data storage using IndexedDB
- Service worker caching
- Synchronisation of offline records
- Conflict detection and resolution
- Audit logging
- User management for administrators
- Automated and manual testing resources

## User Roles

### Volunteer

Volunteers can use the operational features of the application, including recording attendance, reporting incidents and viewing participant information.

### Manager

Managers have access to operational features as well as conflict resolution and audit information.

### Administrator

Administrators have the highest level of access. They can manage users, review conflicts and access audit information.

## Technologies Used

### Front end

- HTML
- CSS
- JavaScript
- IndexedDB
- Service Worker
- Web App Manifest

### Back end

- Node.js
- Express.js
- MySQL
- JSON Web Tokens
- bcrypt
- Helmet
- CORS
- dotenv

## Project Structure

```text
DofE-Offline-App/
├── config/
│   └── db.js
├── public/
│   ├── app.js
│   ├── attendance.html
│   ├── attendance.js
│   ├── conflicts.html
│   ├── conflicts.js
│   ├── dashboard.html
│   ├── incidents.html
│   ├── incidents.js
│   ├── index.html
│   ├── manifest.json
│   ├── offline-db.js
│   ├── readiness.html
│   ├── readiness.js
│   ├── service-worker.js
│   ├── style.css
│   ├── sync.js
│   ├── users.html
│   └── users.js
├── tests/
├── package.json
├── seed.js
└── server.js
```

## Requirements

Install the following before running the project:

- Node.js
- npm
- MySQL Server
- A modern browser such as Google Chrome or Microsoft Edge

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/MegaGalacticDragon/DofE-Offline-App.git
cd DofE-Offline-App
```

Alternatively, download the repository as a ZIP file and extract it.

### 2. Install the dependencies

```bash
npm install
```

### 3. Configure the environment variables

Create a file named `.env` in the root of the project.

```env
DB_HOST=localhost
DB_USER=your_mysql_username
DB_PASSWORD=your_mysql_password
DB_NAME=your_database_name
JWT_SECRET=replace_with_a_long_random_secret
PORT=3000
```

Do not upload the `.env` file to GitHub.

### 4. Prepare the MySQL database

Create a MySQL database for the application and import the project's database structure.

The application uses the following main tables:

- `users`
- `participants`
- `readiness`
- `attendance`
- `incidents`
- `conflicts`
- `audit_logs`

Update the `.env` file so that its database values match your MySQL configuration.

### 5. Add demonstration data

After the database tables have been created, run:

```bash
node seed.js
```

This creates demonstration users, participants and readiness records.

### 6. Start the application

For normal use:

```bash
npm start
```

For development mode with automatic server restarting:

```bash
npm run dev
```

Open the application at:

```text
http://localhost:3000
```

## Demonstration Accounts

The seed script creates the following test accounts:

| Role | Email | Password |
|---|---|---|
| Manager | `manager@example.com` | `password` |
| Volunteer | `volunteer@example.com` | `password` |
| Administrator | `admin@example.com` | `password` |

These accounts are for demonstration and testing only. Passwords should be changed before any real deployment.

## Testing the Offline Functionality

1. Start the application and sign in.
2. Open the browser developer tools.
3. Select the **Network** tab.
4. Change the connection setting to **Offline**.
5. Create an attendance or incident record.
6. Confirm that the record is stored locally.
7. Restore the network connection.
8. Confirm that the pending record synchronises with the server.
9. Where the offline value differs from an existing server value, sign in as a manager or administrator and review the generated conflict.

Browser storage can be inspected under:

```text
Developer Tools → Application → IndexedDB
```

The service worker and cached application files can be inspected under:

```text
Developer Tools → Application → Service Workers
```

## Automated Tests

Start MySQL and run the application before running the test scripts.

```bash
npm run dev
```

In a separate terminal, run:

```bash
node tests/api-functional-tests.js
node tests/performance-tests.js
node tests/db-security-check.js
```

Generated test results are stored in:

```text
tests/output
```

Browser-specific offline, IndexedDB, accessibility and usability checks are documented in:

```text
tests/manual-test-checklist.md
```

## Security Features

The prototype includes:

- Password hashing with bcrypt
- JWT authentication
- Role-based authorisation
- Parameterised MySQL queries
- Security headers using Helmet
- Environment variables for sensitive configuration
- Audit records for important actions

This is an academic prototype and should undergo additional security, privacy and deployment testing before being used with real participant data.

## Limitations

- The application is an academic prototype rather than a production DofE system.
- Demonstration data is synthetic and should not be replaced with real personal information in a public repository.
- Offline behaviour depends on browser support for service workers and IndexedDB.
- A complete production deployment would require further security, backup, privacy and scalability controls.

## Author

**Sifat Bin Ahmed**  
MSc Software Engineering  
University of Salford

## Academic Purpose

This repository was created for academic assessment as part of an MSc final project. It demonstrates the design and implementation of an offline-first web application for DofE-related activities.
