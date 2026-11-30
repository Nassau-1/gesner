import { ImagePdf } from "./image-pdf.js";

declare global {
  interface Window {
    showDirectoryPicker(options:{mode:"readwrite"}): Promise<FileSystemDirectoryHandle>;
  }
}

const reader = "https://docsend.com";
const media = "https://d1w23mbn7zzg6q.cloudfront.net";
const origins = [reader+"/*", media+"/*"];

function isDocument(value: string | undefined) {
  if (!value) return false;
  const url = new URL(value);
  return url.origin === reader && /^\/view\/(?!s\/)[\w-]+(?:\/d\/[\w-]+)?\/?$/.test(url.pathname);
}

// Serialized by chrome.scripting. All state comes from the displayed reader.
async function inspectPage(number: number, expectedUrl: string) {
  if (location.href !== expectedUrl) return {error:"The source tab changed."};
  const counter = document.querySelector("#page-number")?.parentElement?.textContent ?? "";
  const total = Number(counter.match(/\/\s*(\d+)/)?.[1]);
  if (!Number.isSafeInteger(total) || total < 1) return {error:"Document page count unavailable."};
  const selector = `img.page-view[data-pagenum="${number}"]`;
  const initial = document.querySelector<HTMLImageElement>(selector);
  if (!initial) return {error:"Document page unavailable."};
  const carousel = initial.closest(".carousel:not(.vertical)");
  if (carousel && !(initial.complete && initial.naturalWidth > 1 && initial.naturalHeight > 1)) {
    const position = () => Number(document.querySelector("#page-number")?.textContent?.trim());
    const active = () => Number(carousel.querySelector<HTMLImageElement>(".item.active img.page-view")?.dataset.pagenum);
    let lastMove = 0;
    let previous = 0;
    let stallDeadline = Date.now() + 15000;
    const navigationDeadline = Date.now() + 15000 + 2000 * Math.abs(position() - number);
    while (position() !== number || active() !== number) {
      const current = position();
      if (Date.now() > Math.min(stallDeadline, navigationDeadline))
        return {error:`Slide navigation stopped at ${current} of ${total}.`};
      if (current >= 1 && current <= total && current === active() && current !== number) {
        if (previous !== current) stallDeadline = Date.now() + 15000;
        if (previous !== current || Date.now() - lastMove >= 1500) {
          const control = current < number ? "#nextPageButton" : "#prevPageButton";
          const button = document.querySelector<HTMLElement>(control);
          if (!button) return {error:"The slide navigation control is unavailable."};
          previous = current;
          lastMove = Date.now();
          button.click();
        }
      }
      await new Promise(resolve => setTimeout(resolve,100));
    }
  }
  const end = Date.now() + 20000;
  let scrolled: Element | null = null;
  do {
    const img = document.querySelector<HTMLImageElement>(selector);
    if (img?.complete && img.naturalWidth > 1 && img.naturalHeight > 1)
      return {total, src:img.currentSrc, width:img.naturalWidth, height:img.naturalHeight};
    // DocSend hides the placeholder image until its page container enters view.
    const anchor = img?.closest(".viewer_content-container") ?? img;
    if (anchor && anchor !== scrolled) {
      anchor.scrollIntoView({block:"center",behavior:"instant"});
      scrolled = anchor;
    }
    await new Promise(resolve => setTimeout(resolve,150));
  } while (Date.now() < end);
  return {error:"DocSend did not load the page image within 20 seconds."};
}

async function refreshReader(tabId: number, url: string, previousDocument: string) {
  if ((await chrome.tabs.get(tabId)).url !== url) throw new Error("The source tab changed.");
  await chrome.tabs.reload(tabId, {bypassCache:true});
  const deadline = Date.now() + 30000;
  do {
    await new Promise(resolve => setTimeout(resolve,250));
    const tab = await chrome.tabs.get(tabId);
    if (tab.url !== url) throw new Error("The source tab changed during refresh.");
    if (tab.status !== "complete") continue;
    const [frame] = await chrome.scripting.executeScript({
      target:{tabId}, func:() => Boolean(document.querySelector("#page-number") && document.querySelector("img.page-view"))
    });
    if (frame?.documentId !== previousDocument && frame?.result) return frame.documentId;
  } while (Date.now() < deadline);
  throw new Error("The refreshed tab did not display the DocSend reader.");
}

