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
