# ☕ Altayeb Cafe — POS & Management System

Point-of-sale and management system for Altayeb Cafe, in Arabic (RTL), powered by Supabase.

**🔗 Live demo:** [altayeb-cafee.vercel.app](https://altayeb-cafee.vercel.app)

## Features

- **Selling screen** for the cashier with a fast product picker
- **Sales log** and **products sold** reports
- **Customers & debts** with payments tracking
- **Inventory** and product management
- **Statistics dashboard** with charts (Recharts)
- **Excel export** (ExcelJS)
- **Settings** page and password-protected access (JWT)

## Tech Stack

`Next.js 16 (App Router)` · `TypeScript` · `Supabase (Postgres)` · `Tailwind CSS v4` · `Zod` · `Recharts` · `ExcelJS`

## Getting Started

```bash
npm install
cp .env.example .env.local   # then fill in the values below
npm run dev
```

| Variable | Description |
| --- | --- |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server only) |
| `APP_PASSWORD` | Password used to sign in to the app |
| `JWT_SECRET` | Long random string for signing sessions |
| `CRON_SECRET` | Secret for scheduled jobs |

---

Built by [Yousef Naim](https://github.com/yousefnaim)
