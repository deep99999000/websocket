import pool from './connection';

export interface Column {
  column_name: string;
  data_type: string;
  is_nullable: string;
  column_default: string | null;
  character_maximum_length: number | null;
}

export interface TableInfo {
  name: string;
  columns: Column[];
  rowCount: string;
  size: string;
}

export interface Relationship {
  table_name: string;
  column_name: string;
  foreign_table_name: string;
  foreign_column_name: string;
}

// List all tables
export async function listTables() {
  const result = await pool.query(`
    SELECT table_name, table_type 
    FROM information_schema.tables 
    WHERE table_schema = 'public'
    ORDER BY table_name
  `);
  return result.rows;
}

// Describe table schema
export async function describeTable(tableName: string) {
  const columns = await pool.query(`
    SELECT 
      column_name, 
      data_type, 
      character_maximum_length,
      is_nullable,
      column_default
    FROM information_schema.columns 
    WHERE table_name = $1 AND table_schema = 'public'
    ORDER BY ordinal_position
  `, [tableName]);
  
  const constraints = await pool.query(`
    SELECT constraint_name, constraint_type
    FROM information_schema.table_constraints
    WHERE table_name = $1 AND table_schema = 'public'
  `, [tableName]);
  
  return {
    columns: columns.rows,
    constraints: constraints.rows
  };
}

// Get table statistics
export async function getTableStats(tableName: string) {
  const countResult = await pool.query(`SELECT COUNT(*) as count FROM ${tableName}`);
  const sizeResult = await pool.query(`
    SELECT pg_size_pretty(pg_total_relation_size($1)) as size
  `, [tableName]);
  
  return {
    rowCount: countResult.rows[0].count,
    tableSize: sizeResult.rows[0].size
  };
}

// Get database info
export async function getDatabaseInfo() {
  const dbSize = await pool.query(`SELECT pg_size_pretty(pg_database_size(current_database())) as size`);
  const tableCount = await pool.query(`SELECT COUNT(*) as count FROM information_schema.tables WHERE table_schema = 'public'`);
  const version = await pool.query(`SELECT version()`);
  
  return {
    databaseSize: dbSize.rows[0].size,
    tableCount: tableCount.rows[0].count,
    version: version.rows[0].version
  };
}

// Get relationships
export async function getRelationships(tableName?: string) {
  const query = tableName ? `
    SELECT
      tc.table_name, 
      kcu.column_name,
      ccu.table_name AS foreign_table_name,
      ccu.column_name AS foreign_column_name
    FROM information_schema.table_constraints AS tc
    JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage AS ccu
      ON ccu.constraint_name = tc.constraint_name
    WHERE tc.constraint_type = 'FOREIGN KEY'
    AND (tc.table_name = $1 OR ccu.table_name = $1)
  ` : `
    SELECT
      tc.table_name, 
      kcu.column_name,
      ccu.table_name AS foreign_table_name,
      ccu.column_name AS foreign_column_name
    FROM information_schema.table_constraints AS tc
    JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage AS ccu
      ON ccu.constraint_name = tc.constraint_name
    WHERE tc.constraint_type = 'FOREIGN KEY'
  `;
  
  const result = tableName 
    ? await pool.query(query, [tableName])
    : await pool.query(query);
    
  return result.rows;
}

// Execute SQL
export async function executeSQL(sql: string) {
  try {
    const result = await pool.query(sql);
    
    if (result.command === 'SELECT') {
      return {
        success: true,
        rows: result.rows,
        rowCount: result.rows.length,
        fields: result.fields?.map(f => ({ name: f.name, type: f.dataTypeID }))
      };
    }
    
    return {
      success: true,
      message: `${result.command} executed successfully`,
      rowCount: result.rowCount
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message
    };
  }
}

// Search schema
export async function searchSchema(searchTerm: string) {
  const result = await pool.query(`
    SELECT table_name, column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public' 
    AND (table_name ILIKE $1 OR column_name ILIKE $1)
    ORDER BY table_name, ordinal_position
  `, [`%${searchTerm}%`]);
  
  return result.rows;
}
