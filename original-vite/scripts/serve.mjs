// Serve only the compiled static build, with the same headers used on Pages.
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
const args=process.argv.slice(2),option=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback,port=Number(option('--port','5173')),host=option('--host','::'),root=path.resolve('dist');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8'};
const cert=option('--cert',null),key=option('--key',null),ca=option('--ca',null);if(Boolean(cert)!==Boolean(key))throw Error('Both certificate and key are required');const listener=async(req,res)=>{
 try{
  let route=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(route==='/local-preview-ca.cer'&&ca){res.writeHead(200,{'Content-Type':'application/x-x509-ca-cert','Content-Disposition':'attachment; filename=local-preview-ca.cer','Cache-Control':'no-store'});fs.createReadStream(ca).on('error',()=>res.destroy()).pipe(res);return;}if(route==='/')route='/index.html';const file=path.resolve(root,'.'+route);
  if(!file.startsWith(root+path.sep))throw Error('Invalid path');const stat=await fsp.stat(file);if(!stat.isFile())throw Error('Not a file');
  res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.setHeader('Content-Length',stat.size);
  res.setHeader('Cross-Origin-Opener-Policy','same-origin');res.setHeader('Cross-Origin-Embedder-Policy','require-corp');res.setHeader('Cross-Origin-Resource-Policy','same-origin');res.setHeader('Cache-Control',file.endsWith('.html')?'no-cache':'public, max-age=3600');
  if(file.endsWith('.wasm')){const h=await fsp.open(file,'r'),sig=Buffer.alloc(2);await h.read(sig,0,2,0);await h.close();if(sig[0]===31&&sig[1]===139)res.setHeader('Content-Encoding','gzip');}
  if(req.method==='HEAD'){res.end();return;}if(req.method!=='GET'){res.writeHead(405);res.end();return;}const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
 }catch{res.writeHead(404,{'Content-Type':'text/plain'});res.end('Not found');}
};
const server=cert?https.createServer({cert:await fsp.readFile(cert),key:await fsp.readFile(key)},listener):http.createServer(listener);
server.listen(port,host,()=>console.log('Doodle pals: '+(cert?'https':'http')+'://localhost:'+port+'/ — compiled static preview; no automatic reloads.'));
