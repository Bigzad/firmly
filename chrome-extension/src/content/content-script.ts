function getSelectedText(): string {
  // 1. Standard text selection (works on plain pages, most apps)
  const sel = window.getSelection()
  const selText = sel?.toString().trim() ?? ''
  if (selText) return selText

  // 2. Input / textarea selection via selectionStart/End
  const active = document.activeElement
  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
    const { selectionStart, selectionEnd, value } = active
    if (selectionStart !== null && selectionEnd !== null && selectionStart !== selectionEnd) {
      return value.slice(selectionStart, selectionEnd).trim()
    }
  }

  // 3. contenteditable (Gmail compose, Slack message box)
  if (active instanceof HTMLElement && active.isContentEditable) {
    const innerSel = active.ownerDocument?.getSelection()
    return innerSel?.toString().trim() ?? ''
  }

  return ''
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'GET_SELECTION') {
    sendResponse({ text: getSelectedText() })
  }
  return true
})
