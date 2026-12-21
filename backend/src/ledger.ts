import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
const path=process.env.LEDGER_PATH || './data/ledger.sqlite';
if(path!==':memory:') mkdirSync(dirname(path),{recursive:true});
const db=new DatabaseSync(path);
db.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS ledger (id TEXT PRIMARY KEY, transactionId TEXT UNIQUE NOT NULL, merchantId TEXT NOT NULL, amountMinor INTEGER NOT NULL CHECK(amountMinor>0), currency TEXT NOT NULL, status TEXT NOT NULL, timestamp TEXT NOT NULL)");
export type Record={id:string;transactionId:string;merchantId:string;amount:number;currency:string;status:string;timestamp:string};
export function append(record:Record){return db.prepare('INSERT INTO ledger VALUES (?,?,?,?,?,?,?) ON CONFLICT(transactionId) DO NOTHING').run(record.id,record.transactionId,record.merchantId,Math.round(record.amount*100),record.currency,record.status,record.timestamp).changes===1}
export function recent(){return db.prepare('SELECT id,transactionId,merchantId,amountMinor/100.0 AS amount,currency,status,timestamp FROM ledger ORDER BY timestamp DESC LIMIT 100').all()}
export function health(){db.prepare('SELECT 1 FROM ledger LIMIT 1').get()}
