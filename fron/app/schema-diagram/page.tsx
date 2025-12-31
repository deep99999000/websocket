'use client';

import { useEffect, useState } from 'react';
import { getSchemaData } from '@/app/actions/schema';
import Link from 'next/link';

interface Column {
  column_name: string;
  data_type: string;
  is_nullable: string;
  column_default: string | null;
}

interface Table {
  name: string;
  columns: Column[];
  rowCount: string;
  size: string;
  x: number;
  y: number;
}

interface Relationship {
  table_name: string;
  column_name: string;
  foreign_table_name: string;
  foreign_column_name: string;
}

export default function SchemaDiagram() {
  const [tables, setTables] = useState<Table[]>([]);
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);

  useEffect(() => {
    loadSchema();
  }, []);

  const loadSchema = async () => {
    setLoading(true);
    try {
      const result = await getSchemaData();
      if (result.success) {
        setTables(result.tables || []);
        setRelationships(result.relationships || []);
      }
    } catch (error) {
      console.error('Error loading schema:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTableCenter = (table: Table) => ({
    x: table.x + 150,
    y: table.y + 30 + (table.columns.length * 20)
  });

  const createPath = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const midX = (from.x + to.x) / 2;
    return `M ${from.x} ${from.y} Q ${midX} ${from.y}, ${midX} ${(from.y + to.y) / 2} T ${to.x} ${to.y}`;
  };

  return (
    <div className="min-h-screen bg-[#1a1a1a] text-white">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-900 to-purple-900 border-b border-blue-700 p-4">
        <div className="flex items-center justify-between max-w-7xl mx-auto">
          <div>
            <h1 className="text-2xl font-bold text-white">🗺️ Database Schema Diagram</h1>
            <p className="text-sm text-blue-200">Visual representation of table relationships</p>
          </div>
          <Link
            href="/"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition text-sm font-medium"
          >
            ← Back to Chat
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
            <p className="text-gray-400">Loading schema...</p>
          </div>
        </div>
      ) : (
        <div className="p-8 overflow-auto">
          <svg width="1200" height={Math.max(600, Math.ceil(tables.length / 3) * 420 + 100)} className="mx-auto">
            <defs>
              <marker
                id="arrowhead"
                markerWidth="10"
                markerHeight="7"
                refX="9"
                refY="3.5"
                orient="auto"
              >
                <polygon points="0 0, 10 3.5, 0 7" fill="#6b7280" />
              </marker>
            </defs>

            {/* Relationship lines */}
            {relationships.map((rel, idx) => {
              const fromTable = tables.find(t => t.name === rel.table_name);
              const toTable = tables.find(t => t.name === rel.foreign_table_name);
              
              if (!fromTable || !toTable) return null;
              
              const from = getTableCenter(fromTable);
              const to = getTableCenter(toTable);
              const isHighlighted = selectedTable === rel.table_name || selectedTable === rel.foreign_table_name;
              
              return (
                <g key={`rel-${idx}`}>
                  <path
                    d={createPath(from, to)}
                    stroke={isHighlighted ? '#60a5fa' : '#6b7280'}
                    strokeWidth={isHighlighted ? '2.5' : '1.5'}
                    fill="none"
                    markerEnd="url(#arrowhead)"
                    className="transition-all duration-200"
                  />
                </g>
              );
            })}

            {/* Tables */}
            {tables.map((table) => (
              <g
                key={table.name}
                transform={`translate(${table.x}, ${table.y})`}
                onMouseEnter={() => setSelectedTable(table.name)}
                onMouseLeave={() => setSelectedTable(null)}
                className="cursor-pointer"
              >
                <rect
                  width="300"
                  height={60 + table.columns.length * 30}
                  rx="8"
                  fill="#1e1e1e"
                  stroke={selectedTable === table.name ? '#60a5fa' : '#374151'}
                  strokeWidth={selectedTable === table.name ? '2' : '1'}
                  className="transition-all duration-200"
                />
                
                {/* Table header */}
                <rect width="300" height="40" rx="8" fill="#2563eb" />
                <text x="150" y="25" textAnchor="middle" fill="white" fontSize="16" fontWeight="bold">
                  {table.name}
                </text>
                
                {/* Stats */}
                <text x="10" y="55" fill="#9ca3af" fontSize="11">
                  {table.rowCount} rows • {table.size}
                </text>
                
                {/* Columns */}
                {table.columns.map((col, idx) => {
                  const isPK = col.column_name === 'id' || col.column_name.endsWith('_id');
                  const isFK = relationships.some(r => 
                    r.table_name === table.name && r.column_name === col.column_name
                  );
                  
                  return (
                    <g key={col.column_name} transform={`translate(0, ${70 + idx * 30})`}>
                      <text x="15" y="15" fill="white" fontSize="13">
                        {isPK && '🔑 '}
                        {isFK && '🔗 '}
                        {col.column_name}
                      </text>
                      <text x="200" y="15" fill="#9ca3af" fontSize="11">
                        {col.data_type}
                      </text>
                    </g>
                  );
                })}
              </g>
            ))}
          </svg>

          {/* Legend */}
          <div className="max-w-4xl mx-auto mt-8 p-4 bg-[#1e1e1e] rounded-lg border border-gray-700">
            <h3 className="text-lg font-semibold mb-3">Legend</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div className="flex items-center gap-2">
                <span>🔑</span>
                <span className="text-gray-300">Primary Key</span>
              </div>
              <div className="flex items-center gap-2">
                <span>🔗</span>
                <span className="text-gray-300">Foreign Key</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-0.5 bg-gray-500"></div>
                <span className="text-gray-300">Relationship</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-blue-600 rounded"></div>
                <span className="text-gray-300">Table Header</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
