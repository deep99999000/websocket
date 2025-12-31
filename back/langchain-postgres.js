import { configDotenv } from "dotenv";
import { ChatOllama } from "@langchain/ollama";
import { tool } from "@langchain/core/tools";
import { z } from "zod";
import pg from "pg";

configDotenv();

const { Pool } = pg;

// PostgreSQL connection - ADD YOUR DATABASE URL HERE
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // OR use individual params:
  // host: 'localhost',
  // port: 5432,
  // database: 'mydb',
  // user: 'postgres',
  // password: 'password',
});

// ONE TOOL TO RUN ANY SQL
const executeSQLTool = tool(
  async ({ sql }) => {
    console.log(`\n🔵 Executing SQL:\n${sql}\n`);
    
    try {
      const result = await pool.query(sql);
      
      // Handle different types of queries
      if (result.command === 'SELECT') {
        console.log(`✅ Found ${result.rows.length} rows`);
        return JSON.stringify({
          success: true,
          rows: result.rows,
          rowCount: result.rows.length
        });
      } else if (result.command === 'INSERT') {
        console.log(`✅ Inserted ${result.rowCount} rows`);
        return JSON.stringify({
          success: true,
          message: `Inserted ${result.rowCount} row(s)`,
          rowCount: result.rowCount
        });
      } else if (result.command === 'UPDATE') {
        console.log(`✅ Updated ${result.rowCount} rows`);
        return JSON.stringify({
          success: true,
          message: `Updated ${result.rowCount} row(s)`,
          rowCount: result.rowCount
        });
      } else if (result.command === 'DELETE') {
        console.log(`✅ Deleted ${result.rowCount} rows`);
        return JSON.stringify({
          success: true,
          message: `Deleted ${result.rowCount} row(s)`,
          rowCount: result.rowCount
        });
      } else {
        console.log(`✅ Command executed: ${result.command}`);
        return JSON.stringify({
          success: true,
          message: `${result.command} executed successfully`,
          command: result.command
        });
      }
    } catch (error) {
      console.error(`❌ SQL Error: ${error.message}`);
      return JSON.stringify({
        success: false,
        error: error.message
      });
    }
  },
  {
    name: "execute_sql",
    description: "Execute any SQL query on PostgreSQL database (CREATE, SELECT, INSERT, UPDATE, DELETE, etc.). Returns query results or confirmation.",
    schema: z.object({
      sql: z.string().describe("The SQL query to execute"),
    }),
  }
);

// Initialize model
const model = new ChatOllama({
  model: "nemotron-3-nano:30b",
  baseUrl: "https://ollama.com",
  headers: {
    Authorization: "Bearer " + process.env.OLLAMA_API_KEY,
  },
  temperature: 0,
});

// Setup
const tools = [executeSQLTool];
const modelWithTools = model.bindTools(tools);

// AUTO AGENT
async function ask(question) {
  const messages = [
    { 
      role: "system", 
      content: "You are a PostgreSQL database assistant. You can execute any SQL query. Always use proper SQL syntax. For PostgreSQL, use SERIAL for auto-increment IDs."
    },
    { role: "user", content: question }
  ];
  
  for (let i = 0; i < 10; i++) {
    const response = await modelWithTools.invoke(messages);
    messages.push(response);
    
    if (!response.tool_calls?.length) return response.content;
    
    for (const tc of response.tool_calls) {
      const tool = tools.find(t => t.name === tc.name);
      const result = await tool.invoke(tc.args);
      messages.push({ role: "tool", content: result, tool_call_id: tc.id });
    }
  }
}

// DEMO - Comment out if you don't want to run
async function demo() {
  console.log("🚀 PostgreSQL AI Agent - ONE TOOL TO RULE THEM ALL\n");
  console.log("=".repeat(60));
  
  // Create table
  console.log("\n1️⃣  Creating users table...");
  console.log(await ask("Create a table called users with columns: id (auto-increment primary key), name (text), email (text), age (integer), created_at (timestamp with default now)"));
  
  console.log("\n" + "=".repeat(60));
  
  // Insert data
  console.log("\n2️⃣  Adding users...");
  console.log(await ask("Insert 3 users: Alice (alice@test.com, 28), Bob (bob@test.com, 35), Carol (carol@test.com, 22)"));
  
  console.log("\n" + "=".repeat(60));
  
  // Query data
  console.log("\n3️⃣  Listing all users...");
  console.log(await ask("Show me all users"));
  
  console.log("\n" + "=".repeat(60));
  
  // Complex query
  console.log("\n4️⃣  Finding users over 25...");
  console.log(await ask("Find all users older than 25"));
  
  console.log("\n" + "=".repeat(60));
  
  // Update
  console.log("\n5️⃣  Updating user...");
  console.log(await ask("Update Alice's age to 29"));
  
  console.log("\n" + "=".repeat(60));
  
  // Count
  console.log("\n6️⃣  Counting users...");
  console.log(await ask("How many users are in the database?"));
  
  console.log("\n" + "=".repeat(60));
  
  // Cleanup
  console.log("\n7️⃣  Cleanup...");
  console.log(await ask("Drop the users table"));
  
  console.log("\n" + "=".repeat(60));
  console.log("\n✅ Demo complete!");
}

// Run demo if DATABASE_URL is set
if (process.env.DATABASE_URL) {
  demo().then(() => {
    pool.end();
    process.exit(0);
  }).catch(err => {
    console.error("Error:", err);
    pool.end();
    process.exit(1);
  });
} else {
  console.log("⚠️  Set DATABASE_URL in .env file");
  console.log("Example: DATABASE_URL=postgresql://user:password@localhost:5432/dbname");
  process.exit(1);
}
