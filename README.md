# PulseOps – Incident Management System

PulseOps is a full-stack incident management application designed to help teams monitor, track, and manage service incidents through their lifecycle.

It provides role-based access, incident tracking, status updates, resolution notes, and an activity timeline to maintain visibility into incident handling.

## Features

- **Authentication:** Secure login using JWT authentication and password hashing.
- **Role-based access:** Admin, Responder, and Viewer roles.
- **Incident Management:** Create, view, and manage incidents.
- **Incident Lifecycle:** Move incidents through Open, Investigating, Identified, Monitoring, and Resolved states.
- **Reopen Incidents:** Reopen resolved incidents when further investigation is required.
- **Timeline Updates:** Add notes and track incident activity.
- **Service Management:** Associate incidents with services.
- **Validation and Error Handling:** Validate API inputs and handle common errors.
- **Dashboard:** View incident information in an organized interface.

## Technology Stack

**Frontend**
- React 19
- Vite
- JavaScript
- CSS

**Backend**
- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT
- bcryptjs
- Zod

## Project Architecture

```text
PulseOps/
│
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── ...
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── models/
│   │   ├── middleware/
│   │   └── scripts/
│   └── package.json
│
└── README.md
```

The frontend communicates with the Express REST API. The backend handles authentication, business logic, validation, and MongoDB database operations.

## Installation and Setup

### Prerequisites

- Node.js
- npm
- MongoDB database
- Git

### 1. Clone the repository

```bash
git clone https://github.com/mahek2016/PulseOps.git
cd PulseOps
```

### 2. Configure the backend

```bash
cd server
npm install
```

Create a `.env` file using the project's environment example, if available.

Configure the required environment variables:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_jwt_secret
```

### 3. Start the backend

```bash
npm run dev
```

### 4. Configure the frontend

Open another terminal:

```bash
cd client
npm install
```

Create the frontend environment file if required:

```env
VITE_API_URL=http://localhost:5000
```

### 5. Start the frontend

```bash
npm run dev
```

Open the local URL displayed by Vite in your browser.

## Testing and Validation

The following application workflows were manually tested during development:

- User authentication and dashboard access.
- Incident creation.
- Incident status transitions.
- Adding timeline notes.
- Resolving incidents with resolution notes.
- Reopening resolved incidents.
- Preserving incident timeline history after reopening.
- Backend health endpoint and MongoDB connectivity.
- Frontend production build.

## Known Limitations

- OTP and external notification integrations are not implemented.
- The application requires a configured MongoDB connection.
- Additional automated tests and broader role-based regression testing can be added.

## AI Development Tool – Code0

The assessment requires the use of the Code0 VS Code extension.

Code0 setup and integration were attempted during development. However, the extension workflow encountered CLI/integration errors. Successful Code0-assisted development activities have not yet been independently verified, so no unverified activities are claimed here.

## Future Improvements

- Automated unit and integration tests.
- Real-time incident notifications.
- Incident analytics and reporting.
- Improved monitoring and audit capabilities.

## Repository

GitHub: https://github.com/mahek2016/PulseOps
## Application Screenshots

## Application Screenshots

### Dashboard
![PulseOps Dashboard](screenshots/dashboard.png)

### Incident Management
![PulseOps Incident Management](screenshots/incident.png)

### Service Management
![PulseOps Services](screenshots/services.png)
