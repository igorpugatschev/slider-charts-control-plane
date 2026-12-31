import test from 'node:test';import assert from 'node:assert/strict';
import {adapters,adapterFor,run,sourceIdOf,READ_LEVELS,REFUSAL_CODES} from '../../bitrix/adapters/index.mjs';
import {bodyOf,identityOf,levelTemplate} from '../../bitrix/adapters/external.mjs';
import {externalAdapter} from '../../bitrix/adapters/external.mjs';
import {figmaAdapter} from '../../bitrix/adapters/figma.mjs';
import {wikiAdapter} from '../../bitrix/adapters/wiki.mjs';
import {canonicalUrl,sha256} from '../../bitrix/source-model.mjs';

const FILE='abcdefghij1234';
const FIGMA_FILE_URL='https://www.figma.com/file/'+FILE+'/Diagramma';
const FIGMA_NODE_URL=FIGMA_FILE_URL+'?node-id=12%3A345';
const WIKI_URL='https://wiki.example.ru/page/one';
const EXTERNAL_URL='https://example.com/spec?a=1';

const encoder=new TextEncoder();
const bytesOf=value=>typeof value==='string'?encoder.encode(value):value;
const response=(status,{headers={},data=''}={})=>{
 const bytes=bytesOf(data);
 return {status,headers:{get:name=>headers[String(name).toLowerCase()]??null},
  async arrayBuffer(){return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);}};
};
const json=(value,{headers={}}={})=>response(200,{headers:{'content-type':'application/json',...headers},data:JSON.stringify(value)});
const html=(value,headers={})=>response(200,{headers:{'content-type':'text/html; charset=utf-8',...headers},data:value});
const redirect=location=>response(302,{headers:{location}});
// Сеть всегда внедряемая: реальные вызовы в тестах запрещены.
const transport=handler=>{
 const calls=[];
 const impl=async(url,init)=>{calls.push({url,init});return handler(url,init);};
 impl.calls=calls;return impl;
};
const figmaCredentials={figmaToken:'test-token'};
const rejection=result=>result.refusal?.code??null;

test('маршрутизация sourceId попадает в свой адаптер, неизвестный префикс — отказ',()=>{
 assert.equal(adapterFor('figma:'+FILE).name,'figma');
 assert.equal(adapterFor('figma:'+FILE+':12-345').name,'figma');
 assert.equal(adapterFor('wiki:wiki.example.ru/page/one').name,'wiki');
 assert.equal(adapterFor('external:'+'a'.repeat(64)).name,'external');
 assert.equal(adapterFor(FIGMA_NODE_URL).name,'figma');
 assert.equal(adapterFor(WIKI_URL).name,'wiki');
 assert.equal(adapterFor(EXTERNAL_URL).name,'external');
 assert.equal(adapters.figma.name,'figma');assert.equal(adapters.wiki.name,'wiki');assert.equal(adapters.external.name,'external');
 for(const operation of ['discover','materialize','inspect','refresh'])assert.equal(typeof adapters.figma[operation],'function');
 const unknown=adapterFor('bitrix:group16:task:1');
 assert.equal(unknown.status,'REFUSED');assert.equal(rejection(unknown),'UNSUPPORTED');assert.equal(unknown.refusal.detail,'UNKNOWN_SOURCE');
 assert.equal(rejection(adapterFor('unknown:1')),'UNSUPPORTED');
 assert.equal(rejection(run('delete','figma:'+FILE)),'UNSUPPORTED');
 assert.equal(sourceIdOf('figma:'+FILE),'figma:'+FILE);
});

