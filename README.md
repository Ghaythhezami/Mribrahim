# Mr Ibrahim's Maths World

A kids' maths platform for grades 4, 5, 6 and 8 that installs as an app (PWA).

- Students choose a grade, then Semester 1 or 2, then **Exams**, **Revisions** or **Lessons**.
- Grade 8 · Semester 1 · Revisions includes the revision sheet PDF and the interactive revision game (115 questions, mini lessons, hints).
- The **Teacher** button opens a panel (code `2010` by default; the whole app asks for it after the welcome animation, and students only get in through a lesson's join link) to add typed notes, photos and PDFs to any grade, semester and section.

## Lessons with mini activities

- When the teacher saves a lesson with **Generate mini activities** ticked, the browser reads the PDF text (pdf.js), reads photos and scanned pages with OCR (Tesseract, English + Arabic), and `public/gen.js` builds activities from it with plain code: worked equations, blanks to solve, fractions, definitions (matching and fill-the-gap) and practice for each maths topic it detects.
- Each lesson page shows notes, photos, documents, **generated documents** (key points, printable worksheet with answer key) and a **student join link** with a QR code (`/#join-<id>`).
- Students join with their name and class, play the activities, and every answer is saved. The teacher sees each student's time, score and answers under **Students**, and can send practice built from that student's mistakes.
- Teacher notifications: Web Push (VAPID) when a student joins or finishes, and a live feed over Neon Realtime (WebSocket) when `NEON_REALTIME_URL` and `NEON_REALTIME_SECRET` are set; otherwise the feed refreshes every 15 seconds.

## Stack

| Part | Service |
| --- | --- |
| Website, API and hosting | Vercel (static `public/` + functions in `api/`) |
| Lessons, exams and revisions data | Neon Postgres (`items` table, created automatically) |
| Uploaded photos and PDFs | Vercel Blob (public store) |
| Offline and installable app | `public/manifest.webmanifest` + `public/sw.js` |

## Deploy (about 5 minutes)

1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New → Project**, import the repository and press **Deploy**. Vercel reads `vercel.json`, so no settings need changing.
3. In the project, open **Storage**:
   - **Create Database → Neon** (Postgres) and connect it to the project. This adds `DATABASE_URL`.
   - **Create → Blob**, with **public** access, and connect it. This adds `BLOB_READ_WRITE_TOKEN`.
4. Optional: in **Settings → Environment Variables**, add `TEACHER_CODE` to change the teacher code from `2010`.
5. Open **Deployments** and **Redeploy** the latest deployment so the new variables are used.

The first visit creates the `items` table and adds the Grade 8 revision sheet.

## Install the app

- **Android / Chrome / Edge:** open the Vercel link and tap **Install app** on the home screen (or the install icon in the address bar).
- **iPhone / iPad:** open the link in Safari, tap **Share → Add to Home Screen**.

## API

| Method | Route | Who |
| --- | --- | --- |
| GET | `/api/items` | everyone |
| POST | `/api/items` | teacher (`x-teacher-code` header) |
| DELETE | `/api/items?id=…` | teacher (also deletes its uploaded files) |
| POST | `/api/login` | checks the teacher code |
| POST | `/api/upload` | issues Vercel Blob upload tokens to the teacher |

The teacher code is checked on the server for every change, so students can read material but cannot add or delete it.

## Local development

```bash
npm install
npm i -g vercel
vercel link && vercel env pull .env.local
vercel dev
```

## Notes

- Students' game points are stored in their own browser (localStorage).
- To change the database schema, see `schema.sql`.
