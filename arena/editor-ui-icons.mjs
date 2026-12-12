// Shared editor-only SVG action icons. Native buttons retain disabled, focus and click semantics.
const paths={
 copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
 paste:'<rect x="7" y="5" width="14" height="16" rx="2"/><rect x="10" y="2" width="8" height="5" rx="1"/><path d="M10 12h8m-8 4h8"/>',
 duplicate:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4m6-5v6m-3-3h6"/>',
 linked:'<path d="M10 8 12 6a4 4 0 0 1 6 6l-2 2m-2 2-2 2a4 4 0 0 1-6-6l2-2m0 6 8-8"/>',
 delete:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
 undo:'<path d="M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6"/>',
 redo:'<path d="m15 5 6 6-6 6m6-6H10a6 6 0 0 0-6 6"/>',
 reset:'<path d="M3 12a9 9 0 1 1 3 7M3 4v8h8"/>',
 refresh:'<path d="M20 7a9 9 0 0 0-15 0L3 10m0-6v6h6m-5 7a9 9 0 0 0 15 0l2-3m0 6v-6h-6"/>',
 dependency:'<rect x="2" y="3" width="7" height="7" rx="1"/><rect x="15" y="14" width="7" height="7" rx="1"/><path d="M9 6h7a3 3 0 0 1 3 3v5M5 10v7h10m-3-3 3 3-3 3"/>',
 eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
 material:'<circle cx="12" cy="12" r="9"/><path d="M12 3c5 5 5 13 0 18M3 12h18"/>',
 rename:'<path d="m15 4 5 5L8 21H3v-5L15 4Zm-2 2 5 5"/>',
 add:'<path d="M12 5v14M5 12h14"/>',
 move:'<path d="M12 2v20M2 12h20m-13-7 3-3 3 3m-6 14 3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3"/>',
 focus:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><circle cx="12" cy="12" r="3"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M4 9h3l1-3-2-2 3-2 2 3h2l2-3 3 2-2 2 1 3h3v6h-3l-1 3 2 2-3 2-2-3h-2l-2 3-3-2 2-2-1-3H4z"/>'
};
export function iconize(button,key,label=button.textContent){if(!paths[key])return button;button.title=label;button.setAttribute('aria-label',label);button.classList.add('rb3-icon-action');button.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[key]+'</svg>';return button}
export const OP_ICONS={'Duplicate · Individual':'duplicate','Duplicate · Linked Attributes':'linked','Delete':'delete','Delete selected point':'delete','Delete Definition':'delete','Copy':'copy','Paste':'paste','Undo':'undo','Redo':'redo','Undo Point':'undo','Reset view':'reset','Focus':'focus','Cancel placement':'close','Finish Route':'check','Clear area overrides':'reset','Clear overrides / random':'reset'};
