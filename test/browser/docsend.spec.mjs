import { test, expect } from "@playwright/test";
import { chromium } from "@playwright/test";
import { appendFile, cp, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { inflateSync } from "node:zlib";

test("highlighted DocSend tabs export once at native resolution and isolate missing pages", async ({}, info) => {
  const folder = path.resolve("work/test-docsend-extension");
  await mkdir(folder,{recursive:true});
  await cp(path.resolve("dist"),folder,{recursive:true});
  const manifest = JSON.parse(await readFile(path.join(folder,"manifest.json"),"utf8"));
  manifest.host_permissions = manifest.optional_host_permissions;
  delete manifest.optional_host_permissions;
  await writeFile(path.join(folder,"manifest.json"),JSON.stringify(manifest));
  await appendFile(path.join(folder,"background.js"), "\nglobalThis.testToolbarClick = openWorkspace;\n");
  const context = await chromium.launchPersistentContext("",{headless:true,
    executablePath:info.project.use.launchOptions.executablePath,
    args:["--disable-extensions-except="+folder,"--load-extension="+folder]});
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
    const canvasPage = await context.newPage();
    const images = await canvasPage.evaluate(() => ["#ff0000","#0000ff"].map(color=>{
      const c=document.createElement("canvas"); c.width=1280;c.height=1600;
      const ctx=c.getContext("2d");ctx.fillStyle=color;ctx.fillRect(0,0,c.width,c.height);
      return c.toDataURL().split(",")[1];
    }));
    const cdn="https://d1w23mbn7zzg6q.cloudfront.net/fetch/image";
    let deckLoads=0;
    let expiredFetches=0;
    await context.route(cdn+"?*",route=>{
      const params=new URL(route.request().url()).searchParams;
      if (params.has("expired") && route.request().resourceType()==="fetch") {
        expiredFetches++;
        return route.fulfill({status:403,body:"Expired"});
      }
      return route.fulfill({contentType:"image/png",body:Buffer.from(images[Number(params.get("i"))],"base64")});
    });
    await context.route("https://docsend.com/view/*",route=>{
      if (route.request().url().endsWith("first")) {
        const loaded = Array.from({length:11}, (_,i) =>
          '<div style="height:600px"><img class="page-view" data-pagenum="'+(i+1)+'" width="160" src="'+cdn+'?i='+i%2+'"></div>').join("");
        return route.fulfill({contentType:"text/html",body:`<title>DocSend</title>
          <div><span id="page-number">1</span> / 12</div>${loaded}
          <div class="viewer_content-container" style="height:600px">
            <img class="page-view" data-pagenum="12" hidden>
          </div><script>
          const container=document.querySelector(".viewer_content-container");
          window.addEventListener("scroll",()=>{
            if(container.getBoundingClientRect().top>=innerHeight)return;
            const img=container.firstElementChild.cloneNode();
            img.hidden=false; img.src="${cdn}?i=1"; container.replaceChildren(img);
          },{once:true});
          </script>`});
      }
      if (route.request().url().endsWith("last")) {
        deckLoads++;
        const stale = deckLoads===1;
        const slides=Array.from({length:18},(_,i)=>
          `<div class="item ${i===0?"active":""}"><div class="viewer_content-container">
            <img class="page-view" data-pagenum="${i+1}" ${i<11?'src="'+cdn+'?i=0"':""}></div></div>`).join("");
        return route.fulfill({contentType:"text/html",body:`<title>DocSend</title>
          <style>.item:not(.active){display:none}</style>
          <div><span id="page-number">1</span> / 18</div>
          <button id="prevPageButton">Previous</button><button id="nextPageButton">Next</button>
          <div class="carousel">${slides}</div>
          <script>
          let moving=false;
          function move(delta) {
            if(moving)return;
            const counter=document.querySelector("#page-number");
            const n=Number(counter.textContent)+delta;
            if(n<1 || n>18)return;
            moving=true;
            counter.textContent=n;
            setTimeout(()=>{
              const img=document.querySelector('[data-pagenum="'+n+'"]');
              document.querySelector(".item.active").classList.remove("active");
              img.closest(".item").classList.add("active");
              img.src="${cdn}?i="+(n%2)+(${stale} && n===12?"&expired=1":"");
              moving=false;
            },25);
          }
          document.querySelector("#prevPageButton").onclick=()=>move(-1);
          document.querySelector("#nextPageButton").onclick=()=>move(1);
          </script>`});
      }
      const missing=route.request().url().endsWith("broken");
      return route.fulfill({contentType:"text/html",body:`<title>DocSend</title><div><span id="page-number">1</span> / 2</div>
        <img class="page-view" data-pagenum="1" width="160" src="${cdn}?i=0">
        ${missing?"":'<img class="page-view" data-pagenum="2" width="160" src="'+cdn+'?i=1">'}`});
    });
    for (const slug of ["first","broken","last","excluded"]) {
      const tab=await context.newPage();await tab.goto("https://docsend.com/view/"+slug);
    }
    await worker.evaluate(async()=>{
      const batch=(await chrome.tabs.query({})).filter(t=>t.url?.includes("docsend.com/view/")&&!t.url.endsWith("excluded"));
      await chrome.tabs.highlight({windowId:batch[0].windowId,tabs:batch.map(t=>t.index)});
      await globalThis.testToolbarClick(batch[0]);
    });
    await expect.poll(()=>context.pages().some(page=>page.url().includes("popup.html?"))).toBe(true);
    const ui=context.pages().find(page=>page.url().includes("popup.html?"));
    await ui.evaluate(()=>{
      window.picks=0;window.showDirectoryPicker=async()=>{window.picks++;return navigator.storage.getDirectory();};
    });
    await ui.getByRole("button",{name:"Choose folder and export PDFs"}).click();
    await expect(ui.locator("#docsend-status")).toContainText("DocSend - last.pdf",{timeout:20000});
    const slideCount=await ui.evaluate(async()=>{
      const dir=await navigator.storage.getDirectory();
      const file=await (await dir.getFileHandle("DocSend - last.pdf")).getFile();
      return (await file.text()).match(/\/Count (\d+) /)?.[1];
    });
    expect(slideCount).toBe("18");
    expect(expiredFetches).toBe(1);
    expect(deckLoads).toBe(2);
    await expect(ui.locator("#docsend-status")).toContainText("Page 2: Document page unavailable.");
    const result=await ui.evaluate(async()=>{
      const dir=await navigator.storage.getDirectory();
      const names=[];for await(const name of dir.keys())names.push(name);
      const file=await (await dir.getFileHandle("DocSend - first.pdf")).getFile();
      return {picks:window.picks,names,bytes:Array.from(new Uint8Array(await file.arrayBuffer()))};
    });
    expect(result.picks).toBe(1);
    expect(result.names.sort()).toEqual(["DocSend - first.pdf","DocSend - last.pdf"]);
    const raw=Buffer.from(result.bytes),body=raw.toString("latin1");
    const streams=[...body.matchAll(/\/Subtype \/Image \/Width 1280 \/Height 1600[^\n]+\/Length (\d+) >>\nstream\n/g)];
    expect(streams).toHaveLength(12);
    for (const [i,m] of streams.entries()) {
      const start=m.index+m[0].length;
      const pixels=inflateSync(raw.subarray(start,start+Number(m[1])));
      expect(pixels.length).toBe(1280*1600*3);
      expect([...pixels.subarray(0,3)]).toEqual(i%2===0?[255,0,0]:[0,0,255]);
    }
    await ui.getByRole("button",{name:"Choose folder and export PDFs"}).click();
    await expect(ui.locator("#docsend-status")).toContainText("DocSend - last (2).pdf",{timeout:20000});
  } finally {await context.close();}
});
