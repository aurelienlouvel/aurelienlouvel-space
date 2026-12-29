/**
 * Script en ligne de `RootShell`, joué avant le premier affichage : il repose la couleur et
 * la police retenues (`appearance.ts`), pour que la page ne passe pas par les valeurs par
 * défaut. La fonction est envoyée telle quelle au navigateur : rien d'extérieur à elle-même.
 * Une valeur inconnue ne correspond à aucune règle de `globals.css` : elle est sans effet.
 */
function boot() {
  try {
    for (const name of ["accent", "font"]) {
      const value = localStorage.getItem(name);
      if (value) document.documentElement.dataset[name] = value;
    }
  } catch {}
}

export const appearanceScript = () => `(${boot.toString()})()`;