test('identity Figma различает файл и узел и нормализует node-id',()=>{
 const file=identityOf(FIGMA_FILE_URL);
 const node=identityOf(FIGMA_NODE_URL);
 const colon=identityOf(FIGMA_FILE_URL+'?node-id=12:345');
 assert.equal(file.sourceId,'figma:'+FILE);assert.equal(file.kind,'FIGMA_FILE');assert.equal(file.nodeId,null);
 assert.equal(node.sourceId,'figma:'+FILE+':12-345');assert.equal(node.kind,'FIGMA_NODE');
 assert.equal(node.fileKey,FILE);assert.equal(node.nodeId,'12-345');
 assert.equal(colon.sourceId,node.sourceId);
 assert.equal(identityOf('https://www.figma.com/design/'+FILE+'?node-id=7%3A8').sourceId,'figma:'+FILE+':7-8');
});

test('identity Wiki и внешнего URL совпадают с manifest v2',()=>{
 const wiki=identityOf(WIKI_URL+'?b=2&a=1&sessid=SECRET');
 assert.equal(wiki.sourceId,'wiki:wiki.example.ru/page/one');
 assert.equal(wiki.kind,'WIKI_PAGE');assert.ok(!JSON.stringify(wiki).includes('SECRET'));
 const external=identityOf(EXTERNAL_URL);
 assert.equal(external.kind,'EXTERNAL_URL');
 assert.equal(external.sourceId,'external:'+sha256(canonicalUrl(EXTERNAL_URL)));
 const signed=identityOf(EXTERNAL_URL+'&sessid=TOKEN&_esd=TOKEN#frag');
 assert.equal(signed.sourceId,external.sourceId);
});

test('Figma discover читает только metadata: node и coverage остаются непрочитанными',async()=>{
 const fetchImpl=transport(()=>json({name:'Диаграмма',version:'7',lastModified:'2026-11-01T00:00:00Z',document:{id:'0:0',type:'DOCUMENT'}}));
 const result=await figmaAdapter.discover(FIGMA_FILE_URL,{fetchImpl,credentials:figmaCredentials});
 assert.equal(result.status,'DISCOVERED');
 assert.equal(result.levels.METADATA,'READ');
 assert.equal(result.levels.NODE,'NOT_READ');
 assert.equal(result.levels.FULL_COVERAGE,'NOT_READ');
 assert.equal(result.levels.EXPORTED_IMAGE,'NOT_READ');
 assert.equal(result.levels.SEMANTIC,'NOT_READ');
 assert.equal(result.contentSha256,null);
 assert.equal(result.metadata.version,'7');
 assert.equal(result.cacheKey,'figma:'+FILE);
 assert.equal(fetchImpl.calls.length,1);
 assert.match(fetchImpl.calls[0].url,/^https:\/\/api\.figma\.com\/v1\/files\/abcdefghij1234\?depth=1$/);
 assert.equal(fetchImpl.calls[0].init.headers['x-figma-token'],figmaCredentials.figmaToken);
});

test('Figma node read не выдаёт полное покрытие дизайна',async()=>{
 const document={id:'12-345',name:'Кнопка',type:'FRAME',children:[{id:'12-346',type:'TEXT',name:'Подпись',characters:'Готово'}]};
 const fetchImpl=transport(()=>json({lastModified:'2026-11-01T00:00:00Z',nodes:{'12-345':{document}}}));
 const result=await figmaAdapter.materialize(FIGMA_NODE_URL,{fetchImpl,credentials:figmaCredentials});
 assert.equal(result.status,'MATERIALIZED');
 assert.equal(result.levels.NODE,'READ');
 assert.equal(result.levels.METADATA,'READ');
 assert.equal(result.levels.FULL_COVERAGE,'NOT_READ');
 assert.equal(result.levels.EXPORTED_IMAGE,'NOT_READ');
 assert.match(result.contentSha256,/^[a-f\d]{64}$/);
 assert.match(fetchImpl.calls[0].url,/\/v1\/files\/abcdefghij1234\/nodes\?ids=12-345$/);
});

