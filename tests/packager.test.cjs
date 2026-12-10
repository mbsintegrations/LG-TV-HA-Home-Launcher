'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),tar=require('tar'),{packageIpk}=require('../scripts/package-ipk.cjs');
function members(buf){assert.equal(buf.subarray(0,8).toString(),'!<arch>\n');const out={};for(let at=8;at<buf.length;){const h=buf.subarray(at,at+60).toString(),size=Number(h.slice(48,58));assert.equal(h.slice(58),'`\n');out[h.slice(0,16).trim()]=buf.subarray(at+60,at+60+size);at+=60+size+(size%2);}return out;}
test('IPK contains app, service and package metadata with original file bytes',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'home-pack-test-'));try{
 const app=path.join(dir,'app'),service=path.join(dir,'service');await fs.mkdir(app);await fs.mkdir(service);
 await fs.writeFile(path.join(app,'appinfo.json'),JSON.stringify({id:'com.example.home',version:'0.7.0',type:'web',main:'index.html'}));await fs.writeFile(path.join(app,'index.html'),'private fixture bytes');await fs.writeFile(path.join(service,'services.json'),JSON.stringify({services:[{name:'com.example.home.network'}]}));await fs.writeFile(path.join(service,'service.js'),'service fixture');
 const ipk=await packageIpk([app,service],path.join(dir,'out')),first=await fs.readFile(ipk),ar=members(first);assert.deepEqual(Object.keys(ar),['debian-binary','control.tar.gz','data.tar.gz']);assert.equal(ar['debian-binary'].toString(),'2.0\n');
 const entries={};for(const part of ['control.tar.gz','data.tar.gz'])for await(const e of tar.entries(ar[part])){assert.equal(e.uid,0);assert.equal(e.gid,0);assert.ok(!e.atime);assert.ok(!e.ctime);entries[e.path]=await e.text();}
 assert.equal(entries['usr/palm/applications/com.example.home/index.html'],'private fixture bytes');assert.equal(entries['usr/palm/services/com.example.home.network/service.js'],'service fixture');assert.deepEqual(JSON.parse(entries['usr/palm/packages/com.example.home/packageinfo.json']).services,['com.example.home.network']);assert.match(entries.control,/Version: 0.7.0/);assert.match(entries.control,/webOS-Package-Format-Version: 2/);
 await new Promise(resolve=>setTimeout(resolve,1100)); // Cross a wall-clock second to catch temporary staging timestamps.
 await packageIpk([app,service],path.join(dir,'out'));assert.deepEqual(await fs.readFile(ipk),first);
 await fs.writeFile(path.join(service,'services.json'),JSON.stringify({services:[{name:'com.someone.other'}]}));await assert.rejects(packageIpk([app,service],path.join(dir,'bad')),/belong/);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
