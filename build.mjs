import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', write: false, legalComments: 'none' });
fs.writeFileSync('index.html', fs.readFileSync('src/index.html', 'utf8').replace('/*BUNDLE*/', () => r.outputFiles[0].text.replaceAll('</script', '<\\/script')));
console.log('index.html', fs.statSync('index.html').size);
