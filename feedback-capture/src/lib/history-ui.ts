import type { HistoryBatch, HistoryFix } from "./history.ts";
import { screenshotPreview } from "./queue-screenshot.ts";
import { sendToAgent } from "../../extension/handoff.mjs";

const stateNames:Record<HistoryFix["state"],string>={submitted:"Awaiting agent",editing:"In progress",applied:"Applied",unchanged:"No code change",reverted:"Rolled back"};
const canRollback=(fix:HistoryFix)=>fix.state==="applied"&&fix.changeCount>0;
const fixText=(content:string)=>/^\*{0,2}Fix:\*{0,2}[ \t]*([\s\S]*)/m.exec(content)?.[1]?.trim()||content;

async function confirmRollback(label:string) {
  const dialog=document.createElement("dialog");
  dialog.id="rollback-dialog";dialog.className="card confirm-dialog";
  dialog.setAttribute("aria-labelledby","rollback-title");
  dialog.setAttribute("aria-describedby","rollback-details");
  const content=document.createElement("div");content.className="confirm-content";
  const title=document.createElement("h2");title.id="rollback-title";title.textContent="Request code rollback?";
  const text=document.createElement("p");text.id="rollback-details";
  text.textContent=`Ask your coding agent to roll back ${label}. It reviews and performs the reversal itself; this click does not change code or undo any other fixes.`;
  const actions=document.createElement("div");actions.className="confirm-actions";
  const cancel=document.createElement("button");cancel.type="button";cancel.className="button pinpoint-action pinpoint-secondary";cancel.textContent="Keep Changes";
  const confirm=document.createElement("button");confirm.type="button";confirm.className="button pinpoint-action";confirm.textContent="Ask Agent to Roll Back";
  cancel.addEventListener("click",()=>dialog.close("cancel"));confirm.addEventListener("click",()=>dialog.close("confirm"));
  actions.append(cancel,confirm);content.append(title,text,actions);dialog.append(content);document.body.append(dialog);
  try {
    const closed=new Promise<boolean>(resolve=>dialog.addEventListener("close",()=>resolve(dialog.returnValue==="confirm"),{once:true}));
    dialog.showModal();
    return await closed;
  } finally {dialog.remove();}
}

