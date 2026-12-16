# PramanPay Frontend

React + TypeScript + Vite web application for the **PramanPay** fintech & merchant operations portal.

## Tech Stack
- **Framework:** React 18, TypeScript, Vite
- **UI:** Tailwind CSS, shadcn/ui, Lucide Icons
- **State & Routing:** React Router, React Context

## Setup & Development
```bash
npm install
npm run dev
```

## Production Build
```bash
NODE_ENV=production npm run build
```
Build output is generated in `dist/` and served via Nginx at `/var/www/codezen/dist/`.
