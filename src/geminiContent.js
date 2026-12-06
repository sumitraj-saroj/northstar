/**
 * Scoped content script for https://gemini.google.com/*
 * Reads #northstar_prompt=... when launched via Northstar's !gem bang,
 * fills Gemini's rich-text input box, and clicks Send automatically.
 */

(() => {
  const HASH_PREFIX = 'northstar_prompt=';

  function extractPrompt() {
    const hash = window.location.hash.replace(/^#/, '');
    if (hash) {
      const hashParams = new URLSearchParams(hash);
      const val = hashParams.get('northstar_prompt');
      if (val && val.trim()) {
        hashParams.delete('northstar_prompt');
        const nextHash = hashParams.toString();
        history.replaceState(
          null,
          '',
          window.location.pathname + window.location.search + (nextHash ? `#${nextHash}` : '')
        );
        return val.trim();
      }
    }

    const searchParams = new URLSearchParams(window.location.search);
    const searchVal = searchParams.get('northstar_prompt');
    if (searchVal && searchVal.trim()) {
      searchParams.delete('northstar_prompt');
      const nextSearch = searchParams.toString();
      history.replaceState(
        null,
        '',
        window.location.pathname + (nextSearch ? `?${nextSearch}` : '') + window.location.hash
      );
      return searchVal.trim();
    }

    return '';
  }

  function findEditor() {
    const selectors = [
      'rich-textarea [contenteditable="true"]',
      'div.ql-editor[contenteditable="true"]',
      '[role="textbox"][contenteditable="true"]',
      'textarea[aria-label*="prompt" i]',
      'textarea',
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && el.offsetParent !== null) return el;
    }
    return null;
  }

  function findSendButton() {
    const selectors = [
      'button[aria-label*="Send" i]',
      'button[data-test-id="send-button"]',
      'button.send-button',
      'button[mattooltip*="Send" i]',
    ];
    for (const sel of selectors) {
      const btn = document.querySelector(sel);
      if (
        btn &&
        !btn.disabled &&
        btn.getAttribute('aria-disabled') !== 'true' &&
        btn.offsetParent !== null
      ) {
        return btn;
      }
    }
    return null;
  }

  function insertPrompt(editor, prompt) {
    editor.focus();
    if (editor.tagName === 'TEXTAREA') {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value'
      )?.set;
      if (setter) setter.call(editor, prompt);
      else editor.value = prompt;
      editor.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }

    // Contenteditable (Quill / Rich Textarea)
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(editor);
    selection?.removeAllRanges();
    selection?.addRange(range);

    let inserted = false;
    try {
      inserted = document.execCommand('insertText', false, prompt);
    } catch {
      inserted = false;
    }

    if (!inserted || !editor.textContent.includes(prompt)) {
      editor.textContent = prompt;
      editor.dispatchEvent(
        new InputEvent('input', {
          bubbles: true,
          cancelable: true,
          inputType: 'insertText',
          data: prompt,
        })
      );
    }
  }

  const prompt = extractPrompt();
  if (!prompt) return;

  let submitted = false;
  let observer = null;
  const startedAt = Date.now();

  function tryFillAndSubmit() {
    if (submitted) return true;
    const editor = findEditor();
    if (!editor) return false;

    submitted = true;
    observer?.disconnect();

    // Small settle delay for Gemini hydration before inserting text
    setTimeout(() => {
      insertPrompt(editor, prompt);

      // Poll briefly for Send button to enable after input event
      let attempts = 0;
      const sendTimer = setInterval(() => {
        attempts += 1;
        const sendBtn = findSendButton();
        if (sendBtn) {
          clearInterval(sendTimer);
          sendBtn.click();
          return;
        }
        if (attempts >= 20) {
          clearInterval(sendTimer);
          editor.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: 'Enter',
              code: 'Enter',
              keyCode: 13,
              which: 13,
              bubbles: true,
            })
          );
        }
      }, 100);
    }, 250);

    return true;
  }

  if (tryFillAndSubmit()) return;

  observer = new MutationObserver(() => {
    if (tryFillAndSubmit() || Date.now() - startedAt > 15000) {
      observer?.disconnect();
    }
  });

  observer.observe(document.documentElement, { childList: true, subtree: true });

  setTimeout(() => {
    observer?.disconnect();
  }, 15000);
})();
