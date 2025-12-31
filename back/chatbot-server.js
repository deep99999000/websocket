import { configDotenv } from "dotenv";
import { ChatOllama } from "@langchain/ollama";
import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { Server } from "socket.io";
import { createServer } from "http";
import pg from "pg";

configDotenv();

const { Pool } = pg;

// PostgreSQL connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// DATABASE MANAGEMENT TOOLS

// 1. Execute SQL Query
const executeSQLTool = tool(
  async ({ sql }) => {
    console.log(`🔵 SQL: ${sql}`);
    try {
      const result = await pool.query(sql);
      if (result.command === 'SELECT') {
        return JSON.stringify({ 
          success: true, 
          rows: result.rows, 
          rowCount: result.rows.length,
          fields: result.fields?.map(f => ({ name: f.name, type: f.dataTypeID }))
        });
      }
      return JSON.stringify({ 
        success: true, 
        message: `${result.command} executed successfully`, 
        rowCount: result.rowCount 
      });
    } catch (error) {
      return JSON.stringify({ success: false, error: error.message });
    }
  },
  {
    name: "execute_sql",
    description: "Execute any SQL query (SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP)",
    schema: z.object({
      sql: z.string().describe("The SQL query to execute"),
    }),
  }
);

// 2. List All Tables
const listTablesTool = tool(
  async () => {
    console.log(`📋 Listing all tables`);
    try {
      const result = await pool.query(`
        SELECT table_name, table_type 
        FROM information_schema.tables 
        WHERE table_schema = 'public'
        ORDER BY table_name
      `);
      return JSON.stringify({ success: true, tables: result.rows });
    } catch (error) {
      return JSON.stringify({ success: false, error: error.message });
    }
  },
  {
    name: "list_tables",
    description: "List all tables in the database",
    schema: z.object({}),
  }
);

// 3. Describe Table Schema
const describeTableTool = tool(
  async ({ tableName }) => {
    console.log(`🔍 Describing table: ${tableName}`);
    try {
      const result = await pool.query(`
        SELECT 
          column_name, 
          data_type, 
          character_maximum_length,
          is_nullable,
          column_default
        FROM information_schema.columns 
        WHERE table_name = $1 AND table_schema = 'public'
        ORDER BY ordinal_position
      `, [tableName]);
      
      // Get constraints
      const constraints = await pool.query(`
        SELECT constraint_name, constraint_type
        FROM information_schema.table_constraints
        WHERE table_name = $1 AND table_schema = 'public'
      `, [tableName]);
      
      return JSON.stringify({ 
        success: true, 
        columns: result.rows,
        constraints: constraints.rows
      });
    } catch (error) {
      return JSON.stringify({ success: false, error: error.message });
    }
  },
  {
    name: "describe_table",
    description: "Get detailed schema information about a specific table including columns, types, and constraints",
    schema: z.object({
      tableName: z.string().describe("The name of the table to describe"),
    }),
  }
);

// 4. Get Table Statistics
const getTableStatsTool = tool(
  async ({ tableName }) => {
    console.log(`📊 Getting stats for: ${tableName}`);
    try {
      const countResult = await pool.query(`SELECT COUNT(*) as count FROM ${tableName}`);
      const sizeResult = await pool.query(`
        SELECT pg_size_pretty(pg_total_relation_size($1)) as size
      `, [tableName]);
      
      return JSON.stringify({ 
        success: true, 
        rowCount: countResult.rows[0].count,
        tableSize: sizeResult.rows[0].size
      });
    } catch (error) {
      return JSON.stringify({ success: false, error: error.message });
    }
  },
  {
    name: "get_table_stats",
    description: "Get statistics about a table (row count, size, etc.)",
    schema: z.object({
      tableName: z.string().describe("The name of the table"),
    }),
  }
);

// 5. Get Database Size & Info
const getDatabaseInfoTool = tool(
  async () => {
    console.log(`🗄️ Getting database info`);
    try {
      const dbSize = await pool.query(`SELECT pg_size_pretty(pg_database_size(current_database())) as size`);
      const tableCount = await pool.query(`SELECT COUNT(*) as count FROM information_schema.tables WHERE table_schema = 'public'`);
      const version = await pool.query(`SELECT version()`);
      
      return JSON.stringify({ 
        success: true, 
        databaseSize: dbSize.rows[0].size,
        tableCount: tableCount.rows[0].count,
        version: version.rows[0].version
      });
    } catch (error) {
      return JSON.stringify({ success: false, error: error.message });
    }
  },
  {
    name: "get_database_info",
    description: "Get overall database information (size, table count, version)",
    schema: z.object({}),
  }
);

