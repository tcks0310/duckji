// 서버 레이아웃(app/layout.tsx)에서도 쓰는 값이라 "use client" 파일(lib/site-theme.ts)과 따로 둠
export const THEME_STORAGE_KEY = "duckji-theme"

// 첫 화면이 그려지기 전에 저장된 모드를 붙여 깜빡임을 막음 (app/layout.tsx <head>)
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');var d=document.documentElement;if(t==='light'){d.classList.remove('dark');d.classList.add('light');}else{d.classList.remove('light');d.classList.add('dark');}}catch(e){}})();`

