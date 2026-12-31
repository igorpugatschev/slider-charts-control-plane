/** Единый реестр адаптеров внешних источников и маршрутизация по sourceId. */
import {ADAPTER_CONTRACT,LEVEL_STATES,READ_LEVELS,REFUSAL_CODES,identityOf,refusal} from './external.mjs';
import {externalAdapter} from './external.mjs';
import {figmaAdapter} from './figma.mjs';
import {wikiAdapter} from './wiki.mjs';

export {ADAPTER_CONTRACT,LEVEL_STATES,READ_LEVELS,REFUSAL_CODES,identityOf};
export {externalAdapter,figmaAdapter,wikiAdapter};

// Реестр по префиксу stable sourceId, а не по URL: маршрут не зависит от текста ссылки.
export const adapters=Object.freeze({figma:figmaAdapter,wiki:wikiAdapter,external:externalAdapter});
export const ADAPTER_NAMES=Object.freeze(Object.keys(adapters));
export const OPERATIONS=Object.freeze(['discover','materialize','inspect','refresh']);

const INVENTORY_ID=/^(?:figma|wiki|external):/;

/** sourceId из готовой строки либо из Bitrix-ссылки тем же кодом, что manifest v2. */
export function sourceIdOf(source){
 if(typeof source==='string')return INVENTORY_ID.test(source)?source:identityOf(source)?.sourceId??null;
 if(source!==null&&typeof source==='object'){
  if(typeof source.sourceId==='string'&&source.sourceId)return source.sourceId;
  return identityOf(source.url??source.provenance?.url)?.sourceId??null;
 }
 return null;
}

export function adapterNameOf(source){
 const sourceId=sourceIdOf(source);
 if(!sourceId)return null;
 const index=sourceId.indexOf(':');
 if(index<=0)return null;
 const name=sourceId.slice(0,index);
 return Object.hasOwn(adapters,name)?name:null;
}

/** Единственная точка маршрутизации: неизвестный префикс — типизированный отказ, не исключение. */
export function adapterFor(source){
 const sourceId=sourceIdOf(source);
 const name=sourceId?adapterNameOf(sourceId):null;
 if(!name)return refusal('UNSUPPORTED','UNKNOWN_SOURCE');
 return {status:'OK',sourceId,name,adapter:adapters[name]};
}

/** Вызов операции с проверкой имени: используется CLI и gate, но не заменяет adapter напрямую. */
export function run(operation,source,context={}){
 if(!OPERATIONS.includes(operation))return refusal('UNSUPPORTED','OPERATION_UNKNOWN');
 const routed=adapterFor(source);
 if(routed.status!=='OK')return routed;
 return routed.adapter[operation](source,context);
}
