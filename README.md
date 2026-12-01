# YABATECH Online CBT Practice Portal

React + Tailwind frontend, Node/Express backend, MongoDB database, JWT auth (student and admin roles).

```
yabatech-cbt/
  server/   Express API  (port 5000)
  client/   React app    (port 5173 in development)
  sample-questions.csv   example file for bulk upload
```

## 1. What you need installed
- Node.js 18 or newer (https://nodejs.org)
- MongoDB: either MongoDB Community Server on your computer, or a free MongoDB Atlas cluster (copy its connection string)

## 2. Start the backend
```bash
cd server
npm install
cp .env.example .env      # on Windows: copy .env.example .env
# open .env and set MONGO_URI and a long random JWT_SECRET
npm run seed              # creates the admin account only (no fake data)
npm run dev               # API on http://localhost:5000
```
Default admin (from `.env`): matric/ID `ADMIN001`, password `Admin@12345`. **Change the password in `.env` before running `npm run seed`** (or create a new admin by editing the seed values).

## 3. Start the frontend (second terminal)
```bash
cd client
npm install
npm run dev               # http://localhost:5173
```
Open http://localhost:5173. Students register themselves; admins log in at `/admin/login`.

## 4. Deploying (single server)
```bash
cd client && npm run build      # creates client/dist
cd ../server && npm start       # the API also serves client/dist
```
Set `MONGO_URI`, `JWT_SECRET` and `CLIENT_ORIGIN` as environment variables on your host.

## How the important rules are implemented
| Rule | Where |
|---|---|
| Shuffle questions and options per attempt | `server/src/routes/tests.js` (`POST /api/tests/start`) - random sample, shuffled order, shuffled options |
| Score is calculated on the backend | `server/src/services/testService.js` - the browser never receives correct answers during a test |
| Timer survives refresh | The server stores the test end time (`expiresAt`); the page recomputes the countdown from it. Each answer is also saved as it is picked, so nothing is lost |
| Auto-submit at 0:00 | `client/src/pages/CBT.jsx`. If a student never comes back, the server grades the test automatically on their next visit |
| Warning at 2 minutes | `CBT.jsx` |
| Students cannot open admin pages | Frontend: `components/RouteGuards.jsx`. Backend (the real protection): `requireRole('admin')` in `middleware/auth.js` on every admin route |
| One running test per student | Unique partial index on `TestSession` |

## CSV bulk upload
Columns (header row required): `questionText, optionA, optionB, optionC, optionD, correctAnswer, explanation`.
`year` and `difficulty` are optional extra columns. `correctAnswer` must be A, B, C or D. Rows with problems are skipped and listed back to you. In Excel use *Save As > CSV UTF-8*.

## Notes
- `npm run seed` creates only the admin account. The portal starts with no courses, questions, students or results, and records only what real people do on it. Optional: `npm run seed:sample` adds two sample courses (COM 111, COM 112) with 10 questions each, only if you want something to try before adding your own.
- Deleting a course also deletes its questions; students' past results keep a copy of the course code and title.
- Pass mark is 50%.
