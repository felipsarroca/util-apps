const i="traces-gdocs-toolbar-btn",o="traces-gdocs-drawer-root",T="traces-gdocs-injected-styles",p="traces-gdocs-push-styles",b="traces_drawer_width_v1",u="traces_settings_v1";const _=["ca","es","en","it","eu","gl","pt","fr"];function w(e){if(e&&e!=="auto"&&_.includes(e))return e;for(const t of[...navigator.languages??[],navigator.language].filter(Boolean)){const n=t.toLowerCase().split(/[-_]/)[0];if(_.includes(n))return n}return"en"}const f={ca:{button:"Analitza com s’ha elaborat aquest fitxer amb Traces",drawer:"Panell lateral de Traces",handle:"Arrossega per ajustar l’amplada del panell"},es:{button:"Analiza con Traces cómo se ha elaborado este archivo",drawer:"Panel lateral de Traces",handle:"Arrastra para ajustar el ancho del panel"},en:{button:"Analyse with Traces how this file was written",drawer:"Traces side panel",handle:"Drag to adjust the panel width"},it:{button:"Analizza con Traces come è stato elaborato questo file",drawer:"Pannello laterale di Traces",handle:"Trascina per regolare la larghezza del pannello"},eu:{button:"Aztertu Traces-ekin nola egin den fitxategi hau",drawer:"Traces-en alboko panela",handle:"Arrastatu panelaren zabalera doitzeko"},gl:{button:"Analiza con Traces como se elaborou este ficheiro",drawer:"Panel lateral de Traces",handle:"Arrastra para axustar a largura do panel"},pt:{button:"Analisar com o Traces como este ficheiro foi elaborado",drawer:"Painel lateral do Traces",handle:"Arraste para ajustar a largura do painel"},fr:{button:"Analyser avec Traces comment ce fichier a été élaboré",drawer:"Panneau latéral de Traces",handle:"Faites glisser pour ajuster la largeur du panneau"}};let c=w();function D(){const e=f[c],t=document.getElementById(i);t&&(t.title=e.button);const n=document.getElementById(o);if(n){n.setAttribute("aria-label",e.drawer);const a=n.querySelector(".traces-resize-handle");a&&(a.title=e.handle)}}let s=480,m=!1,h=!0;function E(){return!(!/\/(?:document|presentation|spreadsheets)\/(?:u\/\d+\/)?d\/[a-zA-Z0-9_-]+/.test(location.pathname)||window.innerWidth<300||window.innerHeight<200)}function R(){if(document.getElementById(T))return;const e=document.createElement("style");e.id=T,e.textContent=`
    #${i} {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 34px;
      padding: 0 13px 0 10px;
      margin-right: 8px;
      border-radius: 999px;
      border: 1px solid #bae6fd;
      background: #f0f9ff;
      color: #0f172a;
      font-family: 'Google Sans', Roboto, system-ui, sans-serif;
      font-size: 13.5px;
      font-weight: 600;
      line-height: 1;
      cursor: pointer;
      user-select: none;
      vertical-align: middle;
      transition: background 0.15s, border-color 0.15s, color 0.15s, box-shadow 0.15s;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
      z-index: 999;
    }
    #${i}:hover {
      background: #e0f2fe;
      border-color: #7dd3fc;
    }
    #${i}.traces-btn-active {
      background: #1e293b;
      border-color: #1e293b;
      color: #ffffff;
    }
    #${i}.traces-btn-floating {
      position: fixed;
      bottom: 18px;
      right: 18px;
      z-index: 2147483645;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.18);
    }
    #${i} .traces-btn-badge {
      width: 20px;
      height: 20px;
      display: block;
      flex-shrink: 0;
    }
    #${o} {
      position: fixed;
      top: 0;
      right: 0;
      bottom: 0;
      width: 480px;
      max-width: 92vw;
      background: #f4f6fb;
      border-left: 1px solid #cbd5e1;
      box-shadow: -10px 0 28px rgba(15, 23, 42, 0.14);
      z-index: 2147483646;
      display: none;
      flex-direction: column;
    }
    #${o}.traces-drawer-open {
      display: flex;
    }
    #${o} .traces-resize-handle {
      position: absolute;
      top: 0;
      left: -4px;
      bottom: 0;
      width: 8px;
      cursor: ew-resize;
      z-index: 2;
    }
    #${o} .traces-resize-handle::after {
      content: '';
      position: absolute;
      top: 50%;
      left: 3px;
      transform: translateY(-50%);
      width: 2px;
      height: 36px;
      border-radius: 2px;
      background: #94a3b8;
      opacity: 0;
      transition: opacity 0.15s;
    }
    #${o} .traces-resize-handle:hover::after {
      opacity: 0.85;
    }
    #${o} iframe {
      width: 100%;
      height: 100%;
      border: none;
      background: #f4f6fb;
      display: block;
    }
  `,(document.head||document.documentElement).appendChild(e)}function H(){var e;try{typeof chrome<"u"&&((e=chrome.storage)!=null&&e.local)&&chrome.storage.local.get(b,t=>{const n=Number(t==null?void 0:t[b]);if(Number.isFinite(n)&&n>=360&&n<=780){s=n;const a=document.getElementById(o);a&&(a.style.width=`${s}px`)}})}catch{}}function A(e){var t;try{typeof chrome<"u"&&((t=chrome.storage)!=null&&t.local)&&chrome.storage.local.set({[b]:Math.round(e)})}catch{}}function C(){var e,t;try{(t=(e=chrome.storage)==null?void 0:e.local)==null||t.get(u,n=>{var d,r;const a=(d=n==null?void 0:n[u])==null?void 0:d.pushDocument;typeof a=="boolean"&&(h=a),c=w((r=n==null?void 0:n[u])==null?void 0:r.lang),D()})}catch{}}function l(e){let t=document.getElementById(p);if(!(e&&h&&window.innerWidth>=1e3)){t&&(t.remove(),window.dispatchEvent(new Event("resize")));return}t||(t=document.createElement("style"),t.id=p,(document.head||document.documentElement).appendChild(t)),t.textContent=`html { width: calc(100% - ${Math.round(s)}px) !important; overflow-x: hidden !important; }`,window.dispatchEvent(new Event("resize"))}function W(){var e;return!!((e=document.getElementById(o))!=null&&e.classList.contains("traces-drawer-open"))}function M(){let e=document.getElementById(o);if(e)return e;e=document.createElement("aside"),e.id=o,e.setAttribute("aria-label",f[c].drawer),e.style.width=`${s}px`;const t=document.createElement("div");t.className="traces-resize-handle",t.title=f[c].handle;const n=document.createElement("iframe");n.src=chrome.runtime.getURL("sidepanel.html?embedded=1"),n.allow="clipboard-write";let a=!1;return t.addEventListener("mousedown",d=>{d.preventDefault(),a=!0,n.style.pointerEvents="none";const r=z=>{if(!a||!e)return;const x=Math.max(360,Math.min(780,window.innerWidth-z.clientX));s=x,e.style.width=`${x}px`,l(!0)},y=()=>{a=!1,n.style.pointerEvents="",A(s),window.removeEventListener("mousemove",r),window.removeEventListener("mouseup",y)};window.addEventListener("mousemove",r),window.addEventListener("mouseup",y)}),e.appendChild(t),e.appendChild(n),document.body.appendChild(e),e}function S(e){var d;const t=document.getElementById(i);if(!e){const r=document.getElementById(o);r&&r.classList.remove("traces-drawer-open"),t&&t.classList.remove("traces-btn-active"),l(!1);return}const n=M(),a=!n.classList.contains("traces-drawer-open");if(n.classList.add("traces-drawer-open"),t&&t.classList.add("traces-btn-active"),l(!0),a){const r=n.querySelector("iframe");(d=r==null?void 0:r.contentWindow)==null||d.postMessage({type:"TRACES_REFRESH_REQUEST"},"*")}}function B(){const e=document.getElementById(o),t=!!(e!=null&&e.classList.contains("traces-drawer-open"));S(!t)}function $(){const e=document.createElement("button");e.type="button",e.id=i,e.title=f[c].button;const t=chrome.runtime.getURL("icons/icon32.png");return e.innerHTML=`
    <img class="traces-btn-badge" src="${t}" width="20" height="20" alt="" aria-hidden="true" />
    <span>Traces</span>
  `,e.addEventListener("click",n=>{n.stopPropagation(),B()}),e}function g(){var n;if(!E()||document.getElementById(i))return;R(),H(),C();const e=$(),t=document.querySelector(".docs-titlebar-buttons")||((n=document.getElementById("docs-titlebar-share-client-button"))==null?void 0:n.parentElement);t?t.insertBefore(e,t.firstChild):document.body&&(e.classList.add("traces-btn-floating"),document.body.appendChild(e))}window.addEventListener("message",e=>{const t=e.data;if(!t||typeof t!="object")return;const n=document.querySelector(`#${o} iframe`);if(!(!n||e.source!==n.contentWindow))if(t.type==="TRACES_CLOSE_DRAWER")S(!1);else if(t.type==="TRACES_TOGGLE_WIDTH"){const a=document.getElementById(o);if(!a)return;m=!m,s=m?660:480,a.style.width=`${s}px`,A(s),l(!0)}else t.type==="TRACES_SET_PUSH"&&(h=!!t.value,l(W()))});window.addEventListener("resize",()=>{if(!W())return;(h&&window.innerWidth>=1e3)!==!!document.getElementById(p)&&l(!0)});var I,v;try{(v=(I=chrome.storage)==null?void 0:I.onChanged)==null||v.addListener((e,t)=>{var n;t!=="local"||!e[u]||(c=w((n=e[u].newValue)==null?void 0:n.lang),D())})}catch{}var L;typeof chrome<"u"&&((L=chrome.runtime)!=null&&L.onMessage)&&chrome.runtime.onMessage.addListener((e,t,n)=>(e==null?void 0:e.type)==="TRACES_TOGGLE_IN_PAGE_DRAWER"&&E()?(g(),B(),n({handled:!0}),!0):!1);function P(){if(!E())return;g();const e=new MutationObserver(()=>{const t=document.getElementById(i);if(!t)g();else if(t.classList.contains("traces-btn-floating")){const n=document.querySelector(".docs-titlebar-buttons");n&&(t.classList.remove("traces-btn-floating"),n.insertBefore(t,n.firstChild))}});document.body&&e.observe(document.body,{childList:!0,subtree:!0})}P();
