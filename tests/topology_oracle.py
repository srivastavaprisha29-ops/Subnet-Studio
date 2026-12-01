import ipaddress as ip
import random, json, subprocess
rng=random.Random(20261201)
cases=[]
for i in range(2256):
    prefix=rng.randrange(8,33) if i<2000 else (i-2000)%8
    parent=ip.IPv4Network((rng.randrange(2**32),prefix),strict=False)
    requests=[dict(name=f'LAN {j}',hosts=rng.randint(1,min(65536,parent.num_addresses))) for j in range(rng.randint(1,12))]
    cases.append(dict(parent=str(parent),requests=requests))
script="""import {planTopology} from './dist/topology.mjs';let data='';for await(const chunk of process.stdin)data+=chunk;console.log(JSON.stringify(JSON.parse(data).map(c=>{try{return planTopology(c.parent,c.requests)}catch(e){return {error:e.message}}})));"""
actual=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],input=json.dumps(cases),text=True))
for case,result in zip(cases,actual,strict=True):
    parent=ip.IPv4Network(case['parent'])
    cursor=int(parent.network_address)
    expected=[]
    for req in sorted(case['requests'],key=lambda r:-r['hosts']):
        size=1 << (req['hosts']+2).bit_length()
        if cursor+size-1>int(parent.broadcast_address):
            expected=None
            break
        net=ip.IPv4Network((cursor,32-(size.bit_length()-1)))
        expected.append((req,net))
        cursor+=size
    if expected is None:
        assert 'error' in result,case
        continue
    assert 'error' not in result,(case,result)
    assert len(result['rows'])==len(expected)
    for row,(req,net) in zip(result['rows'],expected,strict=True):
        assert row['name']==req['name']
        assert row['cidr']==str(net)
        assert row['gateway']==str(net.network_address+1)
        assert row['clientFirst']==str(net.network_address+2)
        assert row['clientLast']==str(net.broadcast_address-1)
        assert row['spare']==net.num_addresses-3-req['hosts']
        assert row['requestedHosts']==req['hosts']
    assert result['allocated']==cursor-int(parent.network_address)
    assert result['remaining']==parent.num_addresses-result['allocated']
print(f'{len(cases)} independent topology cases passed')
