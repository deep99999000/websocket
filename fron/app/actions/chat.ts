'use server';

import { askAgent, clearHistory } from '@/lib/ai/agent';

export async function sendChatMessage(message: string, sessionId: string) {
  try {
    const result = await askAgent(message, sessionId);
    return { 
      success: true, 
      response: result.response,
      logs: result.logs
    };
  } catch (error: any) {
    console.error('Chat error:', error);
    return { success: false, error: error.message };
  }
}

export async function clearChatHistory(sessionId: string) {
  try {
    clearHistory(sessionId);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
