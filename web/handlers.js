/* =====================================================
   HD JUNIOR — Penangan aksi tanpa JavaScript inline (CSP ketat)
   Atribut onclick/onchange/oninput di template diubah tools/build.py menjadi data-on-*.
   Teksnya dijalankan oleh interpreter mini di bawah — TANPA eval/new Function —
   sehingga Content-Security-Policy bisa melarang semua script inline.
   Yang didukung: pemanggilan fungsi, akses properti/indeks, ?. , = , || && ! , === !== == != ,
   ternary ?: , literal string/angka/boolean/null/[]/{...}, this, event, `return false`, pemisah ;
   ===================================================== */
const HANDLER_EVENTS = ["click","change","input","keydown","submit"];
const HX = (() => {
  const cache = new Map();
  function tokenize(src){
    const t=[]; let i=0;
    const P=["===","!==","==","!=","||","&&","?.","=>","(",")","[","]","{","}",",",";",".","?",":","=","!","+","-","<",">"];
    while(i<src.length){
      const c=src[i];
      if(/\s/.test(c)){ i++; continue; }
      if(c==="'"||c==='"'){ let j=i+1,s=""; while(j<src.length&&src[j]!==c){ if(src[j]==="\\"){ j++; s+=({n:"\n",t:"\t"})[src[j]]??src[j]; } else s+=src[j]; j++; } if(j>=src.length) throw new SyntaxError("string"); t.push({k:"str",v:s}); i=j+1; continue; }
      if(/[0-9]/.test(c)){ const m=src.slice(i).match(/^\d+(\.\d+)?/)[0]; t.push({k:"num",v:Number(m)}); i+=m.length; continue; }
      if(/[A-Za-z_$]/.test(c)){ const m=src.slice(i).match(/^[A-Za-z_$][\w$]*/)[0]; t.push({k:"id",v:m}); i+=m.length; continue; }
      const p=P.find(x=>src.startsWith(x,i)); if(!p) throw new SyntaxError("char "+c);
      t.push({k:"p",v:p}); i+=p.length;
    }
    t.push({k:"eof"}); return t;
  }
  function parse(src){
    const T=tokenize(src); let i=0;
    const peek=v=>T[i].k==="p"&&T[i].v===v, eat=v=>{ if(!peek(v)) throw new SyntaxError("expected "+v+" in: "+src); i++; };
    const program=()=>{ const out=[]; while(T[i].k!=="eof"){ if(peek(";")){ i++; continue; } if(T[i].k==="id"&&T[i].v==="return"){ i++; out.push({t:"ret",e:(peek(";")||T[i].k==="eof")?null:expr()}); } else out.push({t:"expr",e:expr()}); } return out; };
    const expr=()=>assign();
    const assign=()=>{ const l=ternary(); if(peek("=")){ i++; return {t:"assign",l,r:assign()}; } return l; };
    const ternary=()=>{ const c=or(); if(peek("?")){ i++; const a=assign(); eat(":"); const b=assign(); return {t:"cond",c,a,b}; } return c; };
    const or=()=>{ let l=and(); while(peek("||")){ i++; l={t:"or",l,r:and()}; } return l; };
    const and=()=>{ let l=eq(); while(peek("&&")){ i++; l={t:"and",l,r:eq()}; } return l; };
    const eq=()=>{ let l=rel(); while(["===","!==","==","!="].some(peek)){ const op=T[i++].v; l={t:"bin",op,l,r:rel()}; } return l; };
    const rel=()=>{ let l=add(); while(["<",">"].some(peek)){ const op=T[i++].v; l={t:"bin",op,l,r:add()}; } return l; };
    const add=()=>{ let l=unary(); while(["+","-"].some(peek)){ const op=T[i++].v; l={t:"bin",op,l,r:unary()}; } return l; };
    const unary=()=>{ if(peek("!")){ i++; return {t:"not",e:unary()}; } if(peek("-")){ i++; return {t:"neg",e:unary()}; } return postfix(); };
    const args=()=>{ const a=[]; eat("("); while(!peek(")")){ a.push(expr()); if(!peek(")")) eat(","); } eat(")"); return a; };
    const postfix=()=>{
      let e=primary();
      for(;;){
        if(peek(".")){ i++; e={t:"mem",o:e,p:{t:"lit",v:T[i++].v}}; }
        else if(peek("?.")){ i++; e={t:"mem",o:e,p:{t:"lit",v:T[i++].v},opt:true}; }
        else if(peek("[")){ i++; const p=expr(); eat("]"); e={t:"mem",o:e,p}; }
        else if(peek("(")){ e={t:"call",f:e,a:args()}; }
        else return e;
      }
    };
    const primary=()=>{
      const k=T[i];
      if(k.k==="num"||k.k==="str"){ i++; return {t:"lit",v:k.v}; }
      if(k.k==="id"){ i++;
        if(k.v==="true") return {t:"lit",v:true}; if(k.v==="false") return {t:"lit",v:false};
        if(k.v==="null") return {t:"lit",v:null}; if(k.v==="undefined") return {t:"lit",v:undefined};
        if(k.v==="this") return {t:"this"}; if(k.v==="event") return {t:"event"};
        return {t:"id",v:k.v}; }
      if(peek("(")){ i++; const e=expr(); eat(")"); return e; }
      if(peek("[")){ i++; const items=[]; while(!peek("]")){ items.push(expr()); if(!peek("]")) eat(","); } eat("]"); return {t:"arr",items}; }
      if(peek("{")){ i++; const props=[]; while(!peek("}")){ const key=T[i++].v; eat(":"); props.push([key,expr()]); if(!peek("}")) eat(","); } eat("}"); return {t:"obj",props}; }
      throw new SyntaxError("unexpected token in: "+src);
    };
    return program();
  }
  const BLOCK=new Set(["eval","Function","constructor","__proto__","prototype","setTimeout","setInterval","importScripts"]);
  const scopeGet=n=>{ if(BLOCK.has(n)) throw new Error("blocked "+n); if(n in HANDLER_SCOPE) return HANDLER_SCOPE[n]; return globalThis[n]; };
  const scopeSet=(n,v)=>{ if(n in HANDLER_SCOPE) HANDLER_SCOPE[n]=v; else globalThis[n]=v; };
  function ev(n,ctx){
    switch(n.t){
      case "lit": return n.v;
      case "this": return ctx.el;
      case "event": return ctx.event;
      case "id": return scopeGet(n.v);
      case "arr": return n.items.map(x=>ev(x,ctx));
      case "obj": { const o={}; n.props.forEach(([k,v])=>o[k]=ev(v,ctx)); return o; }
      case "mem": { const o=ev(n.o,ctx); if(o==null){ if(n.opt) return undefined; throw new TypeError("akses properti dari "+o); } const p=ev(n.p,ctx); if(BLOCK.has(p)) throw new Error("blocked"); return o[p]; }
      case "call": {
        let thisArg, fn;
        if(n.f.t==="mem"){ thisArg=ev(n.f.o,ctx); if(thisArg==null&&n.f.opt) return undefined; const p=ev(n.f.p,ctx); if(BLOCK.has(p)) throw new Error("blocked"); fn=thisArg[p]; }
        else fn=ev(n.f,ctx);
        if(typeof fn!=="function") throw new TypeError("bukan fungsi");
        if(fn===Function||fn===eval) throw new Error("blocked");
        return fn.apply(thisArg, n.a.map(a=>ev(a,ctx)));
      }
      case "assign": {
        const v=ev(n.r,ctx);
        if(n.l.t==="id") scopeSet(n.l.v,v);
        else if(n.l.t==="mem"){ const o=ev(n.l.o,ctx), p=ev(n.l.p,ctx); if(BLOCK.has(p)) throw new Error("blocked"); o[p]=v; }
        else throw new SyntaxError("assign");
        return v;
      }
      case "cond": return ev(n.c,ctx)?ev(n.a,ctx):ev(n.b,ctx);
      case "or": return ev(n.l,ctx)||ev(n.r,ctx);
      case "and": return ev(n.l,ctx)&&ev(n.r,ctx);
      case "not": return !ev(n.e,ctx);
      case "neg": return -ev(n.e,ctx);
      case "bin": { const a=ev(n.l,ctx), b=ev(n.r,ctx); switch(n.op){ case "===":return a===b; case "!==":return a!==b; case "==":return a==b; case "!=":return a!=b; case "<":return a<b; case ">":return a>b; case "+":return a+b; case "-":return a-b; } }
    }
    throw new SyntaxError("node "+n.t);
  }
  function run(code, el, event){
    let prog=cache.get(code);
    if(!prog){ prog=parse(code); cache.set(code,prog); }
    let ret;
    for(const st of prog){ if(st.t==="ret"){ ret=st.e?ev(st.e,{el,event}):undefined; break; } const v=ev(st.e,{el,event}); if(v && typeof v.then==="function") v.catch(e=>reportClientError(e)); }
    return ret;
  }
  return { run, parse };
})();
HANDLER_EVENTS.forEach(type => {
  document.addEventListener(type, e => {
    const attr = "data-on-" + type;
    const el = e.target.closest ? e.target.closest("[" + attr + "]") : null;
    if(!el) return;
    try{ if(HX.run(el.getAttribute(attr), el, e) === false) e.preventDefault(); }
    catch(err){ reportClientError(err); toast("Terjadi kesalahan pada aksi ini."); }
  }, type === "submit");
});
// Laporkan galat browser ke server (halaman Kesehatan Sistem), dibatasi agar tidak membanjiri.
let clientErrCount = 0;
function reportClientError(err){
  console.error(err);
  if(++clientErrCount > 20) return;
  try{ fetch("/api/client-error",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:String(err&&err.message||err).slice(0,300),stack:String(err&&err.stack||"").slice(0,2000),page:typeof currentPage!=="undefined"?currentPage:""})}); }catch(e){}
}
window.addEventListener("error", e => reportClientError(e.error || e.message));
window.addEventListener("unhandledrejection", e => reportClientError(e.reason));
