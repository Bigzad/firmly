chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'firmly-reply',
    title: 'Reply with Firmly',
    contexts: ['selection'],
  })
})

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== 'firmly-reply' || !info.selectionText) return
  await chrome.storage.local.set({ pendingText: info.selectionText.trim() })

  // openPopup() requires a user gesture and Chrome 99+. Context menu clicks qualify
  // in most builds. The catch ensures the pendingText is still available if it fails —
  // user clicks the toolbar icon and gets pre-filled text.
  try {
    await chrome.action.openPopup()
  } catch {
    // Graceful degradation: text is saved, user manually opens popup
  }
})
