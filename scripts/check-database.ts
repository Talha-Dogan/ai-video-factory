import "dotenv/config";
import {db} from "@/lib/db";

async function main(){
  const [row]=await db.$queryRaw<Array<{database:string;schema:string}>>`
    SELECT current_database() AS database, current_schema() AS schema
  `;
  console.log(`[database-check] connected to ${row.database}, schema ${row.schema}`);
}

main().finally(()=>db.$disconnect());

