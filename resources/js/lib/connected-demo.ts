// One storage write commits a demo document and its stock effects together.
const key='commerce-connected-demo-v1';
type State=Record<string,string>;
function read():State {
 const raw=window.sessionStorage.getItem(key);
 if(raw===null)return {};
 const parsed:unknown=JSON.parse(raw);
 if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error('Invalid connected demo storage.');
 return parsed as State;
}
export function readDemo(keyName:string):string|null {
 if(typeof window==='undefined')return null;
 return read()[keyName]??window.sessionStorage.getItem(keyName);
}
export function writeDemo(entries:Record<string,string>){
 window.sessionStorage.setItem(key,JSON.stringify({...read(),...entries}));
}
