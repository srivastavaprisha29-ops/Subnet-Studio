import {designNetwork,parseCIDR,subnet,intToIp,ipToInt} from './core.mjs';
export function planTopology(parent,requests){
 if(!Array.isArray(requests)||!requests.length||requests.length>64)throw Error('Enter 1–64 LANs.');
 const names=new Set();
 const clean=requests.map(r=>{const name=String(r.name??'').trim();if(!name||names.has(name))throw Error('LAN names must be unique and nonempty.');names.add(name);if(!Number.isSafeInteger(r.hosts)||r.hosts<1||r.hosts>4294967293)throw Error('Invalid host count.');return {name,hosts:r.hosts+1};});
 const plan=designNetwork(parent,clean);
 return {...plan,rows:plan.rows.map(r=>({...r,requestedHosts:r.hosts-1,gateway:r.first,clientFirst:intToIp(ipToInt(r.first)+1),clientLast:r.last,spare:r.usable-r.hosts}))};
}
export function validateClient(lan,ip,gateway){
 const s=parseCIDR(lan.cidr),n=ipToInt(ip),g=ipToInt(gateway);
 const errors=[];
 if(n<=s.networkInt||n>=s.broadcastInt)errors.push('Client is outside the usable LAN range.');
 if(g!==ipToInt(lan.gateway))errors.push('Gateway does not match the allocated router interface.');
 if(n===g)errors.push('Client and gateway must have different addresses.');
 return {valid:errors.length===0,errors};
}

export function validateClients(lan,clients){
 const seen=new Map();return clients.map((c,i)=>{let errors=[];try{errors=validateClient(lan,c.ip,c.gateway).errors;const n=ipToInt(c.ip);if(seen.has(n)){errors.push('Duplicate client IP (client '+(seen.get(n)+1)+').');}else seen.set(n,i);}catch(e){errors.push(e.message);}return {valid:!errors.length,errors};});
}
export function topologyCSV(plan){
 const cell=v=>'"'+String(v).replace(/^[=+@\-\t\r\n]/,"'$&").replaceAll('"','""')+'"';
 return [['LAN','CIDR','Gateway','First client','Last client','Requested clients','Spare clients'],...plan.rows.map(r=>[r.name,r.cidr,r.gateway,r.clientFirst,r.clientLast,r.requestedHosts,r.spare])].map(row=>row.map(cell).join(',')).join('\r\n');
}
