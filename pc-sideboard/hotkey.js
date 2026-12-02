(() => {
  const fallback={code:'F8',ctrl:false,alt:false,shift:false,meta:false};
  const modifiers=new Set(['ControlLeft','ControlRight','ShiftLeft','ShiftRight','AltLeft','AltRight','MetaLeft','MetaRight']);
  function capture(e){
    if(!e.code || modifiers.has(e.code))return null;
    return {code:e.code,ctrl:e.ctrlKey,alt:e.altKey,shift:e.shiftKey,meta:e.metaKey};
  }
  function matches(e,key){
    return e.code===key.code && e.ctrlKey===key.ctrl && e.altKey===key.alt && e.shiftKey===key.shift && e.metaKey===key.meta;
  }
  function label(key){
    return [key.ctrl?'Ctrl':'',key.alt?'Alt':'',key.shift?'Shift':'',key.meta?'Meta':'',
      key.code.replace(/^Key(?=[A-Z]$)|^Digit(?=[0-9]$)/,'')].filter(Boolean).join('+');
  }
  globalThis.pcHotkey={fallback,capture,matches,label};
})();