test('Figma full coverage не читает выбранный узел и не подменяет node read',async()=>{
 const fetchImpl=transport(()=>json({name:'Диаграмма',version:'9',document:{id:'0:0',type:'DOCUMENT',children:[{id:'1:1'},{id:'1:2'}]}}));
 const result=await figmaAdapter.materialize(FIGMA_FILE_URL,{fetchImpl,credentials:figmaCredentials});
 assert.equal(result.levels.FULL_COVERAGE,'READ');
 assert.equal(result.levels.NODE,'NOT_READ');
 assert.equal(result.levels.SEMANTIC,'NOT_READ');
 assert.equal(result.metadata.topLevelNodes,2);
});

test('Figma exported image — отдельный уровень, а не чтение дизайна',async()=>{
 const pixels=new Uint8Array([137,80,78,71,13,10,26,10]);
 const fetchImpl=transport(url=>{
  if(url.includes('/v1/images/'))return json({images:{'12-345':'https://cdn.figma.example/img.png'}});
  if(url.endsWith('/img.png'))return response(200,{headers:{'content-type':'image/png'},data:pixels});
  return response(404,{});
 });
 const result=await figmaAdapter.materialize(FIGMA_NODE_URL,{fetchImpl,credentials:figmaCredentials,export:'PNG'});
 assert.equal(result.status,'MATERIALIZED');
 assert.equal(result.levels.EXPORTED_IMAGE,'READ');
 assert.equal(result.levels.NODE,'NOT_READ');
 assert.equal(result.levels.SEMANTIC,'NOT_READ');
 assert.equal(result.contentSha256,sha256(pixels));
 assert.match(fetchImpl.calls[0].url,/\/v1\/images\/abcdefghij1234\?ids=12-345&format=png$/);
});

test('download не равен read: inspect не поднимает SEMANTIC и не выдаёт вердикт',async()=>{
 const document={id:'12-345',name:'Кнопка',type:'FRAME',children:[{id:'12-346',type:'TEXT',name:'Подпись',characters:'Готово'}]};
 const fetchImpl=transport(()=>json({nodes:{'12-345':{document}}}));
 const materialized=await figmaAdapter.materialize(FIGMA_NODE_URL,{fetchImpl,credentials:figmaCredentials});
 const inspected=figmaAdapter.inspect(FIGMA_NODE_URL,materialized.artifact);
 assert.equal(inspected.status,'INSPECTED');
 assert.equal(inspected.semantic,'NOT_ASSESSED');
 assert.equal(inspected.levels.SEMANTIC,'NOT_READ');
 assert.equal(inspected.levels.NODE,'READ');
 assert.equal(inspected.inspection.nodeCount,2);
 assert.equal(inspected.inspection.textNodes,1);
 assert.equal(inspected.next,'ASSESSMENT_REQUIRED');
});

test('внешний источник без scope decision остаётся инвентарём и не скачивается',async()=>{
 const fetchImpl=transport(()=>{throw Error('сеть запрещена до решения о scope');});
 const discovered=await externalAdapter.discover(EXTERNAL_URL,{fetchImpl});
 assert.equal(discovered.status,'DISCOVERED');
 assert.equal(discovered.levels.METADATA,'NOT_READ');
 assert.equal(discovered.levels.NODE,'NOT_APPLICABLE');
 assert.equal(discovered.levels.EXPORTED_IMAGE,'NOT_APPLICABLE');
 assert.equal(discovered.levels.SEMANTIC,'NOT_READ');
 assert.equal(discovered.contentSha256,null);
 assert.equal(discovered.gaps[0].code,'EXTERNAL_INVENTORY_ONLY');
 const materialized=await externalAdapter.materialize(EXTERNAL_URL,{fetchImpl});
 assert.equal(materialized.status,'REFUSED');
 assert.equal(rejection(materialized),'UNSUPPORTED');
 assert.equal(materialized.refusal.detail,'SCOPE_DECISION_REQUIRED');
 assert.equal(fetchImpl.calls.length,0);
});

