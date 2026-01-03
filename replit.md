# Pharmacy Label Printing System

## Overview
A complete pharmacy application for managing medication labels, patients, and medication groups. Features a React frontend running on port 5000 and a self-contained Node.js Express backend on port 8000 with local in-memory data storage.

## Project Structure
- `src/` - React source files
  - `App.js` - Main application component with medication management, patient handling, and label printing
  - `api.js` - API client for backend communication
  - `supabaseClient.js` - Supabase client configuration
  - `assets/` - Images and logos
- `public/` - Static files
- `build/` - Production build output (generated)

## Technology Stack
- React 19 with Create React App
- TypeScript (partial)
- Supabase for backend services
- Axios for HTTP requests

## Environment Variables
### Development
- `PORT=5000` - Development server port
- `DANGEROUSLY_DISABLE_HOST_CHECK=true` - Allow all hosts for Replit proxy
- `REACT_APP_SUPABASE_URL` - Supabase project URL (currently set)
- `REACT_APP_SUPABASE_ANON_KEY` - Supabase anonymous key (currently set)

### API Configuration
The app connects to a Supabase backend at `https://tbvbwxszajeqqvnwvlbq.supabase.co` with the following endpoints required:
- `POST /auth/login` - User authentication
- `GET /medications` - List all medications
- `POST /medications/custom` - Add custom medication
- `GET /patients` - List patients
- `POST /patients` - Add patient
- `PUT /patients/{patientId}/{year}` - Update patient
- `DELETE /patients/{patientId}/{year}` - Delete patient
- `GET /admin/users` - List admin users
- `POST /admin/users` - Add admin user
- `PUT /admin/users/{userId}` - Update admin user
- `DELETE /admin/users/{userId}` - Delete admin user
- `GET /admin/statistics` - Get statistics
- `GET /medication-groups` - List medication groups
- `GET /medication-groups/{groupId}` - Get group details
- `POST /medication-groups` - Create group
- `PUT /medication-groups/{groupId}` - Update group
- `DELETE /medication-groups/{groupId}` - Delete group

All API requests include the `apikey` header with the Supabase ANON key.

## Development
Run the development server:
```bash
npm start
```
The app runs on port 5000 and is accessible via Replit's webview.

## Backend Setup
A Node.js/Express backend server runs on port 8000 with local in-memory data storage:
- Location: `backend/server.js`
- Port: 8000
- Uses in-memory data storage (no external dependencies)
- Fully self-contained with pre-loaded sample data
- Implements all API endpoints for authentication, medications, patients, admin, and medication groups

## Default Admin Credentials
- **Username:** mahmoud_abdelkader
- **Password:** 12345

## API Communication
- **Frontend** (Port 5000) calls **Backend** (Port 8000) using `http://127.0.0.1:8000`
- **Backend** (Port 8000) handles all data operations in-memory
- No external dependencies - complete local execution

## Running Locally
Two workflows are configured and auto-running:
1. **React App** (Port 5000) - `npm start`
2. **Backend Proxy** (Port 8000) - `PORT=8000 node backend/server.js`

Both start automatically. The frontend connects to the backend via `http://127.0.0.1:8000`.

## Deployment
For production build:
```bash
npm run build
```
The `build/` directory contains the production-ready static files. You'll need to configure the backend separately for production.

## Pre-loaded Sample Data
- **3 Medications:** Paracetamol, Ibuprofen, Amoxicillin
- **2 Patients:** Ahmed Hassan, Fatima Ahmed
- **2 Medication Groups:** Cold & Flu Protocol, Pain Relief Protocol
- **1 Admin User:** mahmoud_abdelkader (with password 12345)

## Features
- ✓ User authentication with admin credentials
- ✓ Medication search and management
- ✓ Patient management and search
- ✓ Medication groups/protocols
- ✓ Label printing with expiry date handling
- ✓ Admin panel for user management
- ✓ Audit logging
- ✓ Custom medication creation
- ✓ Patient profile management
