import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
const args=process.argv.slice(2),option=(name,fallback)=>{const index=args.indexOf(name);return index>=0?args[index+1]:fallback;};
const host=option('--host','127.0.0.1'),port=Number(option('--port','5173')),root=path.resolve('dist');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png'};
const server=http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost'),requested=decodeURIComponent(url.pathname),file=path.resolve(root,'.'+requested);if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}const target=(await stat(file)).isDirectory()?path.join(file,'index.html'):file;res.writeHead(200,{'Content-Type':types[path.extname(target)]||'application/octet-stream','Cache-Control':'no-store'});res.end(await readFile(target));}catch{res.writeHead(404);res.end('Not found');}});
server.on('error',error=>{console.error(error.message);process.exit(1);});server.listen(port,host,()=>console.log(`Balise: http://${host}:${port}`));