test('явное OPTIONAL — это статус, а не чтение; ALLOW требует allowlist хоста',async()=>{
 const sourceId=identityOf(EXTERNAL_URL).sourceId;
 const optional=await externalAdapter.materialize(EXTERNAL_URL,{fetchImpl:transport(()=>html('<title>x</title>')),
  scopeDecisions:[{sourceId,decision:'OPTIONAL',approver:'user',reason:'вне scope релиза'}]});
 assert.equal(optional.status,'OPTIONAL');assert.equal(optional.contentSha256,null);
 const allowed=await externalAdapter.materialize(EXTERNAL_URL,{fetchImpl:transport(()=>html('<title>Спека</title><p>Требование</p>')),
  scopeDecisions:[{sourceId,decision:'ALLOW',approver:'user',reason:'нужен для oracle',allowHosts:['example.com']}]});
 assert.equal(allowed.status,'MATERIALIZED');
 assert.equal(allowed.levels.FULL_COVERAGE,'READ');
 assert.equal(allowed.levels.SEMANTIC,'NOT_READ');
 const denied=await externalAdapter.materialize(EXTERNAL_URL,{fetchImpl:transport(()=>html('<title>x</title>')),
  scopeDecisions:[{sourceId,decision:'ALLOW',approver:'user',allowHosts:['other.example']}]});
 assert.equal(rejection(denied),'ACCESS_DENIED');assert.equal(denied.refusal.detail,'HOST_NOT_ALLOWED');
 const invalid=await externalAdapter.materialize(EXTERNAL_URL,{scopeDecisions:[{sourceId,decision:'ALLOW'}]});
 assert.equal(invalid.refusal.detail,'SCOPE_DECISION_INVALID');
});

test('Wiki discover читает реквизиты, но не тело; отсутствие revision — типизированный gap',async()=>{
 const fetchImpl=transport(()=>html('<html><head><title>Требования</title></head><body>Текст</body></html>',{'x-wiki-revision':'17'}));
 const result=await wikiAdapter.discover(WIKI_URL,{fetchImpl});
 assert.equal(result.status,'DISCOVERED');
 assert.equal(result.levels.METADATA,'READ');
 assert.equal(result.levels.FULL_COVERAGE,'NOT_READ');
 assert.equal(result.levels.SEMANTIC,'NOT_READ');
 assert.equal(result.levels.NODE,'NOT_APPLICABLE');
 assert.equal(result.contentSha256,null);
 assert.equal(result.metadata.title,'Требования');
 assert.equal(result.metadata.revision,'17');
 assert.deepEqual(result.accessGaps,[]);
 const noRevision=await wikiAdapter.discover(WIKI_URL,{fetchImpl:transport(()=>html('<title>Без версии</title>'))});
 assert.equal(noRevision.metadata.revision,null);
 assert.equal(noRevision.accessGaps[0].code,'REVISION_UNAVAILABLE');
});

test('Wiki body hash не зависит от разметки окружения и считается по тексту',async()=>{
 const first=await wikiAdapter.materialize(WIKI_URL,{fetchImpl:transport(()=>html('<div>Требование</div>'))});
 const second=await wikiAdapter.materialize(WIKI_URL,{fetchImpl:transport(()=>html('<p>Требование</p>'))});
 assert.equal(first.status,'MATERIALIZED');
 assert.equal(first.levels.FULL_COVERAGE,'READ');
 assert.equal(first.levels.SEMANTIC,'NOT_READ');
 assert.equal(first.contentSha256,sha256(bodyOf('<div>Требование</div>')));
 assert.equal(first.contentSha256,second.contentSha256);
 assert.equal(first.artifact.sha256,sha256(encoder.encode('<div>Требование</div>')));
});

