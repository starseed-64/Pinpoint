import { isScreenshotSelection, type ScreenshotSelection } from "./screenshot.ts";

export function screenshotPreview(item:{name:string;selection?:ScreenshotSelection},source:string) {
  const wrap=document.createElement("figure");
  wrap.className="fix-shot-wrap";
  const frame=document.createElement("a");
  frame.className="fix-shot-frame";
  frame.href=source;
  frame.target="_blank";
  frame.rel="noopener";
  frame.title="Open the full-resolution screenshot";
  const image=document.createElement("img");
  image.className="fix-shot";
  image.src=source;
  image.alt=`Screenshot of the element selected for ${item.name}`;
  image.loading="lazy";
  image.addEventListener("load",()=>{
    image.style.width=`${Math.min(image.naturalWidth/2,420,240*image.naturalWidth/image.naturalHeight)}px`;
  });
  image.addEventListener("error",()=>{
    caption.textContent="Screenshot unavailable. Reload the Queue to retry.";
    console.error("Pinpoint could not load a screenshot.",item.name);
  });
  frame.append(image);
  if(isScreenshotSelection(item.selection)) {
    const {x,y,width,height}=item.selection;
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 1000 1000");
    svg.setAttribute("preserveAspectRatio","none");
    svg.setAttribute("aria-hidden","true");
    svg.classList.add("screenshot-selection");
    const rect=document.createElementNS(svg.namespaceURI,"rect");
    for(const [key,value]of Object.entries({x:x*1000,y:y*1000,width:width*1000,height:height*1000}))rect.setAttribute(key,String(value));
    rect.setAttribute("vector-effect","non-scaling-stroke");
    svg.append(rect);frame.append(svg);
  }
  const caption=document.createElement("figcaption");
  caption.textContent=item.selection?"Selected element · open full size":"Legacy capture · original outline color · open full size";
  wrap.append(frame,caption);
  return wrap;
}
