import { modelWithTools, tools } from './tools';

const SYSTEM_MESSAGE = {
  role: "system" as const,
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
};

// Store chat histories (in production, use Redis or database)
const chatHistories = new Map<string, any[]>();

export async function askAgent(
  question: string, 
  sessionId: string,
  onProgress?: (message: string) => void
) {
  // Get or create history for this session
  let history = chatHistories.get(sessionId) || [];
  
  // Add system message if new session
  const messages: any[] = history.length === 0 
    ? [SYSTEM_MESSAGE, { role: "user", content: question }]
    : [...history, { role: "user", content: question }];
  
  // Collect progress logs with descriptions
  const progressLogs: string[] = [];
  const logProgress = (msg: string) => {
    progressLogs.push(msg);
    onProgress?.(msg);
  };

  logProgress(`🤖 Understanding your request and checking conversation history...`);
  
  // Agent loop - up to 10 iterations
  for (let i = 0; i < 10; i++) {
    if (i === 0) {
      logProgress(`🧠 Thinking: Analyzing what needs to be done...`);
    } else {
      logProgress(`🧠 Thinking: Reviewing results and planning next steps...`);
    }
    
    const response = await modelWithTools.invoke(messages);
    messages.push(response);
    
    if (response.tool_calls?.length) {
      // Describe what tools are being used
      const toolDescriptions: { [key: string]: string } = {
        'execute_sql': 'Running SQL query on database',
        'list_tables': 'Fetching list of all tables',
        'describe_table': 'Getting table structure and schema',
        'get_table_stats': 'Analyzing table size and row count',
        'get_database_info': 'Retrieving database information',
        'search_schema': 'Searching through database schema',
        'get_relationships': 'Finding foreign key relationships'
      };
      
      for (const tc of response.tool_calls) {
        const description = toolDescriptions[tc.name] || `Executing ${tc.name.replace(/_/g, ' ')}`;
        logProgress(`⚙️  ${description}...`);
        
        const tool = tools.find(t => t.name === tc.name);
        if (tool) {
          const result = await tool.invoke(tc.args);
          messages.push({ role: "tool", content: result, tool_call_id: tc.id });
        }
      }
      
      logProgress(`📊 Processing database results...`);
    } else {
      // Final response - save to history
      logProgress(`✨ Preparing final answer for you...`);
      
      const newHistory = [
        ...history,
        { role: "user", content: question },
        { role: "assistant", content: response.content }
      ];
      
      // Keep only last 20 messages (10 exchanges)
      if (newHistory.length > 20) {
        newHistory.splice(0, newHistory.length - 20);
      }
      
      chatHistories.set(sessionId, newHistory);
      
      return {
        response: response.content,
        logs: progressLogs
      };
    }
  }
  
  logProgress(`⚠️ Task is too complex, please break it into smaller steps`);
  return {
    response: "I couldn't complete the task in 10 iterations. Please try breaking it into smaller steps.",
    logs: progressLogs
  };
}

// Clear history for a session
export function clearHistory(sessionId: string) {
  chatHistories.delete(sessionId);
}

// Get history for debugging
export function getHistory(sessionId: string) {
  return chatHistories.get(sessionId) || [];
}
