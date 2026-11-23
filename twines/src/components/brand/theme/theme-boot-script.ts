/**
 * The script that runs in <head>, before the body is parsed, so the first paint already has the
 * right theme. It is a constant string with no interpolated data (no injection surface), written
 * in ES5 without imports because it ships as text. It applies the same rules as
 * theme-preference.ts, and a test runs these exact bytes against fake browser objects.
 * Every storage access is in try/catch: a blocked storage must not stop the page (THEME-18).
 */
export const THEME_BOOT_SCRIPT =
  "(function(){" +
  'var p="system";' +
  'try{var s=localStorage.getItem("twines.theme");if(s==="light"||s==="dark"){p=s;}}catch(e){}' +
  'var t="light";' +
  'if(p!=="system"){t=p;}' +
  'else{try{if(typeof matchMedia==="function"&&matchMedia("(prefers-color-scheme: dark)").matches){t="dark";}}catch(e){}}' +
  "var r=document.documentElement;" +
  'r.setAttribute("data-theme",t);' +
  'r.setAttribute("data-theme-preference",p);' +
  "r.style.colorScheme=t;" +
  "})();";
