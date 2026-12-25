import { LANDING } from "../landing";

/**
 * Rozhodne o jazyku skôr, než sa stránka prvý raz vykreslí. Beží priamo v <head>, lebo server posiela všetkým rovnakú
 * slovenskú stránku. Poradie: odkaz s `?lang=` (z úvodnej stránky), uložená voľba, zariadenie, ktoré Kwit používalo
 * ešte len po slovensky, a nakoniec jazyk prehliadača (slovenčina a čeština → slovensky, inak anglicky).
 * Výsledok je v `<html lang>`; pri angličtine `data-wait` skryje slovenské texty, kým ich `LangGate` neprepíše.
 */
export const LANG_SCRIPT = `(function(){
var d=document.documentElement,p=location.pathname.replace(/\\/$/,"");
if(p===${JSON.stringify(LANDING.en)}){d.lang="en";return}
if(p===${JSON.stringify(LANDING.sk)})return;
var K="kwit:lang",ok=/^(sk|en)$/,l=null,saved=null,old=null;
try{saved=localStorage.getItem(K);old=localStorage.getItem("kwit:v2")}catch(e){}
try{var u=new URL(location.href);l=u.searchParams.get("lang");
if(l!==null){u.searchParams.delete("lang");history.replaceState(history.state,"",u.pathname+u.search+u.hash)}}catch(e){}
if(!ok.test(l))l=ok.test(saved)?saved:old||/^(sk|cs)\\b/i.test(navigator.language||"")?"sk":"en";
if(l!==saved)try{localStorage.setItem(K,l)}catch(e){}
if(l==="en"){d.lang="en";d.setAttribute("data-wait","")}
})()`;
