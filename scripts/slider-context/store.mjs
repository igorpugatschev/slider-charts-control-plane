import {DatabaseSync} from 'node:sqlite';
import {createHash, randomUUID} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE=path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH=path.join(HERE,'schema.sql');
const HOME_DIR_NAME=path.join('.local','state','slider-diagram-context');

export class ContextStoreError extends Error{
  constructor(code,message){super(message?`${code}: ${message}`:code);this.name='ContextStoreError';this.code=code;}
}

export function defaultHome(){
  const fromEnv=process.env.SLIDER_DIAGRAM_CONTEXT_HOME;
  if(fromEnv&&fromEnv.trim())return path.resolve(fromEnv.trim());
  return path.join(os.homedir(),HOME_DIR_NAME);
}

export function canonicalJson(value){
  if(value===null||typeof value!=='object')return JSON.stringify(value);
  if(Array.isArray(value))return `[${value.map(canonicalJson).join(',')}]`;
  const keys=Object.keys(value).sort();
  return `{${keys.map(key=>`${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
}

export function sha256(value){
  return createHash('sha256').update(value).digest('hex');
}

function nowIso(){return new Date().toISOString();}

function requireString(value,name){
  if(typeof value!=='string'||!value.trim())throw new ContextStoreError('INVALID_ARGUMENT',`${name} обязателен`);
  return value;
}

function requireRevision(value,name){
  if(!Number.isInteger(value)||value<0)throw new ContextStoreError('INVALID_ARGUMENT',`${name} должен быть неотрицательным целым`);
  return value;
}

function ensureHome(home){
  const resolved=path.resolve(home);
  let stat=null;
  try{stat=fs.lstatSync(resolved);}catch(error){
    if(error.code!=='ENOENT')throw error;
  }
  if(stat){
    if(stat.isSymbolicLink())throw new ContextStoreError('HOME_IS_SYMLINK',resolved);
    if(!stat.isDirectory())throw new ContextStoreError('HOME_NOT_DIRECTORY',resolved);
    return resolved;
  }
  fs.mkdirSync(resolved,{recursive:true,mode:0o700});
  fs.chmodSync(resolved,0o700);
  return resolved;
}

export const STAGE_PHASES=Object.freeze(['context-review','product-testing','release-regression','publication-review']);
export const STAGE_OBLIGATIONS=Object.freeze({
  'context-review':Object.freeze(['sourcesReviewed','requirements','oracleDecisions','assessment','snapshot']),
  'product-testing':Object.freeze(['frozenBasis','testDesign','runs','platformResults','cleanup','findings']),
  'release-regression':Object.freeze(['previousVerdict','newPayload','delta','targetScope','targetedRuns']),
  'publication-review':Object.freeze(['userReview','approval','reports','readBack'])
});

export function databasePath(home){
  const dbPath=path.join(home,'context.sqlite3');
  try{
    const stat=fs.lstatSync(dbPath);
    if(stat.isSymbolicLink())throw new ContextStoreError('DATABASE_IS_SYMLINK',dbPath);
  }catch(error){
    if(error.code!=='ENOENT')throw error;
  }
  return dbPath;
}

export class ContextStore{
  constructor({home,database}){
    this.home=home;
    this.database=database;
    this.db=new DatabaseSync(database);
    this.db.exec('PRAGMA journal_mode = WAL');
    this.db.exec('PRAGMA synchronous = FULL');
    this.db.exec('PRAGMA foreign_keys = ON');
    this.db.exec('PRAGMA busy_timeout = 5000');
    this.db.exec(fs.readFileSync(SCHEMA_PATH,'utf8'));
    try{fs.chmodSync(database,0o600);}catch{/* Windows: права задаёт ACL, chmod неприменим. */}
    this.storeId=this.#ensureStoreId();
  }

  #ensureStoreId(){
    const row=this.db.prepare('SELECT value FROM metadata WHERE key = ?').get('store_id');
    if(row)return row.value;
    const storeId=randomUUID();
    this.db.prepare('INSERT INTO metadata (key, value) VALUES (?, ?)').run('store_id',storeId);
    this.db.prepare('INSERT INTO metadata (key, value) VALUES (?, ?)').run('schema_version','1');
    return storeId;
  }

  #transaction(run){
    // busy_timeout не покрывает гонку двух BEGIN IMMEDIATE: SQLite возвращает SQLITE_BUSY
    // сразу, поэтому ограниченный повтор нужен на уровне хранилища.
    const deadline=Date.now()+5000;
    for(;;){
      try{
        this.db.exec('BEGIN IMMEDIATE');
        break;
      }catch(error){
        if(!/SQLITE_BUSY|database is locked/.test(String(error?.message||error))||Date.now()>deadline)throw error;
        const pause=Date.now()%7+3;
        const until=Date.now()+pause;
        while(Date.now()<until){/* короткая пауза без таймеров: вызов остаётся синхронным */}
      }
    }
    try{
      const result=run();
      this.db.exec('COMMIT');
      return result;
    }catch(error){
      try{this.db.exec('ROLLBACK');}catch{/* откат уже произошёл или транзакция не началась */}
      throw error;
    }
  }

  #scope(scopeId){
    const row=this.db.prepare('SELECT scope_id, revision FROM scopes WHERE scope_id = ?').get(scopeId);
    if(row)return row;
    this.db.prepare('INSERT INTO scopes (scope_id, revision, updated_at) VALUES (?, 0, ?)').run(scopeId,nowIso());
    return {scope_id:scopeId,revision:0};
  }

  #recordEvent({operationId,sessionId,action,revision,payloadSha256}){
    const eventId=randomUUID();
    this.db.prepare('INSERT INTO events (event_id, operation_id, session_id, action, revision, payload_sha256, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(eventId,operationId,sessionId,action,revision,payloadSha256,nowIso());
    this.db.prepare('INSERT INTO outbox (event_id) VALUES (?)').run(eventId);
    return eventId;
  }

  mutate({operationId,sessionId,action,payload},run){
    requireString(operationId,'operationId');
    requireString(sessionId,'sessionId');
    requireString(action,'action');
    const requestSha256=sha256(canonicalJson({action,payload:payload??{}}));
    const previous=this.db.prepare('SELECT action, request_sha256, receipt FROM operations WHERE operation_id = ?').get(operationId);
    if(previous){
      if(previous.request_sha256!==requestSha256)throw new ContextStoreError('IDEMPOTENCY_CONFLICT',`operationId ${operationId} уже использован с другим payload`);
      return {...JSON.parse(previous.receipt),replayed:true};
    }
    return this.#transaction(()=>{
      const receipt=run({requestSha256});
      this.db.prepare('INSERT INTO operations (operation_id, action, request_sha256, receipt, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(operationId,action,requestSha256,JSON.stringify(receipt),nowIso());
      return {...receipt,replayed:false};
    });
  }

  append({operationId,sessionId,scopeId,itemId,kind,content,metadata,provenance,expectedRevision}){
    requireString(scopeId,'scopeId');
    requireString(itemId,'itemId');
    requireString(kind,'kind');
    requireString(provenance,'provenance');
    if(typeof content!=='string'||!content.length)throw new ContextStoreError('INVALID_ARGUMENT','content обязателен');
    requireRevision(expectedRevision,'expectedRevision');
    return this.mutate({operationId,sessionId,action:'append',payload:{scopeId,itemId,kind,content,metadata:metadata??{},provenance,expectedRevision}},({requestSha256})=>{
      const scope=this.#scope(scopeId);
      if(scope.revision!==expectedRevision)throw new ContextStoreError('REVISION_CONFLICT',`scope ${scopeId}: ожидалась ревизия ${expectedRevision}, текущая ${scope.revision}`);
      const contentSha256=sha256(content);
      const metadataSha256=sha256(canonicalJson(metadata??{}));
      this.db.prepare('INSERT OR IGNORE INTO contents (content_sha256, text, byte_size, created_at) VALUES (?, ?, ?, ?)')
        .run(contentSha256,content,Buffer.byteLength(content),nowIso());
      const existingItem=this.db.prepare('SELECT kind FROM items WHERE item_id = ?').get(itemId);
      if(existingItem&&existingItem.kind!==kind)throw new ContextStoreError('ITEM_KIND_CONFLICT',`item ${itemId} уже имеет тип ${existingItem.kind}`);
      if(!existingItem)this.db.prepare('INSERT INTO items (item_id, kind, created_at) VALUES (?, ?, ?)').run(itemId,kind,nowIso());
      const ordinalRow=this.db.prepare('SELECT COALESCE(MAX(ordinal), 0) AS ordinal FROM revisions WHERE item_id = ?').get(itemId);
      const ordinal=ordinalRow.ordinal+1;
      const insert=this.db.prepare('INSERT INTO revisions (item_id, ordinal, content_sha256, metadata_sha256, provenance, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(itemId,ordinal,contentSha256,metadataSha256,provenance,nowIso());
      const revisionId=Number(insert.lastInsertRowid);
      this.db.prepare('INSERT OR IGNORE INTO scope_items (scope_id, item_id) VALUES (?, ?)').run(scopeId,itemId);
      const scopeRevision=scope.revision+1;
      this.db.prepare('UPDATE scopes SET revision = ?, updated_at = ? WHERE scope_id = ?').run(scopeRevision,nowIso(),scopeId);
      const eventId=this.#recordEvent({operationId,sessionId,action:'append',revision:scopeRevision,payloadSha256:requestSha256});
      return {storeId:this.storeId,scopeId,itemId,revisionId,ordinal,scopeRevision,contentSha256,metadataSha256,eventId};
    });
  }

  unlink({operationId,sessionId,scopeId,itemId,expectedRevision}){
    requireString(scopeId,'scopeId');
    requireString(itemId,'itemId');
    requireRevision(expectedRevision,'expectedRevision');
    return this.mutate({operationId,sessionId,action:'unlink',payload:{scopeId,itemId,expectedRevision}},({requestSha256})=>{
      const scope=this.#scope(scopeId);
      if(scope.revision!==expectedRevision)throw new ContextStoreError('REVISION_CONFLICT',`scope ${scopeId}: ожидалась ревизия ${expectedRevision}, текущая ${scope.revision}`);
      const removed=this.db.prepare('DELETE FROM scope_items WHERE scope_id = ? AND item_id = ?').run(scopeId,itemId);
      if(removed.changes===0)throw new ContextStoreError('ITEM_NOT_IN_SCOPE',`${itemId} не входит в ${scopeId}`);
      const scopeRevision=scope.revision+1;
      this.db.prepare('UPDATE scopes SET revision = ?, updated_at = ? WHERE scope_id = ?').run(scopeRevision,nowIso(),scopeId);
      const eventId=this.#recordEvent({operationId,sessionId,action:'unlink',revision:scopeRevision,payloadSha256:requestSha256});
      return {storeId:this.storeId,scopeId,itemId,scopeRevision,eventId};
    });
  }

  read({itemId,revisionId}){
    requireString(itemId,'itemId');
    const row=revisionId===undefined
      ?this.db.prepare('SELECT r.revision_id, r.ordinal, r.content_sha256, r.metadata_sha256, r.provenance, r.created_at, c.text FROM revisions r JOIN contents c ON c.content_sha256 = r.content_sha256 WHERE r.item_id = ? ORDER BY r.ordinal DESC LIMIT 1').get(itemId)
      :this.db.prepare('SELECT r.revision_id, r.ordinal, r.content_sha256, r.metadata_sha256, r.provenance, r.created_at, c.text FROM revisions r JOIN contents c ON c.content_sha256 = r.content_sha256 WHERE r.revision_id = ? AND r.item_id = ?').get(revisionId,itemId);
    if(!row)throw new ContextStoreError('ITEM_NOT_FOUND',`${itemId}${revisionId===undefined?'':`@${revisionId}`}`);
    return {itemId,revisionId:row.revision_id,ordinal:row.ordinal,contentSha256:row.content_sha256,metadataSha256:row.metadata_sha256,provenance:row.provenance,createdAt:row.created_at,text:row.text};
  }

  listContext({scopeId}){
    requireString(scopeId,'scopeId');
    const scope=this.db.prepare('SELECT scope_id, revision FROM scopes WHERE scope_id = ?').get(scopeId);
    if(!scope)return {scopeId,revision:0,items:[]};
    const rows=this.db.prepare(`
      SELECT i.item_id, i.kind, r.revision_id, r.ordinal, r.content_sha256, r.created_at
      FROM scope_items s
      JOIN items i ON i.item_id = s.item_id
      JOIN revisions r ON r.item_id = i.item_id
      WHERE s.scope_id = ?
        AND r.ordinal = (SELECT MAX(ordinal) FROM revisions WHERE item_id = i.item_id)
      ORDER BY i.item_id
    `).all(scopeId);
    return {
      scopeId,
      revision:scope.revision,
      items:rows.map(row=>({itemId:row.item_id,kind:row.kind,revisionId:row.revision_id,ordinal:row.ordinal,contentSha256:row.content_sha256,updatedAt:row.created_at}))
    };
  }

  snapshot({operationId,sessionId,scopeId,expectedRevision}){
    requireString(scopeId,'scopeId');
    requireRevision(expectedRevision,'expectedRevision');
    return this.mutate({operationId,sessionId,action:'snapshot',payload:{scopeId,expectedRevision}},({requestSha256})=>{
      const scope=this.db.prepare('SELECT scope_id, revision FROM scopes WHERE scope_id = ?').get(scopeId);
      if(!scope)throw new ContextStoreError('SCOPE_NOT_FOUND',scopeId);
      if(scope.revision!==expectedRevision)throw new ContextStoreError('REVISION_CONFLICT',`scope ${scopeId}: ожидалась ревизия ${expectedRevision}, текущая ${scope.revision}`);
      const snapshotId=randomUUID();
      this.db.prepare('INSERT INTO snapshots (snapshot_id, scope_id, scope_revision, store_id, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(snapshotId,scopeId,scope.revision,this.storeId,nowIso());
      const rows=this.db.prepare(`
        SELECT s.item_id, r.revision_id
        FROM scope_items s
        JOIN revisions r ON r.item_id = s.item_id
        WHERE s.scope_id = ?
          AND r.ordinal = (SELECT MAX(ordinal) FROM revisions WHERE item_id = s.item_id)
      `).all(scopeId);
      const insert=this.db.prepare('INSERT INTO snapshot_items (snapshot_id, item_id, revision_id) VALUES (?, ?, ?)');
      for(const row of rows)insert.run(snapshotId,row.item_id,row.revision_id);
      this.#recordEvent({operationId,sessionId,action:'snapshot',revision:scope.revision,payloadSha256:requestSha256});
      return {storeId:this.storeId,scopeId,snapshotId,scopeRevision:scope.revision,itemCount:rows.length};
    });
  }

  getSnapshot({snapshotId}){
    requireString(snapshotId,'snapshotId');
    const snapshot=this.db.prepare('SELECT snapshot_id, scope_id, scope_revision, store_id, created_at FROM snapshots WHERE snapshot_id = ?').get(snapshotId);
    if(!snapshot)throw new ContextStoreError('SNAPSHOT_NOT_FOUND',snapshotId);
    const items=this.db.prepare('SELECT item_id, revision_id FROM snapshot_items WHERE snapshot_id = ? ORDER BY item_id').all(snapshotId);
    return {snapshotId:snapshot.snapshot_id,scopeId:snapshot.scope_id,scopeRevision:snapshot.scope_revision,storeId:snapshot.store_id,createdAt:snapshot.created_at,items};
  }

  diffSnapshots({fromSnapshotId,toSnapshotId}){
    const from=this.getSnapshot({snapshotId:fromSnapshotId});
    const to=this.getSnapshot({snapshotId:toSnapshotId});
    if(from.scopeId!==to.scopeId)throw new ContextStoreError('SCOPE_MISMATCH',`${from.scopeId} ≠ ${to.scopeId}`);
    if(from.storeId!==to.storeId)throw new ContextStoreError('STORE_MISMATCH',`${from.storeId} ≠ ${to.storeId}`);
    const hashOf=revisionId=>this.db.prepare('SELECT content_sha256 FROM revisions WHERE revision_id = ?').get(revisionId)?.content_sha256??null;
    const fromMap=new Map(from.items.map(item=>[item.item_id,item.revision_id]));
    const toMap=new Map(to.items.map(item=>[item.item_id,item.revision_id]));
    const added=[],removed=[],changed=[],unchanged=[];
    for(const [itemId,revisionId] of toMap){
      const previous=fromMap.get(itemId);
      if(previous===undefined){added.push(itemId);continue;}
      if(hashOf(previous)!==hashOf(revisionId))changed.push(itemId);
      else unchanged.push(itemId);
    }
    for(const itemId of fromMap.keys())if(!toMap.has(itemId))removed.push(itemId);
    for(const list of [added,removed,changed,unchanged])list.sort();
    return {
      fromSnapshotId,toSnapshotId,
      scopeId:from.scopeId,
      fromScopeRevision:from.scopeRevision,
      toScopeRevision:to.scopeRevision,
      addedItemIds:added,removedItemIds:removed,changedItemIds:changed,unchangedItemIds:unchanged,
      hasChanges:added.length+removed.length+changed.length>0
    };
  }

  #source(scopeId,sourceId,kind){
    const existing=this.db.prepare('SELECT * FROM sources WHERE source_id = ?').get(sourceId);
    if(existing){
      if(existing.scope_id!==scopeId)throw new ContextStoreError('SOURCE_SCOPE_MISMATCH',`${sourceId}: ${existing.scope_id} ≠ ${scopeId}`);
      if(existing.kind!==kind)throw new ContextStoreError('SOURCE_KIND_MISMATCH',`${sourceId}: ${existing.kind} ≠ ${kind}`);
      return existing;
    }
    this.db.prepare('INSERT INTO sources (source_id, scope_id, kind, gap, latest_attempt_id, last_successful_check, content_fetched_at, updated_at) VALUES (?, ?, ?, NULL, NULL, NULL, NULL, ?)')
      .run(sourceId,scopeId,kind,nowIso());
    return this.db.prepare('SELECT * FROM sources WHERE source_id = ?').get(sourceId);
  }

  // Попытка обновления регистрируется ДО сетевого чтения: прерванный fetch оставляет RUNNING,
  // и это видно как незавершённое обновление, а не как отсутствие источника.
  startRefresh({operationId,sessionId,scopeId,sourceId,kind}){
    requireString(operationId,'operationId');requireString(sessionId,'sessionId');
    requireString(scopeId,'scopeId');requireString(sourceId,'sourceId');requireString(kind,'kind');
    return this.mutate({operationId,sessionId,action:'start_refresh',payload:{scopeId,sourceId,kind}},()=>{
      this.#scope(scopeId);
      const source=this.#source(scopeId,sourceId,kind);
      const attemptId=randomUUID();
      const basedOnRevision=Number(this.db.prepare('SELECT revision FROM scopes WHERE scope_id = ?').get(scopeId).revision);
      this.db.prepare('INSERT INTO fetch_attempts (attempt_id, source_id, status, based_on_revision, revision_id, gap, started_at, finished_at) VALUES (?, ?, ?, ?, NULL, NULL, ?, NULL)')
        .run(attemptId,sourceId,'RUNNING',basedOnRevision,nowIso());
      this.db.prepare('UPDATE sources SET latest_attempt_id = ?, updated_at = ? WHERE source_id = ?').run(attemptId,nowIso(),sourceId);
      return {scopeId,sourceId,attemptId,basedOnRevision,previousRevisionId:basedOnRevision};
    });
  }

  finishRefresh({operationId,sessionId,attemptId,status,contentSha256=null,gap=null,revisionId=null}){
    requireString(operationId,'operationId');requireString(sessionId,'sessionId');requireString(attemptId,'attemptId');
    const allowed=['SUCCESS','NOT_MODIFIED','FAILED'];
    if(!allowed.includes(status))throw new ContextStoreError('INVALID_ARGUMENT',`status: ${allowed.join('|')}`);
    if(status==='FAILED'&&!gap)throw new ContextStoreError('INVALID_ARGUMENT','FAILED требует gap');
    if(status!=='FAILED'&&gap)throw new ContextStoreError('INVALID_ARGUMENT',`${status} не допускает gap`);
    return this.mutate({operationId,sessionId,action:'finish_refresh',payload:{attemptId,status,contentSha256,gap,revisionId}},()=>{
      const attempt=this.db.prepare('SELECT * FROM fetch_attempts WHERE attempt_id = ?').get(attemptId);
      if(!attempt)throw new ContextStoreError('ATTEMPT_NOT_FOUND',attemptId);
      if(attempt.status!=='RUNNING')throw new ContextStoreError('ATTEMPT_ALREADY_FINISHED',`${attemptId}: ${attempt.status}`);
      const source=this.db.prepare('SELECT * FROM sources WHERE source_id = ?').get(attempt.source_id);
      const now=nowIso();
      this.db.prepare('UPDATE fetch_attempts SET status = ?, gap = ?, revision_id = ?, finished_at = ? WHERE attempt_id = ?')
        .run(status,gap??null,revisionId,now,attemptId);
      if(status==='FAILED'){
        // Последняя успешная редакция сохраняется: gap описывает проблему обновления, а не потерю данных.
        this.db.prepare('UPDATE sources SET gap = ?, updated_at = ? WHERE source_id = ?').run(gap,now,source.source_id);
      }else{
        this.db.prepare('UPDATE sources SET gap = NULL, last_successful_check = ?, content_fetched_at = ?, updated_at = ? WHERE source_id = ?')
          .run(now,status==='SUCCESS'?now:source.content_fetched_at,now,source.source_id);
      }
      const previousHash=source.content_fetched_at&&contentSha256
        ?this.db.prepare('SELECT content_sha256 FROM revisions WHERE revision_id = ?').get(attempt.revision_id)?.content_sha256??null
        :null;
      return {
        scopeId:source.scope_id,sourceId:source.source_id,attemptId,status,gap:gap??null,
        changed:status==='SUCCESS'&&contentSha256!==null&&contentSha256!==previousHash,
        lastSuccessfulCheck:status==='FAILED'?source.last_successful_check:now
      };
    });
  }

  getSource({sourceId,ttlSeconds=900}){
    requireString(sourceId,'sourceId');
    const source=this.db.prepare('SELECT * FROM sources WHERE source_id = ?').get(sourceId);
    if(!source)throw new ContextStoreError('SOURCE_NOT_FOUND',sourceId);
    const attempt=source.latest_attempt_id
      ?this.db.prepare('SELECT status, gap, started_at FROM fetch_attempts WHERE attempt_id = ?').get(source.latest_attempt_id)
      :null;
    const age=source.last_successful_check?Date.now()-Date.parse(source.last_successful_check):null;
    const freshness=!source.last_successful_check||source.gap||attempt?.status==='RUNNING'
      ?'UNKNOWN'
      :age<=ttlSeconds*1000?'FRESH':'STALE';
    return {
      sourceId:source.source_id,scopeId:source.scope_id,kind:source.kind,
      gap:source.gap,latestAttemptId:source.latest_attempt_id,
      lastSuccessfulCheck:source.last_successful_check,contentFetchedAt:source.content_fetched_at,
      attemptStatus:attempt?.status??null,freshness,ageSeconds:age===null?null:Math.round(age/1000)
    };
  }

  recordAssessment({operationId,sessionId,scopeId,taskId,assessment,expectedRevision}){
    requireString(taskId,'taskId');
    requireString(assessment?.contextBasisId,'assessment.contextBasisId');
    const itemId=`assessment:${taskId}`;
    const content=canonicalJson(assessment);
    const contentSha256=sha256(content);
    try{
      const last=this.read({itemId});
      if(last.contentSha256===contentSha256)return {storeId:this.storeId,scopeId,itemId,revisionId:last.revisionId,contextBasisId:assessment.contextBasisId,replayed:true};
    }catch(error){
      if(error.code!=='ITEM_NOT_FOUND')throw error;
    }
    const receipt=this.append({operationId,sessionId,scopeId,itemId,kind:'assessment',content,metadata:{contextBasisId:assessment.contextBasisId},provenance:`assessment:${assessment.contextBasisId}`,expectedRevision});
    return {...receipt,contextBasisId:assessment.contextBasisId};
  }

  startStage({operationId,sessionId,scopeId,snapshotId,phase,obligations}){
    requireString(scopeId,'scopeId');requireString(snapshotId,'snapshotId');requireString(phase,'phase');
    if(!STAGE_PHASES.includes(phase))throw new ContextStoreError('STAGE_PHASE_UNKNOWN',phase);
    const list=obligations??STAGE_OBLIGATIONS[phase];
    if(!Array.isArray(list)||list.length===0||list.some(item=>typeof item!=='string'||!item))throw new ContextStoreError('STAGE_OBLIGATIONS_INVALID',phase);
    return this.mutate({operationId,sessionId,action:'start_stage',payload:{scopeId,snapshotId,phase,obligations:list}},({requestSha256})=>{
      const snapshot=this.db.prepare('SELECT snapshot_id, scope_id FROM snapshots WHERE snapshot_id = ?').get(snapshotId);
      if(!snapshot)throw new ContextStoreError('SNAPSHOT_NOT_FOUND',snapshotId);
      if(snapshot.scope_id!==scopeId)throw new ContextStoreError('SCOPE_MISMATCH',`${snapshotId} принадлежит ${snapshot.scope_id}`);
      const runId=randomUUID(),now=nowIso();
      this.db.prepare('INSERT INTO stage_runs (run_id, scope_id, phase, status, snapshot_id, obligations, started_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(runId,scopeId,phase,'RUNNING',snapshotId,canonicalJson(list),now,now);
      this.#recordEvent({operationId,sessionId,action:'start_stage',revision:0,payloadSha256:requestSha256});
      return {storeId:this.storeId,scopeId,runId,phase,status:'RUNNING',snapshotId,obligations:list};
    });
  }

  checkpointStage({operationId,sessionId,runId,candidate,gaps,nextAction,evidence}){
    requireString(runId,'runId');requireString(nextAction,'nextAction');
    const evidenceList=evidence??[];
    if(!Array.isArray(evidenceList)||evidenceList.some(id=>!Number.isInteger(id)))throw new ContextStoreError('STAGE_EVIDENCE_INVALID',runId);
    return this.mutate({operationId,sessionId,action:'checkpoint_stage',payload:{runId,candidate:canonicalJson(candidate??{}),gaps:canonicalJson(gaps??[]),nextAction,evidence:evidenceList}},({requestSha256})=>{
      const stage=this.#stageRun(runId);
      if(stage.status!=='RUNNING')throw new ContextStoreError('STAGE_NOT_RUNNING',`${runId}: ${stage.status}`);
      const pinned=this.db.prepare('SELECT revision_id FROM snapshot_items WHERE snapshot_id = ?').all(stage.snapshot_id).map(row=>row.revision_id);
      for(const id of evidenceList){
        if(!pinned.includes(id))throw new ContextStoreError('STAGE_EVIDENCE_NOT_PINNED',`revision ${id} отсутствует в snapshot ${stage.snapshot_id}`);
      }
      const insert=this.db.prepare('INSERT OR REPLACE INTO stage_evidence (run_id, evidence_id, revision_id, created_at) VALUES (?, ?, ?, ?)');
      for(const id of evidenceList)insert.run(runId,String(id),id,nowIso());
      const checkpoint=canonicalJson({candidate:candidate??{},gaps:gaps??[],evidence:evidenceList});
      this.db.prepare('UPDATE stage_runs SET checkpoint = ?, next_action = ?, updated_at = ? WHERE run_id = ?').run(checkpoint,nextAction,nowIso(),runId);
      this.#recordEvent({operationId,sessionId,action:'checkpoint_stage',revision:0,payloadSha256:requestSha256});
      return {storeId:this.storeId,runId,status:'RUNNING',nextAction,evidenceCount:evidenceList.length};
    });
  }

  completeStage({operationId,sessionId,runId}){
    requireString(runId,'runId');
    return this.mutate({operationId,sessionId,action:'complete_stage',payload:{runId}},({requestSha256})=>{
      const stage=this.#stageRun(runId);
      if(stage.status!=='RUNNING')throw new ContextStoreError('STAGE_NOT_RUNNING',`${runId}: ${stage.status}`);
      const checkpoint=stage.checkpoint?JSON.parse(stage.checkpoint):null;
      if(!stage.next_action||!checkpoint)throw new ContextStoreError('STAGE_CHECKPOINT_MISSING',runId);
      const obligations=JSON.parse(stage.obligations);
      const unmet=obligations.filter(name=>!checkpoint.candidate?.[name]);
      if(unmet.length)throw new ContextStoreError('STAGE_OBLIGATIONS_UNMET',unmet.join(','));
      this.db.prepare('UPDATE stage_runs SET status = ?, next_action = ?, updated_at = ? WHERE run_id = ?').run('COMPLETE',null,nowIso(),runId);
      this.#recordEvent({operationId,sessionId,action:'complete_stage',revision:0,payloadSha256:requestSha256});
      return {storeId:this.storeId,runId,status:'COMPLETE',phase:stage.phase,obligations,completedObligations:obligations.length};
    });
  }

  stopStage({operationId,sessionId,runId,status,reason,resumeTrigger}){
    requireString(runId,'runId');requireString(reason,'reason');requireString(resumeTrigger,'resumeTrigger');
    if(!['BLOCKED','INTERRUPTED'].includes(status))throw new ContextStoreError('STAGE_STOP_STATUS_INVALID',String(status));
    return this.mutate({operationId,sessionId,action:'stop_stage',payload:{runId,status,reason,resumeTrigger}},({requestSha256})=>{
      const stage=this.#stageRun(runId);
      if(stage.status!=='RUNNING')throw new ContextStoreError('STAGE_NOT_RUNNING',`${runId}: ${stage.status}`);
      this.db.prepare('UPDATE stage_runs SET status = ?, resume_trigger = ?, updated_at = ? WHERE run_id = ?').run(status,resumeTrigger,nowIso(),runId);
      this.#recordEvent({operationId,sessionId,action:'stop_stage',revision:0,payloadSha256:requestSha256});
      return {storeId:this.storeId,runId,status,phase:stage.phase,reason,resumeTrigger};
    });
  }

  getStage({runId}){
    requireString(runId,'runId');
    const stage=this.#stageRun(runId);
    return {
      runId:stage.run_id,scopeId:stage.scope_id,phase:stage.phase,status:stage.status,snapshotId:stage.snapshot_id,
      obligations:JSON.parse(stage.obligations),checkpoint:stage.checkpoint?JSON.parse(stage.checkpoint):null,
      nextAction:stage.next_action,resumeTrigger:stage.resume_trigger,reviewRequired:stage.review_required===1,
      startedAt:stage.started_at,updatedAt:stage.updated_at
    };
  }

  listStages({scopeId}){
    requireString(scopeId,'scopeId');
    const rows=this.db.prepare('SELECT run_id, phase, status, started_at, next_action FROM stage_runs WHERE scope_id = ? ORDER BY started_at').all(scopeId);
    return {scopeId,stages:rows.map(row=>({runId:row.run_id,phase:row.phase,status:row.status,startedAt:row.started_at,nextAction:row.next_action}))};
  }

  #stageRun(runId){
    const stage=this.db.prepare('SELECT * FROM stage_runs WHERE run_id = ?').get(runId);
    if(!stage)throw new ContextStoreError('STAGE_NOT_FOUND',runId);
    return stage;
  }

  pendingTelemetry({limit=100}={}){
    if(!Number.isInteger(limit)||limit<1||limit>200)throw new ContextStoreError('OUTBOX_LIMIT_INVALID','лимит от 1 до 200');
    const rows=this.db.prepare('SELECT event_id FROM outbox WHERE delivered_at IS NULL ORDER BY rowid LIMIT ?').all(limit);
    return {storeId:this.storeId,references:rows.map(row=>({storeId:this.storeId,eventId:row.event_id}))};
  }

  resolveTelemetryReference({storeId,eventId}){
    requireString(storeId,'storeId');requireString(eventId,'eventId');
    if(storeId!==this.storeId)return {status:'UNKNOWN'};
    const row=this.db.prepare('SELECT event_id FROM events WHERE event_id = ?').get(eventId);
    // Отсутствие ID не доказывает истечение срока; без tombstone это UNKNOWN.
    return row?{status:'RESOLVED',storeId,eventId}:{status:'UNKNOWN'};
  }

  ackTelemetry({storeId,eventId}){
    if(this.resolveTelemetryReference({storeId,eventId}).status!=='RESOLVED')throw new ContextStoreError('OUTBOX_REFERENCE_UNKNOWN','ссылка отсутствует в этом store');
    return this.#transaction(()=>{
      const row=this.db.prepare('SELECT delivered_at FROM outbox WHERE event_id = ?').get(eventId);
      if(!row)throw new ContextStoreError('OUTBOX_REFERENCE_UNKNOWN','нет элемента outbox');
      if(row.delivered_at)return {storeId,eventId,deliveredAt:row.delivered_at,replayed:true};
      const deliveredAt=nowIso();
      this.db.prepare('UPDATE outbox SET delivered_at = ? WHERE event_id = ?').run(deliveredAt,eventId);
      // ACK не меняет context revision и не порождает рекурсивное событие outbox.
      return {storeId,eventId,deliveredAt,replayed:false};
    });
  }

  health(){
    const count=table=>this.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
    return {
      storeId:this.storeId,
      schemaVersion:Number(this.db.prepare('PRAGMA user_version').get().user_version),
      journalMode:this.db.prepare('PRAGMA journal_mode').get().journal_mode,
      items:count('items'),
      revisions:count('revisions'),
      scopes:count('scopes'),
      snapshots:count('snapshots'),
      events:count('events'),
      pendingOutbox:this.db.prepare('SELECT COUNT(*) AS n FROM outbox WHERE delivered_at IS NULL').get().n
    };
  }

  close(){this.db.close();}
}

export async function openStore({home=defaultHome()}={}){
  const resolvedHome=ensureHome(home);
  const database=databasePath(resolvedHome);
  return new ContextStore({home:resolvedHome,database});
}