test('типизированные отказы: AUTH_REQUIRED, ACCESS_DENIED, NOT_FOUND, TOO_LARGE, MIME_MISMATCH',async()=>{
 const безТокена=await figmaAdapter.discover(FIGMA_FILE_URL,{fetchImpl:transport(()=>json({}))});
 assert.equal(rejection(безТокена),'AUTH_REQUIRED');
 assert.equal(безТокена.refusal.detail,'FIGMA_TOKEN_REQUIRED');
 const forbidden=await wikiAdapter.discover(WIKI_URL,{fetchImpl:transport(()=>response(403,{}))});
 assert.equal(rejection(forbidden),'ACCESS_DENIED');
 const missing=await wikiAdapter.materialize(WIKI_URL,{fetchImpl:transport(()=>response(404,{}))});
 assert.equal(rejection(missing),'NOT_FOUND');
 const tooLarge=await wikiAdapter.materialize(WIKI_URL,{fetchImpl:transport(()=>html('<p>'+'x'.repeat(64)+'</p>')),maxBytes:16});
 assert.equal(rejection(tooLarge),'TOO_LARGE');
 const declared=await wikiAdapter.materialize(WIKI_URL,{fetchImpl:transport(()=>response(200,{headers:{'content-type':'text/html','content-length':'4096'},data:'<p>x</p>'})),maxBytes:16});
 assert.equal(rejection(declared),'TOO_LARGE');assert.equal(declared.refusal.detail,'CONTENT_LENGTH');
 const pdf=await wikiAdapter.discover(WIKI_URL,{fetchImpl:transport(()=>response(200,{headers:{'content-type':'application/pdf'},data:'%PDF'}))});
 assert.equal(rejection(pdf),'MIME_MISMATCH');
 const notJson=await figmaAdapter.discover(FIGMA_FILE_URL,{fetchImpl:transport(()=>html('<title>логин</title>')),credentials:figmaCredentials});
 assert.equal(rejection(notJson),'MIME_MISMATCH');
});

test('отказы REDIRECT_BLOCKED и NETWORK_ERROR вместо исключений',async()=>{
 const foreign=await wikiAdapter.discover(WIKI_URL,{fetchImpl:transport(()=>redirect('https://evil.example/page'))});
 assert.equal(rejection(foreign),'REDIRECT_BLOCKED');assert.equal(foreign.refusal.detail,'HOST_NOT_ALLOWED');
 const plaintext=await wikiAdapter.discover(WIKI_URL,{fetchImpl:transport(()=>redirect('http://wiki.example.ru/page'))});
 assert.equal(rejection(plaintext),'REDIRECT_BLOCKED');assert.equal(plaintext.refusal.detail,'HTTPS_REQUIRED');
 const broken=await wikiAdapter.discover(WIKI_URL,{fetchImpl:transport(()=>{throw Error('ECONNRESET');})});
 assert.equal(rejection(broken),'NETWORK_ERROR');
 const noLocation=await wikiAdapter.discover(WIKI_URL,{fetchImpl:transport(()=>response(302,{}))});
 assert.equal(rejection(noLocation),'REDIRECT_BLOCKED');
 const follow=await wikiAdapter.discover(WIKI_URL,{fetchImpl:transport(url=>url.endsWith('/page/one')?redirect('/page/one-final'):html('<title>Финал</title>'))});
 assert.equal(follow.status,'DISCOVERED');assert.equal(follow.metadata.title,'Финал');
});

test('не-HTTPS источник и неразрешённая identity отклоняются типизированно',async()=>{
 for(const url of ['http://wiki.example.ru/page/one','ftp://wiki.example.ru/page/one','javascript:alert(1)','file:///etc/passwd']){
  const result=await wikiAdapter.discover(url,{fetchImpl:transport(()=>html('<title>x</title>'))});
  assert.equal(rejection(result),'UNSUPPORTED',url);
  assert.equal(result.refusal.detail,'HTTPS_REQUIRED',url);
 }
 const noUrl=await wikiAdapter.discover({sourceId:'wiki:wiki.example.ru/page/one'},{fetchImpl:transport(()=>html('<title>x</title>'))});
 assert.equal(noUrl.refusal.detail,'SOURCE_URL_REQUIRED');
});