// 6. Analyze Query Performance
const explainQueryTool = tool(
  async ({ sql }) => {
    console.log(`⚡ Explaining query: ${sql}`);
    try {
      const result = await pool.query(`EXPLAIN ANALYZE ${sql}`);
      return JSON.stringify({ 
        success: true, 
        plan: result.rows.map(r => r['QUERY PLAN']).join('\n')
      });
    } catch (error) {
      return JSON.stringify({ success: false, error: error.message });
    }
  },
  {
    name: "explain_query",
    description: "Analyze query execution plan and performance (use EXPLAIN ANALYZE)",
    schema: z.object({
      sql: z.string().describe("The SELECT query to analyze"),
    }),
  }
);

// 7. Search Tables/Columns
const searchSchemaTool = tool(
  async ({ searchTerm }) => {
    console.log(`🔎 Searching schema for: ${searchTerm}`);
    try {
      const result = await pool.query(`
        SELECT table_name, column_name, data_type
        FROM information_schema.columns
        WHERE table_schema = 'public' 
        AND (table_name ILIKE $1 OR column_name ILIKE $1)
        ORDER BY table_name, ordinal_position
      `, [`%${searchTerm}%`]);
      
      return JSON.stringify({ success: true, results: result.rows });
    } catch (error) {
      return JSON.stringify({ success: false, error: error.message });
    }
  },
  {
    name: "search_schema",
    description: "Search for tables or columns by name",
    schema: z.object({
      searchTerm: z.string().describe("The search term to find in table/column names"),
    }),
  }
);

// 8. Get Table Relationships
const getRelationshipsTool = tool(
  async ({ tableName }) => {
    console.log(`🔗 Getting relationships for: ${tableName}`);
    try {
      const result = await pool.query(`
        SELECT
          tc.table_name, 
          kcu.column_name,
          ccu.table_name AS foreign_table_name,
          ccu.column_name AS foreign_column_name
        FROM information_schema.table_constraints AS tc
        JOIN information_schema.key_column_usage AS kcu
          ON tc.constraint_name = kcu.constraint_name
        JOIN information_schema.constraint_column_usage AS ccu
          ON ccu.constraint_name = tc.constraint_name
        WHERE tc.constraint_type = 'FOREIGN KEY'
        AND (tc.table_name = $1 OR ccu.table_name = $1)
      `, [tableName]);
      
      return JSON.stringify({ success: true, relationships: result.rows });
    } catch (error) {
      return JSON.stringify({ success: false, error: error.message });
    }
  },
  {
    name: "get_relationships",
    description: "Get foreign key relationships for a table",
    schema: z.object({
      tableName: z.string().describe("The table name"),
    }),
  }
);

// Initialize AI model
const model = new ChatOllama({
  model: "kimi-k2:1t",
  baseUrl: "https://ollama.com",
  headers: {
    Authorization: "Bearer " + process.env.OLLAMA_API_KEY,
  },
  temperature: 0,
});

const tools = [
  executeSQLTool,
  listTablesTool,
  describeTableTool,
  getTableStatsTool,
  getDatabaseInfoTool,
  explainQueryTool,
  searchSchemaTool,
  getRelationshipsTool
];
const modelWithTools = model.bindTools(tools);

// Store chat history per socket (max 20 messages)
const chatHistories = new Map();

// AI Agent with history
async function askAgent(question, socketId, onProgress) {
  // Get or create chat history for this socket
  if (!chatHistories.has(socketId)) {
    chatHistories.set(socketId, [
      { 
        role: "system", 
        content: `You are an expert PostgreSQL Database Administrator AI Assistant. 

You have access to powerful database management tools:
- Execute any SQL query (SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP)
- List all tables and their schemas
- Analyze table statistics and relationships
- Optimize query performance
- Search database schema
- Monitor database health

Guidelines:
1. Always confirm destructive operations (DROP, DELETE, TRUNCATE) before executing
2. Provide clear explanations of query results
3. Suggest optimizations when appropriate
4. Format results in a readable way
5. Be proactive in suggesting best practices
6. When showing data, format it as tables or lists

Be helpful, precise, and professional.` 
      }
    ]);
  }
  
  const history = chatHistories.get(socketId);
  
  // Add user message to history
  history.push({ role: "user", content: question });
  
  // Keep only last 20 messages (plus system message)
  if (history.length > 21) {
    history.splice(1, history.length - 21);
  }
  
  // Create working copy of messages
  const messages = [...history];
  
  for (let i = 0; i < 10; i++) {
    const response = await modelWithTools.invoke(messages);
    messages.push(response);
    
    // If agent is calling tools, notify user
    if (response.tool_calls?.length) {
      onProgress(`🔧 Using ${response.tool_calls.length} tool(s)...`);
      
      for (const tc of response.tool_calls) {
        const tool = tools.find(t => t.name === tc.name);
        const result = await tool.invoke(tc.args);
        messages.push({ role: "tool", content: result, tool_call_id: tc.id });
      }
    } else {
      // Add AI response to history
      history.push({ role: "assistant", content: response.content });
      
      // Keep only last 20 messages (plus system message)
      if (history.length > 21) {
        history.splice(1, history.length - 21);
      }
      
      return response.content;
    }
  }
  return "I couldn't complete the task.";
}

