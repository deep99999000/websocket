import { ChatOllama } from "@langchain/ollama";
import { tool } from "@langchain/core/tools";
import { z } from "zod";
import * as dbOps from '../database/operations';

// Initialize AI model
const model = new ChatOllama({
  model: "kimi-k2:1t",
  baseUrl: "https://ollama.com",
  headers: {
    Authorization: "Bearer " + process.env.OLLAMA_API_KEY,
  },
  temperature: 0,
});

// Database Tools
const executeSQLTool = tool(
  async ({ sql }) => {
    console.log(`🔵 SQL: ${sql}`);
    const result = await dbOps.executeSQL(sql);
    return JSON.stringify(result);
  },
  {
    name: "execute_sql",
    description: "Execute any SQL query (SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP)",
    schema: z.object({
      sql: z.string().describe("The SQL query to execute"),
    }),
  }
);

const listTablesTool = tool(
  async () => {
    console.log(`📋 Listing all tables`);
    const tables = await dbOps.listTables();
    return JSON.stringify({ success: true, tables });
  },
  {
    name: "list_tables",
    description: "List all tables in the database",
    schema: z.object({}),
  }
);

const describeTableTool = tool(
  async ({ tableName }) => {
    console.log(`🔍 Describing table: ${tableName}`);
    const result = await dbOps.describeTable(tableName);
    return JSON.stringify({ success: true, ...result });
  },
  {
    name: "describe_table",
    description: "Get detailed schema information about a specific table",
    schema: z.object({
      tableName: z.string().describe("The name of the table to describe"),
    }),
  }
);

const getTableStatsTool = tool(
  async ({ tableName }) => {
    console.log(`📊 Getting stats for: ${tableName}`);
    const result = await dbOps.getTableStats(tableName);
    return JSON.stringify({ success: true, ...result });
  },
  {
    name: "get_table_stats",
    description: "Get statistics about a table (row count, size, etc.)",
    schema: z.object({
      tableName: z.string().describe("The name of the table"),
    }),
  }
);

const getDatabaseInfoTool = tool(
  async () => {
    console.log(`🗄️ Getting database info`);
    const result = await dbOps.getDatabaseInfo();
    return JSON.stringify({ success: true, ...result });
  },
  {
    name: "get_database_info",
    description: "Get overall database information (size, table count, version)",
    schema: z.object({}),
  }
);

const searchSchemaTool = tool(
  async ({ searchTerm }) => {
    console.log(`🔎 Searching schema for: ${searchTerm}`);
    const results = await dbOps.searchSchema(searchTerm);
    return JSON.stringify({ success: true, results });
  },
  {
    name: "search_schema",
    description: "Search for tables or columns by name",
    schema: z.object({
      searchTerm: z.string().describe("The search term"),
    }),
  }
);

const getRelationshipsTool = tool(
  async ({ tableName }) => {
    console.log(`🔗 Getting relationships for: ${tableName}`);
    const relationships = await dbOps.getRelationships(tableName);
    return JSON.stringify({ success: true, relationships });
  },
  {
    name: "get_relationships",
    description: "Get foreign key relationships for a table",
    schema: z.object({
      tableName: z.string().describe("The table name"),
    }),
  }
);

export const tools = [
  executeSQLTool,
  listTablesTool,
  describeTableTool,
  getTableStatsTool,
  getDatabaseInfoTool,
  searchSchemaTool,
  getRelationshipsTool
];

export const modelWithTools = model.bindTools(tools);
