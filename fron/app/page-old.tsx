'use client';

import { useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

export default function Home() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [messages, setMessages] = useState<{ role: 'user' | 'ai' | 'progress'; text: string }[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const newSocket = io('http://localhost:3001');
    
    newSocket.on('connect', () => {
      console.log('Connected to server');
      setIsConnected(true);
    });
    
    newSocket.on('disconnect', () => {
      console.log('Disconnected from server');
      setIsConnected(false);
    });
    
    newSocket.on('message', (msg: string) => {
      setMessages((prev) => [...prev, { role: 'ai', text: msg }]);
    });
    
    newSocket.on('typing', (typing: boolean) => {
      setIsTyping(typing);
    });
    
    newSocket.on('progress', (progress: string) => {
      setMessages((prev) => [...prev, { role: 'progress', text: progress }]);
    });
    
    setSocket(newSocket);
    
    return () => {
      newSocket.close();
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !socket) return;
    
    setMessages((prev) => [...prev, { role: 'user', text: input }]);
    socket.emit('message', input);
    setInput('');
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
          <div className="flex items-center gap-4">
            <a
              href="/schema-diagram"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition text-sm font-medium flex items-center gap-2"
            >
              <span>🗺️</span>
              <span>Schema Diagram</span>
            </a>
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-400'} shadow-lg`} />
              <span className="text-sm text-blue-200">
                {isConnected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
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
              <p className="text-gray-400 mb-8">Natural language database operations powered by AI</p>
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-w-5xl mx-auto">
                <button
                  onClick={() => { setInput("Show me all tables in the database"); }}
                  className="p-4 bg-gradient-to-br from-blue-800 to-blue-900 hover:from-blue-700 hover:to-blue-800 rounded-lg text-left transition shadow-lg"
                >
                  <div className="font-semibold text-white text-lg mb-1">📋 List Tables</div>
                  <div className="text-sm text-blue-200">View all database tables</div>
                </button>
                <button
                  onClick={() => { setInput("Create a users table with id, name, email, and created_at"); }}
                  className="p-4 bg-gradient-to-br from-green-800 to-green-900 hover:from-green-700 hover:to-green-800 rounded-lg text-left transition shadow-lg"
                >
                  <div className="font-semibold text-white text-lg mb-1">➕ Create Table</div>
                  <div className="text-sm text-green-200">Design new table schemas</div>
                </button>
                <button
                  onClick={() => { setInput("What's the database size and how many tables do I have?"); }}
                  className="p-4 bg-gradient-to-br from-purple-800 to-purple-900 hover:from-purple-700 hover:to-purple-800 rounded-lg text-left transition shadow-lg"
                >
                  <div className="font-semibold text-white text-lg mb-1">📊 Database Info</div>
                  <div className="text-sm text-purple-200">Get database statistics</div>
                </button>
                <button
                  onClick={() => { setInput("Describe the users table structure"); }}
                  className="p-4 bg-gradient-to-br from-orange-800 to-orange-900 hover:from-orange-700 hover:to-orange-800 rounded-lg text-left transition shadow-lg"
                >
                  <div className="font-semibold text-white text-lg mb-1">🔍 Table Schema</div>
                  <div className="text-sm text-orange-200">Analyze table structure</div>
                </button>
                <button
                  onClick={() => { setInput("Show me all rows from the users table"); }}
                  className="p-4 bg-gradient-to-br from-pink-800 to-pink-900 hover:from-pink-700 hover:to-pink-800 rounded-lg text-left transition shadow-lg"
                >
                  <div className="font-semibold text-white text-lg mb-1">🔎 Query Data</div>
                  <div className="text-sm text-pink-200">Search and retrieve data</div>
                </button>
                <button
                  onClick={() => { setInput("Search for any column containing 'email'"); }}
                  className="p-4 bg-gradient-to-br from-teal-800 to-teal-900 hover:from-teal-700 hover:to-teal-800 rounded-lg text-left transition shadow-lg"
                >
                  <div className="font-semibold text-white text-lg mb-1">🔎 Search Schema</div>
                  <div className="text-sm text-teal-200">Find tables and columns</div>
                </button>
              </div>
              <div className="mt-8 text-gray-500 text-sm">
                <p>💡 Try: "Insert a new user", "Analyze query performance", "Show relationships"</p>
              </div>
            </div>
          )}

          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] rounded-lg p-4 ${
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : msg.role === 'progress'
                    ? 'bg-gray-700 text-gray-300 text-sm italic'
                    : 'bg-gray-800 text-white'
                }`}
              >
                {msg.role === 'ai' ? (
                  <div className="prose prose-invert max-w-none">
                    <div className="whitespace-pre-wrap">{msg.text}</div>
                  </div>
                ) : (
                  <div>{msg.text}</div>
                )}
              </div>
            </div>
          ))}

          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-gray-800 rounded-lg p-4">
                <div className="flex space-x-2">
                  <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input */}
      <div className="bg-gray-800 border-t border-gray-700 p-4">
        <form onSubmit={sendMessage} className="max-w-4xl mx-auto">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about your database... (e.g., 'List all tables', 'Create a users table')"
              disabled={!isConnected}
              className="flex-1 bg-gray-700 text-white rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 placeholder:text-gray-500"
            />
            <button
              type="submit"
              disabled={!isConnected || !input.trim()}
              className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold px-8 py-3 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition shadow-lg"
            >
              Send
            </button>
          </div>
          <div className="text-xs text-gray-500 mt-2">
            💡 Natural language commands: "Show tables", "Create table", "Insert data", "Analyze performance"
          </div>
        </form>
      </div>
    </div>
  );
}
