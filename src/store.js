import { defaults } from './core.js';
export class Store {
 constructor(pool=null){this.pool=pool;this.state=defaults();this.tail=Promise.resolve()}
 async init(){if(this.pool){await this.pool.query('CREATE TABLE IF NOT EXISTS gambit_state (id integer PRIMARY KEY CHECK(id=1), data jsonb NOT NULL)');await this.pool.query('INSERT INTO gambit_state(id,data) VALUES(1,$1) ON CONFLICT(id) DO NOTHING',[JSON.stringify(defaults())])}}
 async get(){if(this.pool){const {rows}=await this.pool.query('SELECT data FROM gambit_state WHERE id=1');return {...defaults(),...rows[0].data}}return structuredClone(this.state)}
 async tx(fn){
  if(this.pool){const c=await this.pool.connect();try{await c.query('BEGIN');const {rows}=await c.query('SELECT data FROM gambit_state WHERE id=1 FOR UPDATE');const state={...defaults(),...rows[0].data};const result=await fn(state);await c.query('UPDATE gambit_state SET data=$1 WHERE id=1',[JSON.stringify(state)]);await c.query('COMMIT');return structuredClone(result)}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}}
  const job=this.tail.then(async()=>{const state=structuredClone(this.state);const result=await fn(state);this.state=state;return structuredClone(result)});this.tail=job.catch(()=>{});return job;
 }
}
