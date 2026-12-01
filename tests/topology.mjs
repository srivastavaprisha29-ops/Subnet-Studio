import assert from 'node:assert/strict';
import {planTopology,validateClient,validateClients,topologyCSV} from '../dist/topology.mjs';
const p=planTopology('192.168.0.0/24',[{name:'Engineering',hosts:50},{name:'Sales',hosts:20},{name:'Lab',hosts:1}]);
assert.equal(p.rows.length,3);
assert.equal(p.allocated,100);
assert.equal(p.remaining,156);
for(const lan of p.rows){assert.ok(lan.spare>=0);assert.equal(validateClient(lan,lan.clientFirst,lan.gateway).valid,true);assert.equal(validateClient(lan,lan.gateway,lan.gateway).valid,false);assert.equal(validateClient(lan,lan.clientFirst,'10.0.0.1').valid,false);}
assert.throws(()=>planTopology('192.168.0.0/30',[{name:'A',hosts:3}]));
assert.throws(()=>planTopology('192.168.0.0/24',[{name:'A',hosts:1},{name:'A',hosts:2}]));
console.log('Topology checks passed');

const lan=p.rows[0];assert.equal(validateClients(lan,[{ip:lan.clientFirst,gateway:lan.gateway},{ip:lan.clientFirst,gateway:lan.gateway}])[1].valid,false);assert.match(topologyCSV(p),/Engineering/);assert.match(topologyCSV(planTopology('10.0.0.0/24',[{name:'=1+1',hosts:1}])),/'=1\+1/);
