'use server';

import * as dbOps from '@/lib/database/operations';

export async function getSchemaData() {
  try {
    const tables = await dbOps.listTables();
    const allTablesData = await Promise.all(
      tables.map(async (table: any, idx: number) => {
        const details = await dbOps.describeTable(table.table_name);
        const stats = await dbOps.getTableStats(table.table_name);
        
        // Position for diagram
        const cols = 3;
        const spacing = 380;
        const x = (idx % cols) * spacing + 80;
        const y = Math.floor(idx / cols) * 420 + 80;
        
        return {
          name: table.table_name,
          columns: details.columns,
          constraints: details.constraints,
          rowCount: stats.rowCount,
          size: stats.tableSize,
          x,
          y
        };
      })
    );
    
    const relationships = await dbOps.getRelationships();
    
    return {
      success: true,
      tables: allTablesData,
      relationships
    };
  } catch (error: any) {
    console.error('Schema error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

export async function executeQuery(sql: string) {
  try {
    const result = await dbOps.executeSQL(sql);
    return result;
  } catch (error: any) {
    return {
      success: false,
      error: error.message
    };
  }
}
