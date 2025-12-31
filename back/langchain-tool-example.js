import { configDotenv } from "dotenv";
import { ChatOllama } from "@langchain/ollama";
import { tool } from "@langchain/core/tools";
import { z } from "zod";

configDotenv();

// Define the temperature tool using LangChain's tool function
const getTemperatureTool = tool(
  async ({ city }) => {
    const temperatures = {
      'New York': '22°C',
      'London': '15°C',
      'Tokyo': '18°C',
    };
    const temp = temperatures[city] ?? 'Unknown';
    console.log(`🔧 Tool called: get_temperature for ${city} -> ${temp}`);
    return temp;
  },
  {
    name: "get_temperature",
    description: "Get the current temperature for a city",
    schema: z.object({
      city: z.string().describe("The name of the city"),
    }),
  }
);

// Initialize ChatOllama
const model = new ChatOllama({
  model: "kimi-k2:1t",
  baseUrl: "https://ollama.com",
  headers: {
    Authorization: "Bearer " + process.env.OLLAMA_API_KEY,
  },
});

// Bind the tool to the model
const modelWithTools = model.bindTools([getTemperatureTool]);

// Invoke the model with a question
console.log("📤 Sending question: What's the temperature in Tokyo?\n");

const response = await modelWithTools.invoke("What's the temperature in Tokyo?");

console.log("📥 Response:", response);
console.log("\n🤖 AI Message:", response.content);

// Check if there are tool calls
if (response.tool_calls && response.tool_calls.length > 0) {
  console.log("\n🔧 Tool Calls Detected:", response.tool_calls);
  
  // Execute the tool
  const toolCall = response.tool_calls[0];
  const toolResult = await getTemperatureTool.invoke(toolCall.args);
  
  console.log("\n✅ Tool Result:", toolResult);
  
  // Send tool result back to get final answer
  const messages = [
    { role: "user", content: "What's the temperature in Tokyo?" },
    response,
    {
      role: "tool",
      content: toolResult,
      tool_call_id: toolCall.id,
    },
  ];
  
  const finalResponse = await model.invoke(messages);
  console.log("\n💬 Final Answer:", finalResponse.content);
} else {
  console.log("\n⚠️ No tool calls were made.");
}
