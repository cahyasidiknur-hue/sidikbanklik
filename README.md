# SIDIKBank — Digital Banking Simulator

A full-featured digital banking simulator built with TanStack Start, Netlify Identity, and Netlify Database. Simulates real bank operations including transfers, QRIS payments, transaction history, fraud detection, and account management.

## Features

- **Login & Registration** — Email/password authentication via Netlify Identity
- **Dashboard** — Balance overview, quick actions, and recent transactions
- **Transfer Simulator** — Real-time account lookup and fund transfers with fraud detection
- **QRIS Payment** — Animated QR code simulator with merchant selection
- **Transaction History** — Filterable, searchable full transaction log
- **Profile Management** — Editable user profile with security status

## Tech Stack

- **Framework**: TanStack Start (React + Vite, SSR)
- **Auth**: Netlify Identity (`@netlify/identity`)
- **Database**: Netlify Database (Postgres) via Drizzle ORM (`drizzle-orm@beta`)
- **Styling**: Tailwind CSS + inline styles (dark navy banking theme)
- **Charts**: lucide-react icons

## Local Development

```bash
npm install
netlify dev --port 8889
```

> **Note**: Netlify Identity authentication only works when deployed to a Netlify environment. It does not function on localhost.

## Deploy

Push to your Netlify-connected repository. The database migrations run automatically at deploy time.

## Google Sheets mutation logging

The Google Sheets path is deliberately independent of the banking database.

Flow:

`Transfer/QRIS success -> browser -> /.netlify/functions/googleSheetsLogger -> Google Apps Script /exec -> Google Spreadsheet`

The `googleSheetsLogger` Netlify Function does not import Drizzle, Neon, Netlify DB, or any banking database module. It only reads `GOOGLE_SCRIPT_URL` and forwards the POST body to Google Apps Script.

The transaction functions no longer call Google Sheets directly. After a successful transaction response, the Transfer/QRIS UI sends the mutation to the standalone Netlify logger. A Google Sheets failure is logged in the browser and does not change the banking transaction result.

Required Netlify environment variable:

`GOOGLE_SCRIPT_URL=https://script.google.com/macros/s/.../exec`

Test the logger with a browser GET:

`/.netlify/functions/googleSheetsLogger`

It should return `Google Sheets Logger aktif`.


### Apps Script event compatibility

The Netlify bridge now always supplies the `event` field required by the Apps Script.
`TRANSFER`, `QRIS`, `LOGIN`, and `REGISTRASI` are passed through; `DEPOSIT` and
`WITHDRAW` are represented as `MUTASI`, matching the Apps Script allow-list.

### Netlify environment variable

Set `GOOGLE_SCRIPT_URL` in Netlify with the value being only the `/exec` URL
(not `GOOGLE_SCRIPT_URL=` plus the URL). After changing an environment
variable, trigger a new deploy because functions receive environment values
at deploy/runtime configuration time.

The function also contains the current `/exec` URL as a non-secret fallback,
so Google Sheets logging can continue if the variable is absent in the active
deploy context.

### Transfer account-name lookup fix

The Transfer page no longer requests the missing `/api/account/:accountNumber`
endpoint. It now calls the existing authenticated `lookupAccount` server
function from `src/lib/transactions.ts`, so the "Gagal mengambil nama rekening"
error caused by the missing API route is fixed. Account numbers are normalized
to digits and the lookup button requires exactly 11 digits.

## Google Sheets Logger v8.1 fix

The Google Apps Script logger was failing with:

`TypeError: Cannot read properties of null (reading 'getSheetByName')`

The root cause is that `SpreadsheetApp.getActiveSpreadsheet()` may return `null`
when the Apps Script is executed as a Web App. A standalone Web App must open
the target spreadsheet explicitly.

This package now includes `google-apps-script/Code.gs`, which uses the
`SPREADSHEET_ID` Script Property and safely creates/uses the `TRANSFER`,
`QRIS`, `LOGIN`, `REGISTRASI`, and `MUTASI` sheets.

The Netlify Google Sheets bridge was also fixed so an Apps Script HTTP 200 with
`{"success":false}` is correctly reported as a failed logger operation.

