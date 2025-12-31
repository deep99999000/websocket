import { configDotenv } from "dotenv";
import { Ollama } from "ollama";
import parseAIJson from "./lib/parseaijson.js";

configDotenv();

function getTemperature(city) {
  const temperatures = {
    'New York': '22°C',
    'London': '15°C',
    'Tokyo': '18°C',
  }
  return temperatures[city] ?? 'Unknown'
}

const tools = [
  {
    type: 'function',
    function: {
      name: 'get_temperature',
      description: 'Get the current temperature for a city',
      parameters: {
        type: 'object',
        required: ['city'],
        properties: {
          city: { type: 'string', description: 'The name of the city' },
        },
      },
    },
  },
]


const ollama = new Ollama({
  host: "https://ollama.com",
  headers: {
    Authorization: "Bearer " + process.env.OLLAMA_API_KEY,
  },
});

const messages = [{ role: 'user', content: "whats temp of Tokyo" }]

const response = await ollama.chat({
  model: "kimi-k2:1t",
  messages,
  tools,
  think:true
});

messages.push(response.message)
if (response.message.tool_calls?.length) {
  // only recommended for models which only return a single tool call
  const call = response.message.tool_calls[0]
  const args = call.function.arguments 
  const result = getTemperature(args.city)
  // add the tool result to the messages
  messages.push({ role: 'tool', tool_name: call.function.name, content: result })

  // generate the final response
  const finalResponse = await ollama.chat({ model: 'kimi-k2:1t', messages, tools, think: true })
  console.log(finalResponse.message.content)
}