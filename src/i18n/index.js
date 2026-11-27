// All on-screen text comes from these tables (multi-language arrives in plan 5).
import en from './en.json';

const TABLES = { en };
let lang = 'en';
export const setLang = (l) => { if (TABLES[l]) lang = l; };
export const t = (key) => TABLES[lang][key] ?? TABLES.en[key] ?? key;
