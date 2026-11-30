export type ScreenshotSelection = { x: number; y: number; width: number; height: number };

export function isScreenshotSelection(value: unknown): value is ScreenshotSelection {
  if (!value || typeof value !== "object") return false;
  const {x,y,width,height} = value as Record<string,unknown>;
  return [x,y,width,height].every(part=>typeof part==="number"&&Number.isFinite(part))
    && typeof x==="number"&&typeof y==="number"&&typeof width==="number"&&typeof height==="number"
    && x>=0&&y>=0&&width>0&&height>0&&x+width<=1.000001&&y+height<=1.000001;
}

function chunks(bytes:Uint8Array) {
  const found:{start:number;end:number;type:string}[]=[];
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  for(let offset=8;offset+12<=bytes.length;) {
    const end=offset+12+view.getUint32(offset);
    if(end>bytes.length)break;
    const type=new TextDecoder().decode(bytes.subarray(offset+4,offset+8));
    found.push({start:offset,end,type});
    offset=end;
    if(type==="IEND")break;
  }
  return found;
}

function crc32(bytes:Uint8Array) {
  let crc=0xffffffff;
  for(const byte of bytes) {
    crc^=byte;
    for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  return (crc^0xffffffff)>>>0;
}

// A private ancillary PNG chunk keeps pixels and selection metadata in one atomic file.
export function withScreenshotSelection(bytes:Uint8Array,selection:ScreenshotSelection) {
  const parts=chunks(bytes),end=parts.find(part=>part.type==="IEND");
  if(!end)throw new Error("The PNG image has no complete end chunk.");
  const {x,y,width,height}=selection;
  const json=new TextEncoder().encode(JSON.stringify({x,y,width,height}));
  const chunk=new Uint8Array(json.length+12);
  const view=new DataView(chunk.buffer);
  view.setUint32(0,json.length);
  chunk.set(new TextEncoder().encode("piNt"),4);chunk.set(json,8);
  view.setUint32(chunk.length-4,crc32(chunk.subarray(4,chunk.length-4)));
  const kept=[bytes.subarray(0,8),...parts.filter(part=>part.type!=="piNt"&&part.type!=="IEND").map(part=>bytes.subarray(part.start,part.end)),chunk,bytes.subarray(end.start)];
  const result=new Uint8Array(kept.reduce((size,part)=>size+part.length,0));
  let offset=0;
  for(const part of kept){result.set(part,offset);offset+=part.length;}
  return result;
}

export function screenshotSelection(bytes:Uint8Array):ScreenshotSelection|undefined {
  const chunk=chunks(bytes).find(part=>part.type==="piNt");
  if(!chunk)return;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(crc32(bytes.subarray(chunk.start+4,chunk.end-4))!==view.getUint32(chunk.end-4))throw new Error("Screenshot selection metadata is damaged.");
  const value:unknown=JSON.parse(new TextDecoder().decode(bytes.subarray(chunk.start+8,chunk.end-4)));
  if(!isScreenshotSelection(value))throw new Error("Invalid screenshot selection metadata.");
  return value;
}
