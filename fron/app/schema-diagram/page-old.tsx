'use client';

import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import Link from 'next/link';

interface Column {
  column_name: string;
  data_type: string;
  is_nullable: string;
  column_default: string | null;
  character_maximum_length: number | null;
}

interface Table {
  name: string;
  columns: Column[];
  rowCount: string;
  size: string;
  x?: number;
  y?: number;
}

interface Relationship {
  table_name: string;
  column_name: string;
  foreign_table_name: string;
  foreign_column_name: string;
}

export default function SchemaPage() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [tables, setTables] = useState<Table[]>([]);
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [loading, setLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);

  useEffect(() => {
    const newSocket = io('http://localhost:3001');
    
    newSocket.on('connect', () => {
      setIsConnected(true);
      loadSchema(newSocket);
    });
    
    newSocket.on('disconnect', () => {
      setIsConnected(false);
    });
    
    setSocket(newSocket);
    
    return () => {
      newSocket.close();
    };
  }, []);

  const loadSchema = async (socketConnection: Socket) => {
    setLoading(true);
    
    socketConnection.emit('get-schema', 'list_tables');
    socketConnection.once('schema-data', async (data: any) => {
      const result = JSON.parse(data);
      if (result.success && result.tables) {
        const tableNames = result.tables.map((t: any) => t.table_name);
        
        const tablePromises = tableNames.map((tableName: string, idx: number) => {
          return new Promise((resolve) => {
            socketConnection.emit('get-schema', `describe_table:${tableName}`);
            socketConnection.once(`schema-data-${tableName}`, (tableData: any) => {
              const tableResult = JSON.parse(tableData);
              
              socketConnection.emit('get-schema', `table_stats:${tableName}`);
              socketConnection.once(`stats-data-${tableName}`, (statsData: any) => {
                const statsResult = JSON.parse(statsData);
                
                // Position tables in a grid
                const cols = 3;
                const spacing = 380;
                const x = (idx % cols) * spacing + 80;
                const y = Math.floor(idx / cols) * 420 + 80;
                
                resolve({
                  name: tableName,
                  columns: tableResult.columns || [],
                  rowCount: statsResult.rowCount || '0',
                  size: statsResult.tableSize || '0 bytes',
                  x,
                  y
                });
              });
            });
          });
        });
        
        const allTables = await Promise.all(tablePromises);
        setTables(allTables as Table[]);
        
        const relPromises = tableNames.map((tableName: string) => {
          return new Promise((resolve) => {
            socketConnection.emit('get-schema', `relationships:${tableName}`);
            socketConnection.once(`rel-data-${tableName}`, (relData: any) => {
              const relResult = JSON.parse(relData);
              resolve(relResult.relationships || []);
            });
          });
        });
        
        const allRels = await Promise.all(relPromises);
        setRelationships(allRels.flat() as Relationship[]);
      }
      setLoading(false);
    });
  };

  const getColumnIcon = (dataType: string) => {
    if (dataType.includes('int') || dataType.includes('serial')) return '🔑';
    if (dataType.includes('char') || dataType.includes('text')) return '📝';
    if (dataType.includes('bool')) return '☑';
    if (dataType.includes('date') || dataType.includes('time')) return '📅';
    if (dataType.includes('json')) return '{}';
    return '•';
  };

  const renderRelationshipLines = () => {
    return relationships.map((rel, idx) => {
      const fromTable = tables.find(t => t.name === rel.table_name);
      const toTable = tables.find(t => t.name === rel.foreign_table_name);
      
      if (!fromTable || !toTable || !fromTable.x || !fromTable.y || !toTable.x || !toTable.y) return null;
      
      // Calculate connection points
      const x1 = fromTable.x + 150;
      const y1 = fromTable.y + 40;
      const x2 = toTable.x + 150;
      const y2 = toTable.y + 40;
      
      // Create curved path
      const midY = (y1 + y2) / 2;
      const path = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
      
      return (
        <g key={`rel-${idx}`}>
          <path
            d={path}
            stroke="#3b82f6"
            strokeWidth="2"
            fill="none"
            opacity="0.5"
            markerEnd="url(#arrowhead)"
          />
        </g>
      );
    });
  };

  return (
    <div className="min-h-screen bg-[#1a1a1a] text-white">
      {/* Header */}
      <div className="bg-[#0d0d0d] border-b border-gray-800 p-4 sticky top-0 z-50">
        <div className="max-w-full mx-auto flex items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <Link href="/" className="text-gray-400 hover:text-white transition">
              ← Back
            </Link>
            <div>
              <h1 className="text-xl font-bold">Database Schema</h1>
              <p className="text-xs text-gray-500">{tables.length} tables • {relationships.length} relationships</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
            <span className="text-xs text-gray-500">
              {isConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
        </div>
      </div>

      {/* Canvas */}
      <div className="relative overflow-auto h-[calc(100vh-72px)] bg-[#0d0d0d]">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="text-4xl mb-4">⏳</div>
              <div className="text-gray-500">Loading schema...</div>
            </div>
          </div>
        ) : tables.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="text-6xl mb-4">📭</div>
              <h2 className="text-2xl font-bold mb-2">No Tables Found</h2>
              <p className="text-gray-500 mb-4">Create your first table to get started</p>
              <Link 
                href="/" 
                className="inline-block bg-blue-600 hover:bg-blue-700 px-6 py-3 rounded-lg transition"
              >
                Go to Chat
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* SVG for relationship lines */}
            <svg 
              className="absolute top-0 left-0 pointer-events-none" 
              style={{ width: '100%', height: '100%', minWidth: '2000px', minHeight: '2000px' }}
            >
              <defs>
                <marker
                  id="arrowhead"
                  markerWidth="10"
                  markerHeight="10"
                  refX="9"
                  refY="3"
                  orient="auto"
                >
                  <polygon points="0 0, 10 3, 0 6" fill="#3b82f6" opacity="0.7" />
                </marker>
              </defs>
              {renderRelationshipLines()}
            </svg>
            
            {/* Table boxes */}
            <div className="relative" style={{ minWidth: '2000px', minHeight: '2000px' }}>
              {tables.map((table) => {
                const isSelected = selectedTable === table.name;
                const hasRelations = relationships.some(
                  r => r.table_name === table.name || r.foreign_table_name === table.name
                );
                
                return (
                  <div
                    key={table.name}
                    onClick={() => setSelectedTable(isSelected ? null : table.name)}
                    style={{
                      position: 'absolute',
                      left: `${table.x}px`,
                      top: `${table.y}px`,
                      width: '300px'
                    }}
                    className={`bg-[#1e1e1e] rounded border transition-all cursor-pointer ${
                      isSelected 
                        ? 'border-blue-500 shadow-lg shadow-blue-500/30 z-40' 
                        : hasRelations
                        ? 'border-gray-700 hover:border-gray-600'
                        : 'border-gray-800 hover:border-gray-700'
                    }`}
                  >
                    {/* Table header */}
                    <div className="bg-[#2a2a2a] px-4 py-2 border-b border-gray-800 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">📋</span>
                        <div>
                          <h3 className="text-sm font-semibold">{table.name}</h3>
                          <p className="text-[10px] text-gray-500">{table.columns.length} columns</p>
                        </div>
                      </div>
                    </div>

                    {/* Columns */}
                    <div className="p-0">
                      {table.columns.map((col, idx) => {
                        const isPrimaryKey = col.column_default?.includes('nextval') || col.column_name === 'id';
                        const isForeignKey = relationships.some(
                          r => r.table_name === table.name && r.column_name === col.column_name
                        );
                        const isNotNull = col.is_nullable === 'NO';
                        
                        return (
                          <div
                            key={col.column_name}
                            className={`px-4 py-1.5 text-xs border-b border-gray-800/50 ${
                              isPrimaryKey ? 'bg-yellow-950/10' : ''
                            } ${isForeignKey ? 'bg-blue-950/10' : ''}`}
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-gray-500">{getColumnIcon(col.data_type)}</span>
                              <span className={`flex-1 font-mono ${isPrimaryKey ? 'font-semibold text-yellow-400' : isForeignKey ? 'text-blue-400' : ''}`}>
                                {col.column_name}
                              </span>
                              <span className="text-[10px] text-gray-600">{col.data_type}</span>
                            </div>
                            <div className="flex gap-1 mt-0.5 ml-6">
                              {isPrimaryKey && (
                                <span className="text-[9px] bg-yellow-900/50 text-yellow-300 px-1.5 py-0.5 rounded">PK</span>
                              )}
                              {isForeignKey && (
                                <span className="text-[9px] bg-blue-900/50 text-blue-300 px-1.5 py-0.5 rounded">FK</span>
                              )}
                              {isNotNull && !isPrimaryKey && (
                                <span className="text-[9px] bg-gray-800 text-gray-400 px-1.5 py-0.5 rounded">NOT NULL</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Footer info */}
                    <div className="bg-[#1a1a1a] px-4 py-1.5 text-[10px] text-gray-600 border-t border-gray-800">
                      {table.rowCount} rows • {table.size}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