// Create HTTP server
const httpServer = createServer();

// Create Socket.IO server
const io = new Server(httpServer, {
  cors: {
    origin: "*", // Allow all origins in development
    methods: ["GET", "POST"],
    credentials: true
  }
});

// Socket.IO connection handling
io.on("connection", (socket) => {
  console.log(`✅ Client connected: ${socket.id}`);
  
  socket.on("message", async (msg) => {
    console.log(`📩 Message from ${socket.id}: ${msg}`);
    
    try {
      // Send typing indicator
      socket.emit("typing", true);
      
      // Get AI response with history
      const response = await askAgent(msg, socket.id, (progress) => {
        socket.emit("progress", progress);
      });
      
      // Send response
      socket.emit("typing", false);
      socket.emit("message", response);
      
    } catch (error) {
      console.error("Error:", error);
      socket.emit("typing", false);
      socket.emit("message", "Sorry, I encountered an error. Please try again.");
    }
  });
  
  socket.on("disconnect", () => {
    console.log(`❌ Client disconnected: ${socket.id}`);
    // Clean up chat history after disconnect
    chatHistories.delete(socket.id);
  });
  
  // Handle schema visualization requests
  socket.on("get-schema", async (request) => {
    console.log(`📊 Schema request: ${request}`);
    
    try {
      if (request === 'list_tables') {
        const result = await pool.query(`
          SELECT table_name, table_type 
          FROM information_schema.tables 
          WHERE table_schema = 'public'
          ORDER BY table_name
        `);
        socket.emit("schema-data", JSON.stringify({ success: true, tables: result.rows }));
      } 
      else if (request.startsWith('describe_table:')) {
        const tableName = request.split(':')[1];
        const columns = await pool.query(`
          SELECT 
            column_name, 
            data_type, 
            character_maximum_length,
            is_nullable,
            column_default
          FROM information_schema.columns 
          WHERE table_name = $1 AND table_schema = 'public'
          ORDER BY ordinal_position
        `, [tableName]);
        
        const constraints = await pool.query(`
          SELECT constraint_name, constraint_type
          FROM information_schema.table_constraints
          WHERE table_name = $1 AND table_schema = 'public'
        `, [tableName]);
        
        socket.emit(`schema-data-${tableName}`, JSON.stringify({ 
          success: true, 
          columns: columns.rows,
          constraints: constraints.rows
        }));
      }
      else if (request.startsWith('table_stats:')) {
        const tableName = request.split(':')[1];
        const countResult = await pool.query(`SELECT COUNT(*) as count FROM ${tableName}`);
        const sizeResult = await pool.query(`
          SELECT pg_size_pretty(pg_total_relation_size($1)) as size
        `, [tableName]);
        
        socket.emit(`stats-data-${tableName}`, JSON.stringify({ 
          success: true, 
          rowCount: countResult.rows[0].count,
          tableSize: sizeResult.rows[0].size
        }));
      }
      else if (request.startsWith('relationships:')) {
        const tableName = request.split(':')[1];
        const result = await pool.query(`
          SELECT
            tc.table_name, 
            kcu.column_name,
            ccu.table_name AS foreign_table_name,
            ccu.column_name AS foreign_column_name
          FROM information_schema.table_constraints AS tc
          JOIN information_schema.key_column_usage AS kcu
            ON tc.constraint_name = kcu.constraint_name
          JOIN information_schema.constraint_column_usage AS ccu
            ON ccu.constraint_name = tc.constraint_name
          WHERE tc.constraint_type = 'FOREIGN KEY'
          AND (tc.table_name = $1 OR ccu.table_name = $1)
        `, [tableName]);
        
        socket.emit(`rel-data-${tableName}`, JSON.stringify({ 
          success: true, 
          relationships: result.rows
        }));
      }
    } catch (error) {
      console.error("Schema error:", error);
      socket.emit("schema-error", JSON.stringify({ success: false, error: error.message }));
    }
  });
});

// Start server
const PORT = 3001;
httpServer.listen(PORT, () => {
  console.log(`🚀 Database Management AI Server running on http://localhost:${PORT}`);
  console.log(`🤖 AI Model: kimi-k2:1t`);
  console.log(`🗄️  PostgreSQL Database Management System`);
  console.log(`📊 Features: SQL Execution, Schema Analysis, Performance Tuning, Data Insights`);
});