test('inspect требует артефакт и не принимает подменённые байты',async()=>{
 const noArtifact=figmaAdapter.inspect(FIGMA_NODE_URL,null);
 assert.equal(rejection(noArtifact),'UNSUPPORTED');assert.equal(noArtifact.refusal.detail,'ARTIFACT_REQUIRED');
 const artifact={sourceId:'wiki:wiki.example.ru/page/one',kind:'WIKI_PAGE',mime:'text/html',
  bytes:encoder.encode('<p>Текст</p>'),sha256:sha256(encoder.encode('<p>Другой текст</p>')),levels:levelTemplate('WIKI_PAGE')};
 const tampered=wikiAdapter.inspect(WIKI_URL,artifact);
 assert.equal(rejection(tampered),'UNSUPPORTED');assert.equal(tampered.refusal.detail,'ARTIFACT_HASH_MISMATCH');
 const honest=wikiAdapter.inspect(WIKI_URL,{...artifact,sha256:sha256(artifact.bytes)});
 assert.equal(honest.status,'INSPECTED');assert.equal(honest.levels.SEMANTIC,'NOT_READ');
 assert.equal(honest.inspection.headings,0);
});

test('refresh сравнивает hashes и не выдаёт READY при изменении',async()=>{
 const first=await wikiAdapter.refresh(WIKI_URL,{fetchImpl:transport(()=>html('<p>Версия 1</p>'))});
 assert.equal(first.status,'CHANGED');assert.equal(first.reason,'NO_PREVIOUS');
 const same=await wikiAdapter.refresh(WIKI_URL,{fetchImpl:transport(()=>html('<p>Версия 2</p>')),
  previous:{contentSha256:sha256(bodyOf('<div>Версия 2</div>'))}});
 assert.equal(same.status,'UNCHANGED');
 const changed=await wikiAdapter.refresh(WIKI_URL,{fetchImpl:transport(()=>html('<p>Версия 3</p>')),
  previous:{contentSha256:sha256(bodyOf('<p>Версия 2</p>'))}});
 assert.equal(changed.status,'CHANGED');
 assert.equal(changed.levels.SEMANTIC,'NOT_READ');
 const metadataOnly=await wikiAdapter.refresh(WIKI_URL,{fetchImpl:transport(()=>html('<p>Версия 2</p>'))});
 const sameMetadata=await wikiAdapter.refresh(WIKI_URL,{fetchImpl:transport(()=>html('<p>Версия 2</p>')),
  previous:{contentSha256:metadataOnly.contentSha256,metadataSha256:metadataOnly.metadataSha256}});
 assert.equal(sameMetadata.status,'UNCHANGED');
 const bumped=await wikiAdapter.refresh(WIKI_URL,{fetchImpl:transport(()=>html('<p>Версия 2</p>',{'x-wiki-revision':'18'})),
  previous:{contentSha256:metadataOnly.contentSha256,metadataSha256:metadataOnly.metadataSha256}});
 assert.equal(bumped.status,'CHANGED');
});

test('уровни чтения объявлены один раз и не сворачиваются в один флаг',()=>{
 assert.deepEqual([...READ_LEVELS],['METADATA','NODE','FULL_COVERAGE','EXPORTED_IMAGE','SEMANTIC']);
 assert.equal(levelTemplate('WIKI_PAGE').NODE,'NOT_APPLICABLE');
 assert.equal(levelTemplate('EXTERNAL_URL').EXPORTED_IMAGE,'NOT_APPLICABLE');
 assert.equal(levelTemplate('FIGMA_NODE').NODE,'NOT_READ');
 for(const code of ['ACCESS_DENIED','AUTH_REQUIRED','NOT_FOUND','TOO_LARGE','MIME_MISMATCH','REDIRECT_BLOCKED','UNSUPPORTED','NETWORK_ERROR'])
  assert.ok(REFUSAL_CODES.includes(code),code);
});
