import { openDatabase } from './database.mjs';
import { createApp } from './app.mjs';
const database=await openDatabase();
const app=createApp({...database,serveFrontend:process.argv.includes('--production')});
const port=Number(process.env.PORT || 3001);
const server=app.listen(port,process.env.HOST || '127.0.0.1',()=>console.log(`ARON server ready at http://${process.env.HOST || '127.0.0.1'}:${port}`));
const close=()=>server.close(()=>{database.db.close();process.exit(0);});
process.on('SIGINT',close);process.on('SIGTERM',close);
