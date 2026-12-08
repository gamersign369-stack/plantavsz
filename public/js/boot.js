(function(){
  const fonts=['400 20px Fredoka','600 20px Fredoka','700 20px Fredoka','800 20px Baloo2'];
  Promise.all(fonts.map(f=>document.fonts.load(f))).catch(()=>{}).then(()=>{ window.UI.start(); });
})();
