# AI Database Manager - Next.js Architecture

## 🎯 Overview

A modern AI-powered database management system built with **Next.js**, **LangChain**, and **PostgreSQL**. The application uses **Next.js Server Actions** for backend logic, eliminating the need for a separate Express server.

## 🏗️ Architecture

### Feature-Based Structure

```
fron/
├── app/
│   ├── actions/              # Server Actions (Backend API)
│   │   ├── chat.ts          # AI chat interactions
│   │   └── schema.ts        # Database schema operations
│   ├── schema-diagram/      # Schema visualization page
│   │   └── page.tsx
│   └── page.tsx             # Main chat interface
├── components/              # Reusable UI components
│   └── ChatInterface.tsx
├── lib/                     # Core business logic
│   ├── ai/                  # AI & LangChain tools
│   │   ├── agent.ts         # Main AI agent with tool loop
│   │   └── tools.ts         # Database tools for AI
│   └── database/            # Database layer
│       ├── connection.ts    # PostgreSQL pool
│       └── operations.ts    # Database functions
└── .env.local              # Environment variables
```

## 🔧 Key Features

### 1. **Server Actions** (`app/actions/`)
- Replace traditional REST API endpoints
- Type-safe server-side functions
- Direct invocation from client components
- Automatic serialization/deserialization

### 2. **AI Tools** (`lib/ai/`)
- **7 Database Tools:**
  - `execute_sql` - Run any SQL query
  - `list_tables` - Get all database tables
  - `describe_table` - Table schema details
  - `get_table_stats` - Row counts & sizes
  - `get_database_info` - Overall DB info
  - `search_schema` - Find tables/columns
  - `get_relationships` - Foreign key relationships

### 3. **Database Layer** (`lib/database/`)
- Connection pooling with `pg`
- Reusable operation functions
- Type-safe interfaces
- Error handling

### 4. **UI Components** (`components/`)
- Modular React components
- Dark theme design
- Real-time chat interface
- ER diagram visualization

## 🚀 Getting Started

### Prerequisites
```bash
Node.js 18+
pnpm (or npm/yarn)
PostgreSQL database
Ollama API access
```

### Installation

1. **Install dependencies:**
```bash
pnpm install
```

2. **Configure environment:**
```bash
# .env.local
DATABASE_URL=postgresql://user:password@host:port/database?sslmode=require
OLLAMA_API_KEY=your_api_key_here
```

3. **Run development server:**
```bash
pnpm run dev
```

4. **Open browser:**
```
http://localhost:3000
```

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
