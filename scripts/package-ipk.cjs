'use strict';
// Packages only this project's unsigned app + JS services. No installation or extraction.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),tar=require('tar');
function safeId(value){if(typeof value!=='string'||!/^[a-z][a-z0-9]*(?:\.[a-z0-9_-]+)+$/.test(value))throw Error('Invalid package/service ID');return value;}
function read(dir,name){return JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));}
function copyTree(src,dest){
 const st=fs.lstatSync(src);if(st.isSymbolicLink())throw Error('Package input must not contain symlinks');
 if(st.isDirectory()){fs.mkdirSync(dest,{recursive:true,mode:0o755});for(const name of fs.readdirSync(src).sort()){if(!/^[\x20-\x7e]+$/.test(name)||name==='.'||name==='..')throw Error('Use ASCII package filenames');copyTree(path.join(src,name),path.join(dest,name));}}
 else if(st.isFile()){fs.copyFileSync(src,dest);fs.chmodSync(dest,st.mode&0o111?0o755:0o644);}else throw Error('Only regular package files are supported');
}
function arMember(name,data){const header=name.padEnd(16)+'0'.padEnd(12)+'0'.padEnd(6)+'0'.padEnd(6)+'100644'.padEnd(8)+String(data.length).padEnd(10)+'`\n';if(header.length!==60)throw Error('Invalid ar header');return Buffer.concat([Buffer.from(header),data,data.length%2?Buffer.from('\n'):Buffer.alloc(0)]);}
async function packageIpk(inputs,out){
 if(!inputs.length)throw Error('An application directory is required');
 const app=read(inputs[0],'appinfo.json'),id=safeId(app.id);if(!/^\d+\.\d+\.\d+$/.test(app.version))throw Error('Invalid app version');
 if(!['web','native'].includes(app.type))throw Error('Unsupported app type');
 if(typeof app.main!=='string'||path.isAbsolute(app.main)||app.main.split(/[\\/]/).includes('..')||!fs.statSync(path.join(inputs[0],app.main)).isFile())throw Error('Invalid app entry point');
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'home-ipk-'));
 try{
  const data=path.join(temp,'data'),ctrl=path.join(temp,'ctrl');fs.mkdirSync(ctrl);copyTree(inputs[0],path.join(data,'usr/palm/applications',id));
  const services=[];
  for(const input of inputs.slice(1)){const info=read(input,'services.json');if(!Array.isArray(info.services)||!info.services.length)throw Error('Missing service names');for(const service of info.services){const name=safeId(service.name);if(!name.startsWith(id+'.')||services.includes(name))throw Error('Service must be unique and belong to the app');services.push(name);copyTree(input,path.join(data,'usr/palm/services',name));}}
  const pkg={id,version:'1.0.0',app:id};if(services.length)pkg.services=services;
  const pkgDir=path.join(data,'usr/palm/packages',id);fs.mkdirSync(pkgDir,{recursive:true});fs.writeFileSync(path.join(pkgDir,'packageinfo.json'),JSON.stringify(pkg,null,2)+'\n');
  let size=0;function total(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())total(p);else size+=fs.statSync(p).size;}}total(data);
  fs.writeFileSync(path.join(ctrl,'control'),['Package: '+id,'Version: '+app.version,'Section: misc','Priority: optional','Architecture: all','Installed-Size: '+size,'Maintainer: N/A <nobody@example.com>','Description: This is a webOS application.','webOS-Package-Format-Version: 2','webOS-Packager-Version: x.y.x',''].join('\n'));
  const parts=[arMember('debian-binary',Buffer.from('2.0\n'))];
  for(const [name,dir] of [['control.tar.gz',ctrl],['data.tar.gz',data]]){const file=path.join(temp,name);await tar.c({file,cwd:dir,gzip:true,portable:false,mtime:new Date(0),noPax:true,filter:(name,entry)=>{entry.uid=0;entry.gid=0;entry.uname='root';entry.gname='root';entry.atime=undefined;entry.ctime=undefined;return true;}},fs.readdirSync(dir).sort());parts.push(arMember(name,fs.readFileSync(file)));}
  fs.mkdirSync(out,{recursive:true,mode:0o700});const dest=path.join(out,id+'_'+app.version+'_all.ipk');fs.writeFileSync(dest,Buffer.concat([Buffer.from('!<arch>\n'),...parts]),{mode:0o600});return dest;
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
module.exports={packageIpk};
if(require.main===module){const args=process.argv.slice(2).filter(x=>x!=='--no-minify'),i=args.indexOf('-o');if(i<1||i!==args.length-2||args.slice(0,i).some(x=>x.startsWith('-')))throw Error('Use package-ipk.cjs app [service...] -o output');packageIpk(args.slice(0,i),args[i+1]).then(file=>console.log(path.basename(file))).catch(e=>{console.error(e.message);process.exitCode=1;});}
