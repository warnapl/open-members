// The `<head>` script that applies the saved appearance before the first paint
// (appearance-switch spec, Proposed Solution 2). Pure: it only builds a string.
import { LAST_KEY_STORAGE, STORAGE_PREFIX, THEME_ATTRIBUTE } from "./appearance";

export { isWorkspacePath } from "./appearance";

const literal = (value: string) => JSON.stringify(value);

/**
 * A static string built from constants, with no user input. It runs only on the workspace
 * paths (the same rule as `isWorkspacePath`), applies the choice of the account that last
 * used a workspace in this browser, and only ever writes `light` or `dark`. Every storage
 * access is inside `try`, so blocked storage leaves the page on the OS appearance.
 *
 * The app sets no Content-Security-Policy today. If one is added, this inline script needs
 * its hash or a nonce in `script-src`.
 */
export const APPEARANCE_SCRIPT =
  "(function(){try{" +
  "var p=location.pathname;" +
  'if(!(p==="/me"||p==="/backoffice"||p.indexOf("/me/")===0||p.indexOf("/backoffice/")===0))return;' +
  `var k=localStorage.getItem(${literal(LAST_KEY_STORAGE)});` +
  "if(!k)return;" +
  `var v=localStorage.getItem(${literal(STORAGE_PREFIX)}+k);` +
  `if(v==="light"||v==="dark")document.documentElement.setAttribute(${literal(THEME_ATTRIBUTE)},v)` +
  "}catch(e){}})()";
