import { createHash, randomUUID } from "node:crypto";
import { link, lstat, mkdir, open, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { basename, isAbsolute, resolve, sep } from "node:path";
import { inboxDirectory, isNoteFilename, projectDirectory, withInboxLock } from "./inbox.ts";
import { isScreenshotSelection, screenshotSelection, type ScreenshotSelection } from "./screenshot.ts";

export type HistoryFix = {
  name:string; content:string; page:string; screenshot?:boolean; selection?:ScreenshotSelection;
  state:"submitted"|"editing"|"applied"|"unchanged"|"reverted";
  changeCount:number; appliedAt?:string; revertedAt?:string; rollbackRequestedAt?:string;
};
export type HistoryBatch = {id:string;submittedAt:string;fingerprint:string;fixes:HistoryFix[]};
type SavedFile = {file:string|null;hash:string|null;mode:number|null};
type ReceiptFile = {path:string;before:SavedFile;after?:SavedFile};
type Receipt = {files:ReceiptFile[]};
const root=resolve(inboxDirectory,".pinpoint-history");
const indexPath=resolve(root,"index.json");
const states=new Set(["submitted","editing","applied","unchanged","reverted"]);
const missing=(error:unknown)=>error instanceof Error&&"code" in error&&error.code==="ENOENT";
const hash=(data:Uint8Array|string)=>createHash("sha256").update(data).digest("hex");

export class HistoryError extends Error {
  status:number;
  constructor(message:string,status:number) {super(message);this.status=status;}
}

function withHistoryLock<T>(operation:()=>Promise<T>) {
  return withInboxLock(async()=>{
    await mkdir(root,{recursive:true,mode:0o700});
    const path=resolve(root,".write-lock"),deadline=Date.now()+5000;
    let handle:Awaited<ReturnType<typeof open>>|undefined;
    while(!handle) {
      try {handle=await open(path,"wx",0o600);}
      catch(error) {
        if(!(error instanceof Error)||!("code" in error)||error.code!=="EEXIST")throw error;
        if(Date.now()>=deadline)throw new HistoryError("Fix history is busy. Retry. If a writer crashed, stop the Queue and agent, then remove Pinpoint/.pinpoint-history/.write-lock before restarting.",409);
        await delay(50);
      }
    }
    try {
      await handle.writeFile(JSON.stringify({pid:process.pid,startedAt:new Date().toISOString()}));
      return await operation();
    } finally {
      try {await handle.close();} finally {await rm(path,{force:true});}
    }
  });
}

export function isBatchId(value:unknown):value is string {
  return typeof value==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
}

async function atomic(path:string,value:unknown) {
  const temporary=`${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary,JSON.stringify(value),{flag:"wx",mode:0o600});
    await rename(temporary,path);
  } finally { await rm(temporary,{force:true}); }
}

async function readIndex():Promise<HistoryBatch[]> {
  let value:unknown;
  try { value=JSON.parse(await readFile(indexPath,"utf8")); }
  catch(error) { if(missing(error))return [];throw error; }
  if(!Array.isArray(value)||!value.every(batch=>batch&&isBatchId(batch.id)
    &&typeof batch.submittedAt==="string"&&Number.isFinite(Date.parse(batch.submittedAt))
    &&typeof batch.fingerprint==="string"&&Array.isArray(batch.fixes)
    &&batch.fixes.every((fix:HistoryFix)=>fix&&isNoteFilename(fix.name)&&typeof fix.content==="string"
      &&typeof fix.page==="string"&&states.has(fix.state)&&Number.isSafeInteger(fix.changeCount)&&fix.changeCount>=0
      &&(!fix.selection||isScreenshotSelection(fix.selection))))) {
    throw new Error("The fix history is invalid. Check the history file before retrying.");
  }
  return value;
}

function findBatch(batches:HistoryBatch[],id:string) {
  const batch=batches.find(batch=>batch.id===id);
  if(!batch)throw new HistoryError("History batch not found.",404);
  return batch;
}
function findFix(batch:HistoryBatch,name:string) {
  const fix=batch.fixes.find(fix=>fix.name===name);
  if(!fix)throw new HistoryError("History fix not found.",404);
  return fix;
}
const folder=(id:string)=>resolve(root,id);
const receiptFolder=(id:string,name:string)=>resolve(folder(id),"changes",name);

export const listHistory=()=>withInboxLock(readIndex);

export const submitBatch=()=>withHistoryLock(async()=>{
  let names:string[];
  try { names=(await readdir(inboxDirectory)).filter(name=>name.endsWith(".md")).sort(); }
  catch(error) { if(missing(error))names=[];else throw error; }
  if(names.some(name=>!isNoteFilename(name)))throw new HistoryError("A Queue filename is unsupported. Rename it in the Queue folder before submitting; no fixes were omitted or removed.",400);
  if(!names.length)throw new HistoryError("There are no fixes to submit.",400);
  let pageIndex:Record<string,string>={};
  try {
    const parsed:unknown=JSON.parse(await readFile(resolve(inboxDirectory,".pinpoint-pages.json"),"utf8"));
    if(!parsed||typeof parsed!=="object"||Array.isArray(parsed)||!Object.values(parsed).every(value=>typeof value==="string")) {
      throw new Error("The Queue page index is invalid.");
    }
    pageIndex=parsed as Record<string,string>;
  } catch(error) { if(!missing(error))throw error; }
  const snapshots=await Promise.all(names.map(async name=>{
    const content=await readFile(resolve(inboxDirectory,name),"utf8");
    let image:Buffer|undefined,selection:ScreenshotSelection|undefined;
    try { image=await readFile(resolve(inboxDirectory,name.replace(/\.md$/, ".png"))); }
    catch(error) { if(!missing(error))throw error; }
    if(image)selection=screenshotSelection(image);
    return {name,content,page:pageIndex[name]||"",image,selection};
  }));
  const fingerprint=hash(JSON.stringify(snapshots.map(({image,...fix})=>({...fix,image:image?hash(image):null}))));
  const batches=await readIndex();
  const previous=batches[0];
  if(previous?.fingerprint===fingerprint) return previous;
  const id=randomUUID();
  const directory=folder(id);
  await mkdir(directory,{recursive:true,mode:0o700});
  const batch:HistoryBatch={id,submittedAt:new Date().toISOString(),fingerprint,fixes:[]};
  try {
    for(const {image,...fix} of snapshots) {
      await writeFile(resolve(directory,fix.name),fix.content,{mode:0o600,flag:"wx"});
      if(image)await writeFile(resolve(directory,fix.name.replace(/\.md$/, ".png")),image,{mode:0o600,flag:"wx"});
      batch.fixes.push({...fix,...(image?{screenshot:true}:{}),state:"submitted",changeCount:0});
    }
    await atomic(indexPath,[batch,...batches]);
  } catch(error) { await rm(directory,{recursive:true,force:true});throw error; }
  return batch;
});

/** Removes every saved batch with its snapshots, screenshots and receipts. The Queue and project files are untouched. */
export const clearHistory=()=>withHistoryLock(async()=>{
  const batches=await readIndex();
  let entries:string[]=[];
  try { entries=await readdir(root); }
  catch(error) { if(!missing(error))throw error; }
  for(const entry of entries) {
    if(entry!==".write-lock")await rm(resolve(root,entry),{recursive:true,force:true});
  }
  return {removed:batches.length};
});

export const requestRollback=(id:string,name?:string)=>withHistoryLock(async()=>{
  const batches=await readIndex();
  const batch=findBatch(batches,id);
  const fixes=name?[findFix(batch,name)]:batch.fixes;
  const eligible=fixes.filter(fix=>fix.state==="applied"&&fix.changeCount>0);
  if(!eligible.length)throw new HistoryError("No applied fixes with recorded changes are available to roll back.",409);
  for(const fix of eligible)fix.rollbackRequestedAt=new Date().toISOString();
  await atomic(indexPath,batches);
  return {command:`/Pinpoint rollback ${id}${name?` ${name}`:""}`,count:eligible.length};
});

export const queueRollback=(id:string,name?:string)=>withHistoryLock(async()=>{
  const batch=findBatch(await readIndex(),id);
  let fixes=(name?[findFix(batch,name)]:batch.fixes)
    .filter(fix=>fix.state==="applied"&&fix.changeCount>0)
    .sort((a,b)=>(b.appliedAt??"").localeCompare(a.appliedAt??""));
  if(!fixes.length)throw new HistoryError("No applied fixes with recorded changes are available to roll back.",409);
  const pending=new Set<string>();
  for(const entry of (await readdir(inboxDirectory)).filter(entry=>entry.startsWith(`Fix-Rollback-${id}-`)&&entry.endsWith(".md"))) {
    const text=await readFile(resolve(inboxDirectory,entry),"utf8");
    for(const match of text.matchAll(/^- ([\p{L}\p{N}_.-]+\.md)$/gmu))pending.add(match[1]);
  }
  fixes=fixes.filter(fix=>!pending.has(fix.name));
  if(!fixes.length)return {count:0};
  const names=fixes.map(fix=>fix.name);
  const filename=`Fix-Rollback-${id}-${hash(JSON.stringify(names)).slice(0,12)}.md`;
  const content=`**Target:** History batch ${id}\n**Fix:** Roll back only these recorded fixes from batch ${id}, in this order:\n${names.map(fix=>`- ${fix}`).join("\n")}\nUse the Pinpoint queued rollback receipt workflow. Preserve unrelated work; do not reapply the original fixes.\n`;
  const temporary=resolve(inboxDirectory,`.${filename}.${randomUUID()}.tmp`);
  try {
    await writeFile(temporary,content,{flag:"wx",mode:0o600});
    await link(temporary,resolve(inboxDirectory,filename));
  } finally {await rm(temporary,{force:true});}
  return {name:filename,count:fixes.length};
});

export async function historyScreenshot(id:string,name:string) {
  return withInboxLock(async()=>{
    const batch=findBatch(await readIndex(),id);
    if(!findFix(batch,name).screenshot)throw new Error("No screenshot for this historical fix.");
    return readFile(resolve(folder(id),name.replace(/\.md$/, ".png")));
  });
}

async function projectFile(path:string) {
  if(!path||isAbsolute(path)||path.split(/[\\/]/).some(part=>!part||part==="."||part===".."||part===".git"||part==="Pinpoint"||part===".env"||part.startsWith(".env."))) {
    throw new Error("Record explicit, project-relative source files only; exclude secrets and Pinpoint storage.");
  }
  const absolute=resolve(projectDirectory,path);
  if(!absolute.startsWith(`${projectDirectory}${sep}`))throw new Error("Source path leaves the project.");
  let current=projectDirectory;
  for(const part of path.split("/")) {
    current=resolve(current,part);
    try { if((await lstat(current)).isSymbolicLink())throw new Error("History source paths cannot traverse symbolic links."); }
    catch(error) { if(!missing(error))throw error; }
  }
  return absolute;
}

async function snapshotSource(path:string,directory:string,file:string):Promise<SavedFile> {
  const absolute=await projectFile(path);
  let bytes:Buffer,mode:number;
  try {
    const info=await stat(absolute);
    if(!info.isFile()||info.size>4_000_000)throw new Error("History supports source files up to 4 MB. Record large assets separately before editing.");
    mode=info.mode&0o777;
    bytes=await readFile(absolute);
    if(bytes.byteLength>4_000_000)throw new Error("The source file grew beyond the 4 MB snapshot limit.");
  } catch(error) { if(missing(error))return {file:null,hash:null,mode:null};throw error; }
  try {await writeFile(resolve(directory,file),bytes,{flag:"wx",mode:0o600});}
  catch(error) {
    if(!(error instanceof Error)||!("code" in error)||error.code!=="EEXIST")throw error;
    if(!bytes.equals(await readFile(resolve(directory,file))))throw new Error("An incomplete source snapshot differs from the current file. Inspect history before retrying; the original snapshot was preserved.");
  }
  return {file,hash:hash(bytes),mode};
}

async function readReceipt(id:string,name:string):Promise<Receipt> {
  const receipt:Receipt=JSON.parse(await readFile(resolve(receiptFolder(id,name),"receipt.json"),"utf8"));
  if(!receipt||!Array.isArray(receipt.files)||!receipt.files.every((file,index)=>file&&typeof file.path==="string"
    &&file.before&&(file.before.file===null||file.before.file===`${index}.before`)
    &&(!file.after||file.after.file===null||file.after.file===`${index}.after`)))throw new Error("The change receipt is invalid.");
  return receipt;
}

export const beginFix=(id:string,name:string,paths:string[])=>withHistoryLock(async()=>{
  if(!paths.length)throw new Error("List every source file before editing it.");
  const batches=await readIndex(),batch=findBatch(batches,id),fix=findFix(batch,name);
  if(!["submitted","editing"].includes(fix.state))throw new Error("This historical fix has already been completed.");
  const directory=receiptFolder(id,name);
  await mkdir(directory,{recursive:true,mode:0o700});
  let receipt:Receipt={files:[]};
  try { receipt=await readReceipt(id,name); } catch(error) { if(!missing(error))throw error; }
  for(const path of [...new Set(paths)]) {
    if(receipt.files.some(file=>file.path===path))continue;
    const index=receipt.files.length;
    receipt.files.push({path,before:await snapshotSource(path,directory,`${index}.before`)});
    await atomic(resolve(directory,"receipt.json"),receipt);
  }
  fix.state="editing";
  await atomic(indexPath,batches);
  return {recorded:receipt.files.length};
});

export const completeFix=(id:string,name:string)=>withHistoryLock(async()=>{
  const batches=await readIndex(),batch=findBatch(batches,id),fix=findFix(batch,name);
  if(fix.state!=="editing")throw new Error("Record source files before editing, then complete the fix.");
  const directory=receiptFolder(id,name),receipt=await readReceipt(id,name);
  for(const [index,file]of receipt.files.entries()) {
    await rm(resolve(directory,`${index}.after`),{force:true});
    file.after=await snapshotSource(file.path,directory,`${index}.after`);
  }
  await atomic(resolve(directory,"receipt.json"),receipt);
  fix.changeCount=receipt.files.filter(file=>file.before.hash!==file.after?.hash||file.before.mode!==file.after?.mode).length;
  fix.state=fix.changeCount?"applied":"unchanged";
  fix.appliedAt=new Date().toISOString();
  await atomic(indexPath,batches);
  return {state:fix.state,changedFiles:fix.changeCount};
});

export const markReverted=(id:string,name:string)=>withHistoryLock(async()=>{
  const batches=await readIndex(),fix=findFix(findBatch(batches,id),name);
  if(fix.state!=="applied"||!fix.rollbackRequestedAt)throw new Error("Only an explicitly requested, applied fix can be marked rolled back.");
  fix.state="reverted";fix.revertedAt=new Date().toISOString();
  await atomic(indexPath,batches);
});

export const inspectBatch=(id:string)=>withInboxLock(async()=>{
  const batch=findBatch(await readIndex(),id);
  const fixes=await Promise.all(batch.fixes.map(async fix=>{
    let changes:ReceiptFile[]=[];
    try { changes=(await readReceipt(id,fix.name)).files; } catch(error) { if(!missing(error))throw error; }
    for(const file of changes)await projectFile(file.path);
    return {...fix,notePath:resolve(folder(id),fix.name),screenshotPath:fix.screenshot?resolve(folder(id),fix.name.replace(/\.md$/, ".png")):undefined,
      changes:changes.map(file=>({...file,beforePath:file.before.file?resolve(receiptFolder(id,fix.name),basename(file.before.file)):null,afterPath:file.after?.file?resolve(receiptFolder(id,fix.name),basename(file.after.file)):null}))};
  }));
  return {...batch,fixes};
});
