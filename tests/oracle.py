import ipaddress, random, json, subprocess
rng = random.Random(20261201)
cases = [(str(ipaddress.IPv4Address(n)), p) for p in range(33) for n in (0,1,2**32-2,2**32-1)]
cases += [(str(ipaddress.IPv4Address(rng.getrandbits(32))), rng.randrange(33)) for _ in range(10000)]
js = """import {subnet} from './dist/core.mjs'; import fs from 'node:fs'; console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(([ip,p])=>subnet(ip,p))));"""
rows = json.loads(subprocess.check_output(['node','--input-type=module','-e',js],input=json.dumps(cases),text=True))
assert len(rows)==len(cases)
for (ip,p),row in zip(cases,rows):
    n=ipaddress.IPv4Network(f'{ip}/{p}',strict=False)
    first=n.network_address+(1 if p<31 else 0)
    last=n.broadcast_address-(1 if p<31 else 0)
    expected=dict(network=str(n.network_address),broadcast=str(n.broadcast_address),mask=str(n.netmask),total=n.num_addresses,usable=n.num_addresses-(2 if p<31 else 0),first=str(first),last=str(last))
    for k,v in expected.items():
        assert row[k]==v,(ip,p,k,row[k],v)
print(f'Passed {len(cases)} independent IPv4 cases')

# Independent exact aggregation and allocation invariants.
plans = [[f'10.{i}.0.0/24',[{'hosts':100},{'hosts':50},{'hosts':20}]] for i in range(256)]
routes = [[f'10.{i}.0.0/25',f'10.{i}.0.128/25',f'10.{i}.2.0/24'] for i in range(256)]
js2 = """import {designNetwork,summarizeRoutes,longestPrefixMatch} from './dist/core.mjs';import fs from 'node:fs';const [plans,routes]=JSON.parse(fs.readFileSync(0,'utf8'));console.log(JSON.stringify([plans.map(([p,r])=>designNetwork(p,r)),routes.map(r=>summarizeRoutes(r)),routes.map(r=>longestPrefixMatch(r[0].split('/')[0],[{cidr:'0.0.0.0/0'},...r.map(cidr=>({cidr}))]).cidr)]));"""
alloc, summaries, matches = json.loads(subprocess.check_output(['node','--input-type=module','-e',js2],input=json.dumps([plans,routes]),text=True))
for (parent,requests), result in zip(plans,alloc):
    blocks=[ipaddress.IPv4Network(r['cidr']) for r in result['rows']]
    assert len(blocks)==len(requests)
    for i,(block,request) in enumerate(zip(blocks,requests)):
        assert block.subnet_of(ipaddress.IPv4Network(parent))
        assert block.num_addresses-2>=request['hosts']
        assert all(not block.overlaps(other) for other in blocks[:i])
    assert result['remaining']==256-sum(b.num_addresses for b in blocks)
for original,summary,match in zip(routes,summaries,matches):
    assert summary==[str(n) for n in ipaddress.collapse_addresses(map(ipaddress.IPv4Network,original))]
    assert match==original[0]
print('Passed 256 allocation, 256 aggregation and 256 routing cases')
