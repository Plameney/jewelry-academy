function kbLinkify(root, ENT, mk, used){
  if (!root) return;
  used = used || new Set();
  if (!ENT._rx) ENT._rx = ENT.map(e=>{ try { return new RegExp(e.p, e.i?'gi':'g'); } catch(_) { return null; } });
  const RX = ENT._rx;
  const SKIP = {A:1,BUTTON:1,TEXTAREA:1,SELECT:1,OPTION:1,SCRIPT:1,STYLE:1,H1:1,LABEL:1,SUMMARY:1,INPUT:1,svg:1,SVG:1,TITLE:1};
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode(n){
    if (!n.nodeValue || n.nodeValue.trim().length < 3) return NodeFilter.FILTER_REJECT;
    for (let p = n.parentElement; p && p !== root.parentElement; p = p.parentElement){
      if (SKIP[p.tagName] || (p.classList && (p.classList.contains('opt') || p.classList.contains('nolink') || p.classList.contains('tq') || p.classList.contains('ans')))) return NodeFilter.FILTER_REJECT;
    }
    return NodeFilter.FILTER_ACCEPT; }});
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  nodes.forEach(node=>{
    const txt = node.nodeValue; let pos = 0, frag = null;
    for (;;){
      let best = null;
      for (let i = 0; i < ENT.length; i++){
        const e = ENT[i], r = RX[i]; if (!r || used.has(e.h)) continue;
        r.lastIndex = pos; const m = r.exec(txt);
        if (m && m[0] && (!best || m.index < best.idx || (m.index === best.idx && m[0].length > best.len))) best = {idx:m.index, len:m[0].length, e};
      }
      if (!best) break;
      frag = frag || document.createDocumentFragment();
      frag.appendChild(document.createTextNode(txt.slice(pos, best.idx)));
      frag.appendChild(mk(best.e, txt.substr(best.idx, best.len)));
      used.add(best.e.h); pos = best.idx + best.len;
    }
    if (frag){ frag.appendChild(document.createTextNode(txt.slice(pos))); node.parentNode.replaceChild(frag, node); }
  });
}