export function historyUI() {
  const list=document.querySelector<HTMLElement>("#history-list")!;
  const status=document.querySelector<HTMLElement>("#history-status")!;
  const count=document.querySelector<HTMLElement>("#history-count")!;
  let loading:Promise<boolean>|undefined;
  async function rollback(batch:HistoryBatch,fix:HistoryFix|undefined,button:HTMLButtonElement) {
    const label=fix?"this fix":"the applied fixes in this batch";
    try {
      if(!await confirmRollback(label))return;
      button.disabled=true;status.textContent="Opening your coding agent…";
      const result=await sendToAgent("",{action:"rollback",batchId:batch.id,...(fix?{name:fix.name}:{})},text=>navigator.clipboard.writeText(text));
      const refreshed=await reload();
      status.textContent=`${result.message} Code is only reverted once the agent finishes and verifies it.${refreshed?"":" History could not refresh; reload the page to retry."}`;
    } catch(error) {
      console.error("Pinpoint could not prepare rollback.",error);
      status.textContent=error instanceof Error?error.message:"Could not prepare rollback. Retry.";
    } finally {button.disabled=false;}
  }
  function button(batch:HistoryBatch,fix?:HistoryFix) {
    const element=document.createElement("button");
    element.type="button";element.className="button pinpoint-action pinpoint-secondary pinpoint-history rollback-button";
    element.textContent=fix?"Request rollback":"Roll Back Batch";
    element.setAttribute("aria-label",fix?`Request rollback for ${fix.name}`:`Roll back batch ${batch.id}`);
    element.disabled=!(fix?canRollback(fix):batch.fixes.some(canRollback));
    element.addEventListener("click",()=>rollback(batch,fix,element));
    return element;
  }
  function render(batches:HistoryBatch[]) {
    const active=document.activeElement;
    const focusedLabel=active instanceof HTMLButtonElement&&list.contains(active)?active.getAttribute("aria-label"):undefined;
    const focusedBatch=active instanceof HTMLElement&&active.tagName==="SUMMARY"&&list.contains(active)?active.closest<HTMLElement>("[data-batch]")?.dataset.batch:undefined;
    const open=new Set([...list.querySelectorAll<HTMLDetailsElement>("details[open]")].map(element=>element.dataset.batch));
    list.replaceChildren();count.textContent=String(batches.length);
    if(!batches.length) {
      const empty=document.createElement("p");empty.className="history-empty";
      empty.textContent="No submitted batches yet. Send your Queue to save its first history entry.";
      list.append(empty);return;
    }
    for(const batch of batches) {
      const card=document.createElement("details");card.className="card history-batch";card.dataset.batch=batch.id;card.open=open.has(batch.id);
      const summary=document.createElement("summary");
      const heading=document.createElement("div");heading.className="history-heading";
      const title=document.createElement("strong");title.textContent=new Date(batch.submittedAt).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"});
      const progress=document.createElement("span");progress.className="history-progress";
      const applied=batch.fixes.filter(fix=>fix.state==="applied").length,reverted=batch.fixes.filter(fix=>fix.state==="reverted").length;
      progress.textContent=`${batch.fixes.length} ${batch.fixes.length===1?"fix":"fixes"} · ${applied} applied · ${reverted} rolled back`;
      heading.append(title,progress);summary.append(heading);card.append(summary);
      const actions=document.createElement("div");actions.className="history-batch-actions";actions.append(button(batch));
      const explanation=document.createElement("span");explanation.textContent="Only applied fixes with recorded before/after changes can be rolled back.";
      actions.append(explanation);card.append(actions);
      for(const fix of batch.fixes) {
        const row=document.createElement("article");row.className="history-fix";row.dataset.name=fix.name;
        const top=document.createElement("div");top.className="history-fix-heading";
        const filename=document.createElement("code");filename.textContent=fix.name;
        const badge=document.createElement("span");badge.className="history-state";badge.dataset.state=fix.state;
        badge.textContent=stateNames[fix.state]+(fix.rollbackRequestedAt&&fix.state==="applied"?" · rollback requested":"");
        top.append(filename,badge);
        const text=document.createElement("p");text.textContent=fixText(fix.content);
        row.append(top,text,button(batch,fix));
        if(fix.screenshot)row.append(screenshotPreview(fix,`/api/history?batch=${batch.id}&screenshot=${encodeURIComponent(fix.name)}`));
        card.append(row);
      }
      list.append(card);
    }
    if(focusedLabel) {
      const target=[...list.querySelectorAll<HTMLButtonElement>("button")].find(button=>button.getAttribute("aria-label")===focusedLabel&&!button.disabled);
      (target||document.querySelector<HTMLElement>("#history-title"))?.focus({preventScroll:true});
    } else if(focusedBatch)list.querySelector<HTMLElement>(`[data-batch="${focusedBatch}"] summary`)?.focus({preventScroll:true});
  }
  function refresh():Promise<boolean> {
    if(loading)return loading;
    loading=(async()=>{
      try {
        const response=await fetch("/api/history",{cache:"no-store"});
        const result=await response.json();
        if(!response.ok||!Array.isArray(result.batches))throw new Error(result.error||"Could not load fix history.");
        render(result.batches);
        return true;
      } catch(error) {
        console.error("Pinpoint could not load history.",error);
        status.textContent=error instanceof Error?error.message:"Could not load history. Reload to retry.";
        return false;
      } finally {loading=undefined;}
    })();
    return loading;
  }
  async function reload() {
    if(loading)await loading;
    return refresh();
  }
  document.querySelector("#history-link")?.addEventListener("click",event=>{
    event.preventDefault();
    document.querySelector("#history-fixes")?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth",block:"start"});
    document.querySelector<HTMLElement>("#history-title")?.focus({preventScroll:true});
    window.history.replaceState(null,"","#history-fixes");
  });
  return {refresh,reload};
}
