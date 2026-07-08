# AutoX AI - Automated X (Twitter) Content Platform

A production-ready SaaS web application that connects to X (Twitter) and automatically posts AI-generated content based on trending news categories.

## Features

- **User Authentication** - JWT-based register, login, logout, forgot password
- **X OAuth 2.0** - Connect/disconnect X accounts securely
- **AI Content Generation** - OpenAI-powered posts from trending news
- **Smart Scheduling** - Node-Cron based auto-posting with configurable intervals
- **News Integration** - NewsAPI for category-based trending content
- **Admin Panel** - User management, post history, analytics
- **Analytics Dashboard** - Charts, engagement tracking, success rates
- **Dark/Light Mode** - Modern SaaS UI with Tailwind CSS
- **Rate Limiting & Security** - Helmet, express-rate-limit, input validation

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React.js + Tailwind CSS + Chart.js |
| Backend | Node.js + Express.js |
| Database | MongoDB + Mongoose |
| Auth | JWT + bcryptjs |
| X Integration | OAuth 2.0 + X API v2 |
| AI | OpenAI API (GPT-4) |
| News | NewsAPI |
| Scheduler | node-cron |

## Quick Start

### Prerequisites
- Node.js >= 18
- MongoDB (local or Atlas)
- X Developer Account (API v2 access)
- OpenAI API Key
- NewsAPI Key

### 1. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure Environment

```bash
cd backend
cp .env.example .env
# Edit .env with your credentials
```

### 3. Run Development

```bash
# Terminal 1
cd backend && npm run dev

# Terminal 2
cd frontend && npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:5000

## License

MIT
