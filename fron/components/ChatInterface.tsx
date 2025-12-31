'use client';

import { useState, useEffect, useRef } from 'react';
import { sendChatMessage, clearChatHistory } from '@/app/actions/chat';
import Link from 'next/link';

interface Message {
  role: 'user' | 'ai' | 'progress';
  text: string;
}

export default function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [currentStage, setCurrentStage] = useState<string>('');
  const [sessionId] = useState(() => `session-${Date.now()}-${Math.random()}`);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const stageIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, currentStage]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setIsLoading(true);
    setCurrentStage('🤖 Starting...');

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMessage, sessionId }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) throw new Error('No reader available');

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = JSON.parse(line.slice(6));
            
            if (data.type === 'progress') {
              setCurrentStage(data.data);
            } else if (data.type === 'response') {
              setCurrentStage('');
              setMessages(prev => [...prev, { role: 'ai', text: data.data }]);
            } else if (data.type === 'error') {
              setCurrentStage('');
              setMessages(prev => [...prev, { 
                role: 'ai', 
                text: `Error: ${data.data}` 
              }]);
            }
          }
        }
      }
    } catch (error: any) {
      setCurrentStage('');
      setMessages(prev => [...prev, { 
        role: 'ai', 
        text: `Error: ${error.message}` 
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearHistory = async () => {
    if (confirm('Clear chat history? This will reset the AI\'s memory of our conversation.')) {
      await clearChatHistory(sessionId);
      setMessages([]);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-gray-900">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-900 to-purple-900 border-b border-blue-700 p-4">
        <div className="flex items-center justify-between max-w-4xl mx-auto">
          <div>
            <h1 className="text-2xl font-bold text-white">🗄️ AI Database Manager</h1>
            <p className="text-sm text-blue-200">PostgreSQL + AI-Powered Management</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleClearHistory}
              className="px-3 py-2 bg-red-600 hover:bg-red-700 rounded-lg transition text-sm font-medium"
              title="Clear chat history"
            >
              🗑️ Clear
            </button>
            <Link
              href="/schema-diagram"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition text-sm font-medium flex items-center gap-2"
            >
              <span>🗺️</span>
              <span>Schema Diagram</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="max-w-4xl mx-auto space-y-4">
          {messages.length === 0 && (
            <div className="text-center text-gray-500 mt-12">
              <div className="text-6xl mb-4">🗄️</div>
              <h2 className="text-2xl font-bold text-white mb-2">AI Database Management</h2>
              <p className="text-gray-400 mb-8">Natural language database operations powered by AI with conversation memory</p>
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-w-5xl mx-auto">
                <button
                  onClick={() => setInput("Show me all tables in the database")}
                  className="p-4 bg-gradient-to-br from-blue-800 to-blue-900 hover:from-blue-700 hover:to-blue-800 rounded-lg text-left transition shadow-lg"
                >
                  <div className="font-semibold text-white text-lg mb-1">📋 List Tables</div>
                  <div className="text-sm text-blue-200">View all database tables</div>
                </button>
                <button
                  onClick={() => setInput("Create a users table with id, name, email, and created_at")}
                  className="p-4 bg-gradient-to-br from-green-800 to-green-900 hover:from-green-700 hover:to-green-800 rounded-lg text-left transition shadow-lg"
                >
                  <div className="font-semibold text-white text-lg mb-1">➕ Create Table</div>
                  <div className="text-sm text-green-200">Design new table schemas</div>
                </button>
                <button
                  onClick={() => setInput("What's the database size and how many tables do I have?")}
                  className="p-4 bg-gradient-to-br from-purple-800 to-purple-900 hover:from-purple-700 hover:to-purple-800 rounded-lg text-left transition shadow-lg"
                >
                  <div className="font-semibold text-white text-lg mb-1">📊 Database Info</div>
                  <div className="text-sm text-purple-200">Get database statistics</div>
                </button>
                <button
                  onClick={() => setInput("Describe the users table structure")}
                  className="p-4 bg-gradient-to-br from-orange-800 to-orange-900 hover:from-orange-700 hover:to-orange-800 rounded-lg text-left transition shadow-lg"
                >
                  <div className="font-semibold text-white text-lg mb-1">🔍 Table Schema</div>
                  <div className="text-sm text-orange-200">Analyze table structure</div>
                </button>
                <button
                  onClick={() => setInput("Show me all rows from the users table")}
                  className="p-4 bg-gradient-to-br from-pink-800 to-pink-900 hover:from-pink-700 hover:to-pink-800 rounded-lg text-left transition shadow-lg"
                >
                  <div className="font-semibold text-white text-lg mb-1">🔎 Query Data</div>
                  <div className="text-sm text-pink-200">Search and retrieve data</div>
                </button>
                <button
                  onClick={() => setInput("Search for any column containing 'email'")}
                  className="p-4 bg-gradient-to-br from-teal-800 to-teal-900 hover:from-teal-700 hover:to-teal-800 rounded-lg text-left transition shadow-lg"
                >
                  <div className="font-semibold text-white text-lg mb-1">🔎 Search Schema</div>
                  <div className="text-sm text-teal-200">Find tables and columns</div>
                </button>
              </div>
              <div className="mt-8 text-gray-500 text-sm">
                <p>💡 Try: "Insert a new user", "Analyze query performance", "Show relationships"</p>
                <p className="mt-2">🧠 The AI remembers your conversation (last 20 messages)</p>
              </div>
            </div>
          )}

          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`rounded-lg p-3 ${
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white max-w-[80%]'
                    : msg.role === 'progress'
                    ? 'bg-gradient-to-r from-gray-800 to-gray-700 text-gray-300 text-sm border-l-4 border-blue-500 max-w-[90%]'
                    : 'bg-gray-800 text-white max-w-[80%]'
                }`}
              >
                <div className={msg.role === 'progress' ? 'flex items-center gap-2' : 'whitespace-pre-wrap'}>
                  {msg.role === 'progress' && (
                    <span className="inline-block">⏳</span>
                  )}
                  <span>{msg.text}</span>
                </div>
              </div>
            </div>
          ))}

          {isLoading && currentStage && (
            <div className="flex justify-start">
              <div className="bg-gradient-to-r from-blue-900 to-purple-900 rounded-lg p-4 border-l-4 border-blue-400 shadow-lg max-w-[90%]">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="w-5 h-5 border-4 border-blue-400 border-t-transparent rounded-full animate-spin"></div>
                  </div>
                  <span className="text-white font-medium">{currentStage}</span>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input */}
      <div className="bg-gray-800 border-t border-gray-700 p-4">
        <form onSubmit={handleSubmit} className="max-w-4xl mx-auto">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about your database... (AI remembers conversation context)"
              disabled={isLoading}
              className="flex-1 bg-gray-700 text-white rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 placeholder:text-gray-500"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold px-8 py-3 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition shadow-lg"
            >
              Send
            </button>
          </div>
          <div className="text-xs text-gray-500 mt-2 flex items-center justify-between">
            <span>💡 Natural language: "Show tables", "Create table", "Insert data", "Follow up on previous query"</span>
            <span className="text-green-400">🧠 History: {messages.filter(m => m.role !== 'progress').length} messages</span>
          </div>
        </form>
      </div>
    </div>
  );
}
