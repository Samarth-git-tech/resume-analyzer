# Resume Analyzer - Server Service

Express + TypeScript API service powering authentication, candidate data management, matching, and role-based access control.

## Responsibilities
- Authentication with JWT stored in secure `httpOnly` cookies.
- Role-based authorization for Candidate, Company, and Admin users.
- Zod request validation and error normalization.
- User management and MongoDB persistence.

## Available Scripts
- `npm run dev` - Start development server with live reload.
- `npm run build` - Compile TypeScript to `dist/`.
- `npm start` - Run compiled server from `dist/server.js`.
- `npm test` - Run automated test suite with Vitest and Supertest (in-memory MongoDB).
- `npm run create-admin` - Seed or provision the initial administrator account.

