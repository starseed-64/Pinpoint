import {fileURLToPath} from "node:url";

process.env.FEEDBACK_PROJECT_ROOT ??= fileURLToPath(new URL("../../",import.meta.url));
const history=await import("../src/lib/history.ts");
const [action,id,name,...paths]=process.argv.slice(2);
try {
  let result;
  if(action==="submit")result=await history.submitBatch();
  else {
    if(!history.isBatchId(id))throw new Error("A valid history batch ID is required.");
    if(action==="inspect")result=await history.inspectBatch(id);
    else {
      if(!name)throw new Error("A fix filename is required.");
      if(action==="begin")result=await history.beginFix(id,name,paths);
      else if(action==="complete")result=await history.completeFix(id,name);
      else if(action==="reverted") {await history.markReverted(id,name);result={reverted:name};}
      else throw new Error("Use submit, inspect, begin, complete, or reverted.");
    }
  }
  console.log(JSON.stringify(result,null,2));
} catch(error) {
  console.error(`Pinpoint history: ${error.message}`);
  process.exitCode=1;
}
