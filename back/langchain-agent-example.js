import { configDotenv } from "dotenv";
import { ChatOllama } from "@langchain/ollama";
import { tool } from "@langchain/core/tools";
import { z } from "zod";

configDotenv();

// Define multiple tools
const getTemperatureTool = tool(
  async ({ city }) => {
    const temperatures = {
      'New York': '22°C',
      'London': '15°C',
      'Tokyo': '18°C',
      'Paris': '17°C',
      'Sydney': '25°C',
    };
    const temp = temperatures[city] ?? 'Unknown';
    console.log(`🌡️  Getting temperature for ${city}: ${temp}`);
    return `The current temperature in ${city} is ${temp}`;
  },
  {
    name: "get_temperature",
    description: "Get the current temperature for a city",
    schema: z.object({
      city: z.string().describe("The name of the city"),
    }),
  }
);

const getWeatherTool = tool(
  async ({ city }) => {
    const weather = {
      'New York': 'Sunny',
      'London': 'Cloudy',
      'Tokyo': 'Partly Cloudy',
      'Paris': 'Rainy',
      'Sydney': 'Clear',
    };
    const condition = weather[city] ?? 'Unknown';
    console.log(`☀️  Getting weather for ${city}: ${condition}`);
    return `The weather in ${city} is ${condition}`;
  },
  {
    name: "get_weather",
    description: "Get the current weather condition for a city",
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
  temperature: 0,
});

// Define the tools array
const tools = [getTemperatureTool, getWeatherTool];
const modelWithTools = model.bindTools(tools);

// AUTO AGENT - handles everything automatically
async function ask(question) {
  const messages = [{ role: "user", content: question }];
  
  for (let i = 0; i < 10; i++) {
    const response = await modelWithTools.invoke(messages);
    console.log("response",response);
    
    messages.push(response);
    
    if (!response.tool_calls?.length) return response.content;
    
    for (const tc of response.tool_calls) {
      const tool = tools.find(t => t.name === tc.name);
      const result = await tool.invoke(tc.args);
      messages.push({ role: "tool", content: result, tool_call_id: tc.id });
    }
  }
}

// USE IT - just ask and get answer
console.log(await ask("whats sum of temp of Tokyo+London"));