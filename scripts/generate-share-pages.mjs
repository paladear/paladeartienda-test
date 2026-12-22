// Páginas para COMPARTIR una categoría o un filtro de la tienda.
//
// WhatsApp, Instagram y Facebook arman la vista previa leyendo el HTML de la
// página, sin ejecutar JavaScript. La tienda es una sola página que cambia de
// categoría o de filtro con JavaScript, así que el link de la tienda siempre
// mostraba la misma foto. Cada página de acá tiene su propia foto y su propio
// título, y al abrirla lleva a la tienda con esa categoría o ese filtro puesto.
//
//   categoria/<rubro>/   ->  ?categoria=<rubro>   (foto: og/cat-<rubro>.jpg)
//   filtro/<sello>/      ->  ?sello=<id>          (foto: og/filtro-<sello>.jpg)
//
// Si el link trae ?filtros=sinazucar,vegano (por ejemplo "Aceitunas" + "Sin
// azúcar"), se pasa tal cual a la tienda y la vista previa usa la foto de la
// categoría. Son páginas de paso: no van al buscador (noindex).
//
// Uso:  BASE_URL=https://paladear.com.ar/ node scripts/generate-share-pages.mjs
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE_URL || 'https://paladear.com.ar/';
const SALIDA = process.env.SALIDA || '.';

// Los mismos nombres que usa la tienda (CATS) y el generador de /c/.
const RUBROS = ['Frutos Secos','Deshidratados','Semillas','Especias','Infusiones y Hierbas',
  'Cereales','Granos y Legumbres','Harinas','Sin TACC','Dulces, Miel y Chocolates',
  'Azúcar, Cacao y Repostería','Mantecas y Pastas','Aceites y Vinagres','Aceitunas',
  'Encurtidos','Tomate','Snacks','Suplementos','Línea Gourmet','Bebidas','Vinos y Licores',
  'Productos de Frío','Congelados','Paladear Home'];
// Los mismos sellos que la tienda (SELLOS_TIENDA).
const SELLOS = [['sintacc','Sin TACC'],['sinazucar','Sin azúcar'],['vegano','Vegano'],
  ['organico','Orgánico'],['proteico','Proteico']];

const slug = v => String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').replace(/-{2,}/g,'-');
const esc = v => String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;')
  .replace(/>/g,'&gt;').replace(/"/g,'&quot;');

function pagina({titulo, desc, img, alt, destino, url}){
  // destino es relativo a la carpeta de la página (../../?categoria=...), así anda
  // igual en paladear.com.ar y en la tienda de pruebas, que cuelga de una subcarpeta.
  return `<!DOCTYPE html>
<html lang="es-AR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="noindex, follow">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Paladear">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:locale" content="es_AR">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(titulo)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(img)}">
<meta http-equiv="refresh" content="0; url=${esc(destino)}">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f6efe5;
font:600 16px/1.4 Montserrat,system-ui,sans-serif;color:#223d58}a{color:inherit}</style>
</head>
<body>
<p>Abriendo <a href="${esc(destino)}">${esc(titulo)}</a>…</p>
<script>
(function(){
  var d=${JSON.stringify(destino)};
  var f=new URLSearchParams(location.search).get('filtros');
  if(f) d+=(d.indexOf('?')<0?'?':'&')+'filtros='+encodeURIComponent(f);
  location.replace(d);
})();
</script>
</body>
</html>
`;
}

await rm(path.join(SALIDA,'categoria'),{recursive:true,force:true});
await rm(path.join(SALIDA,'filtro'),{recursive:true,force:true});

let n=0;
for(const rubro of RUBROS){
  const s=slug(rubro);
  const foto=existsSync(path.join(SALIDA,'og',`cat-${s}.jpg`)) ? `og/cat-${s}.jpg` : 'og-image-v2.jpg';
  const dir=path.join(SALIDA,'categoria',s);
  await mkdir(dir,{recursive:true});
  await writeFile(path.join(dir,'index.html'), pagina({
    titulo:`${rubro} | Paladear Mercado de Sabores`,
    desc:`${rubro} en Paladear Mercado de Sabores, dietética en Mendoza. Envíos a todo el país.`,
    img:BASE+foto, alt:`${rubro} en Paladear Mercado de Sabores`,
    destino:`../../?categoria=${s}`, url:`${BASE}categoria/${s}/`
  }));
  n++;
}
for(const [id,chip] of SELLOS){
  const s=slug(chip);
  const foto=existsSync(path.join(SALIDA,'og',`filtro-${s}.jpg`)) ? `og/filtro-${s}.jpg` : 'og-image-v2.jpg';
  const dir=path.join(SALIDA,'filtro',s);
  await mkdir(dir,{recursive:true});
  await writeFile(path.join(dir,'index.html'), pagina({
    titulo:`Productos ${chip.toLowerCase()} | Paladear Mercado de Sabores`,
    desc:`Productos ${chip.toLowerCase()} en Paladear Mercado de Sabores, dietética en Mendoza. Envíos a todo el país.`,
    img:BASE+foto, alt:`Productos ${chip.toLowerCase()} en Paladear Mercado de Sabores`,
    destino:`../../?sello=${id}`, url:`${BASE}filtro/${s}/`
  }));
  n++;
}
console.log(`Listo: ${n} páginas para compartir (base ${BASE}).`);
