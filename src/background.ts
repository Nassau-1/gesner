export async function openWorkspace(tab: chrome.tabs.Tab) {
  if (tab.id === undefined) return;
  const workspace = new URL(chrome.runtime.getURL("popup.html"));
  workspace.searchParams.set("tab", String(tab.id));
  if (tab.url && new URL(tab.url).origin === "https://docsend.com") {
    const selected = await chrome.tabs.query({highlighted:true,windowId:tab.windowId});
    workspace.searchParams.set("docsend",selected.map(item=>item.id).join(","));
  }
  await chrome.windows.create({ url:workspace.href, type:"popup", width:1120, height:800 });
}

chrome.action.onClicked.addListener(openWorkspace);