async function exportDoc(tab: chrome.tabs.Tab, progress: (s:string)=>void) {
  const url = tab.url!;
  const pdf = new ImagePdf();
  let documentId: string | undefined;
  let total = 1;
  let refreshedPage = 0;
  for (let page = 1; page <= total; page++) {
    try {
      const target: chrome.scripting.InjectionTarget = {tabId:tab.id!};
      if (documentId) target.documentIds = [documentId];
      const [frame] = await chrome.scripting.executeScript({target, func:inspectPage,args:[page,url]});
      if (!frame?.result) throw new Error("The DocSend reader did not respond.");
      if (frame.result.error !== undefined) throw new Error(frame.result.error);
      documentId = frame.documentId;
      const image = frame.result;
      if ((page > 1 || refreshedPage === page) && total !== image.total) throw new Error("Page count changed.");
      total = image.total;
      progress(`Page ${page} / ${total}`);
      const source = new URL(image.src);
      if (source.origin !== media || source.pathname !== "/fetch/image" || source.username || source.password)
        throw new Error("Unsupported DocSend image origin.");
      const response = await fetch(source.href, { credentials:"omit", redirect:"error", referrerPolicy:"no-referrer", signal:AbortSignal.timeout(30000) });
      if (!response.ok) {
        const expires = Number(source.searchParams.get("Expires"));
        const expired = expires > 0 && expires * 1000 <= Date.now();
        if (refreshedPage !== page && (expired || response.status === 403 || response.status === 401)) {
          progress(`Page ${page} / ${total} · Renewing image link`);
          documentId = await refreshReader(tab.id!, url, documentId);
          refreshedPage = page;
          page--; // Retry this page before appending it to the PDF.
          continue;
        }
        throw new Error(`Image server returned HTTP ${response.status}${refreshedPage === page ? " after refreshing the reader" : ""}.`);
      }
      const bitmap = await createImageBitmap(await response.blob());
      try {
        if (bitmap.width !== image.width || bitmap.height !== image.height) throw new Error("Source image dimensions changed.");
        await pdf.add(bitmap);
      } finally { bitmap.close(); }
    } catch (error) {
      throw new Error(`Page ${page}: ${error instanceof Error ? error.message : "Export failed"}`);
    }
  }
  return pdf.finish();
}

async function savePdf(dir: FileSystemDirectoryHandle, base: string, pdf: Blob) {
  return navigator.locks.request("gesner-docsend-save", async () => {
    for (let index = 1; ; index++) {
      const name = base + (index === 1 ? "" : " ("+index+")") + ".pdf";
      try { await dir.getFileHandle(name); continue; }
      catch (e) {
        if (e instanceof DOMException && e.name === "TypeMismatchError") continue;
        if (!(e instanceof DOMException && e.name === "NotFoundError")) throw e;
      }
      const handle = await dir.getFileHandle(name,{create:true});
      const writer = await handle.createWritable();
      try { await writer.write(pdf); await writer.close(); }
      catch (error) { await writer.abort().catch(()=>{}); throw error; }
      return name;
    }
  });
}

const selection = new URLSearchParams(location.search).get("docsend");
if (selection) {
  const ids = [...new Set(selection.split(",").map(Number).filter(Number.isSafeInteger))];
  const section = document.getElementById("docsend-tools")!;
  const button = document.getElementById("docsend-export") as HTMLButtonElement;
  const status = document.getElementById("docsend-status")!;
  section.hidden = false;
  const activate = async () => {
    const granted = await chrome.permissions.contains({origins});
    button.textContent = granted ? "Choose folder and export PDFs" : "Enable DocSend PDF export";
    return granted;
  };
  let granted = await activate();
  button.onclick = async () => {
    button.disabled = true;
    try {
      if (!granted) {
        await chrome.permissions.request({origins});
        granted = await activate();
        return;
      }
      const dir = await window.showDirectoryPicker({mode:"readwrite"});
      const results: string[] = [];
      const seen = new Set<string>();
      for (const id of ids) {
        let label = "Tab "+id;
        try {
          const tab = await chrome.tabs.get(id);
          if (!isDocument(tab.url)) { results.push(label+": skipped"); continue; }
          const url = new URL(tab.url!);
          if (seen.has(url.pathname)) continue;
          const slug = url.pathname.split("/").filter(Boolean).pop()!;
          label = (tab.title || "DocSend").replace(/[<>:"/\\|?*\u0000-\u001f]/g," ").trim().slice(0,100)+" - "+slug;
          const pdf = await exportDoc(tab, step => {status.textContent = [...results,label+" · "+step].join("\n");});
          results.push(await savePdf(dir,label,pdf));
          seen.add(url.pathname);
        } catch (error) { results.push(label+" · "+(error instanceof Error ? error.message : "Export failed")); }
      }
      status.textContent = results.join("\n");
    } catch (error) {
      status.textContent = error instanceof DOMException && error.name==="AbortError" ? "Export cancelled." : "Folder or permission unavailable.";
    } finally { button.disabled = false; }
  };
}
