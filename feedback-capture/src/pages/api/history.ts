import type { APIRoute } from "astro";
import { listHistory, submitBatch, requestRollback, clearHistory, historyScreenshot, isBatchId, HistoryError } from "../../lib/history.ts";
import { isNoteFilename } from "../../lib/inbox.ts";
import { isTrustedRequest } from "../../lib/agent.ts";

export const prerender=false;
const headers={"Cache-Control":"no-store"};
function failure(error:unknown) {
  console.error("Pinpoint could not access fix history.",error);
  return Response.json({error:error instanceof Error?error.message:"Could not access fix history."},{status:error instanceof HistoryError?error.status:500,headers});
}
export const GET:APIRoute=async({url})=>{
  try {
    const batch=url.searchParams.get("batch"),name=url.searchParams.get("screenshot");
    if(name||batch) {
      if(!isBatchId(batch)||!name||!isNoteFilename(name))return Response.json({error:"Invalid history screenshot."},{status:400,headers});
      return new Response(await historyScreenshot(batch,name),{headers:{...headers,"Content-Type":"image/png"}});
    }
    return Response.json({batches:await listHistory()},{headers});
  } catch(error) {return failure(error);}
};
export const POST:APIRoute=async({request})=>{
  if(!isTrustedRequest(request))return Response.json({error:"Use the Queue page or the Pinpoint add-on."},{status:403,headers});
  let payload:unknown;
  try {
    const text=await request.text();
    if(Buffer.byteLength(text)>2048)return Response.json({error:"History request is too large."},{status:413,headers});
    payload=JSON.parse(text);
  } catch {return Response.json({error:"Expected a history action."},{status:400,headers});}
  if(!payload||typeof payload!=="object"||!("action" in payload))return Response.json({error:"Expected a history action."},{status:400,headers});
  try {
    if(payload.action==="submit") {
      const batch=await submitBatch();
      return Response.json({batchId:batch.id,count:batch.fixes.length,command:`/Pinpoint batch ${batch.id}`},{headers});
    }
    if(payload.action==="rollback"&&"batchId" in payload&&isBatchId(payload.batchId)) {
      const name="name" in payload?payload.name:undefined;
      if(name!==undefined&&(typeof name!=="string"||!isNoteFilename(name)))return Response.json({error:"Invalid history fix."},{status:400,headers});
      return Response.json(await requestRollback(payload.batchId,name),{headers});
    }
    if(payload.action==="clear") {
      if(!("confirm" in payload)||payload.confirm!==true)return Response.json({error:"Confirm before deleting all history."},{status:400,headers});
      return Response.json(await clearHistory(),{headers});
    }
    return Response.json({error:"Unknown history action."},{status:400,headers});
  } catch(error) {return failure(error);}
};
