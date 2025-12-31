import { configDotenv } from "dotenv";
import { ChatOllama } from "@langchain/ollama";
import { tool } from "@langchain/core/tools";
import { z } from "zod";
import express from "express"
import parseAIJson from "./lib/parseaijson.js";
configDotenv();

// FAKE DB - replace with your real DB
const fakeDB = {
  users: [
    { id: 1, name: "John", email: "john@example.com", age: 30 },
    { id: 2, name: "Sarah", email: "sarah@example.com", age: 25 },
    { id: 3, name: "Mike", email: "mike@example.com", age: 35 },
  ]
};

// DATABASE TOOLS
const getUsersTool = tool(
  async () => {
    console.log("📊 Fetching all users from DB...");
    // await db.query("SELECT * FROM users") in real app
    return JSON.stringify(fakeDB.users);
  },
  {
    name: "get_users",
    description: "Get all users from the database",
    schema: z.object({}),
  }
);

const getUserByIdTool = tool(
  async ({ id }) => {
    console.log(`🔍 Fetching user with ID ${id}...`);
    // await db.query("SELECT * FROM users WHERE id = ?", [id]) in real app
    const user = fakeDB.users.find(u => u.id === id);
    return JSON.stringify(user || { error: "User not found" });
  },
  {
    name: "get_user_by_id",
    description: "Get a specific user by their ID",
    schema: z.object({
      id: z.number().describe("The user ID"),
    }),
  }
);

const createUserTool = tool(
  async ({ name, email, age }) => {
    console.log(`➕ Creating user: ${name}...`);
    // await db.query("INSERT INTO users (name, email, age) VALUES (?, ?, ?)", [name, email, age])
    const newUser = { id: fakeDB.users.length + 1, name, email, age };
    fakeDB.users.push(newUser);
    return `User created successfully: ${JSON.stringify(newUser)}`;
  },
  {
    name: "create_user",
    description: "Create a new user in the database",
    schema: z.object({
      name: z.string().describe("The user's name"),
      email: z.string().describe("The user's email"),
      age: z.number().describe("The user's age"),
    }),
  }
);

const updateUserTool = tool(
  async ({ id, name, email, age }) => {
    console.log(`✏️  Updating user ${id}...`);
    // await db.query("UPDATE users SET name=?, email=?, age=? WHERE id=?", [name, email, age, id])
    const user = fakeDB.users.find(u => u.id === id);
    if (!user) return JSON.stringify({ error: "User not found" });
    
    if (name) user.name = name;
    if (email) user.email = email;
    if (age) user.age = age;
    return `User updated: ${JSON.stringify(user)}`;
  },
  {
    name: "update_user",
    description: "Update an existing user's information",
    schema: z.object({
      id: z.number().describe("The user ID to update"),
      name: z.string().optional().describe("New name (optional)"),
      email: z.string().optional().describe("New email (optional)"),
      age: z.number().optional().describe("New age (optional)"),
    }),
  }
);

const deleteUserTool = tool(
  async ({ id }) => {
    console.log(`🗑️  Deleting user ${id}...`);
    // await db.query("DELETE FROM users WHERE id = ?", [id])
    const index = fakeDB.users.findIndex(u => u.id === id);
    if (index === -1) return JSON.stringify({ error: "User not found" });
    
    const deleted = fakeDB.users.splice(index, 1);
    return `User deleted: ${JSON.stringify(deleted[0])}`;
  },
  {
    name: "delete_user",
    description: "Delete a user from the database",
    schema: z.object({
      id: z.number().describe("The user ID to delete"),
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

// Setup tools
const tools = [getUsersTool, getUserByIdTool, createUserTool, updateUserTool, deleteUserTool];
const modelWithTools = model.bindTools(tools);

// AUTO AGENT
async function ask(question) {
  const messages = [{ role: "user", content: question }];
  
  while (true) {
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


const app = express()
app.listen(8000,async () => {
    console.log("serve started");
    
})
app.get("/",async (req,res) => {
    const a = await ask("first fetch all user to see db struct than add name deep and other value random and than show all users updated list  in strict json format no extra text only json nothing esle")
    res.send(parseAIJson(a))
})